import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runningWords, finishedWords, CHECK_LOOKS, RUN} from '../js/words.js';
import {flowHTML, flowModel, shapeSVG, SHAPES} from '../js/flow.js';
import {outcomeHTML, firstSentence, runShell, display, currentStage} from '../js/run.js';
import {ROWS} from '../js/util.js';

test('while running the title is "Checking <customer>" and the current check, with one sentence about it', () => {
  for (const r of ROWS) {
    const w = runningWords('Acme GmbH', r, 0);
    assert.match(w.title, /^Checking Acme GmbH: /);
    assert.equal(w.text, CHECK_LOOKS[r]);
    assert.ok(w.text.endsWith('.') && !w.text.includes('\n'));
  }
  assert.equal(runningWords('Acme GmbH', null, 0).title, 'Checking Acme GmbH');
  assert.match(runningWords('Acme GmbH', 'pricing', 2).text, /\(repair round 2\)\.$/);
  assert.equal(runningWords(null, null, 0).title, 'Checking the deal');
});

test('when finished the title states the outcome with the customer; never Running, Live run or Checking', () => {
  const seen = [];
  for (const o of ['ready', 'needs_correction', 'cannot_confirm', 'failed', 'stopped']) {
    const w = finishedWords('Acme GmbH', o);
    seen.push(w.title);
    assert.match(w.title, /Acme GmbH/);
    assert.doesNotMatch(w.title + w.text, /Running|Live run|Checking/);
  }
  assert.equal(new Set(seen).size, 5);
  assert.equal(finishedWords('Acme GmbH', 'ready').title, 'Acme GmbH is ready for approval');
  assert.equal(finishedWords('Acme GmbH', 'needs_correction').title, 'Acme GmbH needs correction');
});

test('the run shell shows the live title and the skip button; the pipeline has five nodes and four lines', () => {
  const html = runShell('x', 'Acme GmbH');
  assert.match(html, /<h1 id="rtitle">Checking Acme GmbH<\/h1>/);
  assert.match(html, /id="skipbtn">Skip to result</);
  assert.equal((flowHTML().match(/class="fnode /g) || []).length, 5);
  assert.equal((flowHTML().match(/class="fseg"/g) || []).length, 4);
});

test('the outcome block: button on top, no auto-scroll, needs correction is amber with its diamond and one problem line', () => {
  const nc = outcomeHTML('Acme GmbH', 'needs_correction', 'abc', 'The discount is above the limit. A second sentence that is cut.');
  assert.match(nc, /class="panel outcome o-needs_correction"/);
  assert.match(nc, /M8 1\.8l6\.2 6\.2L8 14\.2 1\.8 8z/);
  assert.match(nc, /class="oproblem">The discount is above the limit\.</);
  assert.doesNotMatch(nc, /second sentence/);
  assert.match(nc, /<a class="btn primary big" href="#deal-abc">Open review package<\/a>/);
  const ok = outcomeHTML('Acme GmbH', 'ready', 'abc', 'Some sentence.');
  assert.doesNotMatch(ok, /oproblem/);
  assert.match(ok, /o-ready/);
  assert.match(outcomeHTML('Acme GmbH', 'failed', 'abc', null), /Open run record/);
  assert.equal(firstSentence('One. Two.'), 'One.');
  assert.equal(firstSentence('No full stop'), 'No full stop');
  assert.doesNotMatch(readFileSync(new URL('../js/run.js', import.meta.url), 'utf8'), /scrollIntoView|scrollTo|scroll\(/);
});

test('flow model: lines fill only after a check that did not stop the chain; a cut-off run is an error, not a pulse', () => {
  const round = {cells: {intake: {s: 'pass'}, configuration: {s: 'pass'}, fulfillment: {s: 'running'}}};
  const m = flowModel(round, false);
  assert.deepEqual(m.st, ['pass', 'pass', 'running', 'idle', 'idle']);
  assert.deepEqual(m.segs, [true, true, false, false]);
  assert.equal(m.active, 2);
  const stopped = flowModel({cells: {intake: {s: 'pass'}, configuration: {s: 'fail'}, fulfillment: {s: 'skip'}, pricing: {s: 'skip'}, credit: {s: 'skip'}}}, true);
  assert.deepEqual(stopped.segs, [true, false, false, false]);
  assert.equal(flowModel(round, true).st[2], 'error');
  assert.deepEqual(flowModel({cells: {intake: {s: 'na'}, configuration: {s: 'cleared'}}}, false).st.slice(0, 2), ['pass', 'pass']);
  assert.deepEqual(flowModel({pending: true, cells: {}}, false).st, ['idle', 'idle', 'idle', 'idle', 'idle']);
});

test('each final shape is drawn by its own strokes: tick circle, rounded square, triangle, dashed circle with a mask', () => {
  assert.match(shapeSVG('pass', 0), /<circle[^>]*r="6\.2"[^>]*pathLength="1"\/><path[^>]*d="M5\.2 8\.3l2 2 3\.6-4"/);
  assert.match(shapeSVG('approval', 1), /<rect[^>]*rx="2"/);
  assert.match(shapeSVG('fail', 2), /M8 1\.9l6\.4 11\.4H1\.6z/);
  const u = shapeSVG('unknown', 3);
  assert.match(u, /<mask id="fm-3"/);
  assert.match(u, /stroke-dasharray="2\.5 2" mask="url\(#fm-3\)"/);
  assert.match(u, /M6\.4 6\.3a1\.7 1\.7 0 013\.2\.6/);
  assert.equal(shapeSVG('running', 0), '');
  for (const s of Object.keys(SHAPES)) assert.ok(shapeSVG(s, 9).length > 0, s);
});

test('flow.css: movement only without reduced motion, no library, no outside loads', () => {
  const css = readFileSync(new URL('../css/flow.css', import.meta.url), 'utf8');
  const motion = css.slice(css.indexOf('@media (prefers-reduced-motion:no-preference)'));
  const outside = css.slice(0, css.indexOf('@media (prefers-reduced-motion:no-preference)'));
  assert.doesNotMatch(outside, /animation\s*:|transition\s*:/);
  assert.match(motion, /f-draw/);
  assert.match(motion, /f-pulse/);
  assert.doesNotMatch(css, /url\(|@import|#[0-9a-f]{3,8}\b/i);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /css\/home\.css/);
  assert.match(html, /css\/flow\.css/);
});

test('the pipeline follows the trace: intake, then configuration running', () => {
  const ev = [{event: 'step_started', step: 'intake'}, {event: 'intake', attrs: {result: 'accepted'}}, {event: 'step_started', step: 'configuration'}];
  const d = display(ev, 3);
  const m = flowModel(d.rounds[0], false);
  assert.deepEqual(m.st.slice(0, 3), ['pass', 'running', 'idle']);
  assert.equal(RUN.open, 'Open review package');
});

test('needs correction shows the first problem from the loaded package; without one the generic sentence stays', async () => {
  const {firstProblem} = await import('../js/package.js');
  const pkg = {problems: {fixable: [{id: 'P1', explanation: 'The discount on line 1 is above the cap. More text.'}, {id: 'P2', explanation: 'Other.'}]}, wording: {items: [{issue_id: 'P1', text: 'Line 1 has a discount above the cap.', source: 'scripted'}]}};
  assert.deepEqual(firstProblem(pkg), {t: 'Line 1 has a discount above the cap.', ai: false});
  assert.deepEqual(firstProblem({problems: {fixable: [{id: 'P1', explanation: 'Raw text.'}]}}), {t: 'Raw text.', ai: false});
  assert.equal(firstProblem({problems: {fixable: [], could_not_confirm: []}}), null);
  const html = outcomeHTML('Acme GmbH', 'needs_correction', 'x', 'Line 1 has a discount above the cap.', false);
  assert.match(html, /class="oproblem">Line 1 has a discount above the cap\.</);
  assert.match(readFileSync(new URL('../js/run.js', import.meta.url), 'utf8'), /firstProblem\(pkg\)/);
});

test('the back link says Home; the command bar says Home', async () => {
  const {crumb} = await import('../js/util.js');
  assert.match(crumb('Result'), /> Home<\/a> \/ Result/);
  assert.doesNotMatch(readFileSync(new URL('../js/palette.js', import.meta.url), 'utf8'), /'Deal queue'/);
});

test('the run title follows the current stage: never a finished check while a repair round is running', () => {
  const cell = s => ({s});
  const orig = (cells) => ({label: 'Original deal', cells});
  const repairPass = {label: 'Repair round 1', cells: {intake: cell('na'), configuration: cell('cleared'), fulfillment: cell('cleared'), pricing: cell('cleared'), credit: cell('cleared')}};
  const repairFail = {label: 'Repair round 1', cells: {intake: cell('na'), configuration: cell('cleared'), fulfillment: cell('fail'), pricing: cell('skip'), credit: cell('skip')}};
  const pend = {label: 'Next repair round', pending: true, cells: {}};
  const failed = orig({intake: cell('pass'), configuration: cell('fail'), fulfillment: cell('skip')});
  // in the original deal: the check running now; between checks the previous one until the next starts
  assert.deepEqual(currentStage([orig({configuration: cell('running')})], null), {check: 'configuration', repair: 0});
  assert.deepEqual(currentStage([orig({configuration: cell('pass')})], 'configuration'), {check: 'configuration', repair: 0});
  assert.deepEqual(currentStage([orig({configuration: cell('pass'), fulfillment: cell('running')})], 'configuration'), {check: 'fulfillment', repair: 0});
  // the repair loop is on: the repair line, with no check named, even if a check was last seen running
  assert.deepEqual(currentStage([failed, pend], 'configuration'), {check: null, repair: 1});
  // a round arrived with every check cleared: the title must not fall back to the last check of the original deal
  assert.deepEqual(currentStage([failed, repairPass], 'configuration'), {check: null, repair: 1});
  assert.deepEqual(currentStage([failed, repairPass, pend], 'configuration'), {check: null, repair: 1});
  // a failed round: the next one is counted; the limit of 5 is never passed
  assert.deepEqual(currentStage([failed, repairFail, pend], 'configuration'), {check: null, repair: 2});
  const five = [failed, ...[1, 2, 3, 4, 5].map(() => repairFail), pend];
  assert.deepEqual(currentStage(five, 'configuration'), {check: null, repair: 5});
});

test('replaying the events of a repair deal never names a finished check once the repair has begun', () => {
  const ev = (event, step, attrs) => ({event, step, attrs});
  const events = [
    ev('step_started', 'configuration'), ev('step_completed', 'configuration', {result: 'fail', items: 1, not_assessed: ['fulfillment', 'pricing', 'credit']}),
    ev('step_started', 'candidate_loop', {}), ev('candidate_round', 'candidate_loop', {round: 1}), ev('step_completed', 'candidate_loop', {}),
  ];
  let prev = null;
  const seen = [];
  for (let n = 1; n <= events.length; n++) {
    const s = currentStage(display(events, n).rounds, prev);
    prev = s.check;
    seen.push(s);
  }
  assert.deepEqual(seen.map(s => s.check), ['configuration', 'configuration', null, null, null]);
  assert.deepEqual(seen.map(s => s.repair), [0, 0, 1, 1, 1]);
});

test('the repair round counter has no maximum and never shows a round that has not started', () => {
  assert.equal(RUN.repairText(3), 'The system built a corrected copy of the deal and is running every check on it again (repair round 3).');
  assert.doesNotMatch(RUN.repairText(2), /of 5|at most/);
  const cell = s => ({s});
  const pass = {cells: {configuration: cell('cleared'), fulfillment: cell('cleared'), pricing: cell('cleared'), credit: cell('cleared')}};
  const pend = {pending: true, cells: {}};
  // round 1 passed: the loop ends, so "round 2" must not appear
  assert.equal(currentStage([{cells: {}}, pass, pend], null).repair, 1);
});

test('the failed triangle fades in as a whole; it is not drawn stroke by stroke', () => {
  const css = readFileSync(new URL('../css/flow.css', import.meta.url), 'utf8');
  assert.match(css, /\.fnode\.st-fail \.fshape \.dr,\.fnode\.st-error \.fshape \.dr\{stroke-dasharray:none;stroke-dashoffset:0;animation:f-fade 300ms ease-out both;animation-delay:0s\}/);
  assert.match(css, /@keyframes f-fade\{from\{opacity:0\}to\{opacity:1\}\}/);
});
