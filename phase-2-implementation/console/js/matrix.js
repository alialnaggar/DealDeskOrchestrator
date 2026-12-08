/* The results-by-round matrix, drawn from a plain model:
   rounds = [{label, pending, cells: {intake|configuration|...: {s, note}}}], s = one of
   pass | approval | fail | unknown | skip | cleared | error | running | na | (missing = not reached yet). */

import {esc, ROWS, CHECKS, STATUS, ROW_TITLE, pill} from './util.js';

export function cellHTML(c, flash) {
  if (!c || !c.s) return {html: '', cls: ' hidden'};
  if (c.s === 'running') return {html: '<span class="spin" aria-hidden="true"></span><span class="muted">Checking</span>', cls: ' running'};
  if (c.s === 'na') return {html: '<span class="muted small">Not repeated</span>', cls: ''};
  return {html: pill(c.s), cls: c.fresh && !flash ? ' new' : ''};
}

export function matrixHTML(rounds, flash) {
  const labels = `<div class="mcol labels"><div class="mhead">Check</div>${ROWS.map(r => `<div class="mcell">${esc(ROW_TITLE[r])}</div>`).join('')}</div>`;
  const cols = rounds.map(round => {
    const cells = ROWS.map(r => {
      const c = (round.cells || {})[r];
      if (round.pending) return r === 'configuration'
        ? '<div class="mcell running"><span class="spin" aria-hidden="true"></span><span class="muted">Checking the corrected deal</span></div>'
        : '<div class="mcell hidden"></div>';
      const v = cellHTML(c, flash);
      return `<div class="mcell${v.cls}" title="${esc((c && c.note) || '')}">${v.html}</div>`;
    }).join('');
    return `<div class="mcol ${round.enter ? 'enter' : ''}"><div class="mhead">${esc(round.label)}</div>${cells}</div>`;
  }).join('');
  return `<div class="mtable" style="--n:${rounds.length}">${labels}${cols}</div><div class="mfade" aria-hidden="true"></div>`;
}

/* The same matrix from the stored per-round results (shown once the run has ended). */
export function exactRounds(numbers, intakeResult) {
  return numbers.rounds.map(r => {
    const cells = {intake: r.round === 0 ? {s: intakeResult === 'accepted' ? 'pass' : 'error'} : {s: 'na'}};
    CHECKS.forEach(c => {
      const v = r.checks && r.checks[c];
      cells[c] = v ? {s: STATUS[v.result] || 'error', note: v.counted ? `${v.items} item(s)` : 'An earlier check stopped the chain'} : {s: 'error', note: 'The candidate could not be checked'};
    });
    return {label: r.label, cells};
  });
}
