import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

globalThis.sessionStorage = {getItem: () => null, setItem() {}};
const {packageHTML, initPackage, messageLines} = await import('../js/package.js');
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
  assert.deepEqual(ids, ['sec-problems', 'sec-candidate', 'sec-actions', 'sec-findings', 'sec-trace']);
  assert.ok(!h.includes('class="panel'));
  const heads = [...h.matchAll(/<span class="eyebrow">([^<]+)<\/span><h2>([^<]+)<\/h2>/g)].map(m => m[1] + ' | ' + m[2]);
  assert.deepEqual(heads, ['What is wrong | Problems, grouped by root cause', 'Repair attempts | What the repair loop tried', 'What to do | Actions', 'How each check ended | Findings by check', 'How the run went | Run record']);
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

const withNumbers = {...numbers, gauges: [{label: 'Original deal', round: 0, result: 'pass', zone: 'ok', exposure: '10.00', limit: '100.00', cap: '110.00'}]};

test('the order: heading, jump buttons, details, what was wrong, numbers, corrected deal, actions, messages, findings, run record', () => {
  return import('../js/store.js').then(({state}) => {
    state.drafts.x = {drafts: [{id: 'm1', kind: 'function_message', to: 'Deal Desk analyst', text: 'Hello.', source: 'scripted', references: []}]};
    const h = html(pkgBase(), withNumbers);
    delete state.drafts.x;
    const at = s => { const i = h.indexOf(s); assert.ok(i >= 0, s); return i; };
    const order = ['class="pk-top"', 'Jump to results', '<dl class="summary">', 'id="sec-problems"', 'id="sec-numbers"', 'id="sec-candidate"', 'id="sec-actions"', 'id="sec-messages"', 'id="sec-findings"', 'id="sec-trace"'].map(at);
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
  });
});

test('the next-step sentence is at the top of the actions block and nowhere before it', () => {
  const h = html();
  const actions = h.slice(h.indexOf('id="sec-actions"'));
  assert.match(actions, /^.*?<h2>Actions<\/h2>.*?<\/div><div class="pk-next"><b>Next step\.<\/b> Apply the change\./s);
  assert.equal(h.indexOf('Apply the change.'), h.lastIndexOf('Apply the change.'));
  assert.ok(h.indexOf('Apply the change.') > h.indexOf('id="sec-actions"'));
});

test('two jump buttons sit under the heading and point at the numbers and at the actions', () => {
  const h = html(pkgBase(), withNumbers);
  assert.match(h, /<button class="btn outline" data-scroll="sec-numbers">Jump to results<\/button><button class="btn outline" data-scroll="sec-actions">Jump to actions<\/button>/);
  assert.ok(h.includes('id="sec-numbers"') && h.includes('id="sec-actions"'));
  assert.match(html(), /data-scroll="sec-candidate">Jump to results/);
  assert.match(html(pkgBase(), null), /data-scroll="sec-candidate">Jump to results/);
  assert.match(html({...pkgBase(), candidate: {stop_reason: 'not_started', rounds: 0, round_log: []}}, null), /data-scroll="sec-findings">Jump to results/);
});

test('a ready package keeps its problem block empty and has no invented text', () => {
  const ready = {...pkgBase(), run: {run_state: 'completed', outcome: 'ready_for_approval'}, problems: {fixable: [], could_not_confirm: []}, candidate: {stop_reason: 'not_started', rounds: 0, round_log: []}};
  const h = html(ready, {...numbers, rounds: [numbers.rounds[0]]});
  assert.ok(!h.includes('id="sec-problems"'));
  assert.ok(h.indexOf('class="summary"') < h.indexOf('id="sec-actions"'));
});

const draft = (text, to = 'Finance Director', kind = 'approver_message') => ({id: 'm1', kind, to, text, source: 'scripted', references: []});
const withDraft = (d, pkg = pkgBase()) => import('../js/store.js').then(({state}) => {
  state.drafts.x = {drafts: [d]};
  const h = html(pkg);
  delete state.drafts.x;
  return h;
});
const plain = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('a message is an email: To, Subject, then the body; the words are the stored words', async () => {
  const text = 'Only if the suggested corrected deal is used: Finance Director: your approval is needed, because the value is above 100000.00. As submitted, deal D-1 (Test Customer) needs correction.';
  const h = await withDraft(draft(text));
  const mail = /<div class="email">(.*?)<\/div><\/div>/s.exec(h)[1];
  assert.match(mail, /<dt>To<\/dt><dd>Finance Director<\/dd>/);
  assert.match(mail, /<dt>Subject<\/dt><dd>approver message<\/dd>/);
  assert.equal(plain(/<div class="msgbody">(.*)$/s.exec(mail)[1]), text);
  assert.ok(h.includes(`data-text="${text}"`));
});

test('a message inside an action keeps its heading as the subject', async () => {
  const pkg = {...pkgBase(), actions: [{id: 'A9', kind: 'approver', who: 'Finance Director', what: 'Finance Director: approve, because x.', why: 'x', references: []}]};
  const h = await withDraft(draft('Deal D-1 is ready for approval.'), pkg);
  assert.match(h, /<summary>Ready-to-send message<\/summary><div class="email">.*<dt>Subject<\/dt><dd>Ready-to-send message<\/dd>/s);
});

test('conditional and lead-in lines each stand on their own line', async () => {
  const text = 'Only if the suggested corrected deal is used: Finance Director: your approval is needed, because A. As submitted, deal D-1 needs correction.';
  assert.deepEqual(messageLines(text), ['Only if the suggested corrected deal is used:', 'Finance Director: your approval is needed, because A.', 'As submitted, deal D-1 needs correction.']);
  assert.deepEqual(messageLines('Suggested correction for deal D-1 (X), only if you use it. What changed: A1: Add line 4 (fixes P1). The corrected deal passes all four checks.'),
    ['Suggested correction for deal D-1 (X), only if you use it.', 'What changed:', 'A1: Add line 4 (fixes P1).', 'The corrected deal passes all four checks.']);
  assert.deepEqual(messageLines('Deal D-1 (X), action for Supply: Confirm stock. Confirm capacity.'), ['Deal D-1 (X), action for Supply:', 'Confirm stock.', 'Confirm capacity.']);
  const h = await withDraft(draft(text));
  assert.equal((h.match(/class="mline cond"/g) || []).length, 1);
  assert.equal((h.match(/<p class="mline/g) || []).length, 3);
});

test('findings by check show every stored round: the original deal, then each repair round with its checks', () => {
  const pkg = pkgBase();
  pkg.candidate = {stop_reason: 'passed', rounds: 2, round_log: [
    {round: 1, changes: [], run_state: 'completed', outcome: 'needs_correction', stopped_at: 'fulfillment', finding_ids: ['supply_or_capacity_shortfall']},
    {round: 2, changes: [], run_state: 'completed', outcome: 'ready_for_approval', stopped_at: null, finding_ids: []}],
  suggested: {deal: {}, approvers: [], chain: {checks: {configuration: {result: 'pass', findings: []}, fulfillment: {result: 'pass', findings: []}, pricing: {result: 'pass', findings: []}, credit: {result: 'pass', findings: []}}}}};
  const n = {...numbers, rounds: [numbers.rounds[0],
    {round: 1, label: 'Repair round 1', deal_total: '1.00', checks: {configuration: check('pass'), fulfillment: check('fail', 1), pricing: check('not_assessed', 0, false), credit: check('not_assessed', 0, false)}},
    {round: 2, label: 'Repair round 2', deal_total: '1.00', checks: {configuration: check('pass'), fulfillment: check('pass'), pricing: check('pass'), credit: check('pass')}}]};
  const h = html(pkg, n);
  const sec = h.slice(h.indexOf('id="sec-findings"'), h.indexOf('id="sec-trace"'));
  const heads = [...sec.matchAll(/<h3 class="pk-sub"[^>]*>([^<]+)<\/h3>/g)].map(m => m[1]);
  assert.deepEqual(heads, ['Original deal', 'Repair round 1', 'Repair round 2']);
  const r1 = sec.slice(sec.indexOf('Repair round 1'), sec.indexOf('Repair round 2'));
  assert.ok(open(r1).includes('Fulfillment.') && /supply_or_capacity_shortfall|capacity/i.test(r1));
  assert.equal((r1.match(/class="resrow"/g) || []).length, 4);
  assert.ok(sec.includes('1. Configuration'));
});

test('with one round only, findings by check stay as they were', () => {
  const h = html(pkgBase(), {...numbers, rounds: [numbers.rounds[0]]});
  const sec = h.slice(h.indexOf('id="sec-findings"'), h.indexOf('id="sec-trace"'));
  assert.ok(!sec.includes('pk-sub'));
});

test('the jump buttons come directly after the outcome sentence, then Resubmit, then the section chips', () => {
  const h = html();
  const at = s => h.indexOf(s);
  assert.ok(at('class="pk-out"') > 0 && at('class="pk-out"') < at('Jump to results'));
  assert.ok(at('Jump to results') < at('Jump to actions') && at('Jump to actions') < at('data-action="resubmit"') && at('data-action="resubmit"') < at('class="journey"'));
});

test('the rounds table fits from 641 px (columns by round count, text wraps) and has a fade and a thin scrollbar below that', () => {
  const m = matrixHTML(exactRounds(numbers, 'accepted'), true);
  const n = numbers.rounds.length;
  assert.match(m, new RegExp(`<div class="mtable" style="--n:${n}">`));
  assert.match(m, /<div class="mfade" aria-hidden="true"><\/div>$/);
  const css = readFileSync(new URL('../css/package.css', import.meta.url), 'utf8');
  const wide = css.slice(css.indexOf('@media (min-width:641px)'));
  assert.match(wide, /grid-template-columns:minmax\(104px,1\.35fr\) repeat\(var\(--n,1\),minmax\(0,1fr\)\)/);
  assert.match(wide, /min-width:0/);
  assert.match(wide, /\.matrix \.pill\{white-space:normal/);
  const narrow = css.slice(css.indexOf('@media (max-width:640px){\n  .matrix{display:flex'));
  assert.match(narrow, /scrollbar-width:thin/);
  assert.match(narrow, /::-webkit-scrollbar\{height:8px\}/);
  assert.match(narrow, /\.matrix \.mfade\{display:block;[^}]*position:sticky;right:0;[^}]*linear-gradient/);
});
