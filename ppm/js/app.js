/* Views, routing and actions. */
(function () {
    'use strict';
    const M = window.PPMModel, C = window.PPMCalc, U = window.PPMUI, F = window.PPMForms, GUIDE = window.PPMGuide, html = U.html;
    let storage;
    try { storage = window.localStorage; } catch (e) { storage = { getItem() { throw e; }, setItem() { throw e; } }; }
    const store = window.PPMStore.create(storage);
    const main = document.getElementById('main');
    const filter = { portfolio: '', program: '', status: 'live' };
    const registerFilter = { open: true };

    /* ---------- Data for the current view ---------- */
    const now = () => U.today();
    const everyone = () => store.state().projects.map(p => C.summarise(store.state(), p, now()));
    function inView() {
        return everyone().filter(s =>
            (!filter.portfolio || (s.portfolio && s.portfolio.id === filter.portfolio)) &&
            (!filter.program || (s.program && s.program.id === filter.program)) &&
            (filter.status === 'all' || (filter.status === 'live' ? s.live : s.project.status === filter.status)));
    }
    const projectLink = (s, tab) => html`<a href="#/project/${s.project.id}${tab ? '/' + tab : ''}">${s.project.name}</a>`;
    const editLink = (type, r, text) => html`<button class="link" data-act="edit" data-type="${type}" data-id="${r.id}">${text}</button>`;
    const newBtn = (type, label, projectId, primary) => html`<button class="btn ${primary === false ? '' : 'btn-primary'}" data-act="new" data-type="${type}" data-project="${projectId || ''}">${label}</button>`;
    const flat = (list, k) => list.flatMap(s => s[k].map(r => ({ r, s })));

    /* ---------- Shared sections ---------- */
    function head(title, hint, actions) {
        return html`<div class="page-head"><div><h1>${title}</h1>${hint && html`<p class="hint">${hint}</p>`}</div><div class="actions">${actions}</div></div>`;
    }
    function filterBar() {
        const st = store.state(), opt = (v, t, cur) => html`<option value="${v}" ${v === cur ? html`selected` : ''}>${t}</option>`;
        const programs = st.programs.filter(p => !filter.portfolio || p.portfolioId === filter.portfolio);
        return html`<div class="filters">
            <label>Portfolio <select data-filter="portfolio">${opt('', 'All portfolios', filter.portfolio)}${st.portfolios.map(p => opt(p.id, p.name, filter.portfolio))}</select></label>
            <label>Program <select data-filter="program">${opt('', 'All programs', filter.program)}${programs.map(p => opt(p.id, p.name, filter.program))}</select></label>
            <label>Status <select data-filter="status">${[['live', 'Active and on hold'], ['all', 'All projects'], ['Active', 'Active'], ['On hold', 'On hold'], ['Complete', 'Complete'], ['Cancelled', 'Cancelled']].map(([v, t]) => opt(v, t, filter.status))}</select></label></div>`;
    }
    function good(id) {
        const g = GUIDE.find(x => x.id === id);
        return html`<details class="good"><summary>What good looks like: ${g.title.toLowerCase()}</summary><ul>${g.good.map(t => html`<li>${t}</li>`)}</ul><p><a href="#/guide/${id}">Read the full guide</a></p></details>`;
    }
    const noProjects = () => U.empty('No projects match this view yet. Adjust the filters or add a project.', newBtn('project', 'New project'));

    function welcome() {
        return html`<section class="panel welcome"><h1>Welcome to Project and Portfolio Manager</h1>
            <p>Record projects, risks, issues, schedules and costs, and see them roll up into one portfolio dashboard.</p>
            <ol><li>Create a portfolio, then add programs to it.</li><li>Add projects under a program, or directly under a portfolio.</li><li>Build out each project’s schedule, costs, risks and issues. The dashboard updates as you go.</li></ol>
            <div class="actions left">${newBtn('portfolio', 'Create a portfolio')}<button class="btn" data-act="sample">Explore with sample data</button><a class="btn" href="#/guide">See what good looks like</a></div>
            <p class="hint">Your data stays in this browser on this device. Use Export to back it up or share it.</p></section>`;
    }

    /* ---------- Registers and tables, shared by project and portfolio screens ---------- */
    const projectCol = tab => ({ h: 'Project', v: x => projectLink(x.s, tab) });

    function riskTable(items, withProject) {
        if (!items.length) return U.empty('No risks to show in this view.');
        items = items.slice().sort((a, b) => C.score(b.r.current) - C.score(a.r.current) || C.score(b.r.inherent) - C.score(a.r.inherent));
        return U.table([
            { h: 'ID', v: x => x.r.id },
            { h: 'Risk', v: x => html`${editLink('risk', x.r, x.r.title)}<div class="sub">There is a risk that ${x.r.event}${x.r.cause && ', caused by ' + x.r.cause}${x.r.consequence && ', resulting in ' + x.r.consequence}.</div>` },
            ...(withProject ? [projectCol('risks')] : []),
            { h: 'Owner', v: x => x.r.owner || '–' },
            { h: 'Inherent', v: x => U.rating(x.r.inherent) }, { h: 'Current', v: x => U.rating(x.r.current) }, { h: 'Target', v: x => U.rating(x.r.target) },
            { h: 'Controls', v: x => x.r.controls.length ? html`<span tabindex="0" data-tip="${x.r.controls.map(c => c.name + ' (' + c.type + ', ' + c.effectiveness.toLowerCase() + ')').join('\n')}">${x.r.controls.filter(c => c.effectiveness === 'Effective').length} of ${x.r.controls.length} effective</span>` : U.pill('None recorded', 'warn') },
            { h: 'Remediation', v: x => {
                const open = x.r.actions.filter(a => a.status !== 'Done'), late = C.overdueActions(x.r, now()).length, next = open.map(a => a.due).filter(Boolean).sort()[0];
                if (!x.r.actions.length) return C.riskOpen(x.r) && C.score(x.r.current) > C.score(x.r.target) ? U.pill('Action needed', 'warn') : x.r.strategy;
                return html`<span tabindex="0" data-tip="${x.r.plan ? x.r.plan + '\n' : ''}${x.r.actions.map(a => a.action + ' (' + a.status + ', ' + (a.owner || 'owner to be named') + ', ' + U.date(a.due) + ')').join('\n')}">${x.r.strategy}: ${open.length} open${next && ', next ' + U.date(next)}</span> ${late > 0 && U.pill(late + ' overdue', 'bad')}`;
            } },
            { h: 'Status', v: x => html`${x.r.status}${C.riskOpen(x.r) && html`<div><button class="link sub" data-act="to-issue" data-id="${x.r.id}">Raise as issue</button></div>`}` }
        ], items);
    }

    function issueTable(items, withProject) {
        if (!items.length) return U.empty('No issues to show in this view.');
        const rank = { Critical: 0, High: 1, Medium: 2, Low: 3 };
        items = items.slice().sort((a, b) => C.issueOpen(b.r) - C.issueOpen(a.r) || rank[a.r.priority] - rank[b.r.priority] || (a.r.due || '9').localeCompare(b.r.due || '9'));
        return U.table([
            { h: 'ID', v: x => x.r.id },
            { h: 'Issue', v: x => html`${editLink('issue', x.r, x.r.title)}<div class="sub">${x.r.impact || x.r.description}</div>` },
            ...(withProject ? [projectCol('issues')] : []),
            { h: 'Priority', v: x => U.priority(x.r.priority) },
            { h: 'Owner', v: x => x.r.owner || '–' },
            { h: 'Status', v: x => html`${x.r.status}${x.r.escalatedTo && html`<div class="sub">To ${x.r.escalatedTo}</div>`}` },
            { h: 'Age', num: 1, v: x => x.r.raised && C.issueOpen(x.r) ? C.plural(Math.max(0, C.days(x.r.raised, now())), 'day') : '–' },
            { h: 'Resolve by', v: x => html`${U.date(x.r.due)} ${x.r.due && x.r.due < now() && C.issueOpen(x.r) && U.pill('Overdue', 'bad')}` },
            { h: 'Source risk', v: x => x.r.riskId || '–' }
        ], items);
    }

    const STATUS_TONE = { Complete: 'ok', Overdue: 'bad', 'Late start': 'warn', 'In progress': 'info', Planned: 'plain' };
    function taskTable(s) {
        const byDate = s.tasks.slice().sort((a, b) => (a.start || a.end).localeCompare(b.start || b.end));
        return U.table([
            { h: 'ID', v: t => t.id },
            { h: 'Item', v: t => html`${editLink('task', t, t.name)}${t.critical === 'Yes' && html` ${U.pill('Critical path', 'info')}`}${s.sched.conflicts.includes(t) && html` ${U.pill('Starts before predecessor ends', 'warn')}`}` },
            { h: 'Type', v: t => t.type }, { h: 'Owner', v: t => t.owner || '–' },
            { h: 'Baseline', v: t => html`${t.baselineStart && U.date(t.baselineStart) + ' to '}${U.date(t.baselineEnd)}` },
            { h: 'Forecast', v: t => html`${t.start && U.date(t.start) + ' to '}${U.date(t.end)}` },
            { h: 'Movement', v: t => t.baselineEnd && t.end ? U.slipText(C.days(t.baselineEnd, t.end)) : '–' },
            { h: 'Complete', num: 1, v: t => Math.round(t.percent) + '%' },
            { h: 'Status', v: t => { const st = C.taskStatus(t, now()); return U.pill(st, STATUS_TONE[st]); } }
        ], byDate);
    }

    function costTable(s) {
        const line = c => { const a = C.lineActual(c), e = C.lineEtc(c); return { a, e, f: a + e, v: c.estimate - a - e }; };
        const total = k => C.sum(s.costs, c => line(c)[k]);
        const v = n => html`<span class="${n < -0.5 ? 'tone-bad' : ''}">${U.money(n)}</span>`;
        return U.table([
            { h: 'ID', v: c => c.id },
            { h: 'Cost line', v: c => html`${editLink('cost', c, c.name)}<div class="sub">${c.category}${c.basis && '. Basis: ' + c.basis}</div>` },
            { h: 'Treatment', v: c => c.treatment }, { h: 'Confidence', v: c => c.confidence },
            { h: 'Estimate', num: 1, v: c => U.money(c.estimate) }, { h: 'Actual', num: 1, v: c => U.money(line(c).a) },
            { h: 'To complete', num: 1, v: c => U.money(line(c).e) }, { h: 'Forecast', num: 1, v: c => U.money(line(c).f) }, { h: 'Variance', num: 1, v: c => v(line(c).v) }
        ], s.costs, ['', 'Total', '', '', U.money(s.cost.bac), U.money(s.cost.actual), U.money(s.cost.etc), U.money(total('f')), v(total('v'))]);
    }

    const projectRow = s => ({ name: s.project.name, href: '#/project/' + s.project.id + '/schedule', b0: s.sched.baselineStart, b1: s.sched.baselineEnd, f0: s.sched.forecastStart, f1: s.sched.forecastEnd, percent: s.sched.percent,
        tip: s.project.name + '\nBaseline finish ' + U.date(s.sched.baselineEnd) + '\nForecast finish ' + U.date(s.sched.forecastEnd) + '\n' + Math.round(s.sched.percent) + '% complete' });
    const byStart = list => list.slice().sort((a, b) => (a.sched.forecastStart || '9').localeCompare(b.sched.forecastStart || '9'));

    function milestones(list, horizon) {
        const until = C.addDays(now(), horizon);
        return flat(list, 'tasks').filter(x => x.r.type !== 'Task' && x.r.percent < 100 && x.r.end <= until).sort((a, b) => a.r.end.localeCompare(b.r.end));
    }
    const milestoneTable = items => items.length ? U.table([
        { h: 'Due', v: x => U.date(x.r.end) }, { h: 'Milestone', v: x => editLink('task', x.r, x.r.name) }, projectCol('schedule'),
        { h: 'Status', v: x => { const st = C.taskStatus(x.r, now()); return U.pill(st, STATUS_TONE[st]); } }
    ], items) : U.empty('No milestones or gates are due in this period.');

    const rollupStatus = r => U.rag(r.rag, ['Red', 'Amber', 'Green', 'Grey'].filter(c => r.count[c]).map(c => r.count[c] + ' ' + U.ragWord(c)).join('\n'));
    const counts = r => html`<span class="counts">${['Red', 'Amber', 'Green', 'Grey'].map(c => html`<span class="rag-text-${c}" data-tip="${C.plural(r.count[c], 'project')}: ${U.ragWord(c)}">${U.shape(c)} ${r.count[c]}</span>`)}</span>`;

    /* ---------- Dashboard ---------- */
    function dashboard() {
        if (store.isEmpty()) return welcome();
        const list = inView(), r = C.rollup(list), soon = milestones(list, 30);
        const order = { Red: 0, Amber: 1, Grey: 2, Green: 3 };
        const ranked = list.slice().sort((a, b) => order[a.overall] - order[b.overall] || order[a.calculated] - order[b.calculated]);
        const attention = ranked.filter(s => s.live).flatMap(s =>
            [['schedule', s.sched], ['finance', s.cost], ['risks', s.risk], ['issues', s.issue]].flatMap(([tab, a]) => a.reasons.filter(x => x.rag !== 'Grey').map(x => ({ s, tab, rag: x.rag, why: x.why })))
                .concat(s.reportStale ? [{ s, tab: 'reports', rag: 'Amber', why: s.latest ? 'Status report is ' + s.reportAge + ' days old' : 'First status report is due' }] : []))
            .sort((a, b) => order[a.rag] - order[b.rag]);
        const decisions = list.filter(s => s.live && s.latest && s.latest.decisions && !s.reportStale);
        const funding = C.sum(store.state().portfolios.filter(p => !filter.portfolio || p.id === filter.portfolio), p => p.funding);
        return html`${head('Portfolio dashboard', 'Status as at ' + U.date(now()) + '. Hover over any status to see the reasons behind it.', html`<button class="btn" data-act="print">Print</button>${newBtn('project', 'New project')}`)}
            ${filterBar()}
            ${!list.length ? noProjects() : html`
            <div class="tiles">
                ${U.tile('Overall status', U.rag(r.rag), counts(r))}
                ${U.tile('Live projects', r.live, r.projects === r.live ? 'Active and on hold' : C.plural(r.projects, 'project') + ' in view')}
                ${U.tile('Approved budget', U.short(r.budget), !filter.program && funding ? 'Funding envelope ' + U.short(funding) : 'Contingency ' + U.short(r.contingency))}
                ${U.tile('Forecast at completion', U.short(r.eac), r.variance < -0.5 ? U.short(-r.variance) + ' over budget' : U.short(r.variance) + ' under budget', r.variance < -0.5 ? 'bad' : '')}
                ${U.tile('Actual to date', U.short(r.actual), r.budget ? Math.round(r.actual / r.budget * 100) + '% of budget' : '')}
                ${U.tile('High and extreme risks', r.severeRisks.length, 'Of ' + r.openRisks.length + ' open')}
                ${U.tile('High and critical issues', r.severeIssues.length, 'Of ' + r.openIssues.length + ' open')}
                ${U.tile('Milestones in 30 days', soon.filter(x => x.r.end >= now()).length, soon.filter(x => x.r.end < now()).length + ' overdue')}
            </div>
            ${U.panel('Project health', U.table([
                { h: 'Project', v: s => html`${projectLink(s)}<div class="sub">${s.project.id} · ${s.program ? s.program.name : s.portfolio && s.portfolio.name}</div>` },
                { h: 'Stage', v: s => html`${s.project.stage}${s.project.status !== 'Active' && html`<div class="sub">${s.project.status}</div>`}` },
                { h: 'Overall', v: s => html`${U.rag(s.overall, s.overridden ? 'Reported by the project manager: ' + s.latest.reason : 'Calculated from the four areas')}${s.overridden && s.overall !== s.calculated && html`<div class="sub">Calculated: ${U.ragWord(s.calculated)}</div>`}` },
                { h: 'Schedule', v: s => U.ragArea(s.sched) }, { h: 'Cost', v: s => U.ragArea(s.cost) }, { h: 'Risk', v: s => U.ragArea(s.risk) }, { h: 'Issues', v: s => U.ragArea(s.issue) },
                { h: 'Complete', num: 1, v: s => Math.round(s.sched.percent) + '%' },
                { h: 'Finish', v: s => html`${U.date(s.sched.forecastEnd)}<div class="sub">${U.slipText(s.sched.slip)}</div>` },
                { h: 'Cost variance', num: 1, v: s => html`<span class="${s.cost.variance < -0.5 ? 'tone-bad' : ''}">${U.short(s.cost.variance)}</span>` },
                { h: 'Good practice', num: 1, v: s => html`${s.checks.filter(c => c.ok).length}/${s.checks.length}` }
            ], ranked), 'Most serious first. Cost variance is budget less forecast.')}
            <div class="grid-2">
                ${U.panel('Needs attention', attention.length ? html`<ul class="attention">${attention.slice(0, 7).map(a => html`<li>${U.rag(a.rag)}<div>${a.why}<div class="sub">${projectLink(a.s, a.tab)}</div></div></li>`)}</ul>${attention.length > 7 && html`<p class="hint">Showing the first 7 of ${attention.length}. Open a project to see the rest.</p>`}` : U.empty('Every live project is within tolerance.'))}
                ${U.panel('Decisions and support requested', decisions.length ? html`<ul class="attention">${decisions.map(s => html`<li>${U.rag(s.overall)}<div>${s.latest.decisions}<div class="sub">${projectLink(s, 'reports')}, ${U.date(s.latest.date)}</div></div></li>`)}</ul>` : U.empty('Requests from current status reports appear here.'))}
                ${U.panel('Cumulative spend', U.spendChart(C.spendCurve(list, now())), 'Baseline estimate against actual cost, all projects in view.')}
                ${U.panel('Budget and forecast by project', U.budgetChart(list), 'A bar that passes the budget marker is forecast to overspend.')}
                ${U.panel('Open risks by current rating', U.matrix(r.openRisks, 'current'), 'The number in each cell is the count of open risks.')}
                ${U.panel('Milestones and gates, next 60 days', milestoneTable(milestones(list, 60)))}
            </div>
            ${U.panel('Project timeline', U.timeline(byStart(list).map(projectRow), now()))}
            ${U.panel('Roll up by portfolio and program', structureTable(list), 'Figures cover the projects in view.')}`}`;
    }

    /* Portfolio then program rows, each rolled up from the summaries given. */
    function structureTable(list) {
        const st = store.state(), rows = [];
        st.portfolios.forEach(pf => {
            const mine = list.filter(s => s.portfolio && s.portfolio.id === pf.id);
            if (!mine.length) return;
            rows.push({ name: pf.name, type: 'portfolio', rec: pf, r: C.rollup(mine) });
            st.programs.filter(p => p.portfolioId === pf.id).forEach(pg => {
                const sub = mine.filter(s => s.program && s.program.id === pg.id);
                if (sub.length) rows.push({ name: pg.name, type: 'program', rec: pg, r: C.rollup(sub) });
            });
            const direct = mine.filter(s => !s.program);
            if (direct.length) rows.push({ name: 'Standalone projects', type: 'direct', r: C.rollup(direct) });
        });
        return U.table([
            { h: 'Portfolio or program', v: x => html`<span class="${x.type === 'portfolio' ? 'strong' : 'indent'}">${x.name}</span>` },
            { h: 'Status', v: x => rollupStatus(x.r) }, { h: 'Projects', v: x => counts(x.r) },
            { h: 'Budget', num: 1, v: x => U.short(x.r.budget) }, { h: 'Actual', num: 1, v: x => U.short(x.r.actual) }, { h: 'Forecast', num: 1, v: x => U.short(x.r.eac) },
            { h: 'Variance', num: 1, v: x => html`<span class="${x.r.variance < -0.5 ? 'tone-bad' : ''}">${U.short(x.r.variance)}</span>` },
            { h: 'High+ risks', num: 1, v: x => x.r.severeRisks.length }, { h: 'High+ issues', num: 1, v: x => x.r.severeIssues.length }
        ], rows);
    }

    /* ---------- Portfolios and programs ---------- */
    function structure() {
        const st = store.state(), all = everyone();
        const projects = list => list.length ? html`<ul class="tree">${list.map(s => html`<li>${U.rag(s.overall)} ${projectLink(s)} <span class="sub">${s.project.id} · ${s.project.stage} · ${s.project.status}</span></li>`)}</ul>` : html`<p class="hint">Ready for its first project.</p>`;
        return html`${head('Portfolios and programs', 'Portfolios hold programs, and programs hold projects. Status and cost roll up through each level.', html`${newBtn('program', 'New program', '', false)}${newBtn('portfolio', 'New portfolio')}`)}
            ${good('portfolio')}
            ${!st.portfolios.length && U.empty('Create a portfolio to start the hierarchy.', newBtn('portfolio', 'New portfolio'))}
            ${st.portfolios.map(pf => {
                const mine = all.filter(s => s.portfolio && s.portfolio.id === pf.id), r = C.rollup(mine), direct = mine.filter(s => !s.program);
                return html`<section class="panel"><div class="panel-head"><div><h2>${pf.name} <span class="sub">${pf.id}</span></h2><p class="hint">${pf.description}</p></div><div class="actions">${rollupStatus(r)}<button class="btn btn-sm" data-act="edit" data-type="portfolio" data-id="${pf.id}">Edit</button></div></div>
                    <dl class="facts"><div><dt>Owner</dt><dd>${pf.owner || '–'}</dd></div><div><dt>Funding envelope</dt><dd>${U.money(pf.funding)}</dd></div><div><dt>Committed budgets</dt><dd>${U.money(r.budget)}</dd></div><div><dt>${pf.funding - r.budget < 0 ? 'Over committed by' : 'Uncommitted'}</dt><dd>${U.money(Math.abs(pf.funding - r.budget))}</dd></div><div class="wide"><dt>Strategic objectives</dt><dd>${pf.objectives || '–'}</dd></div></dl>
                    ${st.programs.filter(p => p.portfolioId === pf.id).map(pg => {
                        const sub = mine.filter(s => s.program && s.program.id === pg.id);
                        return html`<div class="program"><div class="panel-head"><div><h3>${pg.name} <span class="sub">${pg.id}</span></h3><p class="hint">${pg.manager && 'Program manager: ' + pg.manager + '. '}${pg.outcomes}</p></div><div class="actions">${rollupStatus(C.rollup(sub))}<button class="btn btn-sm" data-act="edit" data-type="program" data-id="${pg.id}">Edit</button></div></div>${projects(sub)}</div>`;
                    })}
                    ${direct.length > 0 && html`<div class="program"><h3>Standalone projects</h3>${projects(direct)}</div>`}</section>`;
            })}`;
    }

    /* ---------- Cross project screens ---------- */
    function projects() {
        const list = inView();
        return html`${head('Projects', 'Every project with its place in the hierarchy.', newBtn('project', 'New project'))}${filterBar()}
            ${list.length ? html`<section class="panel">${U.table([
                { h: 'ID', v: s => s.project.id }, { h: 'Project', v: s => html`${projectLink(s)}<div class="sub">${s.project.description}</div>` },
                { h: 'Portfolio', v: s => s.portfolio ? s.portfolio.name : '–' }, { h: 'Program', v: s => s.program ? s.program.name : 'Standalone' },
                { h: 'Manager', v: s => s.project.manager || '–' }, { h: 'Priority', v: s => U.priority(s.project.priority) }, { h: 'Stage', v: s => s.project.stage }, { h: 'Status', v: s => s.project.status },
                { h: 'Overall', v: s => U.rag(s.overall) }, { h: 'Budget', num: 1, v: s => U.money(s.cost.budget) }
            ], list)}</section>` : noProjects()}`;
    }

    function scheduleView() {
        const list = inView();
        return html`${head('Schedule', 'Forecast against baseline for every project in view.')}${filterBar()}${good('schedule')}
            ${list.length ? html`${U.panel('Project timeline', U.timeline(byStart(list).map(projectRow), now()))}${U.panel('Milestones and gates, next 90 days', milestoneTable(milestones(list, 90)), 'Includes overdue items.')}` : noProjects()}`;
    }

    function financeView() {
        const list = inView(), r = C.rollup(list), split = {};
        flat(list, 'costs').forEach(({ r: c }) => { const k = split[c.category] = split[c.category] || { name: c.category, est: 0, act: 0, fc: 0 }; const a = C.lineActual(c); k.est += c.estimate; k.act += a; k.fc += a + C.lineEtc(c); });
        const capex = C.sum(flat(list, 'costs').filter(x => x.r.treatment === 'Capex'), x => x.r.estimate), est = C.sum(list, s => s.cost.bac);
        return html`${head('Finance', 'Budget, actuals and forecast for every project in view.')}${filterBar()}${good('finance')}
            ${!list.length ? noProjects() : html`<div class="tiles">
                ${U.tile('Approved budget', U.short(r.budget), 'Excludes contingency')}${U.tile('Actual to date', U.short(r.actual), '')}${U.tile('Forecast at completion', U.short(r.eac), '')}
                ${U.tile('Variance', U.short(r.variance), r.variance < -0.5 ? 'Forecast overspend' : 'Within budget', r.variance < -0.5 ? 'bad' : '')}${U.tile('Contingency held', U.short(r.contingency), r.variance < -0.5 && r.contingency ? Math.round(-r.variance / r.contingency * 100) + '% needed to cover the overspend' : '')}${U.tile('Capital share', est ? Math.round(capex / est * 100) + '%' : '–', 'Of total estimates')}</div>
            <div class="grid-2">${U.panel('Cumulative spend', U.spendChart(C.spendCurve(list, now())))}${U.panel('Budget and forecast by project', U.budgetChart(list))}</div>
            ${U.panel('Financial position by project', U.table([
                { h: 'Project', v: s => projectLink(s, 'finance') }, { h: 'Status', v: s => U.ragArea(s.cost) }, { h: 'Budget', num: 1, v: s => U.money(s.cost.budget) }, { h: 'Actual', num: 1, v: s => U.money(s.cost.actual) }, { h: 'To complete', num: 1, v: s => U.money(s.cost.eac - s.cost.actual) },
                { h: 'Forecast', num: 1, v: s => U.money(s.cost.eac) }, { h: 'Variance', num: 1, v: s => html`<span class="${s.cost.variance < -0.5 ? 'tone-bad' : ''}">${U.money(s.cost.variance)}</span>` }, { h: 'CPI', num: 1, v: s => U.index(s.cost.cpi) }, { h: 'SPI', num: 1, v: s => U.index(s.cost.spi) }
            ], list, ['Total', '', U.money(r.budget), U.money(r.actual), U.money(r.eac - r.actual), U.money(r.eac), U.money(r.variance), '', '']), 'CPI and SPI above 1.00 are favourable.')}
            ${Object.keys(split).length > 0 && U.panel('Cost by category', U.table([{ h: 'Category', v: k => k.name }, { h: 'Estimate', num: 1, v: k => U.money(k.est) }, { h: 'Actual', num: 1, v: k => U.money(k.act) }, { h: 'Forecast', num: 1, v: k => U.money(k.fc) }], Object.values(split).sort((a, b) => b.est - a.est)))}`}`;
    }

    const openToggle = () => html`<label class="toggle"><input type="checkbox" data-register-open ${registerFilter.open ? html`checked` : ''}> Open items only</label>`;
    const matrices = open => html`<div class="grid-3">${U.panel('Inherent', U.matrix(open, 'inherent'), 'Before controls')}${U.panel('Current', U.matrix(open, 'current'), 'With controls today')}${U.panel('Target', U.matrix(open, 'target'), 'Acceptable level')}</div>`;

    function risksView() {
        const list = inView(), items = flat(list, 'risks'), open = items.filter(x => C.riskOpen(x.r));
        return html`${head('Risk register', 'Highest current rating first, across every project in view.', newBtn('risk', 'New risk'))}${filterBar()}${good('risk')}
            ${matrices(open.map(x => x.r))}${U.panel('Register', riskTable(registerFilter.open ? open : items, true), '', openToggle())}`;
    }
    function issuesView() {
        const items = flat(inView(), 'issues');
        return html`${head('Issue register', 'Highest priority first, across every project in view.', newBtn('issue', 'New issue'))}${filterBar()}${good('issue')}
            ${U.panel('Register', issueTable(registerFilter.open ? items.filter(x => C.issueOpen(x.r)) : items, true), '', openToggle())}`;
    }

    /* ---------- Project workspace ---------- */
    const TABS = [['overview', 'Overview'], ['schedule', 'Schedule'], ['finance', 'Finance'], ['risks', 'Risks'], ['issues', 'Issues'], ['reports', 'Status reports']];

    function project(id, tab) {
        const rec = store.get('project', id);
        if (!rec) return U.empty('This project has been removed or its link has changed.', html`<a class="btn" href="#/projects">See all projects</a>`);
        tab = TABS.some(t => t[0] === tab) ? tab : 'overview';
        const s = C.summarise(store.state(), rec, now());
        return html`<p class="crumbs"><a href="#/structure">${s.portfolio.name}</a> › ${s.program ? s.program.name : 'Standalone'} › ${id}</p>
            ${head(rec.name, rec.description, html`<button class="btn" data-act="print">Print</button><button class="btn" data-act="edit" data-type="project" data-id="${id}">Edit project</button>`)}
            <div class="status-strip"><div><span>Overall</span>${U.rag(s.overall, s.overridden ? s.latest.reason : 'Calculated from the four areas')}${s.overridden && s.overall !== s.calculated && html`<span class="sub">Calculated: ${U.ragWord(s.calculated)}</span>`}</div>
                ${[['Schedule', s.sched], ['Cost', s.cost], ['Risk', s.risk], ['Issues', s.issue]].map(([n, a]) => html`<div><span>${n}</span>${U.ragArea(a)}</div>`)}</div>
            <nav class="sub-tabs" aria-label="Project sections">${TABS.map(([k, t]) => html`<a href="#/project/${id}/${k}" ${k === tab ? html`aria-current="page"` : ''}>${t}</a>`)}</nav>
            ${projectTabs[tab](s)}`;
    }

    const fact = (label, v, wide) => html`<div class="${wide ? 'wide' : ''}"><dt>${label}</dt><dd>${v || v === 0 ? v : html`<span class="todo">To be completed</span>`}</dd></div>`;
    const projectTabs = {
        overview(s) {
            const p = s.project, met = s.checks.filter(c => c.ok).length, reasons = [s.sched, s.cost, s.risk, s.issue].flatMap(a => a.reasons).filter(x => x.rag !== 'Grey');
            const guideFor = a => GUIDE.find(g => g.area === a).id;
            return html`<div class="tiles">${U.tile('Percent complete', Math.round(s.sched.percent) + '%', 'Weighted by duration')}${U.tile('Forecast finish', U.date(s.sched.forecastEnd), U.slipText(s.sched.slip))}${U.tile('Forecast cost', U.short(s.cost.eac), 'Budget ' + U.short(s.cost.budget), s.cost.variance < -0.5 ? 'bad' : '')}${U.tile('Open risks', s.risk.open.length, s.risk.open.filter(r => C.score(r.current) > C.score(r.target)).length + ' above target')}${U.tile('Open issues', s.issue.open.length, '')}</div>
            <div class="grid-2">
                ${U.panel('Latest status', html`${s.latest ? html`<p>${s.latest.summary}</p><p class="hint">${s.latest.author && s.latest.author + ', '}${U.date(s.latest.date)}${s.reportStale && html` ${U.pill('Report due', 'warn')}`}</p>` : U.empty('Add a status report to tell the story behind the numbers.', newBtn('report', 'New status report', p.id))}
                    ${reasons.length > 0 && html`<h3>Drivers</h3><ul class="attention">${reasons.map(x => html`<li>${U.rag(x.rag)}<div>${x.why}</div></li>`)}</ul>`}`)}
                ${U.panel('Good practice check', html`<progress max="${s.checks.length}" value="${met}" aria-label="Checks met"></progress><ul class="checklist">${s.checks.slice().sort((a, b) => a.ok - b.ok).map(c => html`<li class="${c.ok ? 'ok' : ''}"><span aria-hidden="true">${c.ok ? '✓' : '○'}</span><span>${c.label}${c.ok ? html`<span class="sr"> (met)</span>` : html` <a href="#/guide/${guideFor(c.area)}">Guide</a>`}</span></li>`)}</ul>`, met + ' of ' + s.checks.length + ' checks met.')}
            </div>
            ${U.panel('Project details', html`<dl class="facts">${fact('Unique ID', p.id)}${fact('Portfolio', s.portfolio.name)}${fact('Program', s.program ? s.program.name : 'Standalone project')}${fact('Sponsor', p.sponsor)}${fact('Project manager', p.manager)}${fact('Stage', p.stage)}${fact('Status', p.status)}${fact('Priority', p.priority)}${fact('Investment type', p.category)}${fact('Approved start', p.baselineStart && U.date(p.baselineStart))}${fact('Approved finish', p.baselineEnd && U.date(p.baselineEnd))}${fact('Approved budget', p.budget ? U.money(p.budget) : '')}${fact('Contingency', p.contingency ? U.money(p.contingency) : '')}</dl>`)}
            ${U.panel('Business case and scope', html`<dl class="facts two">${fact('Business justification', p.justification, true)}${fact('Strategic alignment', p.alignment)}${fact('Options considered', p.options)}${fact('Expected benefits', p.benefits)}${fact('Success criteria', p.success)}${fact('In scope', p.scopeIn)}${fact('Out of scope', p.scopeOut)}${fact('Assumptions and constraints', p.assumptions, true)}</dl>`)}${good('definition')}`;
        },
        schedule(s) {
            const add = newBtn('task', 'New schedule item', s.project.id);
            const rows = s.tasks.slice().sort((a, b) => (a.start || a.end).localeCompare(b.start || b.end)).map(t => ({ name: t.name, id: t.id, b0: t.baselineStart, b1: t.baselineEnd, f0: t.start, f1: t.end, percent: t.percent, point: t.type !== 'Task', tip: t.name + '\nBaseline finish ' + U.date(t.baselineEnd) + '\nForecast finish ' + U.date(t.end) + '\n' + Math.round(t.percent) + '% complete' }));
            return html`<div class="tiles">${U.tile('Approved finish', U.date(s.sched.baselineEnd), '')}${U.tile('Forecast finish', U.date(s.sched.forecastEnd), U.slipText(s.sched.slip))}${U.tile('Percent complete', Math.round(s.sched.percent) + '%', 'Weighted by duration')}${U.tile('Overdue items', s.sched.overdue.length, '')}${U.tile('SPI', U.index(s.cost.spi), 'Above 1.00 is ahead')}</div>${good('schedule')}
                ${s.tasks.length ? html`${U.panel('Timeline', U.timeline(rows, now()), '', add)}${U.panel('Schedule items', taskTable(s))}` : U.empty('Add tasks, milestones and gates to build the schedule.', add)}`;
        },
        finance(s) {
            const add = newBtn('cost', 'New cost line', s.project.id), c = s.cost;
            return html`<div class="tiles">${U.tile('Approved budget', U.short(c.budget), 'Contingency ' + U.short(s.project.contingency))}${U.tile('Actual to date', U.short(c.actual), 'Planned by now ' + U.short(c.planned))}${U.tile('Forecast at completion', U.short(c.eac), '')}${U.tile('Variance', U.short(c.variance), c.variance < -0.5 ? 'Forecast overspend' : 'Within budget', c.variance < -0.5 ? 'bad' : '')}${U.tile('Earned value', c.earned === null ? '–' : U.short(c.earned), '')}${U.tile('CPI', U.index(c.cpi), 'Above 1.00 is favourable')}</div>${good('finance')}
                ${s.costs.length ? html`${U.panel('Cost lines', costTable(s), 'Variance here is each line’s estimate less its forecast.', add)}${U.panel('Cumulative spend', U.spendChart(C.spendCurve([s], now())))}` : U.empty('Add cost lines to track estimates, actuals and forecast.', add)}`;
        },
        risks(s) {
            const add = newBtn('risk', 'New risk', s.project.id), wrap = r => ({ r, s });
            return html`${good('risk')}${s.risks.length ? html`${matrices(s.risk.open)}${U.panel('Register', riskTable((registerFilter.open ? s.risk.open : s.risks).map(wrap)), '', html`${openToggle()}${add}`)}` : U.empty('Record the first risk to start the register.', add)}`;
        },
        issues(s) {
            const add = newBtn('issue', 'New issue', s.project.id), wrap = r => ({ r, s });
            return html`${good('issue')}${s.issues.length ? U.panel('Register', issueTable((registerFilter.open ? s.issue.open : s.issues).map(wrap)), '', html`${openToggle()}${add}`) : U.empty('Record issues here as they arise.', add)}`;
        },
        reports(s) {
            const add = newBtn('report', 'New status report', s.project.id);
            return html`${good('reporting')}<div class="actions left">${add}</div>${s.reports.length ? s.reports.map(r => U.panel(U.date(r.date), html`<dl class="facts two">${fact('Executive summary', r.summary, true)}${fact('Achieved this period', r.achievements)}${fact('Planned next period', r.next)}${fact('Decisions and support needed', r.decisions, true)}${r.reason && fact('Reason for override', r.reason, true)}</dl>`, (r.author ? r.author + '. ' : '') + (r.overall === 'Use calculated' ? 'Status calculated' : 'Status reported as ' + r.overall), html`<button class="btn btn-sm" data-act="edit" data-type="report" data-id="${r.id}">Edit</button>`)) : U.empty('The first status report will appear here.')}`;
        }
    };

    /* ---------- Guide ---------- */
    const FIELDS = { portfolio: ['portfolio', 'program'], definition: ['project'], risk: ['risk'], issue: ['issue'], schedule: ['task'], finance: ['cost'], reporting: ['report'] };
    function guide(id) {
        const g = GUIDE.find(x => x.id === id) || GUIDE[0], ul = a => html`<ul>${a.map(t => html`<li>${t}</li>`)}</ul>`;
        const score = store.state().projects.length && g.area ? everyone().filter(s => s.live).map(s => { const c = s.checks.filter(x => x.area === g.area); return { s, met: c.filter(x => x.ok).length, of: c.length, gaps: c.filter(x => !x.ok) }; }) : [];
        return html`${head('What good looks like', 'A practical standard for each capability, and how this tool applies it.')}
            <div class="guide"><nav class="guide-nav" aria-label="Guide topics">${GUIDE.map(x => html`<a href="#/guide/${x.id}" ${x === g ? html`aria-current="page"` : ''}>${x.title}</a>`)}</nav><div>
            <section class="panel"><h2>${g.title}</h2><p class="lead">${g.purpose}</p><h3>Good practice</h3>${ul(g.good)}<h3>Questions a portfolio manager asks</h3>${ul(g.questions)}<h3>How this tool applies it</h3>${ul(g.tool)}<h3>Rhythm</h3><p>${g.cadence}</p></section>
            ${g.id === 'risk' && U.panel('Worked example', html`<p><strong>There is a risk that</strong> opening balances differ from the old ledger at cutover, <strong>caused by</strong> inconsistent supplier records, <strong>resulting in</strong> a delayed go live.</p>${U.table([{ h: 'Rating', v: x => x[0] }, { h: 'Score', v: x => U.rating(x[1]) }, { h: 'Why', v: x => x[2] }], [['Inherent', { l: 5, i: 5 }, 'Fourteen years of records with few entry rules.'], ['Current', { l: 4, i: 4 }, 'A reconciliation report finds differences after each rehearsal.'], ['Target', { l: 2, i: 4 }, 'Cleansed records and three clean rehearsals before cutover.']])}`)}
            ${g.id === 'finance' && U.panel('Worked example', html`<p>A project has a budget of ${U.money(100000)}. It has spent ${U.money(60000)}, is 50% complete, and was planned to be 55% complete by now.</p>${U.table([{ h: 'Measure', v: x => x[0] }, { h: 'Calculation', v: x => x[1] }, { h: 'Result', v: x => x[2] }, { h: 'Meaning', v: x => x[3] }], [['Earned value', '50% × ' + U.money(100000), U.money(50000), 'The value of the work finished.'], ['CPI', U.money(50000) + ' ÷ ' + U.money(60000), '0.83', 'Each dollar spent has earned 83 cents of work.'], ['SPI', U.money(50000) + ' ÷ ' + U.money(55000), '0.91', 'Work is moving at 91% of the planned pace.'], ['Forecast', U.money(60000) + ' + ' + U.money(58000) + ' to complete', U.money(118000), 'An 18% overspend, so cost status is Red.']])}`)}
            ${U.panel('Information to capture', html`${FIELDS[g.id].map(t => U.table([{ h: M.ENTITIES[t].label + ' field', v: f => html`${f.label}${f.req && html` ${U.pill('Required', 'info')}`}` }, { h: 'Guidance', v: f => f.hint || (f.cols ? f.cols.map(c => c.label).join(', ') + '.' : f.opts ? f.opts.join(', ') + '.' : '–') }], M.ENTITIES[t].fields))}`)}
            ${score.length > 0 && U.panel('How your live projects compare', U.table([{ h: 'Project', v: x => projectLink(x.s) }, { h: 'Checks met', v: x => x.met + ' of ' + x.of }, { h: 'Next step', v: x => x.gaps.length ? x.gaps.map(c => html`<div>${c.label}</div>`) : 'All met' }], score.sort((a, b) => a.met - b.met)), 'Each next step describes the standard to reach.')}</div></div>`;
    }

    /* ---------- Settings ---------- */
    function settings() {
        const s = store.state().settings, n = (k, label, hint) => html`<div class="field"><label for="s_${k}">${label}</label><input id="s_${k}" name="${k}" type="number" min="1" step="any" value="${s[k]}"><p class="hint">${hint}</p></div>`;
        return html`${head('Settings', 'Tolerances apply to every project, so statuses stay comparable.')}
            <form id="settingsForm" class="panel"><h2>Tolerances and currency</h2><div class="form-grid">
                ${n('costAmber', 'Cost: Amber above (%)', 'Forecast over approved budget.')}${n('costRed', 'Cost: Red above (%)', 'Escalate to the sponsor.')}${n('scheduleAmber', 'Schedule: Amber above (%)', 'Slip as a share of approved duration.')}${n('scheduleRed', 'Schedule: Red above (%)', 'Escalate to the sponsor.')}${n('reportDays', 'Status report due after (days)', 'Active projects only.')}
                <div class="field"><label for="s_currency">Currency</label><select id="s_currency" name="currency">${['AUD', 'NZD', 'USD', 'GBP', 'EUR', 'SGD', 'CAD'].map(c => html`<option ${c === s.currency ? html`selected` : ''}>${c}</option>`)}</select><p class="hint">Changes the symbol. Amounts stay as entered.</p></div></div>
                <div class="actions left"><button class="btn btn-primary">Save settings</button></div></form>
            ${U.panel('Your data', html`<p>All records are stored in this browser on this device. Export a backup regularly, and use Import to load it on another device.</p><p class="hint">Import replaces everything currently stored here.</p>
                <div class="actions left"><button class="btn" data-act="export">Export data</button><button class="btn" data-act="import">Import data</button><button class="btn" data-act="sample">Load sample data</button><button class="btn btn-danger" data-act="clear">Clear all data</button></div>`)}`;
    }

    /* ---------- Routing ---------- */
    const routes = { dashboard, structure, projects, project, schedule: scheduleView, finance: financeView, risks: risksView, issues: issuesView, guide, settings };
    let lastHash = null;
    function render() {
        const [name, a, b] = location.hash.replace(/^#\/?/, '').split('/'), view = Object.prototype.hasOwnProperty.call(routes, name) ? name : 'dashboard';
        U.setCurrency(store.state().settings.currency);
        if (filter.portfolio && !store.get('portfolio', filter.portfolio)) filter.portfolio = '';
        if (filter.program && !store.get('program', filter.program)) filter.program = '';
        const focusKey = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.filter;
        main.innerHTML = routes[view](a, b);
        document.getElementById('tip').hidden = true;
        document.querySelectorAll('.tab-btn').forEach(t => {
            const on = t.getAttribute('href') === '#/' + (view === 'project' ? 'projects' : view);
            t.classList.toggle('active', on); if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
        });
        if (focusKey) { const el = main.querySelector(`[data-filter="${focusKey}"]`); if (el) el.focus(); }
        if (lastHash !== null && lastHash !== location.hash) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
        lastHash = location.hash;
    }

    /* ---------- Actions ---------- */
    function saved(res) {
        const label = M.ENTITIES[res.type].label;
        U.toast(res.deleted ? res.id + ' deleted' : label + ' ' + res.id + ' saved');
        if (res.type === 'project' && res.isNew) location.hash = '#/project/' + res.id;
        else if (res.type === 'project' && res.deleted) location.hash = '#/projects';
        render();
    }
    const attempt = (fn, msg) => { try { fn(); render(); if (msg) U.toast(msg); } catch (e) { U.toast(e.message, true); } };

    function createNew(type, projectId) {
        const st = store.state();
        if ((type === 'program' || type === 'project') && !st.portfolios.length) { U.toast('Create a portfolio first. Programs and projects sit inside it.'); type = 'portfolio'; }
        const rec = {};
        if (type === 'program') rec.portfolioId = filter.portfolio || (st.portfolios.length === 1 ? st.portfolios[0].id : '');
        if (type === 'project') rec.parentId = filter.program || '';
        if (M.ENTITIES[type].child) {
            if (!projectId) { pickProject(type); return; }
            rec.projectId = projectId;
            if (type === 'report') { rec.author = store.get('project', projectId).manager; }
        }
        F.open(type, rec, store, saved);
    }

    /* From a cross project register, ask which project the new record belongs to. */
    function pickProject(type) {
        const list = inView(), dlg = document.getElementById('dialog');
        if (!list.length) { U.toast('Add a project first, then record items against it.'); return; }
        if (list.length === 1) { createNew(type, list[0].project.id); return; }
        dlg.innerHTML = html`<div class="dialog-head"><h2 id="dialogTitle">New ${M.ENTITIES[type].label.toLowerCase()}: choose a project</h2><button class="btn btn-sm" data-pick="">Close</button></div><div class="dialog-body pick">${list.map(s => html`<button class="btn" data-pick="${s.project.id}" data-type="${type}">${s.project.id} ${s.project.name}</button>`)}</div>`;
        dlg.showModal();
    }
    document.getElementById('dialog').addEventListener('click', e => {
        const b = e.target.closest('[data-pick]');
        if (!b) return;
        e.currentTarget.close();
        if (b.dataset.pick) createNew(b.dataset.type, b.dataset.pick);
    });
    document.getElementById('dialog').addEventListener('cancel', e => { if (e.currentTarget.querySelector('.pick')) e.currentTarget.close(); });

    const confirmReplace = what => store.isEmpty() || confirm(what + ' This replaces everything stored in this browser. Export first if you want a copy.');

    const actions = {
        new: b => createNew(b.dataset.type, b.dataset.project),
        edit: b => { const r = store.get(b.dataset.type, b.dataset.id); if (r) F.open(b.dataset.type, r, store, saved); },
        'to-issue': b => {
            const r = store.get('risk', b.dataset.id);
            F.open('issue', { projectId: r.projectId, riskId: r.id, title: r.title, description: r.event, impact: r.consequence, owner: r.owner, priority: C.score(r.current) >= 17 ? 'Critical' : C.score(r.current) >= 10 ? 'High' : 'Medium' }, store, res => {
                try { store.save('risk', Object.assign({}, r, { status: 'Occurred' })); } catch (e) { U.toast(e.message, true); }
                saved(res);
            });
        },
        print: () => window.print(),
        sample: () => { if (confirmReplace('Load the sample data?')) attempt(() => store.replace(window.PPMSample(now())), 'Sample data loaded'); },
        clear: () => { if (confirm('Clear every portfolio, program and project from this browser? Export first if you want a copy.')) attempt(() => store.replace({ settings: store.state().settings }), 'All data cleared'); },
        export: () => {
            const a = document.createElement('a'), url = URL.createObjectURL(new Blob([store.exportText()], { type: 'application/json' }));
            a.href = url; a.download = 'zyantik-ppm-' + now() + '.json'; document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
        import: () => document.getElementById('importFile').click()
    };

    document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b); });
    document.addEventListener('change', e => {
        const t = e.target;
        if (t.dataset.filter) { filter[t.dataset.filter] = t.value; if (t.dataset.filter === 'portfolio') filter.program = ''; render(); }
        if (t.matches('[data-register-open]')) { registerFilter.open = t.checked; render(); }
        if (t.id === 'importFile' && t.files[0]) {
            t.files[0].text().then(text => {
                const r = store.parseImport(text), skip = r.skipped.length;
                if (!confirmReplace(`Import ${C.plural(r.state.projects.length, 'project')}?${skip ? ` ${C.plural(skip, 'record')} will be left out because an ID or parent is missing.` : ''}`)) return;
                attempt(() => store.replace(r.state), 'Data imported');
            }).catch(err => U.toast(err.message, true)).finally(() => { t.value = ''; });
        }
    });
    document.addEventListener('submit', e => {
        if (e.target.id !== 'settingsForm') return;
        e.preventDefault();
        const v = Object.fromEntries(new FormData(e.target));
        if (+v.costRed <= +v.costAmber || +v.scheduleRed <= +v.scheduleAmber) { U.toast('Set each Red level above its Amber level.', true); return; }
        attempt(() => store.saveSettings(v), 'Settings saved');
    });
    window.addEventListener('hashchange', render);
    /* Keep several open tabs in step. An open form finishes first. */
    window.addEventListener('storage', e => { if (e.key === window.PPMStore.KEY) { store.load(); if (!F.isOpen()) render(); } });

    const notice = store.load();
    if (notice) { const n = document.getElementById('notice'); n.textContent = notice; n.hidden = false; }
    U.initTips();
    render();
})();
