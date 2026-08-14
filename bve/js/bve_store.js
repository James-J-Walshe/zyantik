/**
 * BVE Store Module
 * Question configuration (with admin-adjustable weightings), weighted scoring,
 * and the saved-evaluations store.
 *
 * Evaluations are persisted in localStorage under BveStore.EVAL_KEY. The
 * Portfolio Cost Management tool (/pt/) reads the same key on the same origin,
 * so evaluations saved here appear there without any export step.
 */

const BVE_CONFIG_KEY = 'zyantik_bve_config_v1';
const BVE_EVAL_KEY = 'zyantik_bve_evaluations_v1';
const BVE_EXPORT_TYPE = 'zyantik-bve-evaluations';

const BVE_CATEGORIES = {
    'safe-bet':       { label: 'Safe Bet',       hint: 'Low risk, high value - prioritise',                colorVar: '--success' },
    'strategic-bet':  { label: 'Strategic Bet',  hint: 'High risk, high value - de-risk before committing', colorVar: '--warning' },
    'fill-in':        { label: 'Fill-in',        hint: 'Low risk, low value - do when capacity allows',     colorVar: '--info' },
    'question-mark':  { label: 'Question Mark',  hint: 'High risk, low value - challenge or avoid',         colorVar: '--danger' }
};

function bveDefaultConfig() {
    const opts3 = (a, b, c) => [
        { label: a, score: 0 }, { label: b, score: 50 }, { label: c, score: 100 }
    ];
    const opts5 = (a, b, c, d, e) => [
        { label: a, score: 0 }, { label: b, score: 25 }, { label: c, score: 50 },
        { label: d, score: 75 }, { label: e, score: 100 }
    ];

    return {
        version: 1,
        adminPinHash: null,
        dimensions: {
            value: {
                label: 'Value',
                questions: [
                    { id: 'val_strategic', weight: 3, text: 'How strongly does this initiative align with current strategic objectives?',
                      options: opts5('Not aligned', 'Loosely aligned', 'Supports an objective', 'Directly advances an objective', 'Core to the strategy') },
                    { id: 'val_financial', weight: 3, text: 'What scale of financial benefit (revenue uplift or cost saving) is expected?',
                      options: opts5('Negligible', 'Minor', 'Moderate', 'Significant', 'Transformational') },
                    { id: 'val_customer', weight: 2, text: 'What impact will this have on customers or end users?',
                      options: opts5('None', 'Slight improvement', 'Noticeable improvement', 'Major improvement', 'Game-changing') },
                    { id: 'val_urgency', weight: 2, text: 'What happens if the initiative is not done?',
                      options: opts3('Nothing significant', 'Gradual decline or missed opportunity', 'Severe consequences (regulatory, contractual or market)') },
                    { id: 'val_reach', weight: 1, text: 'How much of the organisation benefits?',
                      options: opts3('A single team', 'A division or several teams', 'The whole organisation') },
                    { id: 'val_speed', weight: 1, text: 'How quickly would benefits be realised?',
                      options: opts3('More than 2 years', '6-24 months', 'Within 6 months') }
                ]
            },
            risk: {
                label: 'Risk',
                questions: [
                    { id: 'rsk_complexity', weight: 3, text: 'How complex is the delivery (scope, integrations, number of parties)?',
                      options: opts5('Very simple', 'Simple', 'Moderate', 'Complex', 'Highly complex') },
                    { id: 'rsk_novelty', weight: 2, text: 'How new is the technology or approach to the organisation?',
                      options: opts5('Business as usual', 'Minor new elements', 'A mix of proven and new', 'Largely new to us', 'Unproven or experimental') },
                    { id: 'rsk_change', weight: 2, text: 'How much organisational change (process, people, ways of working) is required?',
                      options: opts5('None', 'Minor', 'Moderate', 'Substantial', 'Transformational') },
                    { id: 'rsk_dependency', weight: 2, text: 'How dependent is success on parties or decisions outside our control?',
                      options: opts3('Largely self-contained', 'Some external dependencies', 'Heavily dependent on others') },
                    { id: 'rsk_cost', weight: 2, text: 'How well understood are the likely costs?',
                      options: opts3('Well understood', 'Rough estimate only', 'Largely unknown') },
                    { id: 'rsk_capability', weight: 1, text: 'Do we have the skills and capacity to deliver it?',
                      options: opts3('Yes, available now', 'Partially - some gaps', 'No - major gaps') }
                ]
            }
        }
    };
}

class BveStore {
    constructor() {
        this.config = this.loadConfig();
        console.log('🗄️ BVE Store constructed');
    }

    /* ---------- configuration ---------- */

    loadConfig() {
        try {
            const raw = localStorage.getItem(BVE_CONFIG_KEY);
            if (raw) {
                const cfg = JSON.parse(raw);
                if (cfg && cfg.dimensions && cfg.dimensions.value && cfg.dimensions.risk) {
                    return cfg;
                }
            }
        } catch (e) {
            console.warn('Could not read stored config, using defaults', e);
        }
        return bveDefaultConfig();
    }

    saveConfig() {
        localStorage.setItem(BVE_CONFIG_KEY, JSON.stringify(this.config));
    }

    resetConfig() {
        const pin = this.config.adminPinHash;
        this.config = bveDefaultConfig();
        this.config.adminPinHash = pin; // a reset of questions should not drop the admin PIN
        this.saveConfig();
    }

    /* ---------- scoring ---------- */

    /**
     * answers: { questionId: optionIndex }
     * Returns a 0-100 weighted score, or null if any question is unanswered.
     */
    scoreDimension(dimKey, answers) {
        const questions = this.config.dimensions[dimKey].questions;
        let weightSum = 0;
        let scoreSum = 0;
        for (const q of questions) {
            const idx = answers[q.id];
            if (idx === undefined || idx === null || !q.options[idx]) {
                return null;
            }
            const w = Math.max(0, parseFloat(q.weight) || 0);
            weightSum += w;
            scoreSum += w * (parseFloat(q.options[idx].score) || 0);
        }
        if (weightSum === 0) return 0;
        return Math.round((scoreSum / weightSum) * 10) / 10;
    }

    static categorise(valueScore, riskScore) {
        const highValue = valueScore >= 50;
        const highRisk = riskScore >= 50;
        if (highValue && !highRisk) return 'safe-bet';
        if (highValue && highRisk) return 'strategic-bet';
        if (!highValue && !highRisk) return 'fill-in';
        return 'question-mark';
    }

    /** Per-question breakdown snapshot stored with each evaluation. */
    buildBreakdown(dimKey, answers) {
        return this.config.dimensions[dimKey].questions.map(q => {
            const idx = answers[q.id];
            const opt = q.options[idx];
            return {
                id: q.id,
                question: q.text,
                weight: q.weight,
                answer: opt ? opt.label : null,
                score: opt ? opt.score : null
            };
        });
    }

    /* ---------- evaluations ---------- */

    getEvaluations() {
        try {
            const raw = localStorage.getItem(BVE_EVAL_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            console.warn('Could not read evaluations', e);
            return [];
        }
    }

    saveEvaluations(list) {
        localStorage.setItem(BVE_EVAL_KEY, JSON.stringify(list));
    }

    upsertEvaluation(evaluation) {
        const list = this.getEvaluations();
        const idx = list.findIndex(e => e.id === evaluation.id);
        if (idx >= 0) {
            // keep any project link made in the portfolio tool
            evaluation.linkedProject = list[idx].linkedProject || evaluation.linkedProject || null;
            list[idx] = evaluation;
        } else {
            list.push(evaluation);
        }
        this.saveEvaluations(list);
        return evaluation;
    }

    deleteEvaluation(id) {
        this.saveEvaluations(this.getEvaluations().filter(e => e.id !== id));
    }

    generateId() {
        return `bve_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /* ---------- import / export ---------- */

    exportPayload() {
        return {
            type: BVE_EXPORT_TYPE,
            version: 1,
            exportedAt: new Date().toISOString(),
            evaluations: this.getEvaluations()
        };
    }

    /**
     * Merge evaluations from an export file. Returns the number imported.
     * Records with a matching id are replaced; others are appended.
     */
    importPayload(data) {
        if (!data || data.type !== BVE_EXPORT_TYPE || !Array.isArray(data.evaluations)) {
            throw new Error('Not a Business Value Evaluator export file');
        }
        const list = this.getEvaluations();
        let count = 0;
        for (const ev of data.evaluations) {
            if (!ev || !ev.id || typeof ev.valueScore !== 'number' || typeof ev.riskScore !== 'number') {
                continue;
            }
            const idx = list.findIndex(e => e.id === ev.id);
            if (idx >= 0) list[idx] = ev; else list.push(ev);
            count++;
        }
        this.saveEvaluations(list);
        return count;
    }
}

window.bveStore = new BveStore();
window.BveStore = BveStore;
window.BVE_CATEGORIES = BVE_CATEGORIES;
console.log('🗄️ BVE Store module loaded');
