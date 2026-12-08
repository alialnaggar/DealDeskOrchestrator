import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {queueHTML, rowOf, stepSelection, statusHTML} from '../js/queue.js';
import {state} from '../js/store.js';

const item = (id, outcome, extra = {}) => rowOf({assessment_id: id, deal_id: 'D-' + id, customer_id: 'C' + id, customer_name: 'Customer ' + id,
  sales_region: 'DE', deal_value: '1000', submitted_at: '2027-01-20T06:00:00Z', state: 'completed', outcome, ...extra});

test('each queue row has the deal id, a status word with a shape, and the key number', () => {
  state.filter = 'all';
  const html = queueHTML([item('1', 'ready_for_approval'), item('2', 'needs_correction'), item('3', 'cannot_confirm'), item('4', null, {state: 'running'})]);
  assert.equal((html.match(/<tr class="qrow/g) || []).length, 4);
  assert.match(html, /data-go="deal-1"/);
  assert.match(html, /class="qstatus q-ready"><span class="qshape" aria-hidden="true"><svg[^>]*><circle[^>]*\/><path d="M5\.2 8\.3l2 2 3\.6-4"\/><\/svg><\/span>Ready for approval/);
  assert.match(html, /q-needs_correction"><span class="qshape"[^>]*><svg[^>]*><path d="M8 1\.8l6\.2 6\.2L8 14\.2 1\.8 8z"\/><path d="M8 5\.6v3M8 10\.6v\.1"\/>/);
  assert.match(html, /q-cannot_confirm"><span class="qshape"[^>]*><svg[^>]*><circle[^>]*stroke-dasharray/);
  assert.match(html, /q-needs_correction/);
  assert.match(html, /q-cannot_confirm/);
  assert.match(html, /q-running/);
  assert.match(html, /€1,000\.00/);
  assert.match(html, /<th class="num">Deal value<\/th>/);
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
  assert.match(none, /No deals yet\. Use “New deal” to submit one\./);
  assert.match(none, /href="#new"/);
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
