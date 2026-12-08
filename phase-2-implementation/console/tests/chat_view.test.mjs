import test from 'node:test';
import assert from 'node:assert/strict';
import {botHTML, examplesHTML, STATUS_WORD, AI_OFF_NOTE, EXAMPLES} from '../js/chat_view.js';

const base = {answer: 'Text.', refs: [], problems: []};
const whatIf = {status: 'what_if', answer: 'BANNER Quantity changed. It stays ready.', refs: [], problems: [],
  what_if: {banner: 'BANNER', run_state: 'completed', outcome: 'ready_for_approval', original: {outcome: 'needs_correction'},
    changes: [{type: 'quantity', line: 1, before: 10, after: 50}], worded_by: 'scripted'}};

test('each status shows its plain word', () => {
  const words = {answered: 'Answered', rule_lookup: 'Rule lookup', needs_detail: 'Needs more detail', declined: 'Declined',
    unavailable: 'AI unavailable', not_in_package: 'Not in this package'};
  for (const [status, word] of Object.entries(words)) assert.ok(botHTML({...base, status}).includes(`>${word}<`), status);
  assert.ok(botHTML(whatIf).includes('>What-if<'));
  assert.equal(STATUS_WORD.refused_by_validator.length > 0, true);
});

test('a what-if shows old and new values and the model line; code-worded says no model', () => {
  const h = botHTML(whatIf);
  assert.ok(h.includes('old 10 → new <b>50</b>'));
  assert.ok(h.includes('old needs correction → new <b>ready for approval</b>'));
  assert.ok(h.includes('Written by code, no model'));
  assert.ok(!h.includes('>AI<'));
});

test('an AI answer shows references, the AI mark and the model as reported', () => {
  const h = botHTML({...base, status: 'answered', refs: ['run', 'P1'], model: 'fake-model'});
  assert.ok(h.includes('References: <code>run</code>, <code>P1</code>'));
  assert.ok(h.includes('Model: fake-model'));
  assert.ok(h.includes('class="ai"'));
  assert.ok(botHTML({...base, status: 'answered'}).includes('not reported by the backend'));
});

test('text from the model or a deal is plain text, never HTML', () => {
  const evil = '<img src=x onerror=alert(1)><script>x()</script>';
  for (const status of ['answered', 'rule_lookup', 'needs_detail', 'declined', 'unavailable', 'not_in_package'])
    for (const h of [botHTML({...base, status, answer: evil, refs: [evil], model: evil})]) {
      assert.ok(!h.includes('<img') && !h.includes('<script'), status);
    }
  const w = structuredClone(whatIf);
  w.answer = 'BANNER ' + evil; w.what_if.changes[0].before = evil; w.what_if.changes[0].after = evil;
  const h = botHTML(w);
  assert.ok(!h.includes('<img') && !h.includes('<script'));
});

test('with AI off the unavailable answer carries the note; other unavailable answers do not', () => {
  const off = botHTML({...base, status: 'unavailable', problems: [{code: 'live_calls_not_enabled', detail: ''}]});
  assert.ok(off.includes(AI_OFF_NOTE));
  assert.ok(!botHTML({...base, status: 'unavailable', problems: [{code: 'session_limit'}]}).includes(AI_OFF_NOTE));
});

test('four example buttons fill the input (no send) and the follow-up hint is shown', () => {
  const h = examplesHTML();
  assert.equal(EXAMPLES.length, 4);
  assert.equal((h.match(/data-action="example"/g) || []).length, 4);
  assert.ok(h.includes('3 follow-ups are remembered'));
  assert.ok(!h.includes('type="submit"'));
});
