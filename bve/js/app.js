/**
 * Business Value Evaluator - main UI module.
 * Tabs: Evaluate (questionnaire + live score), Initiatives (saved evaluations,
 * portfolio quadrant, import/export), Admin (question & weighting editor).
 */

class BveApp {
    constructor() {
        this.store = window.bveStore;
        this.currentEditId = null;
        this.adminUnlocked = false;
        console.log('⚖️ BVE App constructed');
    }

    initialize() {
        this.setupTabs();
        this.renderEvaluateForm();
        this.renderInitiatives();
        this.renderAdmin();
        this.setupGlobalActions();
        console.log('✓ BVE App initialized');
    }

    /* ---------- tabs ---------- */

    setupTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });
    }

    switchTab(name) {
        document.querySelectorAll('.tab-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.tab === name));
        document.querySelectorAll('.tab-content').forEach(c =>
            c.classList.toggle('active', c.id === `${name}-tab`));
        if (name === 'initiatives') this.renderInitiatives();
        if (name === 'admin') this.renderAdmin();
    }

    /* ---------- evaluate tab ---------- */

    renderEvaluateForm() {
        const host = document.getElementById('questionSections');
        host.innerHTML = '';
        for (const dimKey of ['value', 'risk']) {
            const dim = this.store.config.dimensions[dimKey];
            const head = document.createElement('div');
            head.className = 'dimension-heading';
            head.innerHTML = `<h3>${dimKey === 'value' ? 'Reward' : 'Risk'} questions</h3>` +
                `<span class="dimension-tag ${dimKey}-tag">${dim.label}</span>`;
            host.appendChild(head);

            dim.questions.forEach(q => {
                const card = document.createElement('div');
                card.className = 'question-card';
                card.dataset.qid = q.id;
                const opts = q.options.map((o, i) =>
                    `<label class="option-pill" data-idx="${i}">` +
                    `<input type="radio" name="${q.id}" value="${i}">` +
                    `<span>${this.esc(o.label)}</span></label>`).join('');
                card.innerHTML =
                    `<div class="question-text"><span>${this.esc(q.text)}</span>` +
                    `<span class="question-weight">weight ${q.weight}</span></div>` +
                    `<div class="option-row">${opts}</div>`;
                host.appendChild(card);
            });
        }

        host.addEventListener('change', e => {
            if (e.target.matches('input[type="radio"]')) {
                const card = e.target.closest('.question-card');
                card.querySelectorAll('.option-pill').forEach(p =>
                    p.classList.toggle('selected', p.querySelector('input').checked));
                this.updateLiveScore();
            }
        });

        document.getElementById('saveEvaluationBtn').addEventListener('click', () => this.saveEvaluation());
        document.getElementById('clearEvaluationBtn').addEventListener('click', () => this.clearForm());
        this.updateLiveScore();
    }

    collectAnswers() {
        const answers = {};
        for (const dimKey of ['value', 'risk']) {
            for (const q of this.store.config.dimensions[dimKey].questions) {
                const checked = document.querySelector(`input[name="${CSS.escape(q.id)}"]:checked`);
                if (checked) answers[q.id] = parseInt(checked.value, 10);
            }
        }
        return answers;
    }

    questionCount() {
        return this.store.config.dimensions.value.questions.length +
               this.store.config.dimensions.risk.questions.length;
    }

    updateLiveScore() {
        const answers = this.collectAnswers();
        const valueScore = this.store.scoreDimension('value', answers);
        const riskScore = this.store.scoreDimension('risk', answers);
        const answered = Object.keys(answers).length;
        const total = this.questionCount();

        const note = document.getElementById('progressNote');
        const saveBtn = document.getElementById('saveEvaluationBtn');
        const complete = valueScore !== null && riskScore !== null;
        note.textContent = complete
            ? 'All questions answered - ready to save.'
            : `${answered} of ${total} questions answered. Answer all questions to save the evaluation.`;
        saveBtn.disabled = !complete;

        // Partial scores are still useful feedback while filling in
        const partial = dimKey => {
            let w = 0, s = 0;
            for (const q of this.store.config.dimensions[dimKey].questions) {
                const idx = answers[q.id];
                if (idx === undefined) continue;
                const weight = Math.max(0, parseFloat(q.weight) || 0);
                w += weight;
                s += weight * (parseFloat(q.options[idx].score) || 0);
            }
            return w > 0 ? Math.round((s / w) * 10) / 10 : null;
        };
        const v = valueScore !== null ? valueScore : partial('value');
        const r = riskScore !== null ? riskScore : partial('risk');

        document.getElementById('valueScoreNum').textContent = v === null ? '-' : v;
        document.getElementById('riskScoreNum').textContent = r === null ? '-' : r;
        document.getElementById('valueScoreFill').style.width = (v || 0) + '%';
        document.getElementById('riskScoreFill').style.width = (r || 0) + '%';

        const readout = document.getElementById('categoryReadout');
        if (v !== null && r !== null) {
            const cat = BveStore.categorise(v, r);
            const meta = BVE_CATEGORIES[cat];
            readout.innerHTML = `<strong><span class="category-badge cat-${cat}">${meta.label}</span></strong>${meta.hint}` +
                (valueScore === null || riskScore === null ? '<br><em>(provisional - not all questions answered)</em>' : '');
        } else {
            readout.innerHTML = '<strong>No category yet</strong>Answer some questions to see where this initiative lands.';
        }

        const preview = document.getElementById('evaluateQuadrant');
        const name = document.getElementById('initiativeName').value.trim() || 'This initiative';
        renderRiskValueQuadrant(preview, (v !== null && r !== null)
            ? [{ name, valueScore: v, riskScore: r, category: BveStore.categorise(v, r) }]
            : []);
    }

    saveEvaluation() {
        const name = document.getElementById('initiativeName').value.trim();
        if (!name) {
            this.alert('Give the initiative a name before saving.', 'error');
            document.getElementById('initiativeName').focus();
            return;
        }
        const answers = this.collectAnswers();
        const valueScore = this.store.scoreDimension('value', answers);
        const riskScore = this.store.scoreDimension('risk', answers);
        if (valueScore === null || riskScore === null) {
            this.alert('Answer all questions before saving.', 'error');
            return;
        }

        const now = new Date().toISOString();
        const evaluation = {
            id: this.currentEditId || this.store.generateId(),
            schema: 'zyantik-bve/1',
            name,
            description: document.getElementById('initiativeDescription').value.trim(),
            evaluatedAt: now,
            answers,
            valueScore,
            riskScore,
            category: BveStore.categorise(valueScore, riskScore),
            breakdown: {
                value: this.store.buildBreakdown('value', answers),
                risk: this.store.buildBreakdown('risk', answers)
            },
            linkedProject: null
        };
        this.store.upsertEvaluation(evaluation);
        this.alert(`Saved "${name}" (value ${valueScore}, risk ${riskScore}).`, 'success');
        this.clearForm();
        this.switchTab('initiatives');
    }

    clearForm() {
        this.currentEditId = null;
        document.getElementById('initiativeName').value = '';
        document.getElementById('initiativeDescription').value = '';
        document.querySelectorAll('#questionSections input[type="radio"]').forEach(i => { i.checked = false; });
        document.querySelectorAll('#questionSections .option-pill').forEach(p => p.classList.remove('selected'));
        document.getElementById('evaluateHeading').textContent = 'Evaluate an initiative';
        this.updateLiveScore();
    }

    editEvaluation(id) {
        const ev = this.store.getEvaluations().find(e => e.id === id);
        if (!ev) return;
        this.clearForm();
        this.currentEditId = id;
        document.getElementById('initiativeName').value = ev.name;
        document.getElementById('initiativeDescription').value = ev.description || '';
        for (const [qid, idx] of Object.entries(ev.answers || {})) {
            const input = document.querySelector(`input[name="${CSS.escape(qid)}"][value="${idx}"]`);
            if (input) {
                input.checked = true;
                input.closest('.option-pill').classList.add('selected');
            }
        }
        document.getElementById('evaluateHeading').textContent = `Re-evaluate: ${ev.name}`;
        this.updateLiveScore();
        this.switchTab('evaluate');
        window.scrollTo({ top: 0 });
    }

    /* ---------- initiatives tab ---------- */

    renderInitiatives() {
        const evaluations = this.store.getEvaluations();
        const listHost = document.getElementById('initiativesList');
        const chartHost = document.getElementById('initiativesQuadrant');

        if (evaluations.length === 0) {
            listHost.innerHTML = '<div class="empty-state"><p>No initiatives evaluated yet.<br>' +
                'Use the Evaluate tab to score your first initiative.</p></div>';
            chartHost.innerHTML = '';
            return;
        }

        const rows = evaluations
            .slice()
            .sort((a, b) => (b.valueScore - b.riskScore) - (a.valueScore - a.riskScore))
            .map(ev => {
                const meta = BVE_CATEGORIES[ev.category] || { label: ev.category };
                const date = (ev.evaluatedAt || '').slice(0, 10);
                return `<tr>
                    <td><strong>${this.esc(ev.name)}</strong>${ev.description ? `<br><span style="color:var(--text-secondary)">${this.esc(ev.description)}</span>` : ''}</td>
                    <td>${date}</td>
                    <td>${ev.valueScore}</td>
                    <td>${ev.riskScore}</td>
                    <td><span class="category-badge cat-${ev.category}">${meta.label}</span></td>
                    <td>
                        <button class="btn btn-sm" data-action="edit" data-id="${ev.id}">Re-evaluate</button>
                        <button class="btn btn-sm btn-danger" data-action="delete" data-id="${ev.id}">Delete</button>
                    </td>
                </tr>`;
            }).join('');

        listHost.innerHTML = `<div class="table-scroll"><table class="data-table">
            <thead><tr><th>Initiative</th><th>Evaluated</th><th>Value</th><th>Risk</th><th>Category</th><th></th></tr></thead>
            <tbody>${rows}</tbody></table></div>`;

        listHost.querySelectorAll('button[data-action]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.dataset.action === 'edit') this.editEvaluation(btn.dataset.id);
                if (btn.dataset.action === 'delete') {
                    const ev = this.store.getEvaluations().find(e => e.id === btn.dataset.id);
                    if (ev && confirm(`Delete the evaluation for "${ev.name}"?`)) {
                        this.store.deleteEvaluation(btn.dataset.id);
                        this.renderInitiatives();
                    }
                }
            });
        });

        renderRiskValueQuadrant(chartHost, evaluations.map(ev => ({
            name: ev.name,
            valueScore: ev.valueScore,
            riskScore: ev.riskScore,
            category: ev.category,
            tooltip: `${ev.name}\nValue ${ev.valueScore} / Risk ${ev.riskScore}\n${(BVE_CATEGORIES[ev.category] || {}).label || ''}`
        })));
    }

    setupGlobalActions() {
        document.getElementById('initiativeName').addEventListener('input', () => this.updateLiveScore());

        document.getElementById('exportEvaluationsBtn').addEventListener('click', () => {
            const payload = this.store.exportPayload();
            if (payload.evaluations.length === 0) {
                this.alert('Nothing to export yet.', 'info');
                return;
            }
            this.download(`zyantik_bve_evaluations_${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(payload, null, 2));
        });

        const importInput = document.getElementById('importEvaluationsInput');
        document.getElementById('importEvaluationsBtn').addEventListener('click', () => importInput.click());
        importInput.addEventListener('change', async e => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const count = this.store.importPayload(JSON.parse(await file.text()));
                this.alert(`Imported ${count} evaluation(s).`, 'success');
                this.renderInitiatives();
            } catch (err) {
                this.alert('Import failed: ' + err.message, 'error');
            }
        });
    }

    /* ---------- admin tab ---------- */

    async sha256(text) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }

    renderAdmin() {
        const locked = !!this.store.config.adminPinHash && !this.adminUnlocked;
        document.getElementById('adminLocked').style.display = locked ? 'block' : 'none';
        document.getElementById('adminPanel').style.display = locked ? 'none' : 'block';
        if (locked) {
            const btn = document.getElementById('adminUnlockBtn');
            btn.onclick = async () => {
                const pin = document.getElementById('adminPinInput').value;
                if (await this.sha256(pin) === this.store.config.adminPinHash) {
                    this.adminUnlocked = true;
                    document.getElementById('adminPinInput').value = '';
                    this.renderAdmin();
                } else {
                    this.alert('Incorrect PIN.', 'error');
                }
            };
            return;
        }
        this.renderAdminEditor();
    }

    renderAdminEditor() {
        const host = document.getElementById('adminQuestions');
        host.innerHTML = '';
        for (const dimKey of ['value', 'risk']) {
            const dim = this.store.config.dimensions[dimKey];
            const head = document.createElement('div');
            head.className = 'dimension-heading';
            head.innerHTML = `<h3>${dimKey === 'value' ? 'Reward' : 'Risk'} questions</h3>` +
                `<span class="dimension-tag ${dimKey}-tag">${dim.label}</span>` +
                `<button class="btn btn-sm" data-add-dim="${dimKey}">+ Add question</button>`;
            host.appendChild(head);
            dim.questions.forEach((q, qi) => host.appendChild(this.buildAdminQuestion(dimKey, q, qi)));
        }

        host.querySelectorAll('button[data-add-dim]').forEach(btn => {
            btn.addEventListener('click', () => {
                const dimKey = btn.dataset.addDim;
                this.store.config.dimensions[dimKey].questions.push({
                    id: `${dimKey === 'value' ? 'val' : 'rsk'}_custom_${Date.now()}`,
                    weight: 1,
                    text: 'New question',
                    options: [
                        { label: 'Low', score: 0 },
                        { label: 'Medium', score: 50 },
                        { label: 'High', score: 100 }
                    ]
                });
                this.renderAdminEditor();
            });
        });

        this.setupAdminActions();
    }

    buildAdminQuestion(dimKey, q, qi) {
        const el = document.createElement('div');
        el.className = 'admin-question';
        const options = q.options.map((o, oi) =>
            `<div class="admin-option-row">
                <input type="text" class="opt-label" data-oi="${oi}" value="${this.esc(o.label)}">
                <input type="number" class="opt-score" data-oi="${oi}" min="0" max="100" step="5" value="${o.score}">
                <span class="opt-score-label">score</span>
            </div>`).join('');
        el.innerHTML = `
            <div class="admin-question-head">
                <input type="text" class="q-text" value="${this.esc(q.text)}">
                <span class="weight-field"><label>Weight</label>
                    <input type="number" class="q-weight" min="0" max="10" step="0.5" value="${q.weight}"></span>
                <span class="weight-field"><label>Answers</label>
                    <select class="q-optcount"><option value="3"${q.options.length === 3 ? ' selected' : ''}>3</option><option value="5"${q.options.length === 5 ? ' selected' : ''}>5</option></select></span>
                <button class="btn btn-sm btn-danger q-delete">Remove</button>
            </div>
            <div class="admin-options">${options}</div>`;

        const questions = this.store.config.dimensions[dimKey].questions;
        el.querySelector('.q-text').addEventListener('input', e => { questions[qi].text = e.target.value; });
        el.querySelector('.q-weight').addEventListener('input', e => { questions[qi].weight = parseFloat(e.target.value) || 0; });
        el.querySelectorAll('.opt-label').forEach(inp =>
            inp.addEventListener('input', e => { questions[qi].options[e.target.dataset.oi].label = e.target.value; }));
        el.querySelectorAll('.opt-score').forEach(inp =>
            inp.addEventListener('input', e => {
                questions[qi].options[e.target.dataset.oi].score =
                    Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
            }));
        el.querySelector('.q-optcount').addEventListener('change', e => {
            const n = parseInt(e.target.value, 10);
            const old = questions[qi].options;
            const next = [];
            for (let i = 0; i < n; i++) {
                const score = Math.round((i / (n - 1)) * 100);
                next.push({ label: old[i] ? old[i].label : `Option ${i + 1}`, score });
            }
            questions[qi].options = next;
            this.renderAdminEditor();
        });
        el.querySelector('.q-delete').addEventListener('click', () => {
            if (questions.length <= 1) {
                this.alert('Each dimension needs at least one question.', 'error');
                return;
            }
            if (confirm(`Remove question "${questions[qi].text}"?`)) {
                questions.splice(qi, 1);
                this.renderAdminEditor();
            }
        });
        return el;
    }

    setupAdminActions() {
        const bind = (id, fn) => {
            const el = document.getElementById(id);
            el.onclick = fn; // onclick (not addEventListener) so re-renders don't stack handlers
        };

        bind('adminSaveBtn', () => {
            this.store.saveConfig();
            this.renderEvaluateForm();
            this.alert('Weightings and questions saved. New evaluations will use them.', 'success');
        });

        bind('adminResetBtn', () => {
            if (confirm('Reset all questions and weightings to the defaults? Saved evaluations are kept.')) {
                this.store.resetConfig();
                this.renderAdminEditor();
                this.renderEvaluateForm();
                this.alert('Configuration reset to defaults.', 'success');
            }
        });

        bind('adminRescoreBtn', () => {
            const list = this.store.getEvaluations();
            let updated = 0;
            for (const ev of list) {
                const v = this.store.scoreDimension('value', ev.answers || {});
                const r = this.store.scoreDimension('risk', ev.answers || {});
                if (v !== null && r !== null) {
                    ev.valueScore = v;
                    ev.riskScore = r;
                    ev.category = BveStore.categorise(v, r);
                    ev.breakdown = {
                        value: this.store.buildBreakdown('value', ev.answers),
                        risk: this.store.buildBreakdown('risk', ev.answers)
                    };
                    updated++;
                }
            }
            this.store.saveEvaluations(list);
            this.alert(`Re-scored ${updated} of ${list.length} saved initiative(s) with the current weightings.` +
                (updated < list.length ? ' Others no longer match the current question set - re-evaluate them.' : ''), 'success');
            this.renderInitiatives();
        });

        bind('adminExportConfigBtn', () => {
            this.download('zyantik_bve_config.json', JSON.stringify(
                { type: 'zyantik-bve-config', version: 1, config: this.store.config }, null, 2));
        });

        const cfgInput = document.getElementById('adminImportConfigInput');
        bind('adminImportConfigBtn', () => cfgInput.click());
        cfgInput.onchange = async e => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const data = JSON.parse(await file.text());
                const cfg = data.type === 'zyantik-bve-config' ? data.config : data;
                if (!cfg || !cfg.dimensions || !cfg.dimensions.value || !cfg.dimensions.risk) {
                    throw new Error('not a Business Value Evaluator configuration');
                }
                cfg.adminPinHash = this.store.config.adminPinHash; // an imported file must not change the PIN
                this.store.config = cfg;
                this.store.saveConfig();
                this.renderAdminEditor();
                this.renderEvaluateForm();
                this.alert('Configuration imported.', 'success');
            } catch (err) {
                this.alert('Config import failed: ' + err.message, 'error');
            }
        };

        bind('adminPinBtn', async () => {
            const pin = prompt(this.store.config.adminPinHash
                ? 'Enter a new admin PIN (leave empty to remove the PIN):'
                : 'Set an admin PIN for this browser (leave empty to cancel):');
            if (pin === null) return;
            if (pin === '') {
                if (this.store.config.adminPinHash && confirm('Remove the admin PIN?')) {
                    this.store.config.adminPinHash = null;
                    this.store.saveConfig();
                    this.alert('Admin PIN removed.', 'success');
                }
                return;
            }
            this.store.config.adminPinHash = await this.sha256(pin);
            this.store.saveConfig();
            this.adminUnlocked = true;
            this.alert('Admin PIN set. The Admin tab will ask for it in this browser from now on.', 'success');
        });
    }

    /* ---------- helpers ---------- */

    download(fileName, text) {
        const blob = new Blob([text], { type: 'application/json;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    alert(message, type = 'info') {
        const host = document.getElementById('alertContainer');
        const el = document.createElement('div');
        el.className = `alert ${type}`;
        el.textContent = message;
        host.appendChild(el);
        setTimeout(() => el.remove(), 5000);
    }

    esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
}

window.bveApp = new BveApp();
console.log('⚖️ BVE App module loaded');
