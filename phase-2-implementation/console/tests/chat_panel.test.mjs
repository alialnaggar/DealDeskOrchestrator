import test from 'node:test';
import assert from 'node:assert/strict';

const classes = new Set();
const log = {innerHTML: '', scrollTop: 0, scrollHeight: 0};
const drawer = {classList: {add() {}, remove() {}}, setAttribute() {}, contains: () => false};
const chatq = {focus() {}};
const listeners = {};
globalThis.document = {
  body: {classList: {add: c => classes.add(c), remove: c => classes.delete(c)}},
  activeElement: null,
  querySelector: s => ({'#dlog': log, '#drawer': drawer, '#chatq': chatq}[s] || null),
  addEventListener: (type, fn) => { listeners[type] = fn; }
};
globalThis.location = {hash: '', pathname: '/'};
globalThis.history = {replaceState() {}};
let stored = '';
globalThis.sessionStorage = {getItem: () => stored, setItem: (k, v) => { stored = v; }};

const {initToken} = await import('../js/api.js');
const {state} = await import('../js/store.js');
const {askQuestion, paintChat, openDrawer, closeDrawer} = await import('../js/chat.js');

test('the panel adds and removes the class that docks it beside the page', () => {
  openDrawer();
  assert.ok(classes.has('chat-open'));
  closeDrawer();
  assert.ok(!classes.has('chat-open'));
});

test('a question with no access token shows a plain sentence and one action', async () => {
  initToken();
  state.chat.d1 = {session: 's1', msgs: []};
  await askQuestion('d1', 'Why?');
  assert.ok(log.innerHTML.includes('Not authorised'));
  assert.equal((log.innerHTML.match(/<button/g) || []).length, 1);
  assert.ok(log.innerHTML.includes('data-action="closechat"'));
});

test('a backend that does not answer offers Try again, and the waiting state says so to screen readers only', async () => {
  globalThis.location = {hash: '#access=abc123', pathname: '/'};
  initToken();
  globalThis.fetch = async () => { throw new Error('offline'); };
  state.chat.d2 = {session: 's2', msgs: []};
  await askQuestion('d2', 'Why?');
  assert.ok(log.innerHTML.includes('Backend not reachable'));
  assert.ok(log.innerHTML.includes('data-action="chatretry"'));
  assert.ok(log.innerHTML.includes('Try again'));
  state.chat.d2.msgs = [{me: true, t: 'Q'}, {typing: true}];
  paintChat('d2');
  assert.ok(log.innerHTML.includes('aria-label="Waiting for the answer"'));
  assert.ok(!/>Waiting for the answer</.test(log.innerHTML));
});

test('Try again asks the same question once, without a second copy of it', async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push(JSON.parse(init.body).question); return {ok: true, json: async () => ({status: 'answered', answer: 'Fine.', refs: [], problems: []})}; };
  state.chat.d3 = {session: 's3', msgs: [{me: true, t: 'Why?'}, {q: 'Why?', error: {title: 'Backend not reachable', act: 'retry', text: 'x'}}]};
  listeners.click({target: {closest: () => ({dataset: {action: 'chatretry', id: 'd3'}})}});
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(seen, ['Why?']);
  assert.equal(state.chat.d3.msgs.filter(m => m.me).length, 1);
  assert.ok(log.innerHTML.includes('Fine.'));
});
