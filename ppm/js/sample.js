/* Fictional sample data. Dates are relative to today so the demo always looks current. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'), require('./calc.js'));
    else root.PPMSample = factory(root.PPMModel, root.PPMCalc);
})(typeof self !== 'undefined' ? self : this, function (M, C) {
    'use strict';

    return function build(today) {
        const raw = M.emptyState();
        const d = n => C.addDays(today, n);
        const add = (type, rec) => {
            const list = raw[M.ENTITIES[type].coll];
            const id = M.formatId(type, list.length + 1);
            list.push(Object.assign(M.blank(type, today), { id }, rec));
            return id;
        };

        /* Spread an estimate by month, with actuals to last month at `burn` times plan. */
        function months(start, end, estimate, burn) {
            const keys = C.monthsBetween(d(start), d(end)), now = today.slice(0, 7), out = {};
            const each = Math.floor(estimate / keys.length);
            keys.forEach((m, i) => {
                const plan = i === keys.length - 1 ? estimate - each * (keys.length - 1) : each;
                out[m] = { plan, actual: m < now ? Math.round(plan * burn) : 0 };
            });
            return out;
        }
        const cost = (projectId, name, category, treatment, estimate, start, end, burn, basis, etc) =>
            add('cost', { projectId, name, category, treatment, estimate, basis, confidence: burn ? 'Definitive' : 'Budget', months: months(start, end, estimate, burn), etc: etc === undefined ? null : etc });
        const task = (projectId, name, type, owner, b0, b1, f0, f1, percent, critical, dependsOn) =>
            add('task', { projectId, name, type, owner, baselineStart: type === 'Task' ? d(b0) : '', baselineEnd: d(b1), start: type === 'Task' ? d(f0) : '', end: d(f1), percent, critical: critical ? 'Yes' : 'No', dependsOn: dependsOn || [] });
        const r = (l, i) => ({ l, i });

        const pf1 = add('portfolio', { name: 'Digital and Technology', owner: 'Chief Information Officer', funding: 6500000, description: 'Technology investments that modernise core platforms and services.', objectives: 'Make services simpler for customers. Reduce technology risk. Lower the cost to operate.' });
        const pf2 = add('portfolio', { name: 'Workplace and Operations', owner: 'Chief Operating Officer', funding: 1800000, description: 'Investments in places, people and operational efficiency.', objectives: 'Provide safe and efficient workplaces. Lift operational productivity.' });
        const pg1 = add('program', { name: 'Customer Experience Uplift', portfolioId: pf1, manager: 'Priya Nair', sponsor: 'Chief Customer Officer', outcomes: 'Customers complete their most common tasks online in one visit.' });
        const pg2 = add('program', { name: 'Core Platform Renewal', portfolioId: pf1, manager: 'Tom Alder', sponsor: 'Chief Information Officer', outcomes: 'Core systems are supported, secure and cheaper to run.' });
        const pg3 = add('program', { name: 'Workplace Modernisation', portfolioId: pf2, manager: 'Grace Lim', sponsor: 'Chief Operating Officer', outcomes: 'Three sites operate from one modern standard.' });

        const project = (name, parentId, o) => add('project', Object.assign({
            name, parentId, options: 'Stay as is, extend the current solution, or replace. Replacement gave the best value over five years.',
            scopeIn: 'Design, build, testing, training and rollout.', scopeOut: 'Changes to adjacent systems beyond the agreed interfaces.',
            assumptions: 'Business subject matter experts are available two days a week.'
        }, o));

        /* 1. Customer portal: healthy */
        const p1 = project('Customer Self Service Portal', pg1, {
            description: 'A secure online portal for customers to lodge, track and pay in one place.', sponsor: 'Chief Customer Officer', manager: 'Sam Okafor', stage: 'Deliver', priority: 'High', category: 'Strategic growth',
            justification: 'Phone enquiries grow 12% a year. A self service channel absorbs the growth and frees staff for complex cases.', alignment: 'Make services simpler for customers.',
            benefits: 'Reduce status enquiry calls by 40% from 9,000 a month within 12 months. Owner: Head of Service.', success: '60% of lodgements arrive online within six months of launch.',
            baselineStart: d(-150), baselineEnd: d(120), budget: 1450000, contingency: 145000
        });
        const a1 = task(p1, 'Discovery and design', 'Task', 'Sam Okafor', -150, -90, -150, -91, 100, true);
        const a2 = task(p1, 'Design approved', 'Gate', 'Chief Customer Officer', 0, -88, 0, -88, 100, true, [a1]);
        const a3 = task(p1, 'Build release one', 'Task', 'Mei Tan', -87, 25, -87, 25, 78, true, [a2]);
        const a4 = task(p1, 'Testing and accessibility review', 'Task', 'Luca Moretti', 26, 75, 26, 77, 0, true, [a3]);
        const a5 = task(p1, 'Pilot with 200 customers', 'Task', 'Sam Okafor', 78, 108, 78, 110, 0, true, [a4]);
        task(p1, 'Portal live', 'Milestone', 'Sam Okafor', 0, 120, 0, 122, 0, true, [a5]);
        cost(p1, 'Product and delivery team', 'Internal labour', 'Opex', 620000, -150, 120, 0.97, 'Rate card and team plan');
        cost(p1, 'Portal build partner', 'Vendor services', 'Capex', 640000, -90, 110, 1.02, 'Fixed price contract');
        cost(p1, 'Platform subscription', 'Software and licences', 'Opex', 190000, -60, 120, 1, 'Vendor quote');
        add('risk', {
            projectId: p1, title: 'Low customer adoption', event: 'customers continue to call after the portal launches', cause: 'limited awareness and low confidence with online services', consequence: 'benefits arriving later than the business case assumes',
            category: 'People and change', owner: 'Priya Nair', raised: d(-120), nextReview: d(12), inherent: r(4, 4), current: r(3, 3), target: r(2, 3), strategy: 'Reduce', plan: 'Prove adoption in the pilot, then scale communications.',
            controls: [{ name: 'Usability testing each sprint', type: 'Preventive', owner: 'Mei Tan', effectiveness: 'Effective' }],
            actions: [{ action: 'Run assisted digital sessions at two service centres', owner: 'Priya Nair', due: d(60), status: 'In progress' }]
        });
        add('issue', { projectId: p1, title: 'Payment gateway certificate approval', description: 'The bank requires a second security attestation.', impact: 'Two days of testing effort.', priority: 'Low', category: 'Supplier', owner: 'Luca Moretti', raised: d(-8), due: d(14), status: 'In progress' });
        add('report', { projectId: p1, date: d(-9), author: 'Sam Okafor', summary: 'On track for launch with a two day movement held inside the plan. Support is requested to release pilot customers.', achievements: 'Lodgement and tracking features complete.', next: 'Finish payments and enter system testing.', decisions: 'Confirm the pilot group by the end of next month.' });

        /* 2. Contact centre: amber on schedule and risk */
        const p2 = project('Contact Centre Replacement', pg1, {
            description: 'Replace the ageing phone platform with a cloud contact centre.', sponsor: 'Chief Customer Officer', manager: 'Hannah Reid', stage: 'Deliver', priority: 'High', category: 'Maintain and sustain',
            justification: 'Vendor support for the current platform ends next year. Extended support costs three times the current rate.', alignment: 'Reduce technology risk.',
            benefits: 'Save $210,000 a year in support. Owner: Head of Service.', success: 'All queues migrated with average wait time held or improved.',
            baselineStart: d(-110), baselineEnd: d(90), budget: 820000, contingency: 90000
        });
        const b1 = task(p2, 'Vendor onboarding', 'Task', 'Hannah Reid', -110, -70, -110, -62, 100, true);
        const b2 = task(p2, 'Configure queues and call flows', 'Task', 'Ravi Shah', -69, 10, -61, 24, 60, true, [b1]);
        const b3 = task(p2, 'Integrate customer records', 'Task', 'Ravi Shah', -30, 30, -20, 42, 35, false, [b1]);
        const b4 = task(p2, 'Staff training', 'Task', 'Hannah Reid', 31, 70, 43, 84, 0, false, [b3]);
        task(p2, 'Cutover complete', 'Milestone', 'Hannah Reid', 0, 90, 0, 104, 0, true, [b2, b4]);
        cost(p2, 'Implementation partner', 'Vendor services', 'Capex', 430000, -110, 90, 1.05, 'Contracted milestones', 255000);
        cost(p2, 'Project team', 'Internal labour', 'Opex', 250000, -110, 90, 1.0, 'Rate card and team plan');
        cost(p2, 'Cloud licences', 'Software and licences', 'Opex', 140000, -60, 90, 1.0, 'Vendor quote');
        add('risk', {
            projectId: p2, title: 'Customer record integration delay', event: 'the customer record interface is delivered late', cause: 'shared developers being committed to the finance platform', consequence: 'agents working across two screens at launch',
            category: 'Technology', owner: 'Ravi Shah', raised: d(-80), nextReview: d(6), inherent: r(4, 4), current: r(3, 4), target: r(2, 3), strategy: 'Reduce', plan: 'Secure a dedicated developer and prove the interface early.',
            controls: [{ name: 'Weekly cross project resource review', type: 'Detective', owner: 'Priya Nair', effectiveness: 'Partially effective' }],
            actions: [{ action: 'Contract a dedicated integration developer', owner: 'Hannah Reid', due: d(10), status: 'In progress' }]
        });
        add('issue', { projectId: p2, title: 'Training rooms double booked', description: 'Two of five training weeks clash with an audit.', impact: 'Training moves by one week.', priority: 'Medium', category: 'Resource', owner: 'Hannah Reid', raised: d(-12), due: d(9), status: 'Open' });
        add('report', { projectId: p2, date: d(-14), author: 'Hannah Reid', summary: 'Cutover is forecast two weeks late after a slow vendor start. A dedicated integration developer will hold the new date.', achievements: 'Vendor environment accepted.', next: 'Complete call flows for the first three queues.', decisions: 'Endorse the revised cutover date at the next program board.' });

        /* 3. Finance platform: red */
        const p3 = project('Finance Platform Replacement', pg2, {
            description: 'Replace the general ledger, payables and procurement systems with one cloud platform.', sponsor: 'Chief Financial Officer', manager: 'Daniel Brandt', stage: 'Deliver', priority: 'Critical', category: 'Mandatory or compliance',
            justification: 'The current ledger leaves support in 18 months. Two audit findings depend on its replacement.', alignment: 'Reduce technology risk. Lower the cost to operate.',
            benefits: 'Close month end in 4 days, down from 9. Owner: Financial Controller.', success: 'Clean audit opinion for the first full year of operation.',
            baselineStart: d(-240), baselineEnd: d(130), budget: 2600000, contingency: 260000
        });
        const c1 = task(p3, 'Requirements and design', 'Task', 'Daniel Brandt', -240, -150, -240, -128, 100, true);
        const c2 = task(p3, 'Configure ledger and payables', 'Task', 'Aisha Khan', -149, -20, -127, 18, 72, true, [c1]);
        const c3 = task(p3, 'Data migration rehearsal', 'Milestone', 'Aisha Khan', 0, -28, 0, -19, 0, true, [c1]);
        const c4 = task(p3, 'User acceptance testing', 'Task', 'Daniel Brandt', -10, 70, 28, 128, 0, true, [c2, c3]);
        task(p3, 'Go live', 'Milestone', 'Chief Financial Officer', 0, 130, 0, 188, 0, true, [c4]);
        cost(p3, 'Systems integrator', 'Vendor services', 'Capex', 1500000, -240, 130, 1.18, 'Contract with variations', 760000);
        cost(p3, 'Project team and backfill', 'Internal labour', 'Opex', 720000, -240, 130, 1.1, 'Rate card and team plan', 340000);
        cost(p3, 'Platform licences', 'Software and licences', 'Opex', 380000, -180, 130, 1, 'Vendor quote');
        add('risk', {
            projectId: p3, title: 'Migrated balances fail to reconcile', event: 'opening balances differ from the old ledger at cutover', cause: 'inconsistent supplier records built up over 14 years', consequence: 'a delayed go live and a qualified audit opinion',
            category: 'Financial', owner: 'Aisha Khan', raised: d(-160), nextReview: d(3), inherent: r(5, 5), current: r(4, 5), target: r(2, 4), strategy: 'Reduce', plan: 'Cleanse supplier data, then complete three full rehearsals with sign off from finance.',
            controls: [{ name: 'Automated reconciliation report', type: 'Detective', owner: 'Aisha Khan', effectiveness: 'Partially effective' }, { name: 'Finance sign off at each rehearsal', type: 'Preventive', owner: 'Financial Controller', effectiveness: 'To be tested' }],
            actions: [{ action: 'Cleanse the top 2,000 supplier records', owner: 'Aisha Khan', due: d(-6), status: 'In progress' }, { action: 'Complete the second rehearsal', owner: 'Daniel Brandt', due: d(24), status: 'Open' }]
        });
        const rk = add('risk', {
            projectId: p3, title: 'Key consultant departure', event: 'the lead payables consultant leaves mid build', cause: 'a tight contractor market', consequence: 'rework and a three week delay',
            category: 'Supplier', owner: 'Daniel Brandt', raised: d(-130), nextReview: d(30), inherent: r(3, 4), current: r(3, 4), target: r(2, 3), strategy: 'Transfer', plan: 'Hold the integrator to its key person clause.', status: 'Occurred',
            controls: [{ name: 'Key person clause in contract', type: 'Corrective', owner: 'Procurement', effectiveness: 'Partially effective' }], actions: []
        });
        add('issue', { projectId: p3, title: 'Lead payables consultant has left', description: 'The consultant finished last week with three interfaces part built.', impact: 'Acceptance testing moves by at least three weeks.', priority: 'Critical', category: 'Supplier', owner: 'Daniel Brandt', raised: d(-21), due: d(-4), status: 'Escalated', escalatedTo: 'Chief Financial Officer', riskId: rk, resolution: 'The integrator has offered two replacements. Interviews are this week.' });
        add('report', { projectId: p3, date: d(-6), author: 'Daniel Brandt', summary: 'Go live is forecast eight weeks late and the forecast exceeds budget. The sponsor is asked to choose between reduced scope and added funding.', achievements: 'General ledger configuration accepted.', next: 'Appoint the replacement consultant and rerun the migration rehearsal.', decisions: 'Choose a recovery option at the next steering committee.' });

        /* 4. Identity: amber, with a visible override */
        const p4 = project('Identity and Access Uplift', pg2, {
            description: 'Single sign on and multi factor authentication across all staff systems.', sponsor: 'Chief Information Officer', manager: 'Nadia Petrov', stage: 'Plan', priority: 'High', category: 'Mandatory or compliance',
            justification: 'A security review rated access control as the top exposure.', alignment: 'Reduce technology risk.', benefits: 'All staff accounts protected by multi factor authentication. Owner: Head of Security.', success: '100% of staff systems behind single sign on.',
            baselineStart: d(-35), baselineEnd: d(170), budget: 540000, contingency: 60000
        });
        const e1 = task(p4, 'System inventory and design', 'Task', 'Nadia Petrov', -35, 15, -35, 15, 72, true);
        const e2 = task(p4, 'Plan approved', 'Gate', 'Chief Information Officer', 0, 20, 0, 20, 0, true, [e1]);
        task(p4, 'Roll out in four waves', 'Task', 'Nadia Petrov', 21, 170, 21, 170, 0, true, [e2]);
        cost(p4, 'Security engineers', 'Contractors', 'Opex', 330000, -35, 170, 1, 'Panel rates');
        cost(p4, 'Identity platform', 'Software and licences', 'Opex', 210000, 20, 170, 0, 'Vendor quote');
        add('risk', {
            projectId: p4, title: 'Older systems unable to support single sign on', event: 'some older systems need custom connectors', cause: 'authentication methods that predate current standards', consequence: 'extra cost and a longer final wave',
            category: 'Security and privacy', owner: 'Nadia Petrov', raised: d(-25), nextReview: d(15), inherent: r(4, 4), current: r(4, 3), target: r(2, 3), plan: 'Test the oldest systems first and size the connector work.',
            controls: [{ name: 'Architecture review of each system', type: 'Detective', owner: 'Head of Security', effectiveness: 'Effective' }],
            actions: [{ action: 'Prove a connector on the oldest system', owner: 'Nadia Petrov', due: d(18), status: 'Open' }]
        });
        add('report', { projectId: p4, date: d(-5), author: 'Nadia Petrov', overall: 'Green', reason: 'The open High risk has a funded action due within three weeks.', summary: 'Design is on schedule. One High risk is being tested through a connector trial.', achievements: 'Inventory of 46 systems complete.', next: 'Seek plan approval.', decisions: 'Approve the delivery plan at the gate.' });

        /* 5. Office refit: healthy, report overdue */
        const p5 = project('Regional Office Refit', pg3, {
            description: 'Refit three regional offices to the new workplace standard.', sponsor: 'Chief Operating Officer', manager: 'Ben Castellano', stage: 'Deliver', priority: 'Medium', category: 'Operational improvement',
            justification: 'Leases renew this year, which makes it the lowest cost time to consolidate floor space.', alignment: 'Provide safe and efficient workplaces.', benefits: 'Reduce floor space by 25%. Owner: Head of Property.', success: 'Three sites open with staff satisfaction above 75%.',
            baselineStart: d(-95), baselineEnd: d(80), budget: 960000, contingency: 100000
        });
        const f1 = task(p5, 'Site one works', 'Task', 'Ben Castellano', -95, -30, -95, -32, 100, true);
        const f2 = task(p5, 'Site two works', 'Task', 'Ben Castellano', -29, 25, -31, 24, 60, true, [f1]);
        const f3 = task(p5, 'Site three works', 'Task', 'Ben Castellano', 26, 78, 26, 78, 0, true, [f2]);
        task(p5, 'All sites open', 'Milestone', 'Grace Lim', 0, 80, 0, 80, 0, true, [f3]);
        cost(p5, 'Construction contractor', 'Vendor services', 'Capex', 780000, -95, 80, 0.98, 'Tendered price');
        cost(p5, 'Furniture and technology', 'Hardware', 'Capex', 180000, -40, 80, 0.95, 'Supplier quote');
        add('risk', {
            projectId: p5, title: 'Material price increases', event: 'material prices rise before site three orders', cause: 'supplier price reviews each quarter', consequence: 'a draw on contingency',
            category: 'Financial', owner: 'Ben Castellano', raised: d(-90), nextReview: d(20), inherent: r(4, 3), current: r(2, 3), target: r(2, 3), strategy: 'Accept', plan: 'Accepted at target by the sponsor.',
            controls: [{ name: 'Fixed price orders for long lead items', type: 'Preventive', owner: 'Procurement', effectiveness: 'Effective' }], actions: []
        });
        add('report', { projectId: p5, date: d(-48), author: 'Ben Castellano', summary: 'Site one opened two days early. Site two is under way.', achievements: 'Site one handed over.', next: 'Complete the site two fit out.', decisions: 'None this period.' });

        /* 6. Standalone idea directly under a portfolio */
        project('Fleet Electrification Study', pf2, {
            description: 'Assess the cost and benefit of moving the vehicle fleet to electric.', sponsor: 'Chief Operating Officer', manager: 'Grace Lim', stage: 'Idea', priority: 'Low', category: 'Strategic growth',
            justification: 'A third of fleet leases expire next year.', alignment: 'Lift operational productivity.', baselineStart: d(30), baselineEnd: d(120), budget: 60000, options: '', scopeIn: '', scopeOut: '', assumptions: ''
        });
        Object.keys(M.ENTITIES).forEach(t => { raw.counters[t] = raw[M.ENTITIES[t].coll].length; });
        return raw;
    };
});
