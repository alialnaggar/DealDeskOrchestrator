import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {queueHTML, rowOf, rejectedRow, stepSelection, statusHTML} from '../js/queue.js';
import {state} from '../js/store.js';
import {HOME} from '../js/words.js';

const item = (id, outcome, extra = {}) => rowOf({assessment_id: id, deal_id: 'D-' + id, customer_id: 'C' + id, customer_name: 'Customer ' + id,
  sales_region: 'DE', deal_value: '1000', submitted_at: '2027-01-20T06:00:00Z', state: 'completed', outcome, ...extra});

test('each queue row has only the deal id, the customer, and a status word with a shape', () => {
  state.filter = 'all';
  const html = queueHTML([item('1', 'ready_for_approval'), item('2', 'needs_correction'), item('3', 'cannot_confirm'), item('4', null, {state: 'running'})]);
  assert.equal((html.match(/<tr class="qrow/g) || []).length, 4);
  assert.match(html, /data-go="deal-1"/);
  assert.match(html, /class="qstatus q-ready"><span class="qshape" aria-hidden="true"><svg[^>]*><circle[^>]*\/><path d="M5\.2 8\.3l2 2 3\.6-4"\/><\/svg><\/span>Ready for approval/);
  assert.match(html, /q-needs_correction"><span class="qshape"[^>]*><svg[^>]*><path d="M8 1\.8l6\.2 6\.2L8 14\.2 1\.8 8z"\/><path d="M8 5\.6v3M8 10\.6v\.1"\/>/);
  assert.match(html, /q-cannot_confirm"><span class="qshape"[^>]*><svg[^>]*><circle[^>]*stroke-dasharray/);
  assert.match(html, /q-running/);
  assert.match(html, /<th>Deal<\/th><th>Customer<\/th><th>Outcome<\/th>/);
  assert.equal((html.match(/<td /g) || []).length, 12);
  assert.doesNotMatch(html, /€|class="sub"|c-region|c-value|c-date|Kept in this browser tab/);
  const rej = queueHTML([rejectedRow({id: 'rej-1', deal: {customer_id: 'C9'}, submitted_at: '2027-01-20T06:00:00Z'}), item('1', 'ready_for_approval')]);
  assert.equal((rej.match(/Kept in this browser tab only/g) || []).length, 1);
  assert.match(rej, /Not stored<\/a><span class="sub">Kept in this browser tab only<\/span>/);
});

test('the home page: welcome, one big button with three steps, then the checked deals, in that order', () => {
  state.filter = 'all';
  const html = queueHTML([item('1', 'ready_for_approval')]);
  for (const t of [HOME.headline, HOME.intro, HOME.button, ...HOME.steps, HOME.listTitle, HOME.listHint]) assert.ok(html.includes(t), t);
  const at = t => html.indexOf(t);
  assert.ok(at(HOME.headline) < at(HOME.intro) && at(HOME.intro) < at(HOME.button) && at(HOME.button) < at('class="welcome-steps"') && at('class="welcome-steps"') < at(HOME.listTitle)
    && at(HOME.listTitle) < at(HOME.listHint) && at(HOME.listHint) < at('class="filters"') && at('class="filters"') < at('<table'));
  assert.match(html, /<a class="btn primary big" href="#new">Submit a new deal<\/a>/);
  assert.equal(HOME.headline, 'Check a sales deal before it goes to approval');
  assert.deepEqual(HOME.steps, ['Submit a deal', 'Wait for the checks', 'Read the result']);
  assert.doesNotMatch(html, /Deal desk review console|Review queue|Every deal, one outcome|local deal desk backend|Deal queue/i);
});

test('every status has a word and its own shape rule', () => {
  const css = readFileSync(new URL('../css/queue.css', import.meta.url), 'utf8');
  for (const s of ['ready', 'needs_correction', 'cannot_confirm', 'running', 'failed', 'rejected']) {
    assert.match(statusHTML({status: s}), new RegExp('q-' + s));
    assert.ok(css.includes('.q-' + s), s + ' has a rule');
  }
});

test('empty queue: a plain sentence and one action', () => {
  state.filter = 'all';
  const none = queueHTML([]);
  assert.match(none, /No deals have been checked yet\./);
  assert.doesNotMatch(none, /<table/);
  state.filter = 'ready';
  const filtered = queueHTML([item('1', 'needs_correction')]);
  assert.match(filtered, /No deals in this view\./);
  assert.match(filtered, /data-filter="all"/);
  state.filter = 'all';
});

test('J and K step through the rows and stop at both ends', () => {
  const l = ['a', 'b', 'c'];
  assert.equal(stepSelection(l, null, 1), 'a');
  assert.equal(stepSelection(l, null, -1), 'a');
  assert.equal(stepSelection(l, 'a', 1), 'b');
  assert.equal(stepSelection(l, 'c', 1), 'c');
  assert.equal(stepSelection(l, 'a', -1), 'a');
  assert.equal(stepSelection([], null, 1), null);
});

test('queue.css and the favicon exist and are linked once from index.html', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(html.split('/console/css/queue.css').length, 2);
  assert.ok(html.indexOf('console.css') < html.indexOf('queue.css'));
  assert.match(html, /rel="icon" href="\/console\/favicon\.svg"/);
  assert.ok(existsSync(new URL('../favicon.svg', import.meta.url)));
  const css = readFileSync(new URL('../css/queue.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(|gradient|box-shadow:[^;]*\d/i);
});

test('the filter chips carry the same shape as the status they filter, next to the word', () => {
  state.filter = 'all';
  const html = queueHTML([item('1', 'ready_for_approval')]);
  for (const k of ['ready', 'needs_correction', 'cannot_confirm', 'other']) assert.match(html, new RegExp(`data-outcome="${k}"><span class="chipshape" aria-hidden="true"><svg`), k);
  assert.match(html, /data-filter="all"[^>]*data-outcome="all">All<b>/);
});

test('the header has no Deal queue button, the brand links home, and the footer no longer says it is connected', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Deal queue|nav-queue|qcount|Connected to the local/);
  assert.match(html, /<a class="brand" href="#queue">/);
  assert.doesNotMatch(html, /Deal Desk Review Console/);
});
