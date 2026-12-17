/* Persistence: everything lives in this browser's localStorage.
   Key `zyantik_ppm_v1`, export file type `zyantik-ppm`. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
    else root.PPMStore = factory(root.PPMModel);
})(typeof self !== 'undefined' ? self : this, function (M) {
    'use strict';
    const KEY = 'zyantik_ppm_v1', RECOVERY = 'zyantik_ppm_v1_recovery', FILE_TYPE = 'zyantik-ppm';

    function create(storage) {
        let state = M.emptyState();
        const list = type => state[M.ENTITIES[type].coll];
        const get = (type, id) => list(type).find(r => r.id === id) || null;

        /* Returns '' or a message describing what needed recovery. */
        function load() {
            state = M.emptyState();
            let raw;
            try { raw = storage.getItem(KEY); } catch (e) { return 'This browser is blocking storage. Export your work before closing the page.'; }
            if (!raw) return '';
            const keepCopy = () => { try { storage.setItem(RECOVERY, raw); } catch (e) { /* storage full: the original stays until the next save */ } };
            try {
                const r = M.normalise(JSON.parse(raw));
                state = r.state;
                if (!r.skipped.length) return '';
                keepCopy();
                return 'Set aside ' + r.skipped.length + ' unreadable records. The original is kept in browser storage as ' + RECOVERY + '.';
            } catch (e) {
                keepCopy();
                return 'Saved data was unreadable. The original is kept in browser storage as ' + RECOVERY + '.';
            }
        }

        /* Apply a change, save it, and roll back when a rule or the browser refuses. */
        function commit(change) {
            const before = JSON.stringify(state);
            try {
                const result = change();
                storage.setItem(KEY, JSON.stringify(state));
                return result;
            } catch (e) {
                state = JSON.parse(before);
                throw e.rule ? e : new Error('The browser refused to save. Export your data and free some storage.');
            }
        }
        const refuse = msg => { const e = new Error(msg); e.rule = true; throw e; };

        function save(type, rec) {
            return commit(() => {
                const def = M.ENTITIES[type], clean = {};
                def.fields.forEach(f => { clean[f.k] = M.coerce(f, rec[f.k]); });
                if (def.child) {
                    if (!get('project', rec.projectId)) refuse('The project for this record has been removed.');
                    clean.projectId = rec.projectId;
                }
                if (rec.id) {
                    const i = list(type).findIndex(r => r.id === rec.id);
                    if (i < 0) refuse('This record was removed in another tab.');
                    list(type)[i] = Object.assign({ id: rec.id }, clean);
                    return rec.id;
                }
                const id = M.formatId(type, ++state.counters[type]);
                list(type).push(Object.assign({ id }, clean));
                return id;
            });
        }

        function remove(type, id) {
            commit(() => {
                if (type === 'portfolio' && (state.programs.some(p => p.portfolioId === id) || state.projects.some(p => p.parentId === id)))
                    refuse('Move or delete the programs and projects in this portfolio first.');
                if (type === 'program' && state.projects.some(p => p.parentId === id))
                    refuse('Move or delete the projects in this program first.');
                if (type === 'project') Object.values(M.ENTITIES).filter(e => e.child).forEach(e => {
                    state[e.coll] = state[e.coll].filter(r => r.projectId !== id);
                });
                if (type === 'task') state.tasks.forEach(t => { t.dependsOn = t.dependsOn.filter(d => d !== id); });
                if (type === 'risk') state.issues.forEach(i => { if (i.riskId === id) i.riskId = ''; });
                const c = M.ENTITIES[type].coll;
                state[c] = state[c].filter(r => r.id !== id);
            });
        }

        function parseImport(text) {
            let raw;
            try { raw = JSON.parse(text); } catch (e) { throw new Error('This file is unreadable as JSON.'); }
            if (!raw || raw.type !== FILE_TYPE || !raw.data) throw new Error('Choose a file exported from this tool.');
            return M.normalise(raw.data);
        }

        return {
            load, get, save, remove, parseImport,
            state: () => state,
            isEmpty: () => Object.keys(M.ENTITIES).every(t => !list(t).length),
            replace: raw => commit(() => { state = M.normalise(raw).state; }),
            saveSettings: s => commit(() => { state.settings = M.normalise({ settings: s }).state.settings; }),
            exportText: () => JSON.stringify({ type: FILE_TYPE, version: 1, exported: new Date().toISOString(), data: state }, null, 2)
        };
    }
    return { create, KEY };
});
