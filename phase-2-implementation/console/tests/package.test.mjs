import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.sessionStorage = {getItem: () => null, setItem() {}};
const {packageHTML, initPackage} = await import('../js/package.js');
const {matrixHTML, exactRounds} = await import('../js/matrix.js');
const {setProductNames} = await import('../js/labels.js');

setProductNames({'SELL-TEST_GROUP-001': 'Test firewall'});

const check = (result, items = 0, counted = true) => ({result, counted, items});
const numbers = {
  rounds: [
    {round: 0, label: 'Original deal', deal_total: '1000.00', checks: {configuration: check('fail', 2), fulfillment: check('not_assessed', 0, false), pricing: check('not_assessed', 0, false), credit: check('not_assessed', 0, false)}},
    {round: 1, label: 'Repair round 1', deal_total: '1200.50', checks: {configuration: check('pass', 0), fulfillment: check('pass_approval_needed', 1), pricing: check('pass', 0), credit: check('unknown', 1)}},
  ],
  gauges: [], ladders: [], original_deal: {}};

const pkgBase = () => ({
  header: {deal_id: 'D-1', customer_id: 'C-1', customer_name: 'Test Customer', sales_region: 'Germany', rule_set: 'BASELINE_2026', destination: 'DE-BE', requested_date: '2027-02-01', data_as_of: '2027-01-20T06:00:00+00:00'},
  run: {run_state: 'completed', outcome: 'needs_correction'},
  summary: {outcome_sentence: 'Needs fixing.', next_step_sentence: 'Apply the change.'},
  actions: [{id: 'A1', kind: 'sales_fix', who: 'Sales rep', what: 'Add line 4: 10 x SELL-TEST_GROUP-001 at 10.00 each.', why_label: 'Margin rule (rule PO-DE-MARGIN-SHORTFALL)', numbers: {}}],
  problems: {fixable: [{id: 'P1', check: 'configuration', items: ['compatibility_rule_failed'], explanation: 'A rule is violated.', suggested_fix: null}], could_not_confirm: []},
  candidate: {stop_reason: 'no_safe_alternative', rounds: 1, round_log: [{round: 1, changes: [{type: 'add_line', line: 4, before: null, after: {product_id: 'SELL-TEST_GROUP-001', quantity: 10, quoted_unit_price: 10}}]}]},
  findings: [{title: 'Configuration', result: 'fail', explanation: 'Failed.', evidence: [{id: 'compatibility_rule_failed', kind: 'engine_finding', label: 'Finding (finding compatibility_rule_failed)', detail: 'result fail, rule CFG-REQ-01'}]}],
  notes: [], wording: {items: []},
  run_record: {timeline: [{step: 'check', label: 'Check', status: 'completed', duration_ms: 3, note: 'Outcome: needs correction; next: candidate_loop. Round 1: configuration add_line line 4 -> stopped'}], summary: {}}});

const html = (pkg = pkgBase(), n = numbers) => packageHTML({id: 'x', pkg, numbers: n, trace: [{event: 'intake', attrs: {result: 'accepted'}}], item: null});
const open = h => h.replace(/<details class="fold">.*?<\/details>/gs, '').replace(/<[^>]+>/g, ' ');

test('the heading keeps the evaluated words: deal id and "Review package", the heading sentence, the outcome as a word with a shape', () => {
  const top = /<div class="pk-top">(.*?)<\/div>\s*<div class="pk-lede">/s.exec(html())[1];
  assert.match(top, /<span class="eyebrow"><span class="pk-id">D-1<\/span> \/ Review package<\/span>/);
  assert.match(top, /<h1 class="pk-status o-needs_correction"><svg.*<\/svg><span>Needs correction\.<\/span>/s);
  assert.match(top, /class="pill o-needs_correction"><svg.*Needs correction<\/span>/s);
  assert.match(html({...pkgBase(), run: {run_state: 'completed', outcome: 'ready_for_approval'}}), /pk-status o-ready"><svg.*<span>Ready for approval\./s);
  assert.match(html({...pkgBase(), run: {run_state: 'completed', outcome: 'cannot_confirm'}}), /pk-status o-cannot_confirm"><svg.*<span>Cannot confirm\./s);
});

test('every section is flat, in the same order, with the evaluated label above its title', () => {
  const h = html();
  const ids = [...h.matchAll(/<section class="pk-sec sectionhold" id="(sec-[a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['sec-actions', 'sec-problems', 'sec-candidate', 'sec-findings', 'sec-trace']);
  assert.ok(!h.includes('class="panel'));
  const heads = [...h.matchAll(/<span class="eyebrow">([^<]+)<\/span><h2>([^<]+)<\/h2>/g)].map(m => m[1] + ' | ' + m[2]);
  assert.deepEqual(heads, ['What to do | Actions', 'What is wrong | Problems, grouped by root cause', 'Repair attempts | What the repair loop tried', 'How each check ended | Findings by check', 'How the run went | Run record']);
});

test('the results by round are the evaluated matrix: a column of checks, then one column per round, in a scrolling box', () => {
  const m = matrixHTML(exactRounds(numbers, 'accepted'), true);
  assert.match(m, /<div class="mcol labels"><div class="mhead">Check<\/div>/);
  assert.match(m, /<div class="mhead">Original deal<\/div>.*<div class="mhead">Repair round 1<\/div>/s);
  for (const word of ['Pass', 'Fail', 'Not assessed', 'Pass, approval needed', 'Cannot confirm', 'Not repeated']) assert.ok(m.includes(word), word);
  for (const cell of m.match(/<div class="mcell[^"]*"[^>]*>(?:(?!<\/div>).)*class="pill.*?<\/div>/gs)) assert.match(cell, /<svg/, cell);
  assert.ok(!/items?<|Swipe|Deal value/.test(m));
  assert.match(html(), /<div class="matrix" tabindex="0" role="region" aria-label="Check results by round, scrolls sideways">/);
});

test('without the numbers the package says so and offers one action', () => {
  const h = html(pkgBase(), null);
  assert.match(h, /could not be loaded\. <button class="btn small" data-action="retry">Load them again<\/button>/);
});

test('text is shown as the evaluated version showed it: product and rule codes in place, no details link added', () => {
  const h = html();
  const visible = open(h);
  assert.ok(visible.includes('SELL-TEST_GROUP-001') || visible.includes('Test firewall'));
  assert.ok(visible.includes('Problem P1'));
  assert.ok(visible.includes('result fail, rule CFG-REQ-01'));
  assert.ok(visible.includes('next: candidate_loop'));
  assert.ok(!visible.includes('Swipe') && !visible.includes('Problem 1'));
});

test('references keep the evaluated words; every reference can be focused and says its longer text', () => {
  const pkg = pkgBase();
  const drafts = [{id: 'm1', kind: 'function_message', to: 'Deal Desk analyst', text: 'Hello.', source: 'scripted', references: ['D-1-L3', 'A2']}];
  return import('../js/store.js').then(({state}) => {
    state.drafts.x = {drafts};
    const h = html(pkg);
    delete state.drafts.x;
    const visible = open(h);
    assert.ok(visible.includes('D-1-L3') && visible.includes('A2') && visible.includes('function message'));
    assert.ok(!visible.includes('Message to a team'));
    const ref = /<span class="ref"[^>]*>/.exec(h)[0];
    assert.match(ref, /tabindex="0"/);
    assert.match(ref, /data-tip="[^"]+"/);
    assert.match(ref, /aria-label="[^"]+: [^"]+"/);
  });
});

test('sections show at once when reduced motion is on', () => {
  const secs = [{classList: {add() { this.n = (this.n || 0) + 1; }}}, {classList: {add() { this.n = (this.n || 0) + 1; }}}];
  const root = {style: {setProperty() {}}, querySelectorAll: s => (s === '.pk-sec' ? secs : [])};
  globalThis.document = {querySelector: s => (s === '.pk' ? root : null)};
  globalThis.window = {addEventListener() {}};
  globalThis.matchMedia = () => ({matches: true});
  initPackage();
  assert.deepEqual(secs.map(s => s.classList.n), [1, 1]);
});

test('sections reveal once through an IntersectionObserver', () => {
  const added = [], seen = [];
  const secs = [1, 2].map(i => ({i, classList: {add: c => added.push([i, c])}}));
  const root = {style: {setProperty() {}}, querySelectorAll: s => (s === '.pk-sec' ? secs : [])};
  globalThis.document = {querySelector: s => (s === '.pk' ? root : null)};
  globalThis.window = {addEventListener() {}};
  globalThis.matchMedia = () => ({matches: false});
  let cb;
  globalThis.IntersectionObserver = class { constructor(f) { cb = cb || f; } observe(e) { seen.push(e.i); } unobserve() {} };
  initPackage();
  assert.deepEqual(seen, [1, 2]);
  cb([{isIntersecting: false, target: secs[0]}, {isIntersecting: true, target: secs[1]}]);
  assert.deepEqual(added, [[2, 'in']]);
});
