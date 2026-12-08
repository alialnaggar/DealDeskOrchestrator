/* The run screen: replays the real steps and repair rounds from the run's trace.
   The pace of the display is an animation only: an event is shown after the backend has written it, never before,
   and the result is shown only when the backend says the run has ended. */

import {api, ApiError} from './api.js';
import {$, esc, CHECKS, ROWS, STATUS, crumb, notice, REDUCE, ICON, OSHAPE, aiTag} from './util.js';
import {matrixHTML, exactRounds} from './matrix.js';
import {outcomeOf, firstProblem} from './package.js';
import {sentenceHTML} from './labels.js';
import {flowHTML, flowUpdate} from './flow.js';
import {RUN, runningWords, finishedWords} from './words.js';

const TERMINAL = ['completed', 'failed', 'stopped', 'uncertain'];
let runner = null;

export const stopRun = () => { if (runner) { runner.stopped = true; clearTimeout(runner.timer); runner = null; } };

const topRunning = (name, w) => `<span class="eyebrow">${esc(RUN.eyebrowRunning)}</span><div class="run-title"><div><h1 id="rtitle">${esc(w.title)}</h1><p id="rtext">${esc(w.text)}</p></div><button class="btn" id="skipbtn">${esc(RUN.skip)}</button></div>`;

export function runShell(id, name) {
  return `${crumb(RUN.crumbRunning)}<section class="run-top" id="runtop" aria-live="polite">${topRunning(name, runningWords(name, null, 0))}</section>
  <div id="runbody">${flowHTML()}<div id="runmain"></div></div>`;
}

/* The first sentence of the package's own outcome sentence: the problem found, in one line. */
export const firstSentence = t => { const m = /^[\s\S]*?[.!?](?=\s|$)/.exec(String(t ?? '').trim()); return m ? m[0] : String(t ?? '').trim(); };

/* The outcome block at the top of the page once the run has ended. `o` is ready | needs_correction | cannot_confirm | failed | stopped. */
export function outcomeHTML(name, o, id, problem, ai) {
  const w = finishedWords(name, o);
  const shown = o === 'stopped' ? 'stopped' : o;
  const link = o === 'failed' || o === 'stopped' ? `<a class="btn primary big" href="#deal-${esc(id)}">${esc(RUN.openRecord)}</a>` : `<a class="btn primary big" href="#deal-${esc(id)}">${esc(RUN.open)}</a>`;
  const line = o === 'needs_correction' && problem ? `<p class="oproblem">${sentenceHTML(firstSentence(problem))}${ai ? aiTag : ''}</p>` : '';
  return `<section class="panel outcome o-${esc(shown)}"><span class="oshape" aria-hidden="true">${OSHAPE[o] || ''}</span><div class="obody"><span class="eyebrow">${esc(RUN.eyebrowDone)}</span><h1 id="rtitle">${esc(w.title)}</h1><p id="rtext">${esc(w.text)}</p>${line}</div><div class="oaction">${link}</div></section>`;
}

/* The display after the first `n` events: a pure function of the events. */
export function display(events, n) {
  const rounds = [{label: 'Original deal', cells: {}}];
  const steps = [];
  let loopOn = false;
  let changed = null;
  const mark = (round, row) => { changed = {round, row}; };
  const stepRow = (step, label) => {
    let s = steps.find(x => x.step === step);
    if (!s) { s = {step, label, status: 'now'}; steps.push(s); }
    return s;
  };
  events.slice(0, n).forEach(e => {
    const a = e.attrs || {}, cur = rounds[0];
    if (e.event === 'step_started') {
      if (ROWS.includes(e.step)) { cur.cells[e.step] = {s: 'running'}; mark(0, e.step); }
      else stepRow(e.step, e.label);
      if (e.step === 'candidate_loop') loopOn = true;
    } else if (e.event === 'intake') {
      cur.cells.intake = {s: a.result === 'accepted' ? 'pass' : 'fail', fresh: true, note: a.result};
      mark(0, 'intake');
    } else if (e.event === 'step_completed' && CHECKS.includes(e.step)) {
      cur.cells[e.step] = {s: STATUS[a.result] || 'error', fresh: true, note: `${a.items || 0} item(s)`};
      (a.not_assessed || []).forEach(c => { cur.cells[c] = {s: 'skip', note: 'An earlier check stopped the chain'}; });
      mark(0, e.step);
    } else if (e.event === 'step_completed') {
      const s = stepRow(e.step, e.label);
      s.status = 'done';
      if (e.step === 'wording' && a.mode) s.label = e.label + ' (' + a.mode + ')';
      if (e.step === 'candidate_loop') loopOn = false;
    } else if (e.event === 'step_failed' || e.event === 'error') {
      const s = steps.find(x => x.step === e.step);
      if (s) s.status = 'failed';
    } else if (e.event === 'candidate_round') {
      const cells = {intake: {s: 'na'}};
      const stop = a.stopped_at;
      CHECKS.forEach((c, i) => {
        if (a.run_state && a.run_state !== 'completed') cells[c] = {s: i === 0 ? 'error' : 'skip', note: 'The candidate could not be checked'};
        else if (!stop) cells[c] = {s: 'cleared', note: 'The chain did not stop here'};
        else if (i < CHECKS.indexOf(stop)) cells[c] = {s: 'cleared', note: 'The chain did not stop here'};
        else if (i === CHECKS.indexOf(stop)) cells[c] = {s: a.outcome === 'cannot_confirm' ? 'unknown' : 'fail', fresh: true};
        else cells[c] = {s: 'skip', note: 'An earlier check stopped the chain'};
      });
      rounds.push({label: 'Repair round ' + a.round, cells, enter: true});
      mark(rounds.length - 1, stop || 'credit');
    }
  });
  if (loopOn) rounds.push({label: 'Next repair round', pending: true, cells: {}});
  return {rounds, steps, changed, ended: events.slice(0, n).some(e => e.event === 'run_finished')};
}

/* What the title names right now, from the display's rounds (index 0 is the original deal, `pending` marks a repair round being searched).
   Once the repair loop has begun, no check is named: the title says repair round N. The next round is only counted while the last one
   failed and fewer than 5 have run; a round that cannot follow is never shown. Before that, the check running now, or the one that
   just ended until the next one starts. */
export function currentStage(rounds, previous) {
  const shown = rounds.filter(x => !x.pending);
  const arrived = shown.length - 1;
  const pending = rounds.some(x => x.pending);
  if (arrived > 0 || pending) {
    const last = shown[shown.length - 1];
    const failed = arrived > 0 && CHECKS.some(c => last.cells[c] && ['fail', 'unknown', 'error'].includes(last.cells[c].s));
    const repair = !pending ? arrived : arrived === 0 ? 1 : failed && arrived < 5 ? arrived + 1 : arrived;
    return {check: null, repair};
  }
  const now = ROWS.find(r => shown[0] && shown[0].cells[r] && shown[0].cells[r].s === 'running');
  return {check: now || previous || null, repair: 0};
}

export async function startRun(id, ctx) {
  stopRun();
  const R = runner = {id, events: [], seq: 0, applied: 0, status: 'accepted', skip: false, stopped: false, timer: null, finalized: false, traceDone: false, check: null};
  const name = ctx && ctx.name;
  const delay = e => (REDUCE() ? 30 : e.event === 'step_started' ? 260 : e.event === 'candidate_round' ? 700 : 420);
  const live = () => runner === R && !R.stopped;

  const paint = final => {
    const box = $('#runmain');
    if (!box || !live()) return;
    const d = display(R.events, R.applied);
    const intake = (R.events.find(e => e.event === 'intake') || {attrs: {}}).attrs.result;
    const rounds = final && final.numbers ? exactRounds(final.numbers, intake) : d.rounds;
    const post = d.steps.map(s => `<div class="step ${s.status === 'done' ? 'done' : s.status === 'now' ? 'now' : ''}">${s.status === 'done' ? ICON.pass : ''}${esc(s.label)}</div>`).join('');
    box.innerHTML = `<section class="panel run-rounds"><div class="matrix">${matrixHTML(rounds, !!final)}</div><div class="steps">${post}</div></section>`;
    const shown = rounds.filter(x => !x.pending);
    if (final) {
      flowUpdate(shown[0], true);
      const top = $('#runtop');
      if (top) { top.className = 'run-top done'; top.innerHTML = final.html; }
      const c = document.querySelector('.crumb');
      if (c) c.lastChild.textContent = ' / ' + RUN.crumbDone;
      return;
    }
    const round = shown[shown.length - 1];
    const pending = rounds.some(x => x.pending);
    flowUpdate(pending ? {cells: {intake: {s: 'na'}, configuration: {s: 'running'}}} : round, false);
    const stage = currentStage(rounds, R.check);
    R.check = stage.check;
    const w = runningWords(name, stage.check, stage.repair);
    const t = $('#rtitle'), p = $('#rtext');
    if (t && t.textContent !== w.title) t.textContent = w.title;
    if (p && p.textContent !== w.text) p.textContent = w.text;
  };

  const problem = e => {
    const box = $('#runmain');
    if (!box || !live()) return;
    const kind = e instanceof ApiError ? e.kind : 'other';
    const text = kind === 'unauthorised' ? 'Not authorised. Open the link printed by run_console.py (it holds the access token).'
      : kind === 'down' ? 'The backend does not answer. Is run_console.py still running? Trying again.' : 'The backend refused this request (' + esc(e.detail || kind) + ').';
    let n = $('#runnote');
    if (!n) { box.insertAdjacentHTML('afterbegin', '<div id="runnote"></div>'); n = $('#runnote'); }
    n.innerHTML = notice(esc(text) + (kind === 'unauthorised' ? '' : ' <a class="btn small" href="#queue">Back to the queue</a>'));
  };

  const finalize = async () => {
    if (R.finalized) return;
    R.finalized = true;
    try {
      let pkg = null, numbers = null;
      if (R.status === 'completed' || R.status === 'failed') {
        pkg = await api(`/demo/assessments/${id}/review`);
        try { numbers = await api(`/demo/assessments/${id}/numbers`); } catch (e) { numbers = null; }
      }
      if (!live()) return;
      const o = pkg ? outcomeOf(pkg) : (R.status === 'failed' ? 'failed' : 'stopped');
      const first = o === 'needs_correction' ? firstProblem(pkg) : null;
      const html = first ? outcomeHTML(name, o, id, first.t, first.ai) : outcomeHTML(name, o, id, pkg && pkg.summary && pkg.summary.outcome_sentence);
      R.applied = R.events.length;
      paint({html, numbers});
      ctx.done && ctx.done(R.status);
    } catch (e) {
      R.finalized = false;
      problem(e);
      R.timer = setTimeout(finalize, 1500);
    }
  };

  const poll = async () => {
    if (!live()) return;
    try {
      const st = await api(`/demo/assessments/${id}`);
      R.status = st.status;
      const tr = await api(`/demo/assessments/${id}/trace?after=${R.seq}`);
      tr.events.forEach(e => { R.events.push(e); R.seq = e.seq; });
      const n = $('#runnote');
      if (n) n.innerHTML = '';
      if (TERMINAL.includes(R.status) && !tr.events.length) R.traceDone = true;
    } catch (e) {
      problem(e);
      if (e instanceof ApiError && e.kind === 'unauthorised') return;
    }
    if (!R.traceDone && live()) setTimeout(poll, R.applied < R.events.length ? 900 : 450);
  };

  const step = () => {
    if (!live() || R.finalized) return;
    if (R.applied < R.events.length) {
      const batch = R.skip ? R.events.length : R.applied + 1;
      R.applied = batch;
      paint();
      R.timer = setTimeout(step, R.skip ? 0 : delay(R.events[R.applied - 1]));
    } else if (R.traceDone) {
      finalize();
    } else {
      R.timer = setTimeout(step, 120);
    }
  };

  $('#skipbtn') && $('#skipbtn').addEventListener('click', () => { R.skip = true; });
  paint();
  poll();
  step();
}
