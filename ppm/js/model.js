/* Data model: one declarative definition per record type.
   The same definition drives the entry forms, validation and import clean up. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.PPMModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const LIKELIHOOD = ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'];
    const IMPACT = ['Insignificant', 'Minor', 'Moderate', 'Major', 'Severe'];
    const STAGES = ['Idea', 'Initiate', 'Define', 'Plan', 'Deliver', 'Realise'];
    const COST_CATEGORIES = ['Internal labour', 'Contractors', 'Vendor services', 'Software and licences', 'Hardware', 'Change and training', 'Other'];

    const ENTITIES = {
        portfolio: {
            coll: 'portfolios', prefix: 'PF', pad: 3, label: 'Portfolio',
            fields: [
                { k: 'name', label: 'Portfolio name', type: 'text', req: true },
                { k: 'owner', label: 'Portfolio owner', type: 'text', hint: 'The executive accountable for the mix of investments.' },
                { k: 'description', label: 'Description', type: 'textarea' },
                { k: 'objectives', label: 'Strategic objectives', type: 'textarea', hint: 'The organisational goals this portfolio exists to advance.' },
                { k: 'funding', label: 'Funding envelope', type: 'money', hint: 'Total funding available. Compared with the sum of project budgets.' }
            ]
        },
        program: {
            coll: 'programs', prefix: 'PG', pad: 3, label: 'Program',
            fields: [
                { k: 'name', label: 'Program name', type: 'text', req: true },
                { k: 'portfolioId', label: 'Portfolio', type: 'ref', ref: 'portfolio', req: true },
                { k: 'manager', label: 'Program manager', type: 'text' },
                { k: 'sponsor', label: 'Sponsor', type: 'text' },
                { k: 'description', label: 'Description', type: 'textarea' },
                { k: 'outcomes', label: 'Target outcomes', type: 'textarea', hint: 'The change the projects deliver together.' }
            ]
        },
        project: {
            coll: 'projects', prefix: 'PRJ', pad: 4, label: 'Project',
            fields: [
                { section: 'Identity', k: 'name', label: 'Project name', type: 'text', req: true },
                { k: 'parentId', label: 'Sits under', type: 'parent', req: true, hint: 'Choose a program, or a portfolio for a standalone project.' },
                { k: 'description', label: 'Description', type: 'textarea', wide: true, hint: 'What the project delivers, in two or three sentences.' },
                { k: 'sponsor', label: 'Sponsor', type: 'text', hint: 'Accountable for the business case and benefits.' },
                { k: 'manager', label: 'Project manager', type: 'text', hint: 'Accountable for delivery.' },
                { k: 'stage', label: 'Lifecycle stage', type: 'select', opts: STAGES, def: 'Initiate' },
                { k: 'status', label: 'Status', type: 'select', opts: ['Active', 'On hold', 'Complete', 'Cancelled'], def: 'Active' },
                { k: 'priority', label: 'Priority', type: 'select', opts: ['Critical', 'High', 'Medium', 'Low'], def: 'Medium' },
                { k: 'category', label: 'Investment type', type: 'select', opts: ['Mandatory or compliance', 'Strategic growth', 'Operational improvement', 'Maintain and sustain'], def: 'Operational improvement' },
                { section: 'Business case', k: 'justification', label: 'Business justification', type: 'textarea', wide: true, hint: 'The problem or opportunity, why now, and the consequence of staying as is.' },
                { k: 'alignment', label: 'Strategic alignment', type: 'textarea', hint: 'The portfolio objective this project advances.' },
                { k: 'options', label: 'Options considered', type: 'textarea', hint: 'Include the option to stay as is, and why this one was chosen.' },
                { k: 'benefits', label: 'Expected benefits', type: 'textarea', hint: 'Measure, baseline, target, date and owner for each benefit.' },
                { k: 'success', label: 'Success criteria', type: 'textarea', hint: 'How the sponsor will judge the project complete and successful.' },
                { section: 'Scope', k: 'scopeIn', label: 'In scope', type: 'textarea' },
                { k: 'scopeOut', label: 'Out of scope', type: 'textarea' },
                { k: 'assumptions', label: 'Assumptions and constraints', type: 'textarea', wide: true },
                { section: 'Approved baseline', k: 'baselineStart', label: 'Approved start', type: 'date' },
                { k: 'baselineEnd', label: 'Approved finish', type: 'date' },
                { k: 'budget', label: 'Approved budget', type: 'money', hint: 'Excludes contingency. Forecasts are compared with this figure.' },
                { k: 'contingency', label: 'Contingency held', type: 'money', hint: 'Sponsor controlled allowance for known risks.' }
            ]
        },
        risk: {
            coll: 'risks', prefix: 'RSK', pad: 4, label: 'Risk', child: true,
            fields: [
                { section: 'Risk statement', k: 'title', label: 'Short title', type: 'text', req: true, wide: true },
                { k: 'event', label: 'There is a risk that…', type: 'textarea', req: true, wide: true, hint: 'The uncertain event.' },
                { k: 'cause', label: 'caused by…', type: 'textarea', hint: 'The source or condition behind it.' },
                { k: 'consequence', label: 'resulting in…', type: 'textarea', hint: 'The effect on objectives, cost, time or quality.' },
                { k: 'category', label: 'Category', type: 'select', opts: ['Delivery', 'Financial', 'Technology', 'Security and privacy', 'Supplier', 'People and change', 'Legal and compliance', 'Operational', 'Strategic'], def: 'Delivery' },
                { k: 'status', label: 'Status', type: 'select', opts: ['Open', 'Monitoring', 'Closed', 'Occurred'], def: 'Open' },
                { k: 'owner', label: 'Risk owner', type: 'text', hint: 'One named person with authority to act.' },
                { k: 'raised', label: 'Date raised', type: 'date', def: 'today' },
                { k: 'nextReview', label: 'Next review', type: 'date' },
                { section: 'Ratings', k: 'inherent', label: 'Inherent rating', type: 'rating', req: true, hint: 'Before any controls.' },
                { k: 'current', label: 'Current rating', type: 'rating', req: true, hint: 'With controls working as they do today.' },
                { k: 'target', label: 'Target rating', type: 'rating', req: true, hint: 'The level the sponsor will accept.' },
                { section: 'Controls', k: 'controls', label: 'Controls in place', type: 'list', wide: true, add: 'Add control', cols: [
                    { k: 'name', label: 'Control', type: 'text' },
                    { k: 'type', label: 'Type', type: 'select', opts: ['Preventive', 'Detective', 'Corrective'] },
                    { k: 'owner', label: 'Owner', type: 'text' },
                    { k: 'effectiveness', label: 'Effectiveness', type: 'select', opts: ['To be tested', 'Effective', 'Partially effective', 'Ineffective'] }] },
                { section: 'Remediation plan', k: 'strategy', label: 'Response strategy', type: 'select', opts: ['Reduce', 'Avoid', 'Transfer', 'Accept'], def: 'Reduce' },
                { k: 'plan', label: 'Remediation approach', type: 'textarea', hint: 'How the current rating moves to the target rating.' },
                { k: 'actions', label: 'Remediation actions', type: 'list', wide: true, add: 'Add action', cols: [
                    { k: 'action', label: 'Action', type: 'text' },
                    { k: 'owner', label: 'Owner', type: 'text' },
                    { k: 'due', label: 'Due', type: 'date' },
                    { k: 'status', label: 'Status', type: 'select', opts: ['Open', 'In progress', 'Done'] }] }
            ]
        },
        issue: {
            coll: 'issues', prefix: 'ISS', pad: 4, label: 'Issue', child: true,
            fields: [
                { k: 'title', label: 'Short title', type: 'text', req: true, wide: true },
                { k: 'description', label: 'What has happened', type: 'textarea', hint: 'Facts first: what, when and who is affected.' },
                { k: 'impact', label: 'Impact on the project', type: 'textarea', hint: 'Effect on time, cost, scope, quality or benefits.' },
                { k: 'priority', label: 'Priority', type: 'select', opts: ['Critical', 'High', 'Medium', 'Low'], def: 'Medium' },
                { k: 'category', label: 'Category', type: 'select', opts: ['Scope', 'Schedule', 'Cost', 'Quality', 'Resource', 'Supplier', 'Technology', 'Stakeholder'], def: 'Schedule' },
                { k: 'owner', label: 'Issue owner', type: 'text', hint: 'The person driving it to resolution.' },
                { k: 'status', label: 'Status', type: 'select', opts: ['Open', 'In progress', 'Escalated', 'Resolved', 'Closed'], def: 'Open' },
                { k: 'raised', label: 'Date raised', type: 'date', def: 'today' },
                { k: 'due', label: 'Resolve by', type: 'date' },
                { k: 'escalatedTo', label: 'Escalated to', type: 'text', hint: 'Name the decision maker when the fix exceeds project authority.' },
                { k: 'riskId', label: 'Source risk', type: 'sibling', of: 'risk' },
                { k: 'resolution', label: 'Resolution plan and outcome', type: 'textarea', wide: true }
            ]
        },
        task: {
            coll: 'tasks', prefix: 'TSK', pad: 4, label: 'Schedule item', child: true,
            fields: [
                { k: 'name', label: 'Name', type: 'text', req: true, wide: true },
                { k: 'type', label: 'Type', type: 'select', opts: ['Task', 'Milestone', 'Gate'], def: 'Task', hint: 'Milestones and gates use the finish date only.' },
                { k: 'owner', label: 'Owner', type: 'text' },
                { k: 'baselineStart', label: 'Baseline start', type: 'date' },
                { k: 'baselineEnd', label: 'Baseline finish', type: 'date', hint: 'Set once at approval. Change only through approved change control.' },
                { k: 'start', label: 'Forecast start', type: 'date', hint: 'Use the actual date once started.' },
                { k: 'end', label: 'Forecast finish', type: 'date', req: true, hint: 'Use the actual date once complete.' },
                { k: 'percent', label: 'Percent complete', type: 'percent', def: 0 },
                { k: 'critical', label: 'On the critical path', type: 'select', opts: ['Yes', 'No'], def: 'No' },
                { k: 'dependsOn', label: 'Depends on (finish to start)', type: 'siblings', of: 'task', wide: true },
                { k: 'notes', label: 'Notes', type: 'textarea', wide: true }
            ]
        },
        cost: {
            coll: 'costs', prefix: 'CST', pad: 4, label: 'Cost line', child: true,
            fields: [
                { k: 'name', label: 'Cost line', type: 'text', req: true, wide: true },
                { k: 'category', label: 'Category', type: 'select', opts: COST_CATEGORIES, def: COST_CATEGORIES[0] },
                { k: 'treatment', label: 'Treatment', type: 'select', opts: ['Opex', 'Capex'], def: 'Opex' },
                { k: 'confidence', label: 'Estimate confidence', type: 'select', opts: ['Rough order', 'Budget', 'Definitive'], def: 'Budget', hint: 'Rough order for ideas, definitive for contracted prices.' },
                { k: 'basis', label: 'Basis of estimate', type: 'text', hint: 'Quote, rate card, comparable project or expert judgement.' },
                { k: 'estimate', label: 'Estimate (baseline)', type: 'money', hint: 'The approved figure. Use zero for a cost that was unplanned.' },
                { k: 'etc', label: 'Estimate to complete', type: 'money', nullable: true, hint: 'Cost still to come. Leave blank to use the estimate less actuals.' },
                { k: 'months', label: 'Monthly estimates and actuals', type: 'months', wide: true, hint: 'Monthly estimates add up to the baseline. Enter actuals after each month end.' }
            ]
        },
        report: {
            coll: 'reports', prefix: 'RPT', pad: 4, label: 'Status report', child: true,
            fields: [
                { k: 'date', label: 'Report date', type: 'date', req: true, def: 'today' },
                { k: 'author', label: 'Author', type: 'text' },
                { k: 'overall', label: 'Overall status', type: 'select', opts: ['Use calculated', 'Green', 'Amber', 'Red'], def: 'Use calculated', hint: 'Override the calculated status only with a stated reason.' },
                { k: 'reason', label: 'Reason for override', type: 'text' },
                { k: 'summary', label: 'Executive summary', type: 'textarea', req: true, wide: true, hint: 'Where the project stands and what you need from the reader.' },
                { k: 'achievements', label: 'Achieved this period', type: 'textarea' },
                { k: 'next', label: 'Planned next period', type: 'textarea' },
                { k: 'decisions', label: 'Decisions and support needed', type: 'textarea', wide: true }
            ]
        }
    };

    const DEFAULT_SETTINGS = { currency: 'AUD', costAmber: 5, costRed: 10, scheduleAmber: 5, scheduleRed: 10, reportDays: 35 };

    const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
        !isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
    const num = v => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); return isFinite(n) ? n : 0; };
    const str = v => (v === null || v === undefined || typeof v === 'object') ? '' : String(v);
    const oneToFive = v => Math.min(5, Math.max(1, Math.round(num(v)) || 1));

    function coerce(f, v) {
        switch (f.type) {
            case 'money': return (f.nullable && (v === null || v === undefined || v === '')) ? null : Math.max(0, num(v));
            case 'percent': return Math.min(100, Math.max(0, num(v)));
            case 'date': return isDate(v) ? v : '';
            case 'select': return f.opts.includes(v) ? v : (f.def !== undefined ? f.def : f.opts[0]);
            case 'rating': { const o = v || {}; return { l: oneToFive(o.l), i: oneToFive(o.i) }; }
            case 'siblings': return Array.isArray(v) ? v.map(str) : [];
            case 'list': return (Array.isArray(v) ? v : []).map(row => {
                const out = {};
                f.cols.forEach(c => { out[c.k] = coerce(c, (row || {})[c.k]); });
                return out;
            });
            case 'months': {
                const out = {};
                Object.keys(v && typeof v === 'object' ? v : {}).sort().forEach(m => {
                    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return;
                    const plan = num((v[m] || {}).plan), actual = num((v[m] || {}).actual);
                    if (plan || actual) out[m] = { plan, actual };
                });
                return out;
            }
            default: return str(v);
        }
    }

    function blank(type, today) {
        const rec = {};
        ENTITIES[type].fields.forEach(f => { rec[f.k] = coerce(f, f.def === 'today' ? today : f.def); });
        if (type === 'risk') { rec.inherent = { l: 3, i: 3 }; rec.current = { l: 3, i: 3 }; rec.target = { l: 2, i: 2 }; }
        return rec;
    }

    function emptyState() {
        const s = { version: 1, settings: Object.assign({}, DEFAULT_SETTINGS), counters: {} };
        Object.keys(ENTITIES).forEach(t => { s[ENTITIES[t].coll] = []; s.counters[t] = 0; });
        return s;
    }

    function idNumber(type, id) {
        const m = new RegExp('^' + ENTITIES[type].prefix + '-(\\d{1,9})$').exec(str(id));
        return m ? Number(m[1]) : null;
    }

    const formatId = (type, n) => ENTITIES[type].prefix + '-' + String(n).padStart(ENTITIES[type].pad, '0');

    /* Rebuild a clean state from stored or imported JSON.
       Records with a bad id, duplicate id or missing parent are listed in `skipped`. */
    function normalise(raw) {
        const state = emptyState(), skipped = [];
        raw = raw && typeof raw === 'object' ? raw : {};
        const rs = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
        Object.keys(DEFAULT_SETTINGS).forEach(k => {
            if (k === 'currency') { if (/^[A-Z]{3}$/.test(rs[k])) state.settings[k] = rs[k]; }
            else if (num(rs[k]) > 0) state.settings[k] = num(rs[k]);
        });
        const has = (type, id) => state[ENTITIES[type].coll].some(r => r.id === id);
        Object.keys(ENTITIES).forEach(type => {
            const def = ENTITIES[type], seen = new Set();
            let max = 0;
            (Array.isArray(raw[def.coll]) ? raw[def.coll] : []).forEach(r => {
                r = r || {};
                const n = idNumber(type, r.id);
                const parentOk =
                    type === 'portfolio' ? true :
                    type === 'program' ? has('portfolio', r.portfolioId) :
                    type === 'project' ? (has('program', r.parentId) || has('portfolio', r.parentId)) :
                    has('project', r.projectId);
                if (n === null || seen.has(r.id) || !parentOk) { skipped.push(def.label + ' ' + (str(r.id) || '(id missing)')); return; }
                seen.add(r.id);
                max = Math.max(max, n);
                const rec = { id: r.id };
                if (def.child) rec.projectId = r.projectId;
                def.fields.forEach(f => { rec[f.k] = coerce(f, r[f.k]); });
                state[def.coll].push(rec);
            });
            state.counters[type] = Math.max(max, Math.floor(num((raw.counters || {})[type])));
        });
        return { state, skipped };
    }

    /* Business rules that apply to every form save. Returns a list of { k, msg }. */
    function validate(type, rec) {
        const errs = [];
        ENTITIES[type].fields.forEach(f => {
            if (!f.req) return;
            const v = rec[f.k];
            if (v === null || v === undefined || (typeof v === 'string' && !v.trim())) errs.push({ k: f.k, msg: 'Please complete this field.' });
        });
        const order = (a, b, label) => { if (rec[a] && rec[b] && rec[b] < rec[a]) errs.push({ k: b, msg: label + ' finish must be on or after the start.' }); };
        if (type === 'project') order('baselineStart', 'baselineEnd', 'Approved');
        if (type === 'task') { order('baselineStart', 'baselineEnd', 'Baseline'); order('start', 'end', 'Forecast'); }
        if (type === 'risk') {
            const s = r => r.l * r.i;
            if (s(rec.current) > s(rec.inherent)) errs.push({ k: 'current', msg: 'Current must sit at or below inherent, since inherent assumes zero controls.' });
            if (s(rec.target) > s(rec.inherent)) errs.push({ k: 'target', msg: 'Target must sit at or below inherent.' });
        }
        if (type === 'cost') {
            const total = Object.values(rec.months).reduce((a, m) => a + m.plan, 0);
            if (total && Math.abs(total - rec.estimate) >= 0.01) errs.push({ k: 'months', msg: 'Monthly estimates must add up to the estimate. Adjust a month or use Spread evenly.' });
        }
        if (type === 'report' && rec.overall !== 'Use calculated' && !rec.reason.trim()) errs.push({ k: 'reason', msg: 'Give a reason for overriding the calculated status.' });
        return errs;
    }

    return { ENTITIES, LIKELIHOOD, IMPACT, STAGES, DEFAULT_SETTINGS, blank, coerce, emptyState, normalise, validate, formatId, isDate };
});
