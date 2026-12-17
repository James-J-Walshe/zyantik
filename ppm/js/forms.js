/* Entry forms, generated from the model definitions and shown in one dialog. */
window.PPMForms = (function () {
    'use strict';
    const M = window.PPMModel, C = window.PPMCalc, U = window.PPMUI, html = U.html;
    const dlg = document.getElementById('dialog');
    let ctx = null;   // { type, rec, store, onSave, dirty }

    const options = (opts, v) => opts.map(o => html`<option value="${o}" ${o === v ? html`selected` : ''}>${o}</option>`);
    const opt = (value, label, v) => html`<option value="${value}" ${value === v ? html`selected` : ''}>${label}</option>`;

    function cell(c, v) {
        if (c.type === 'select') return html`<select data-col="${c.k}" aria-label="${c.label}">${options(c.opts, v)}</select>`;
        return html`<input type="${c.type === 'date' ? 'date' : 'text'}" data-col="${c.k}" aria-label="${c.label}" value="${v || ''}">`;
    }
    const listRow = (f, row) => html`<tr>${f.cols.map(c => html`<td>${cell(c, row[c.k])}</td>`)}<td><button type="button" class="btn btn-sm" data-form="row-remove" aria-label="Remove row">Remove</button></td></tr>`;

    function monthKeys(rec) {
        /* Cover the approved dates, any month already holding a value, and this month once started. */
        const p = ctx.store.get('project', rec.projectId), have = Object.keys(rec.months).sort(), now = U.today().slice(0, 7);
        const start = [have[0], p.baselineStart.slice(0, 7)].filter(Boolean).sort()[0] || now;
        const planned = p.baselineEnd.slice(0, 7) || C.addDays(start + '-01', 340).slice(0, 7);
        const end = [have[have.length - 1], planned, now].filter(Boolean).sort().pop();
        return C.monthsBetween(start, end);
    }

    function control(f, rec) {
        const v = rec[f.k], st = ctx.store.state(), id = 'f_' + f.k;
        switch (f.type) {
            case 'textarea': return html`<textarea id="${id}" name="${f.k}" rows="3">${v}</textarea>`;
            case 'date': return html`<input type="date" id="${id}" name="${f.k}" value="${v}">`;
            case 'money': return html`<input type="number" id="${id}" name="${f.k}" min="0" step="any" inputmode="decimal" value="${v === null || (v === 0 && !rec.id) ? '' : v}">`;
            case 'percent': return html`<input type="number" id="${id}" name="${f.k}" min="0" max="100" step="1" value="${v}">`;
            case 'select': return html`<select id="${id}" name="${f.k}">${options(f.opts, v)}</select>`;
            case 'ref': return html`<select id="${id}" name="${f.k}"><option value="">Choose…</option>${st[M.ENTITIES[f.ref].coll].map(r => opt(r.id, r.name, v))}</select>`;
            case 'parent': return html`<select id="${id}" name="${f.k}"><option value="">Choose…</option>${st.portfolios.map(pf => html`<optgroup label="${pf.name}">
                ${st.programs.filter(p => p.portfolioId === pf.id).map(p => opt(p.id, 'Program: ' + p.name, v))}${opt(pf.id, 'Directly under ' + pf.name, v)}</optgroup>`)}</select>`;
            case 'sibling': return html`<select id="${id}" name="${f.k}"><option value="">None</option>${st[M.ENTITIES[f.of].coll].filter(r => r.projectId === rec.projectId).map(r => opt(r.id, r.id + ' ' + (r.title || r.name), v))}</select>`;
            case 'siblings': {
                const sib = st[M.ENTITIES[f.of].coll].filter(r => r.projectId === rec.projectId && r.id !== rec.id);
                return sib.length ? html`<div class="checks" data-checks="${f.k}">${sib.map(r => html`<label><input type="checkbox" value="${r.id}" ${v.includes(r.id) ? html`checked` : ''}> ${r.name}</label>`)}</div>` : html`<p class="hint">Other schedule items will appear here.</p>`;
            }
            case 'rating': return html`<div class="rating-input" data-rating="${f.k}">
                <select data-part="l" aria-label="${f.label} likelihood">${M.LIKELIHOOD.map((t, i) => html`<option value="${i + 1}" ${v.l === i + 1 ? html`selected` : ''}>${i + 1} ${t}</option>`)}</select>
                <select data-part="i" aria-label="${f.label} impact">${M.IMPACT.map((t, i) => html`<option value="${i + 1}" ${v.i === i + 1 ? html`selected` : ''}>${i + 1} ${t}</option>`)}</select>
                <span data-rating-out>${U.rating(v)}</span></div>`;
            case 'list': return html`<div class="table-wrap"><table class="edit-table" data-list="${f.k}"><thead><tr>${f.cols.map(c => html`<th>${c.label}</th>`)}<th></th></tr></thead><tbody>${v.map(r => listRow(f, r))}</tbody></table></div>
                <button type="button" class="btn btn-sm" data-form="row-add" data-list-for="${f.k}">${f.add}</button>`;
            case 'months': return html`<div class="actions left"><button type="button" class="btn btn-sm" data-form="spread">Spread evenly</button><span class="hint" data-month-total></span></div>
                <div class="table-wrap months"><table class="edit-table" data-months><thead><tr><th>Month</th><th>Estimate</th><th>Actual</th></tr></thead><tbody>
                ${monthKeys(rec).map(m => html`<tr data-m="${m}"><td>${U.month(m)}</td><td><input type="number" step="any" data-col="plan" aria-label="Estimate ${U.month(m)}" value="${(v[m] || {}).plan || ''}"></td><td><input type="number" step="any" data-col="actual" aria-label="Actual ${U.month(m)}" value="${(v[m] || {}).actual || ''}"></td></tr>`)}</tbody></table></div>`;
            default: return html`<input type="text" id="${id}" name="${f.k}" value="${v}">`;
        }
    }

    const GROUPS = ['rating', 'list', 'months', 'siblings'];
    function field(f, rec) {
        const group = GROUPS.includes(f.type);
        const label = html`${f.label}${f.req && html`<span class="req" title="Required"> *</span>`}`;
        return html`${f.section && html`<h3 class="form-section">${f.section}</h3>`}<div class="field ${f.wide ? 'wide' : ''}" data-field="${f.k}" ${group ? html`role="group" aria-label="${f.label}"` : ''}>
            ${group ? html`<span class="label">${label}</span>` : html`<label for="f_${f.k}">${label}</label>`}${control(f, rec)}${f.hint && html`<p class="hint">${f.hint}</p>`}<p class="error" role="alert"></p></div>`;
    }

    function open(type, rec, store, onSave) {
        const def = M.ENTITIES[type];
        ctx = { type, store, onSave, dirty: false, rec: JSON.parse(JSON.stringify(Object.assign(M.blank(type, U.today()), rec))) };
        dlg.innerHTML = html`<form novalidate><div class="dialog-head"><h2 id="dialogTitle">${rec.id ? 'Edit ' + def.label.toLowerCase() + ' ' + rec.id : 'New ' + def.label.toLowerCase()}</h2><button type="button" class="btn btn-sm" data-form="cancel">Close</button></div>
            <div class="dialog-body"><div class="form-grid">${def.fields.map(f => field(f, ctx.rec))}</div></div>
            <div class="dialog-foot">${rec.id && html`<button type="button" class="btn btn-danger" data-form="delete">Delete</button>`}<span class="spacer"></span><button type="button" class="btn" data-form="cancel">Cancel</button><button class="btn btn-primary">Save</button></div></form>`;
        dlg.showModal();
        dlg.querySelector('.dialog-body').scrollTop = 0;
        monthTotal();
        const first = dlg.querySelector('.form-grid input, .form-grid select, .form-grid textarea');
        if (first) first.focus();
    }

    function collect() {
        const out = { id: ctx.rec.id, projectId: ctx.rec.projectId };
        M.ENTITIES[ctx.type].fields.forEach(f => {
            const q = s => dlg.querySelector(s);
            let v;
            if (f.type === 'rating') { const b = q(`[data-rating="${f.k}"]`); v = { l: b.querySelector('[data-part=l]').value, i: b.querySelector('[data-part=i]').value }; }
            else if (f.type === 'siblings') v = [...dlg.querySelectorAll(`[data-checks="${f.k}"] input:checked`)].map(i => i.value);
            else if (f.type === 'list') v = [...dlg.querySelectorAll(`[data-list="${f.k}"] tbody tr`)].map(tr => {
                const row = {}; f.cols.forEach(c => { row[c.k] = tr.querySelector(`[data-col="${c.k}"]`).value.trim(); }); return row;
            }).filter(row => row[f.cols[0].k]);
            else if (f.type === 'months') { v = {}; dlg.querySelectorAll('[data-months] tr[data-m]').forEach(tr => { v[tr.dataset.m] = { plan: tr.querySelector('[data-col=plan]').value, actual: tr.querySelector('[data-col=actual]').value }; }); }
            else v = q(`[name="${f.k}"]`).value.trim();
            out[f.k] = M.coerce(f, v);
        });
        if (ctx.type === 'task' && out.type !== 'Task') { out.start = ''; out.baselineStart = ''; }
        return out;
    }

    function monthTotal() {
        const el = dlg.querySelector('[data-month-total]');
        if (!el) return;
        const total = k => [...dlg.querySelectorAll(`[data-months] [data-col=${k}]`)].reduce((t, i) => t + (Number(i.value) || 0), 0);
        el.textContent = 'Estimated by month ' + U.money(total('plan')) + ' of ' + U.money(Number(dlg.querySelector('[name=estimate]').value) || 0) + '. Actual to date ' + U.money(total('actual')) + '.';
    }

    function close() {
        if (ctx && ctx.dirty && !confirm('Close and discard your changes?')) return;
        ctx = null; dlg.close();
    }

    dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dlg.addEventListener('input', e => {
        if (!ctx) return;
        ctx.dirty = true;
        const rate = e.target.closest('[data-rating]');
        if (rate) rate.querySelector('[data-rating-out]').innerHTML = U.rating({ l: +rate.querySelector('[data-part=l]').value, i: +rate.querySelector('[data-part=i]').value });
        monthTotal();
    });
    dlg.addEventListener('click', e => {
        const b = e.target.closest('[data-form]');
        if (!b || !ctx) return;
        const act = b.dataset.form;
        if (act === 'cancel') close();
        if (act === 'row-remove') { b.closest('tr').remove(); ctx.dirty = true; }
        if (act === 'row-add') {
            const f = M.ENTITIES[ctx.type].fields.find(x => x.k === b.dataset.listFor), body = dlg.querySelector(`[data-list="${f.k}"] tbody`);
            body.insertAdjacentHTML('beforeend', listRow(f, {}));
            body.lastElementChild.querySelector('input').focus(); ctx.dirty = true;
        }
        if (act === 'spread') {
            const inputs = [...dlg.querySelectorAll('[data-months] [data-col=plan]')];
            const project = ctx.store.get('project', ctx.rec.projectId), p0 = project.baselineStart.slice(0, 7), p1 = project.baselineEnd.slice(0, 7);
            const within = inputs.filter(i => { const m = i.closest('tr').dataset.m; return (!p0 || m >= p0) && (!p1 || m <= p1); });
            const target = within.length ? within : inputs, cents = Math.round((Number(dlg.querySelector('[name=estimate]').value) || 0) * 100), each = Math.floor(cents / target.length / 100) * 100;
            inputs.forEach(i => { i.value = ''; });
            target.forEach((i, n) => { i.value = (n === target.length - 1 ? cents - each * (target.length - 1) : each) / 100 || ''; });
            ctx.dirty = true; monthTotal();
        }
        if (act === 'delete') {
            const { type, rec, store, onSave } = ctx;
            const extra = type === 'project' ? ' This also deletes its schedule, costs, risks, issues and reports.' : '';
            if (!confirm('Delete ' + rec.id + '?' + extra)) return;
            try { store.remove(type, rec.id); } catch (err) { alert(err.message); return; }
            ctx = null; dlg.close(); onSave({ type, id: rec.id, deleted: true });
        }
    });
    dlg.addEventListener('submit', e => {
        e.preventDefault();
        const rec = collect(), errs = M.validate(ctx.type, rec);
        dlg.querySelectorAll('.error').forEach(p => { p.textContent = ''; });
        errs.forEach(x => { const p = dlg.querySelector(`[data-field="${x.k}"] .error`); if (!p.textContent) p.textContent = x.msg; });
        if (errs.length) {
            const box = dlg.querySelector(`[data-field="${errs[0].k}"]`);
            box.scrollIntoView({ block: 'center' });
            const input = box.querySelector('input, select, textarea'); if (input) input.focus({ preventScroll: true });
            return;
        }
        const { type, onSave, store } = ctx, isNew = !rec.id;
        let id;
        try { id = store.save(type, rec); } catch (err) { alert(err.message); return; }
        ctx = null; dlg.close(); onSave({ type, id, isNew });
    });

    return { open, isOpen: () => dlg.open };
})();
