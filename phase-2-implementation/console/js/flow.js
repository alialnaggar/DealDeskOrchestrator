/* The animated pipeline of the checks on the run page: one node per check, a line between nodes that fills as work moves on,
   a soft pulse on the node being worked on, and a shape that draws itself when a check ends.
   Plain SVG and CSS (css/flow.css); the movement only exists when the person has not asked for reduced motion. */

import {esc, ROWS, ROW_SHORT, LABEL} from './util.js';

/* The shapes, on the same 16 by 16 grid and with the same geometry as the status icons in util.js.
   Each part is [element, attributes]; the first part is the body (it gets the soft tint). */
const BANG = (y1, y2) => ['path', {d: `M8 ${y1}v3M8 ${y2}v.1`}];
export const SHAPES = {
  pass: [['circle', {cx: 8, cy: 8, r: 6.2, transform: 'rotate(-90 8 8)'}], ['path', {d: 'M5.2 8.3l2 2 3.6-4'}]],
  approval: [['rect', {x: 2.5, y: 2.5, width: 11, height: 11, rx: 2}], BANG(5.5, 10.6)],
  fail: [['path', {d: 'M8 1.9l6.4 11.4H1.6z'}], BANG(6.4, 11.4)],
  unknown: [['circle', {cx: 8, cy: 8, r: 6, transform: 'rotate(-90 8 8)', 'stroke-dasharray': '2.5 2', dashed: 1}], ['path', {d: 'M6.4 6.3a1.7 1.7 0 013.2.6c0 1.1-1.6 1.3-1.6 2.4M8 11.6v.1'}]],
  skip: [['path', {d: 'M4 8h8'}]],
};
SHAPES.error = SHAPES.fail;

/* A repair round does not repeat intake: the deal passed it once. */
const NODE = {cleared: 'pass', na: 'pass'};
export const nodeStatus = c => (c && c.s ? (NODE[c.s] || c.s) : 'idle');

const attrs = o => Object.entries(o).filter(([k]) => k !== 'dashed').map(([k, v]) => `${k}="${v}"`).join(' ');

/* The inside of one node's SVG for a status. A dashed circle cannot be drawn by its dash offset, so it is uncovered by a mask
   whose own circle draws. `uid` keeps the mask ids apart. */
export function shapeSVG(status, uid) {
  const parts = SHAPES[status];
  if (!parts) return '';
  return parts.map(([el, a], i) => {
    const cls = i === 0 ? 'dr body' : 'dr';
    const style = `style="--d:${i}"`;
    if (a.dashed) {
      return `<mask id="fm-${uid}" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><circle class="dr" ${style} cx="8" cy="8" r="6" transform="rotate(-90 8 8)" pathLength="1" stroke="#fff" stroke-width="4" fill="none"/></mask>`
        + `<circle class="body" cx="8" cy="8" r="6" stroke-dasharray="2.5 2" mask="url(#fm-${uid})"/>`;
    }
    return `<${el} class="${cls}" ${style} ${attrs(a)} pathLength="1"/>`;
  }).join('');
}

export function flowHTML() {
  const parts = [];
  ROWS.forEach((r, i) => {
    if (i) parts.push('<li class="fseg" aria-hidden="true"><i></i></li>');
    parts.push(`<li class="fnode st-idle" data-st="idle" data-i="${i}"><span class="fdot"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="ring" cx="8" cy="8" r="6.2"/><g class="fshape"></g></svg></span><span class="fname">${esc(ROW_SHORT[r])}</span><span class="fstate"></span></li>`);
  });
  return `<section class="panel flow-panel"><ol class="flow" id="flow" aria-label="The checks">${parts.join('')}</ol></section>`;
}

/* What the pipeline shows for one round: a status per node, and which lines are filled.
   A line fills once the check before it has ended without stopping the chain. `done`: a node still "running" has been cut off. */
export function flowModel(round, done) {
  const live = round && !round.pending ? round : null;
  const st = ROWS.map(r => {
    let s = nodeStatus(live && (live.cells || {})[r]);
    if (done && s === 'running') s = 'error';
    return s;
  });
  const segs = st.slice(0, -1).map(s => s === 'pass' || s === 'approval');
  const active = st.indexOf('running');
  return {st, segs, active};
}

export function flowUpdate(round, done) {
  const m = flowModel(round, done);
  const nodes = document.querySelectorAll('#flow .fnode');
  m.st.forEach((s, i) => {
    const n = nodes[i];
    if (!n || n.dataset.st === s) return;
    n.dataset.st = s;
    n.className = 'fnode st-' + s;
    n.querySelector('.fshape').innerHTML = shapeSVG(s, i);
    n.querySelector('.fstate').textContent = s === 'running' ? 'Checking' : s === 'idle' ? '' : (LABEL[s] || s);
  });
  document.querySelectorAll('#flow .fseg').forEach((seg, i) => seg.classList.toggle('on', !!m.segs[i]));
}
