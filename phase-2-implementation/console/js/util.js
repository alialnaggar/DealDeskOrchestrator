/* Small helpers: escaping, labels, icons, number and date formatting. No data lives here. */

export const $ = s => document.querySelector(s);

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

/* The five columns of the run screens; intake is a step of the trace, the other four are the checks. */
export const CHECKS = ['configuration', 'fulfillment', 'pricing', 'credit'];
export const ROWS = ['intake', ...CHECKS];
export const ROW_TITLE = {intake: 'Intake', configuration: 'Configuration', fulfillment: 'Fulfillment', pricing: 'Pricing', credit: 'Credit and payment terms'};
export const ROW_SHORT = {...ROW_TITLE, credit: 'Credit and terms'};

/* Backend check result -> the status word used by the pills. */
export const STATUS = {pass: 'pass', pass_approval_needed: 'approval', fail: 'fail', unknown: 'unknown', not_assessed: 'skip'};
export const LABEL = {pass: 'Pass', approval: 'Pass, approval needed', fail: 'Fail', unknown: 'Cannot confirm', skip: 'Not assessed', cleared: 'Did not stop', error: 'Error'};
export const OUTCOME = {ready_for_approval: 'ready', needs_correction: 'needs_correction', cannot_confirm: 'cannot_confirm'};
export const OLABEL = {ready: 'Ready for approval', needs_correction: 'Needs correction', cannot_confirm: 'Cannot confirm',
  rejected: 'Intake rejected', failed: 'Run failed', running: 'Running', stopped: 'Run stopped', uncertain: 'Run interrupted'};

export const ICON = {
  ready: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.2"/><path d="M5.2 8.3l2 2 3.6-4"/></svg>',
  pass: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>',
  fail: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.9l6.4 11.4H1.6z"/><path d="M8 6.4v3M8 11.4v.1"/></svg>',
  approval: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="11" height="11" rx="2"/><path d="M8 5.5v3M8 10.6v.1"/></svg>',
  correct: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8l6.2 6.2L8 14.2 1.8 8z"/><path d="M8 5.6v3M8 10.6v.1"/></svg>',
  unknown: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke-dasharray="2.5 2"/><path d="M6.4 6.3a1.7 1.7 0 013.2.6c0 1.1-1.6 1.3-1.6 2.4M8 11.6v.1"/></svg>',
  skip: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h8"/></svg>'
};
ICON.cleared = ICON.pass;
ICON.error = ICON.fail;
/* The shape of an outcome (a deal's overall result): circle with tick, diamond with !, dashed circle with ?, triangle with ! (never a triangle for a diamond). */
export const OSHAPE = {ready: ICON.ready, needs_correction: ICON.correct, cannot_confirm: ICON.unknown, failed: ICON.fail, rejected: ICON.fail, stopped: ICON.fail, uncertain: ICON.fail};

export const pill = s => `<span class="pill s-${s}">${ICON[s] || ''}${esc(LABEL[s] || s)}</span>`;
export const opill = o => o === 'running'
  ? '<span class="pill o-running"><i></i>Running</span>'
  : `<span class="pill o-${o}">${OSHAPE[o] || ICON.unknown}${esc(OLABEL[o] || o)}</span>`;
export const aiTag = '<span class="ai" title="Written by the AI model; every number and reference was checked by code">AI</span>';

/* Money and percent strings come from the backend already rounded; this only adds separators. */
export const eur = v => {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  return Number.isFinite(n) ? '€' + n.toLocaleString('en-GB', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : esc(v);
};
export const pct = v => (v === null || v === undefined ? '' : esc(v) + '%');
export const when = iso => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
};
export const day = iso => {
  const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  return Number.isNaN(d.getTime()) ? esc(iso) : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
};
export const dataAsOf = iso => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? esc(iso) : d.toLocaleString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC'}) + ' UTC';
};
export const ms = v => (v === null || v === undefined ? '' : (v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString('en-GB')) + ' ms');

export const REDUCE = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clone = o => JSON.parse(JSON.stringify(o));
export const newKey = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(16).slice(2));

/* One tile with a title and a value (value is already escaped HTML). */
export const tile = (k, v) => `<div><span>${esc(k)}</span><strong>${v}</strong></div>`;

export const hero = (o, eyebrow, h, reason, next, btn) => `<section class="panel hero reveal o-${o}"><div class="hero-top"><div><span class="eyebrow">${eyebrow}</span><h1>${h}</h1></div><div class="hero-side">${opill(o)}</div></div><p class="lede">${reason}</p>${next ? `<div class="next"><span>${next}</span>${btn || ''}</div>` : ''}</section>`;
export const crumb = t => `<div class="crumb"><a href="#queue"><span class="arr" aria-hidden="true">←</span> Deal queue</a> / ${t}</div>`;
export const notice = (text, kind = '') => `<div class="banner ${kind}" role="${kind === 'info' ? 'status' : 'alert'}">${text}</div>`;

export const outcomeText = o => ({ready_for_approval: 'ready for approval', needs_correction: 'needs correction', cannot_confirm: 'cannot confirm'}[o] || String(o ?? 'none'));
