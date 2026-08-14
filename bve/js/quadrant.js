/**
 * Risk / Value quadrant renderer (plain SVG, no dependencies).
 *
 * X axis: Value score 0-100 (right = more value)
 * Y axis: Risk score 0-100 (top = more risk)
 * So the worst corner (high risk, low value) is top-left and the best
 * (low risk, high value) is bottom-right.
 *
 * The Portfolio Cost Management tool (/pt/) carries its own copy of this file
 * (modules/risk_value_quadrant.js) - the Zyantik apps intentionally stay
 * self-contained. Keep the two in sync when changing.
 */

const BVE_QUADRANT_COLORS = {
    'safe-bet':      '#059669',
    'strategic-bet': '#d97706',
    'fill-in':       '#2563eb',
    'question-mark': '#dc2626'
};

/**
 * points: [{ name, valueScore, riskScore, category, radius?, tooltip? }]
 * opts:   { showLabels?: boolean }
 */
function renderRiskValueQuadrant(container, points, opts = {}) {
    const W = 640, H = 520;
    const M = { top: 28, right: 20, bottom: 46, left: 54 };
    const pw = W - M.left - M.right;
    const ph = H - M.top - M.bottom;
    const x = v => M.left + (v / 100) * pw;
    const y = r => M.top + ph - (r / 100) * ph;

    const esc = s => String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Risk versus value quadrant">`;

    // Quadrant background tints
    const midX = x(50), midY = y(50);
    svg += `<rect x="${M.left}" y="${M.top}" width="${midX - M.left}" height="${midY - M.top}" fill="#fef2f2" opacity="0.6"/>`;   // high risk / low value
    svg += `<rect x="${midX}" y="${M.top}" width="${M.left + pw - midX}" height="${midY - M.top}" fill="#fffbeb" opacity="0.7"/>`; // high risk / high value
    svg += `<rect x="${M.left}" y="${midY}" width="${midX - M.left}" height="${M.top + ph - midY}" fill="#eff6ff" opacity="0.55"/>`; // low risk / low value
    svg += `<rect x="${midX}" y="${midY}" width="${M.left + pw - midX}" height="${M.top + ph - midY}" fill="#f0fdf4" opacity="0.7"/>`; // low risk / high value

    // Grid lines every 25
    for (let v = 0; v <= 100; v += 25) {
        const strong = v === 50;
        svg += `<line x1="${x(v)}" y1="${M.top}" x2="${x(v)}" y2="${M.top + ph}" stroke="${strong ? '#a1a1aa' : '#e4e4e7'}" stroke-width="1"${strong ? '' : ' stroke-dasharray="2,3"'}/>`;
        svg += `<line x1="${M.left}" y1="${y(v)}" x2="${M.left + pw}" y2="${y(v)}" stroke="${strong ? '#a1a1aa' : '#e4e4e7'}" stroke-width="1"${strong ? '' : ' stroke-dasharray="2,3"'}/>`;
        svg += `<text x="${x(v)}" y="${M.top + ph + 16}" text-anchor="middle" font-size="10" fill="#71717a">${v}</text>`;
        svg += `<text x="${M.left - 8}" y="${y(v) + 3}" text-anchor="end" font-size="10" fill="#71717a">${v}</text>`;
    }

    // Frame
    svg += `<rect x="${M.left}" y="${M.top}" width="${pw}" height="${ph}" fill="none" stroke="#d4d4d8"/>`;

    // Axis titles
    svg += `<text x="${M.left + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="12" font-weight="600" fill="#3f3f46">Value score &#8594;</text>`;
    svg += `<text x="14" y="${M.top + ph / 2}" text-anchor="middle" font-size="12" font-weight="600" fill="#3f3f46" transform="rotate(-90 14 ${M.top + ph / 2})">Risk score &#8594;</text>`;

    // Quadrant labels
    const ql = (qx, qy, anchor, title, hint, color) =>
        `<text x="${qx}" y="${qy}" text-anchor="${anchor}" font-size="11" font-weight="700" fill="${color}">${title}` +
        `<tspan x="${qx}" dy="12" font-size="9" font-weight="400" fill="#71717a">${hint}</tspan></text>`;
    svg += ql(M.left + 10, M.top + 18, 'start', 'QUESTION MARKS', 'high risk, low value - challenge or avoid', '#dc2626');
    svg += ql(M.left + pw - 10, M.top + 18, 'end', 'STRATEGIC BETS', 'high risk, high value - de-risk first', '#d97706');
    svg += ql(M.left + 10, M.top + ph - 22, 'start', 'FILL-INS', 'low risk, low value - when capacity allows', '#2563eb');
    svg += ql(M.left + pw - 10, M.top + ph - 22, 'end', 'SAFE BETS', 'low risk, high value - prioritise', '#059669');

    // Points
    for (const p of points) {
        const cx = x(Math.max(0, Math.min(100, p.valueScore)));
        const cy = y(Math.max(0, Math.min(100, p.riskScore)));
        const r = Math.max(4, Math.min(28, p.radius || 7));
        const color = BVE_QUADRANT_COLORS[p.category] || '#0d9488';
        const tip = p.tooltip || `${p.name}: value ${p.valueScore}, risk ${p.riskScore}`;
        svg += `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" fill-opacity="0.55" stroke="${color}" stroke-width="1.5"/>`;
        if (opts.showLabels !== false && p.name) {
            const name = p.name.length > 22 ? p.name.slice(0, 21) + '…' : p.name;
            const anchor = cx > M.left + pw - 90 ? 'end' : 'start';
            const tx = anchor === 'end' ? cx - r - 4 : cx + r + 4;
            svg += `<text x="${tx}" y="${cy + 3}" text-anchor="${anchor}" font-size="10" fill="#18181b">${esc(name)}</text>`;
        }
        svg += `<title>${esc(tip)}</title></g>`;
    }

    svg += '</svg>';
    container.innerHTML = svg;
}

window.renderRiskValueQuadrant = renderRiskValueQuadrant;
window.BVE_QUADRANT_COLORS = BVE_QUADRANT_COLORS;
