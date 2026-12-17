/* Pure calculations: ratings, schedule, finance, RAG status and roll up.
   Every function takes its data and the report date, so each one is testable. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.PPMCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const DAY = 86400000;
    const ms = iso => Date.parse(iso + 'T00:00:00Z');
    const days = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
    const addDays = (iso, n) => new Date(ms(iso) + n * DAY).toISOString().slice(0, 10);
    const sum = (arr, fn) => arr.reduce((t, x) => t + fn(x), 0);
    const maxOf = arr => arr.filter(Boolean).sort().pop() || '';
    const minOf = arr => arr.filter(Boolean).sort()[0] || '';
    const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

    /* ---------- Ratings ---------- */
    const score = r => r.l * r.i;
    const levelOf = n => n >= 17 ? 'Extreme' : n >= 10 ? 'High' : n >= 5 ? 'Medium' : 'Low';
    const level = r => levelOf(score(r));
    const riskOpen = r => r.status === 'Open' || r.status === 'Monitoring';
    const issueOpen = i => i.status !== 'Resolved' && i.status !== 'Closed';
    const overdueActions = (r, today) => r.actions.filter(a => a.status !== 'Done' && a.due && a.due < today);

    /* ---------- RAG ---------- */
    const RANK = { Grey: 0, Green: 1, Amber: 2, Red: 3 };
    const worst = list => list.reduce((a, b) => RANK[b] > RANK[a] ? b : a, 'Grey');
    function verdict() {
        let rag = 'Green';
        const reasons = [];
        return {
            flag(r, why) { if (RANK[r] > RANK[rag]) rag = r; reasons.push({ rag: r, why }); },
            done: () => ({ rag, reasons: reasons.sort((a, b) => RANK[b.rag] - RANK[a.rag]) })
        };
    }
    const noData = why => ({ rag: 'Grey', reasons: [{ rag: 'Grey', why }] });

    /* ---------- Months ---------- */
    function monthsBetween(a, b) {
        const out = [], end = b.slice(0, 7);
        let y = +a.slice(0, 4), m = +a.slice(5, 7);
        for (let i = 0; i < 600; i++) {
            const k = y + '-' + String(m).padStart(2, '0');
            if (k > end) break;
            out.push(k);
            if (++m > 12) { m = 1; y++; }
        }
        return out;
    }
    const monthEnd = m => { const [y, n] = m.split('-').map(Number); return new Date(Date.UTC(y, n, 0)).toISOString().slice(0, 10); };

    /* Share of a period elapsed at a date, counting both end days. */
    function elapsed(start, end, at) {
        if (at < start) return 0;
        if (at >= end) return 1;
        return (days(start, at) + 1) / (days(start, end) + 1);
    }

    const isPhased = line => Object.values(line.months).some(m => m.plan);

    /* Planned spend on one line up to and including a date. */
    function plannedTo(line, project, at) {
        if (isPhased(line)) return sum(Object.keys(line.months), m => line.months[m].plan * elapsed(m + '-01', monthEnd(m), at));
        if (project.baselineStart && project.baselineEnd) return line.estimate * elapsed(project.baselineStart, project.baselineEnd, at);
        return 0;
    }

    /* ---------- Schedule ---------- */
    function taskStatus(t, today) {
        if (t.percent >= 100) return 'Complete';
        if (t.end && t.end < today) return 'Overdue';
        if (t.percent > 0) return 'In progress';
        if (t.type === 'Task' && t.start && t.start < today) return 'Late start';
        return 'Planned';
    }

    /* Tasks weighted by baseline duration. Milestones count only when they are all there is. */
    function percentComplete(tasks) {
        const work = tasks.filter(t => t.type === 'Task');
        const base = work.length ? work : tasks;
        const weight = t => {
            if (t.type !== 'Task') return 1;
            const s = t.baselineStart || t.start, e = t.baselineEnd || t.end;
            return s && e && e >= s ? days(s, e) + 1 : 1;
        };
        const total = sum(base, weight);
        return total ? sum(base, t => weight(t) * t.percent) / total : 0;
    }

    function schedule(project, tasks, today, spi, settings) {
        const forecastEnd = maxOf(tasks.map(t => t.end)) || project.baselineEnd;
        const forecastStart = minOf(tasks.map(t => t.start || t.end)) || project.baselineStart;
        const baselineEnd = project.baselineEnd || maxOf(tasks.map(t => t.baselineEnd));
        const baselineStart = project.baselineStart || minOf(tasks.map(t => t.baselineStart || t.baselineEnd));
        const slip = baselineEnd && forecastEnd ? days(baselineEnd, forecastEnd) : null;
        const duration = baselineStart && baselineEnd ? Math.max(1, days(baselineStart, baselineEnd)) : null;
        const slipPct = slip !== null && duration ? slip / duration * 100 : null;
        const overdue = tasks.filter(t => taskStatus(t, today) === 'Overdue');
        const conflicts = tasks.filter(t => t.percent < 100 && t.dependsOn.some(id => {
            const p = tasks.find(x => x.id === id);
            return p && p.end && (t.start || t.end) < p.end;
        }));
        const base = { forecastStart, forecastEnd, baselineStart, baselineEnd, slip, slipPct, overdue, conflicts, percent: percentComplete(tasks) };
        if (!tasks.length) return Object.assign(base, noData('Schedule is awaiting its first item'));
        const v = verdict();
        if (slipPct !== null && slipPct > settings.scheduleAmber)
            v.flag(slipPct > settings.scheduleRed ? 'Red' : 'Amber', 'Finish forecast ' + plural(slip, 'day') + ' after baseline');
        overdue.forEach(t => {
            const late = days(t.end, today);
            v.flag(t.type !== 'Task' && late > 14 ? 'Red' : 'Amber', t.type + ' overdue by ' + plural(late, 'day') + ': ' + t.name);
        });
        if (spi !== null && spi < 0.9) v.flag('Amber', 'Schedule performance index is ' + spi.toFixed(2));
        return Object.assign(base, v.done());
    }

    /* ---------- Finance ---------- */
    const lineActual = c => sum(Object.values(c.months), m => m.actual);
    const lineEtc = c => c.etc === null ? Math.max(0, c.estimate - lineActual(c)) : c.etc;

    function finance(project, costs, percent, hasTasks, today, settings) {
        const bac = sum(costs, c => c.estimate);
        const actual = sum(costs, lineActual);
        const etc = sum(costs, lineEtc);
        const budget = project.budget || bac;
        const eac = costs.length ? actual + etc : budget;
        const planned = sum(costs, c => plannedTo(c, project, today));
        const earned = hasTasks ? bac * percent / 100 : null;
        const cpi = earned && actual > 0 ? earned / actual : null;
        const spi = earned !== null && planned > 0 ? earned / planned : null;
        const overPct = budget ? (eac - budget) / budget * 100 : 0;
        const base = { bac, actual, etc, eac, budget, planned, earned, cpi, spi, variance: budget - eac, overPct };
        if (!costs.length) return Object.assign(base, noData('Costs are awaiting their first line'));
        const v = verdict();
        if (overPct > settings.costAmber) v.flag(overPct > settings.costRed ? 'Red' : 'Amber', 'Forecast is ' + overPct.toFixed(1) + '% over budget');
        if (cpi !== null && cpi < 0.9) v.flag('Amber', 'Cost performance index is ' + cpi.toFixed(2));
        return Object.assign(base, v.done());
    }

    /* Cumulative estimate and actual by month for a set of project summaries. */
    function spendCurve(items, today) {
        const marks = [];
        items.forEach(({ project, costs }) => costs.forEach(c => {
            Object.keys(c.months).forEach(m => marks.push(m));
            if (!isPhased(c) && project.baselineStart && project.baselineEnd) marks.push(project.baselineStart.slice(0, 7), project.baselineEnd.slice(0, 7));
        }));
        if (!marks.length) return [];
        /* The actual line runs to this month once it holds an actual, and to last month until then. */
        const month = today.slice(0, 7), entered = items.some(s => s.costs.some(c => (c.months[month] || {}).actual));
        const actualTo = entered ? month : addDays(month + '-01', -1).slice(0, 7);
        return monthsBetween(minOf(marks), maxOf(marks)).map(m => ({
            month: m,
            plan: sum(items, ({ project, costs }) => sum(costs, c => plannedTo(c, project, monthEnd(m)))),
            actual: m > actualTo ? null : sum(items, ({ costs }) => sum(costs, c => sum(Object.keys(c.months).filter(k => k <= m), k => c.months[k].actual)))
        }));
    }

    /* ---------- Risk and issue status ---------- */
    function riskStatus(risks, today) {
        const open = risks.filter(riskOpen);
        if (!risks.length) return Object.assign({ open }, noData('Risk register is awaiting its first entry'));
        const v = verdict();
        open.forEach(r => {
            if (level(r.current) === 'Extreme') v.flag('Red', 'Extreme risk: ' + r.title);
            else if (level(r.current) === 'High' && score(r.current) > score(r.target)) v.flag('Amber', 'High risk above target: ' + r.title);
            const late = overdueActions(r, today).length;
            if (late) v.flag('Amber', plural(late, 'overdue remediation action') + ': ' + r.title);
        });
        return Object.assign({ open }, v.done());
    }

    function issueStatus(issues, today) {
        const open = issues.filter(issueOpen);
        const v = verdict();
        open.forEach(i => {
            const late = i.due && i.due < today ? ', overdue by ' + plural(days(i.due, today), 'day') : '';
            if (i.priority === 'Critical') v.flag('Red', 'Critical issue' + late + ': ' + i.title);
            else if (i.priority === 'High' || late) v.flag('Amber', i.priority + ' issue' + late + ': ' + i.title);
        });
        return Object.assign({ open }, v.done());
    }

    /* ---------- Project roll up ---------- */
    function parentOf(state, project) {
        const program = state.programs.find(p => p.id === project.parentId) || null;
        const portfolio = state.portfolios.find(p => p.id === (program ? program.portfolioId : project.parentId)) || null;
        return { program, portfolio };
    }

    function summarise(state, project, today) {
        const mine = coll => state[coll].filter(r => r.projectId === project.id);
        const tasks = mine('tasks'), costs = mine('costs'), risks = mine('risks'), issues = mine('issues');
        const reports = mine('reports').sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
        const cost = finance(project, costs, percentComplete(tasks), tasks.length > 0, today, state.settings);
        const sched = schedule(project, tasks, today, cost.spi, state.settings);
        const risk = riskStatus(risks, today), issue = issueStatus(issues, today);
        /* An empty issue log counts as Green only once another area holds data. */
        const others = worst([sched.rag, cost.rag, risk.rag]);
        const calculated = others === 'Grey' && !issues.length ? 'Grey' : worst([others, issue.rag]);
        const latest = reports[0] || null;
        const overridden = !!latest && latest.overall !== 'Use calculated';
        const reportAge = latest ? days(latest.date, today) : null;
        const out = Object.assign({
            project, tasks, costs, risks, issues, reports, latest, calculated, overridden, sched, cost, risk, issue, reportAge,
            live: project.status === 'Active' || project.status === 'On hold',
            overall: overridden ? latest.overall : calculated,
            reportStale: project.status === 'Active' && (reportAge === null || reportAge > state.settings.reportDays)
        }, parentOf(state, project));
        out.checks = goodPractice(out, today);
        return out;
    }

    /* Program and portfolio status: Red when a third of projects are Red,
       Amber when any is Red or a third are Amber. Projects awaiting data are left out. */
    function rollupRag(rags) {
        const graded = rags.filter(r => r !== 'Grey');
        if (!graded.length) return 'Grey';
        const share = c => graded.filter(r => r === c).length / graded.length;
        if (share('Red') >= 1 / 3) return 'Red';
        return share('Red') > 0 || share('Amber') >= 1 / 3 ? 'Amber' : 'Green';
    }

    function rollup(list) {
        const live = list.filter(s => s.live);
        const budget = sum(list, s => s.cost.budget), eac = sum(list, s => s.cost.eac);
        const count = {};
        Object.keys(RANK).forEach(c => { count[c] = live.filter(s => s.overall === c).length; });
        const openRisks = live.flatMap(s => s.risk.open), openIssues = live.flatMap(s => s.issue.open);
        return {
            projects: list.length, live: live.length, count, rag: rollupRag(live.map(s => s.overall)),
            budget, eac, actual: sum(list, s => s.cost.actual), variance: budget - eac,
            contingency: sum(list, s => s.project.contingency),
            openRisks, severeRisks: openRisks.filter(r => ['High', 'Extreme'].includes(level(r.current))),
            openIssues, severeIssues: openIssues.filter(i => ['Critical', 'High'].includes(i.priority))
        };
    }

    /* ---------- Good practice checks ---------- */
    function goodPractice(s, today) {
        const p = s.project, open = s.risk.open, issues = s.issue.open, hasRisks = s.risks.length > 0;
        const every = (arr, fn) => arr.length > 0 && arr.every(fn);
        const above = open.filter(r => score(r.current) > score(r.target));
        const c = (area, label, ok) => ({ area, label, ok: !!ok });
        return [
            c('definition', 'Sponsor and project manager are named', p.sponsor && p.manager),
            c('definition', 'Business justification and strategic alignment are recorded', p.justification && p.alignment),
            c('definition', 'Benefits and success criteria are recorded', p.benefits && p.success),
            c('definition', 'Scope boundaries are stated, both in and out', p.scopeIn && p.scopeOut),
            c('schedule', 'Approved start and finish dates are set', p.baselineStart && p.baselineEnd),
            c('schedule', 'Every schedule item has an owner and a baseline', every(s.tasks, t => t.owner && t.baselineEnd)),
            c('schedule', 'At least one milestone or gate marks progress', s.tasks.some(t => t.type !== 'Task')),
            c('schedule', 'All forecast dates are current', s.tasks.length && !s.sched.overdue.length),
            c('schedule', 'Dependent items start after their predecessors finish', s.tasks.length && !s.sched.conflicts.length),
            c('finance', 'Budget is approved and contingency is set', p.budget > 0 && p.contingency > 0),
            c('finance', 'Every cost line has monthly phasing and a basis of estimate', every(s.costs, l => isPhased(l) && l.basis)),
            c('finance', 'Estimates reconcile to the approved budget within 5%', s.costs.length && p.budget && Math.abs(s.cost.bac - p.budget) / p.budget <= 0.05),
            c('risk', 'Every open risk has an owner and an upcoming review date', hasRisks && open.every(r => r.owner && r.nextReview && r.nextReview >= today)),
            c('risk', 'Every open risk has controls recorded and tested', hasRisks && open.every(r => r.controls.length && r.controls.every(k => k.name && k.effectiveness !== 'To be tested'))),
            c('risk', 'Every risk above target has an owned, dated action', hasRisks && above.every(r => r.actions.some(a => a.action && a.owner && a.due && a.status !== 'Done'))),
            c('risk', 'Remediation actions are on time', hasRisks && open.every(r => !overdueActions(r, today).length)),
            c('issue', 'Every open issue has an owner and a resolve by date', issues.every(i => i.owner && i.due)),
            c('issue', 'Open issues are within their resolve by date', issues.every(i => !i.due || i.due >= today)),
            c('reporting', 'A current status report is on file', s.latest && !s.reportStale)
        ];
    }

    return { days, addDays, sum, plural, score, level, levelOf, riskOpen, issueOpen, overdueActions, worst, monthsBetween, monthEnd,
        taskStatus, percentComplete, lineActual, lineEtc, spendCurve, summarise, rollup, rollupRag };
});
