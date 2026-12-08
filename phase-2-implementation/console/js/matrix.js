/* The results-by-round matrix and the five-step strip, drawn from a plain model:
   rounds = [{label, pending, cells: {intake|configuration|...: {s, note}}}], s = one of
   pass | approval | fail | unknown | skip | cleared | error | running | na | (missing = not reached yet). */

import {esc, ROWS, CHECKS, STATUS, ROW_TITLE, ROW_SHORT, ICON, pill} from './util.js';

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
  return `<div class="mtable">${labels}${cols}</div>`;
}

/* The strip shows the latest round that has cells. */
export function pipeHTML() {
  return `<section class="panel pipe-panel"><div class="pipe" id="pipe"><div class="pipe-line"><i id="pipefill"></i></div><div class="pulse" id="pulse"></div><div class="pipe-nodes">${ROWS.map((r, i) =>
    `<div class="pnode" data-i="${i}"><span class="dot"></span><span>${esc(ROW_SHORT[r])}</span></div>`).join('')}</div><div class="pipe-note" id="pipenote" aria-live="polite"></div></div></section>`;
}

const NODE = {cleared: 'pass', na: 'pass'};      // a repair round does not repeat intake: the deal passed it once

export function pipeUpdate(round, done, note) {
  const nodes = document.querySelectorAll('.pnode');
  let active = -1, last = -1;
  ROWS.forEach((r, i) => {
    const c = round && !round.pending ? (round.cells || {})[r] : null;
    let st = c && c.s ? (NODE[c.s] || c.s) : 'idle';
    if (st === 'running') active = i;
    if (st !== 'idle' && st !== 'skip') last = i;
    if (nodes[i]) {
      nodes[i].className = 'pnode st-' + st;
      nodes[i].querySelector('.dot').innerHTML = st === 'running' ? '' : (ICON[st] || '');
    }
  });
  const pulse = document.querySelector('#pulse'), fill = document.querySelector('#pipefill');
  const at = active >= 0 ? active : last;
  if (pulse) {
    pulse.classList.toggle('off', done || at < 0);
    if (at >= 0) pulse.style.left = ((at + 0.5) / ROWS.length * 100) + '%';
  }
  if (fill) fill.style.transform = 'scaleX(' + (done ? 1 : (at > 0 ? at / (ROWS.length - 1) : 0)) + ')';
  const n = document.querySelector('#pipenote');
  if (n) n.textContent = note || '';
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
