/* Shared display pieces: safe templating, formatting, badges and charts. */
window.PPMUI = (function () {
    'use strict';
    const C = window.PPMCalc, M = window.PPMModel;

    /* ---------- Safe templating: every interpolated value is escaped unless it came from html`` ---------- */
    class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
    const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const enc = v => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(enc).join('') : (v === null || v === undefined || v === false) ? '' : esc(v);
    const html = (s, ...v) => new Safe(s.reduce((a, x, i) => a + x + (i < v.length ? enc(v[i]) : ''), ''));

    /* ---------- Formatting ---------- */
    let currency = 'AUD';
    const setCurrency = c => { currency = c; };
    const symbol = () => {
        try { return new Intl.NumberFormat('en-AU', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency').value; }
        catch (e) { return currency + ' '; }
    };
    const sign = n => n < 0 ? '−' : '';
    const money = n => sign(Math.round(n)) + symbol() + Math.abs(Math.round(n)).toLocaleString('en-AU');
    const short = n => {
        const a = Math.abs(n), t = (v, s) => (v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, '')) + s;
        return sign(Math.round(n)) + symbol() + (a >= 999500 ? t(a / 1e6, 'm') : a >= 1000 ? t(a / 1000, 'k') : Math.round(a));
    };
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const date = iso => iso ? +iso.slice(8) + ' ' + MONTHS[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4) : '–';
    const month = m => MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4);
    const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const slipText = n => n === null ? '–' : n === 0 ? 'On baseline' : C.plural(Math.abs(n), 'day') + (n > 0 ? ' late' : ' early');
    const index = n => n === null ? '–' : n.toFixed(2);

    /* ---------- Badges: shape and word carry the meaning as well as colour ---------- */
    const RAG_SHAPE = {
        Green: '<circle cx="6" cy="6" r="5"/>', Amber: '<path d="M6 1 11.5 11H.5Z"/>',
        Red: '<path d="M6 0 12 6 6 12 0 6Z"/>', Grey: '<circle cx="6" cy="6" r="4" fill="none" stroke="currentColor" stroke-width="2"/>'
    };
    const shape = r => new Safe('<svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">' + RAG_SHAPE[r] + '</svg>');
    const ragWord = r => r === 'Grey' ? 'Awaiting data' : r;
    const rag = (r, tip) => html`<span class="rag rag-${r}" data-tip="${tip || ''}" ${tip ? html`tabindex="0"` : ''}>${shape(r)}${ragWord(r)}</span>`;
    const ragArea = area => rag(area.rag, area.reasons.map(x => x.why).join('\n') || 'Within tolerance');
    const rating = r => html`<span class="level level-${C.level(r)}" data-tip="${M.LIKELIHOOD[r.l - 1]} (${r.l}) × ${M.IMPACT[r.i - 1]} (${r.i})" tabindex="0">${C.level(r)} ${C.score(r)}</span>`;
    const pill = (text, tone) => html`<span class="pill pill-${tone || 'plain'}">${text}</span>`;
    const PRIORITY = { Critical: 'bad', High: 'warn', Medium: 'plain', Low: 'plain' };
    const priority = p => pill(p, PRIORITY[p]);

    const tile = (label, value, note, tone) => html`<div class="tile"><div class="tile-label">${label}</div><div class="tile-value ${tone ? 'tone-' + tone : ''}">${value}</div><div class="tile-note">${note || ''}</div></div>`;
    const panel = (title, body, hint, actions) => html`<section class="panel"><div class="panel-head"><div><h2>${title}</h2>${hint && html`<p class="hint">${hint}</p>`}</div>${actions && html`<div class="actions">${actions}</div>`}</div>${body}</section>`;
    const empty = (text, action) => html`<div class="empty"><p>${text}</p>${action}</div>`;

    function table(cols, rows, foot) {
        return html`<div class="table-wrap"><table><thead><tr>${cols.map(c => html`<th class="${c.num ? 'num' : ''}" scope="col">${c.h}</th>`)}</tr></thead>
            <tbody>${rows.map(r => html`<tr>${cols.map(c => html`<td class="${c.num ? 'num' : c.h === 'ID' ? 'id' : ''}">${c.v(r)}</td>`)}</tr>`)}</tbody>
            ${foot && html`<tfoot><tr>${foot.map((f, i) => html`<td class="${cols[i].num ? 'num' : ''}">${f}</td>`)}</tr></tfoot>`}</table></div>`;
    }

    const legend = items => html`<div class="legend">${items.map(([cls, label]) => html`<span><i class="${cls}"></i>${label}</span>`)}</div>`;

    /* ---------- Cumulative spend: estimate against actual ---------- */
    function niceStep(max) {
        const raw = max / 4, p = Math.pow(10, Math.floor(Math.log10(raw)));
        return [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw);
    }
    function spendChart(points) {
        if (points.length < 2) return empty('Add monthly costs to see spend over time.');
        const W = 640, H = 250, L = 56, R = 26, T = 12, B = 28;
        const top = Math.max(1, ...points.map(p => Math.max(p.plan, p.actual || 0)));
        const step = niceStep(top), max = Math.ceil(top / step) * step;
        const x = i => L + (W - L - R) * i / (points.length - 1);
        const y = v => T + (H - T - B) * (1 - v / max);
        const path = k => points.filter(p => p[k] !== null).map(p => (p === points[0] ? 'M' : 'L') + x(points.indexOf(p)).toFixed(1) + ' ' + y(p[k]).toFixed(1)).join('');
        const every = Math.ceil(points.length / 8), band = (W - L - R) / (points.length - 1);
        const last = points.filter(p => p.actual !== null).pop();
        const ticks = []; for (let v = 0; v <= max + step / 2; v += step) ticks.push(v);
        return html`${legend([['key-plan', 'Estimate (baseline)'], ['key-actual', 'Actual']])}
        <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative estimate and actual spend by month. The table below holds the values.">
            ${ticks.map(t => html`<line class="grid" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${short(t)}</text>`)}
            ${points.map((p, i) => i % every === 0 ? html`<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${month(p.month)}</text>` : '')}
            <path class="line line-plan" d="${path('plan')}"/><path class="line line-actual" d="${path('actual')}"/>
            ${last && html`<circle class="dot-actual" cx="${x(points.indexOf(last))}" cy="${y(last.actual)}" r="4"/>`}
            ${points.map((p, i) => html`<g class="hover-band"><rect x="${x(i) - band / 2}" y="${T}" width="${band}" height="${H - T - B}" data-tip="${month(p.month)}
Estimate ${money(p.plan)}${p.actual === null ? '' : '\nActual ' + money(p.actual)}"/><line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}"/></g>`)}
        </svg>
        <details class="data-view"><summary>Show as table</summary>${table([
            { h: 'Month', v: p => month(p.month) }, { h: 'Cumulative estimate', num: 1, v: p => money(p.plan) }, { h: 'Cumulative actual', num: 1, v: p => p.actual === null ? '–' : money(p.actual) }], points)}</details>`;
    }

    /* ---------- Budget against forecast, one bar per project ---------- */
    function budgetChart(list) {
        const max = Math.max(1, ...list.map(s => Math.max(s.cost.budget, s.cost.eac)));
        const pct = v => (v / max * 100).toFixed(2) + '%';
        return html`${legend([['key-spent', 'Actual to date'], ['key-togo', 'Estimate to complete'], ['key-budget', 'Approved budget']])}
        <div class="bars">${list.map(s => {
            const togo = Math.max(0, s.cost.eac - s.cost.actual);
            return html`<a class="bar-row" href="#/project/${s.project.id}/finance" data-tip="${s.project.name}
Budget ${money(s.cost.budget)}
Actual ${money(s.cost.actual)}
Forecast at completion ${money(s.cost.eac)}"><span class="bar-name">${s.project.name}</span>
            <span class="bar-track"><i class="bar-spent" style="width:${pct(s.cost.actual)}"></i><i class="bar-togo" style="width:${pct(togo)}"></i><b class="bar-budget" style="left:${pct(s.cost.budget)}"></b></span>
            <span class="bar-value ${s.cost.variance < -0.5 ? 'tone-bad' : ''}">${short(s.cost.eac)}</span></a>`;
        })}</div>`;
    }

    /* ---------- Risk matrix: count of open risks by rating ---------- */
    function matrix(risks, which) {
        return html`<div class="matrix" role="img" aria-label="Risk matrix of likelihood by impact. The register lists every risk.">
            <div class="matrix-y">Likelihood</div><div class="matrix-grid">
            ${[5, 4, 3, 2, 1].map(l => html`<span class="matrix-label">${M.LIKELIHOOD[l - 1]}</span>${[1, 2, 3, 4, 5].map(i => {
                const hits = risks.filter(r => r[which].l === l && r[which].i === i);
                return html`<span class="cell cell-${C.levelOf(l * i)} ${hits.length ? 'has' : ''}" ${hits.length ? html`tabindex="0" data-tip="${C.levelOf(l * i)} (${l * i})
${hits.map(r => r.id + ' ' + r.title).join('\n')}"` : ''}>${hits.length || ''}</span>`;
            })}`)}
            <span></span>${M.IMPACT.map(t => html`<span class="matrix-label matrix-x">${t}</span>`)}</div>
            <div class="matrix-foot">Impact</div></div>`;
    }

    /* ---------- Timeline: forecast bars over baseline bars ----------
       rows: { name, href, act, id, b0, b1, f0, f1, percent, point, rag, tip } */
    function timeline(rows, now) {
        const all = rows.flatMap(r => [r.b0, r.b1, r.f0, r.f1]).filter(Boolean).sort();
        if (!all.length) return empty('Add dates to see the timeline.');
        const start = all[0].slice(0, 7) + '-01', end = C.monthEnd(all[all.length - 1].slice(0, 7));
        const span = C.days(start, end) + 1;
        const at = d => C.days(start, d) / span * 100;
        const box = (a, b) => `left:${at(a).toFixed(2)}%;width:${Math.max(0.5, at(C.addDays(b, 1)) - at(a)).toFixed(2)}%`;
        const ms = C.monthsBetween(start, end), every = Math.ceil(ms.length / 12);
        return html`${legend([['key-forecast', 'Forecast'], ['key-done', 'Complete'], ['key-baseline', 'Baseline'], ['key-today', 'Today']])}
        <div class="gantt"><div class="gantt-row gantt-head"><span></span><span class="gantt-track">${ms.map((m, i) => i % every === 0 ? html`<em style="left:${at(m + '-01').toFixed(2)}%">${month(m)}</em>` : '')}</span></div>
        ${rows.map(r => html`<div class="gantt-row">
            ${r.href ? html`<a class="gantt-name" href="${r.href}">${r.name}</a>` : html`<button class="gantt-name link" data-act="edit" data-type="task" data-id="${r.id}">${r.name}</button>`}
            <span class="gantt-track" data-tip="${r.tip}" tabindex="0">
                ${now >= start && now <= end && html`<u class="gantt-today" style="left:${at(now).toFixed(2)}%"></u>`}
                ${r.b1 && !r.point && html`<i class="gantt-base" style="${box(r.b0 || r.b1, r.b1)}"></i>`}
                ${r.b1 && r.point && html`<i class="gantt-base-point" style="left:${at(r.b1).toFixed(2)}%"></i>`}
                ${r.f1 && (r.point ? html`<i class="gantt-point ${r.percent >= 100 ? 'done' : ''}" style="left:${at(r.f1).toFixed(2)}%"></i>`
                    : html`<i class="gantt-bar" style="${box(r.f0 || r.f1, r.f1)}"><b style="width:${Math.round(r.percent)}%"></b></i>`)}
            </span></div>`)}</div>`;
    }

    /* ---------- Tooltip and toast ---------- */
    function initTips() {
        const tip = document.getElementById('tip');
        const show = (el, x, y) => {
            tip.textContent = el.dataset.tip; tip.hidden = false;
            tip.style.left = Math.max(8, Math.min(x + 12, innerWidth - tip.offsetWidth - 8)) + 'px';
            tip.style.top = (y + 16 + tip.offsetHeight > innerHeight ? Math.max(8, y - tip.offsetHeight - 8) : y + 16) + 'px';
        };
        const find = e => { const el = e.target.closest && e.target.closest('[data-tip]'); return el && el.dataset.tip ? el : null; };
        document.addEventListener('mousemove', e => { const el = find(e); if (el) show(el, e.clientX, e.clientY); else tip.hidden = true; });
        document.addEventListener('focusin', e => { const el = find(e); if (el && el.matches(':focus-visible')) { const b = el.getBoundingClientRect(); show(el, b.left, b.bottom - 8); } else tip.hidden = true; });
        document.addEventListener('scroll', () => { tip.hidden = true; }, true);
    }
    let timer;
    function toast(msg, bad) {
        const t = document.getElementById('toast');
        t.textContent = msg; t.className = 'toast show' + (bad ? ' toast-bad' : '');
        clearTimeout(timer); timer = setTimeout(() => { t.className = 'toast'; }, bad ? 7000 : 3000);
    }

    return { html, setCurrency, symbol, money, short, date, month, today, slipText, index, shape, rag, ragWord, ragArea, rating, pill, priority, tile, panel, empty, table, spendChart, budgetChart, matrix, timeline, initTips, toast };
})();
