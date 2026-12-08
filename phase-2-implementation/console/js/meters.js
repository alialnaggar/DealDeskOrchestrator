/* The meters of "Numbers at a glance": which round's meters to show, and where the limit and cap labels go.
   Pure functions, plus one browser step (fitMeters) that measures the real widths. Nothing here changes a number. */

/* The names of what each meter measures: two words that already appear in the package (credit exposure, discount). */
export const MEASURE = {credit: 'Credit exposure', discount: 'Discount'};

/* Only the final deal's meters. `numbers` is the backend's numbers view.
   1. A verified corrected deal (the repair passed): its meters, and nothing from earlier rounds.
   2. Otherwise the original deal's meters; if it has none, the last round that has meters.
   Returns {round, label, gauges, ladders} or null when no round has a meter. */
export function finalMeters(numbers) {
  if (!numbers) return null;
  const gauges = numbers.gauges || [], ladders = numbers.ladders || [];
  const rounds = (numbers.rounds || []).map(r => r.round);
  const of = n => ({gauges: gauges.filter(g => g.round === n), ladders: ladders.filter(l => l.round === n)});
  const has = m => m.gauges.length + m.ladders.length > 0;
  const last = rounds.length ? Math.max(...rounds) : 0;
  const order = numbers.repair_stop_reason === 'passed' && last > 0 ? [last] : [0, ...rounds.filter(n => n !== 0).sort((a, b) => b - a)];
  for (const n of order) {
    const m = of(n);
    if (has(m)) return {round: n, label: (m.gauges[0] || m.ladders[0]).label, ...m};
  }
  return null;
}

/* Where the two labels go on a meter `width` px wide. Ticks sit at limitX and capX (px). Labels are wl and wc px wide.
   One row, each label centred under its tick, when they do not touch (6 px between them); otherwise two rows:
   the limit label ends at its tick (first row), the cap label starts at its tick (second row), so a leader line from the
   cap tick down to the second row never crosses the limit label. Labels never leave the meter. */
export function labelLayout(width, limitX, capX, wl, wc, gap = 6) {
  const clamp = (v, w) => Math.max(0, Math.min(width - w, v));
  const one = {limit: clamp(limitX - wl / 2, wl), cap: clamp(capX - wc / 2, wc)};
  if (one.limit + wl + gap <= one.cap) return {rows: 1, limitLeft: one.limit, capLeft: one.cap};
  return {rows: 2, limitLeft: clamp(limitX - wl, wl), capLeft: clamp(capX, wc)};
}

/* Measure every meter on the page and place its labels and leader lines. Safe to call again at any time. */
export function fitMeters(root = document) {
  root.querySelectorAll('.meter').forEach(m => {
    const track = m.querySelector('.gauge'), box = m.querySelector('.glabels');
    if (!track || !box) return;
    const W = track.getBoundingClientRect().width;
    if (!W) return;
    const lim = box.querySelector('.glab.limit'), cap = box.querySelector('.glab.cap');
    const lx = Number(m.dataset.limit) / 100 * W, cx = Number(m.dataset.cap) / 100 * W;
    const L = labelLayout(W, lx, cx, lim.offsetWidth, cap.offsetWidth);
    box.dataset.rows = String(L.rows);
    box.dataset.fit = '1';
    lim.style.left = L.limitLeft + 'px';
    cap.style.left = L.capLeft + 'px';
    box.querySelector('.glead.limit').style.left = lx + 'px';
    box.querySelector('.glead.cap').style.left = cx + 'px';
  });
}

let watching = null;
export function watchMeters() {
  if (typeof ResizeObserver === 'undefined' || typeof document === 'undefined') return;
  if (!watching) watching = new ResizeObserver(() => fitMeters());
  document.querySelectorAll('.meter .gauge').forEach(g => watching.observe(g));
  fitMeters();
}
