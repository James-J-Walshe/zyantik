/* "What good looks like": the explainer for each capability.
   House style: positive phrasing, Australian spelling, sentences of 30 words or fewer. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.PPMGuide = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    return [
        {
            id: 'portfolio', title: 'Portfolio management', area: null,
            purpose: 'Choose the right investments, balance them, and direct attention to where a decision changes the outcome.',
            good: [
                'Every project links to a strategic objective through its program or portfolio.',
                'One accountable owner sits over each portfolio, program and project.',
                'All projects report against the same rules, so a Red in one means the same as a Red in another.',
                'The funding envelope is compared with total commitments every month.',
                'Review meetings spend their time on exceptions and decisions. Healthy projects are taken as read.'
            ],
            questions: [
                'Which projects need a decision from this forum today?',
                'Does the mix of work still match our strategic objectives?',
                'Where should funding or people move to create more value?'
            ],
            tool: [
                'Portfolios hold programs, and programs hold projects. A standalone project can sit directly under a portfolio.',
                'A program or portfolio is Red when a third or more of its graded projects are Red.',
                'It is Amber when any project is Red, or when a third or more are Amber. Otherwise it is Green.',
                'Projects with a status of Active or On hold count toward status. Budgets and spend include every project in view.'
            ],
            cadence: 'Monthly portfolio review, with a quarterly look at balance and strategic fit.'
        },
        {
            id: 'definition', title: 'Project definition and business case', area: 'definition',
            purpose: 'Give everyone one shared answer to what the project is, why it matters and how success is judged.',
            good: [
                'The justification states the problem, why now, and the consequence of staying as is.',
                'Several options are compared, including the option to stay as is.',
                'Each benefit has a measure, a baseline, a target, a date and a named owner.',
                'Scope states what is included and what sits outside, which makes later change visible.',
                'The sponsor revisits the business case at each gate and confirms the investment still stacks up.'
            ],
            questions: [
                'If this project were proposed today, would we still fund it?',
                'Who owns the benefits once the project team has moved on?',
                'What would cause us to stop?'
            ],
            tool: [
                'Every project receives a permanent unique ID such as PRJ-0001. IDs stay retired after a project is deleted.',
                'Lifecycle stages run from Idea, Initiate, Define and Plan through to Deliver and Realise.',
                'The approved dates and budget form the baseline for every status calculation.'
            ],
            cadence: 'Write at Initiate, confirm at each gate, and close out with a benefits review.'
        },
        {
            id: 'risk', title: 'Risk management', area: 'risk',
            purpose: 'Act early on uncertain events that could affect objectives, so fewer of them become issues.',
            good: [
                'Each risk reads as one sentence: there is a risk that an event happens, caused by a source, resulting in a consequence.',
                'Three ratings tell the story. Inherent is before controls, current is with controls as they work today, and target is the acceptable level.',
                'Controls are things already operating. Remediation actions are things still to be done.',
                'Every control has an owner and a tested effectiveness rating.',
                'A risk above its target has at least one action with an owner and a due date.',
                'A risk at target is accepted by the sponsor and stays under review.'
            ],
            questions: [
                'Which risks sit furthest above target, and what is closing the gap?',
                'Which controls are we relying on that remain to be tested?',
                'Are the same risks appearing across several projects?'
            ],
            tool: [
                'Score is likelihood (1 to 5) multiplied by impact (1 to 5).',
                'Low is 1 to 4, Medium is 5 to 9, High is 10 to 16 and Extreme is 17 to 25.',
                'Risk status is Red when any current rating is Extreme.',
                'It is Amber when a High risk sits above target, or when a remediation action is overdue.',
                'Use Raise as issue when a risk occurs. The risk is marked Occurred and the two records stay linked.'
            ],
            cadence: 'Project team reviews fortnightly. High and Extreme risks go to the sponsor monthly.'
        },
        {
            id: 'issue', title: 'Issue management', area: 'issue',
            purpose: 'Resolve events that are happening now, quickly and at the right level of authority.',
            good: [
                'An issue is happening now. A risk may happen later. Keeping them apart keeps both registers useful.',
                'The description gives facts first, followed by the impact on time, cost, scope or quality.',
                'One named owner drives each issue to closure by an agreed date.',
                'Issues beyond the project manager’s authority are escalated early, with options and a recommendation.',
                'The outcome is recorded, so the next project can learn from it.'
            ],
            questions: [
                'Which issues are waiting on a decision, and from whom?',
                'How long have the oldest critical issues been open?',
                'Did we see this coming as a risk?'
            ],
            tool: [
                'Issue status is Red while any Critical issue is open.',
                'It is Amber when a High issue is open, or when any issue passes its resolve by date.',
                'Link an issue to its source risk to show which risks came true.'
            ],
            cadence: 'Weekly with the project team. Critical issues are reviewed daily until contained.'
        },
        {
            id: 'schedule', title: 'Schedule management', area: 'schedule',
            purpose: 'Provide an honest forecast of when outcomes arrive, early enough for people to respond.',
            good: [
                'The baseline is set once at approval and moves only through approved change control.',
                'The forecast is updated every reporting period. Comparing it with the baseline shows the true slip.',
                'Tasks are short enough to judge progress, typically two to four weeks each.',
                'Milestones mark outcomes people can verify, such as design approved or users live.',
                'Dependencies are recorded, and the critical path is known and watched.',
                'Percent complete reflects finished work, rather than time elapsed.'
            ],
            questions: [
                'What is the forecast finish today, and how has it moved since last month?',
                'Which milestones fall in the next 30 days, and how confident are we?',
                'Which other projects are waiting on this one?'
            ],
            tool: [
                'Slip is the latest forecast finish less the approved finish.',
                'Status turns Amber when slip passes 5% of approved duration, and Red past 10%. These are the defaults, and Settings can change them.',
                'Any overdue item turns status Amber. A milestone or gate overdue by more than 14 days turns it Red.',
                'Percent complete weights each task by its baseline duration.',
                'Schedule performance index (SPI) is earned value divided by planned value. A value below 0.90 turns status Amber.'
            ],
            cadence: 'Update weekly, report monthly, and change the baseline only at a gate or through change control.'
        },
        {
            id: 'finance', title: 'Financial management', area: 'finance',
            purpose: 'Know what has been spent, what is still to come, and whether the total fits the approved budget.',
            good: [
                'Every estimate states its basis and its confidence, from rough order through to definitive.',
                'Costs are phased by month, so a late start shows up as clearly as an overspend.',
                'The forecast is rebuilt from the remaining work each month, rather than calculated as budget less actuals.',
                'Contingency is held separately, linked to known risks, and released by the sponsor.',
                'Capital and operating costs are separated and agreed with finance.',
                'Actuals reconcile to the finance system before the report is issued.'
            ],
            questions: [
                'What will this cost in total, and how has that figure moved?',
                'Is an underspend a true saving, or is the work running late?',
                'How much contingency remains compared with the risk still ahead?'
            ],
            tool: [
                'Forecast at completion is actuals plus estimate to complete.',
                'A blank estimate to complete uses the estimate less actuals. Enter a figure as soon as you know better.',
                'Status turns Amber when the forecast is more than 5% over budget, and Red past 10%. These are the defaults, and Settings can change them.',
                'Cost performance index (CPI) is earned value divided by actual cost. A value below 0.90 turns status Amber.',
                'Earned value is the total estimate multiplied by schedule percent complete.'
            ],
            cadence: 'Monthly, aligned to finance month end.'
        },
        {
            id: 'reporting', title: 'Status reporting', area: 'reporting',
            purpose: 'Give decision makers a short, honest and current view that leads to action.',
            good: [
                'The summary opens with where the project stands and what it needs from the reader.',
                'Status follows published rules. Any override is visible and carries a reason.',
                'An Amber or Red status comes with a path back to Green, an owner and a date.',
                'Decisions needed are stated plainly, with the date each one is required.',
                'Early bad news is welcomed, which keeps reporting honest.'
            ],
            questions: [
                'What changed since the last report?',
                'Does the story match the numbers?',
                'What do you need from us, and by when?'
            ],
            tool: [
                'Overall status is the most serious of schedule, cost, risk and issue status.',
                'The latest report can override it with a reason. Both the reported and calculated status stay visible.',
                'A report is flagged as due when it is older than 35 days. This is the default, and Settings can change it.',
                'The good practice score shows how many of the checks each project currently meets.'
            ],
            cadence: 'Monthly for every active project, and fortnightly while a project is Red.'
        }
    ];
});
