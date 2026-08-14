/**
 * Risk & Value Manager Module
 * Brings Business Value Evaluator (/bve/) evaluations into the portfolio view:
 * - reads evaluations saved in this browser (shared localStorage key) and
 *   imports evaluation JSON files exported from the evaluator
 * - links an evaluation to a loaded project so the original risk / reward
 *   assessment sits alongside the later detailed cost estimate
 * - plots every evaluated initiative on a risk / value quadrant, with bubble
 *   size showing the linked cost estimate
 */

const RV_EVAL_KEY = 'zyantik_bve_evaluations_v1';
const RV_EXPORT_TYPE = 'zyantik-bve-evaluations';

const RV_CATEGORIES = {
    'safe-bet':      { label: 'Safe Bet',      hint: 'low risk, high value - prioritise' },
    'strategic-bet': { label: 'Strategic Bet', hint: 'high risk, high value - de-risk first' },
    'fill-in':       { label: 'Fill-in',       hint: 'low risk, low value - when capacity allows' },
    'question-mark': { label: 'Question Mark', hint: 'high risk, low value - challenge or avoid' }
};

class RiskValueManager {
    constructor() {
        this.initialized = false;
        console.log('⚖️ Risk & Value Manager constructed');
    }

    initialize() {
        if (this.initialized) return;
        console.log('⚖️ Initializing Risk & Value Manager...');
        const importBtn = document.getElementById('importEvaluationsBtn');
        const importInput = document.getElementById('evaluationFileInput');
        if (importBtn && importInput) {
            importBtn.addEventListener('click', () => importInput.click());
            importInput.addEventListener('change', (e) => this.handleImportFile(e));
        }
        // Render on our own tab click too, so the tab keeps working even when a
        // browser still has a pre-Risk-&-Value portfolio_dashboard.js cached
        // (GitHub Pages caches JS for 10 minutes).
        const tabBtn = document.querySelector('.tab-btn[data-tab="riskvalue"]');
        if (tabBtn) {
            tabBtn.addEventListener('click', () => this.render());
        }
        this.initialized = true;
        console.log('✓ Risk & Value Manager initialized');
    }

    /* ---------- evaluation store (shared with /bve/) ---------- */

    getEvaluations() {
        try {
            const raw = localStorage.getItem(RV_EVAL_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            console.warn('Could not read evaluations', e);
            return [];
        }
    }

    saveEvaluations(list) {
        localStorage.setItem(RV_EVAL_KEY, JSON.stringify(list));
    }

    async handleImportFile(event) {
        const file = event.target.files[0];
        event.target.value = '';
        if (!file) return;
        try {
            const data = JSON.parse(await file.text());
            if (!data || data.type !== RV_EXPORT_TYPE || !Array.isArray(data.evaluations)) {
                throw new Error('Not a Business Value Evaluator export file');
            }
            const list = this.getEvaluations();
            let count = 0;
            for (const ev of data.evaluations) {
                if (!ev || !ev.id || typeof ev.valueScore !== 'number' || typeof ev.riskScore !== 'number') {
                    continue;
                }
                const idx = list.findIndex(e => e.id === ev.id);
                if (idx >= 0) {
                    // keep a link already made here unless the file has one
                    ev.linkedProject = ev.linkedProject || list[idx].linkedProject || null;
                    list[idx] = ev;
                } else {
                    list.push(ev);
                }
                count++;
            }
            this.saveEvaluations(list);
            this.showAlert(`Imported ${count} evaluation(s)`, 'success');
            this.render();
        } catch (error) {
            this.showAlert('Import failed: ' + error.message, 'error');
        }
    }

    setLink(evaluationId, projectName) {
        const list = this.getEvaluations();
        const ev = list.find(e => e.id === evaluationId);
        if (!ev) return;
        ev.linkedProject = projectName || null;
        this.saveEvaluations(list);
        this.render();
    }

    /**
     * Auto-link evaluations to loaded projects with the same name (case-insensitive)
     * so the common path needs no manual step.
     */
    autoLink(evaluations, projects) {
        let changed = false;
        for (const ev of evaluations) {
            if (ev.linkedProject) continue;
            const match = projects.find(p =>
                p.metadata.projectName.trim().toLowerCase() === (ev.name || '').trim().toLowerCase());
            if (match) {
                ev.linkedProject = match.metadata.projectName;
                changed = true;
            }
        }
        if (changed) this.saveEvaluations(evaluations);
    }

    /* ---------- rendering ---------- */

    render() {
        const projects = window.portfolioManager ? window.portfolioManager.getProjects() : [];
        const evaluations = this.getEvaluations();
        this.autoLink(evaluations, projects);
        this.renderTable(evaluations, projects);
        this.renderQuadrant(evaluations, projects);
    }

    findProject(projects, name) {
        return name ? projects.find(p => p.metadata.projectName === name) : null;
    }

    renderTable(evaluations, projects) {
        const host = document.getElementById('evaluationsTable');
        if (!host) return;

        if (evaluations.length === 0) {
            host.innerHTML = `<div class="empty-state">
                <p>No initiative evaluations found in this browser.<br>
                Score initiatives in the <a href="/bve/">Business Value Evaluator</a>, or import an
                evaluation JSON file exported from it.</p></div>`;
            return;
        }

        const esc = s => String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

        const rows = evaluations.map(ev => {
            const cat = RV_CATEGORIES[ev.category] || { label: ev.category || '-' };
            const linked = this.findProject(projects, ev.linkedProject);
            const options = ['<option value="">- not linked -</option>']
                .concat(projects.map(p => {
                    const name = p.metadata.projectName;
                    const sel = ev.linkedProject === name ? ' selected' : '';
                    return `<option value="${esc(name)}"${sel}>${esc(name)}</option>`;
                })).join('');
            const cost = linked
                ? this.formatCurrency(linked.costs.total)
                : (ev.linkedProject ? `<span title="Project '${esc(ev.linkedProject)}' is not loaded">${esc(ev.linkedProject)} (not loaded)</span>` : '-');
            return `<tr>
                <td><strong>${esc(ev.name)}</strong></td>
                <td>${(ev.evaluatedAt || '').slice(0, 10)}</td>
                <td>${ev.valueScore}</td>
                <td>${ev.riskScore}</td>
                <td><span class="rv-badge rv-${ev.category}">${cat.label}</span></td>
                <td><select class="rv-link-select" data-id="${esc(ev.id)}">${options}</select></td>
                <td>${cost}</td>
            </tr>`;
        }).join('');

        host.innerHTML = `<div class="rv-table-scroll"><table class="data-table">
            <thead><tr>
                <th>Initiative</th><th>Evaluated</th><th>Value</th><th>Risk</th>
                <th>Category</th><th>Linked project (cost estimate)</th><th>Estimated cost</th>
            </tr></thead>
            <tbody>${rows}</tbody></table></div>` +
            (projects.length === 0
                ? '<p class="rv-hint">Load project files on the Dashboard tab to link evaluations to their detailed cost estimates.</p>'
                : '');

        host.querySelectorAll('.rv-link-select').forEach(sel => {
            sel.addEventListener('change', () => this.setLink(sel.dataset.id, sel.value || null));
        });
    }

    renderQuadrant(evaluations, projects) {
        const host = document.getElementById('riskValueQuadrant');
        if (!host) return;
        if (evaluations.length === 0) {
            host.innerHTML = '';
            return;
        }

        // Bubble area encodes the linked cost estimate
        const costs = evaluations
            .map(ev => this.findProject(projects, ev.linkedProject))
            .filter(Boolean)
            .map(p => p.costs.total);
        const maxCost = Math.max(1, ...costs);

        const points = evaluations.map(ev => {
            const linked = this.findProject(projects, ev.linkedProject);
            const radius = linked
                ? 8 + 18 * Math.sqrt(linked.costs.total / maxCost)
                : 6;
            const cat = RV_CATEGORIES[ev.category] || { label: ev.category };
            const costLine = linked ? `\nEstimated cost: ${this.formatCurrency(linked.costs.total)}` : '\nNo linked cost estimate';
            return {
                name: ev.name,
                valueScore: ev.valueScore,
                riskScore: ev.riskScore,
                category: ev.category,
                radius,
                tooltip: `${ev.name}\nValue ${ev.valueScore} / Risk ${ev.riskScore} - ${cat.label}${costLine}`
            };
        });

        renderRiskValueQuadrant(host, points);
    }

    formatCurrency(value) {
        if (window.portfolioCostCalculator && window.portfolioCostCalculator.formatCurrency) {
            return window.portfolioCostCalculator.formatCurrency(value);
        }
        return '$' + (value || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });
    }

    showAlert(message, type) {
        const statusDiv = document.getElementById('rvStatus');
        if (statusDiv) {
            statusDiv.textContent = message;
            statusDiv.className = `upload-status ${type}`;
            statusDiv.style.display = 'block';
            if (type === 'success') {
                setTimeout(() => { statusDiv.style.display = 'none'; }, 5000);
            }
        }
        console.log(`[Risk & Value] ${message}`);
    }
}

window.riskValueManager = new RiskValueManager();

// Self-initialize as a fallback: portfolio_init.js normally calls initialize(),
// but a stale cached copy of it (pre-Risk-&-Value) never would, leaving the
// Import button dead. initialize() is guarded, so running twice is harmless.
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.riskValueManager.initialize());
} else {
    window.riskValueManager.initialize();
}

console.log('⚖️ Risk & Value Manager module loaded');
