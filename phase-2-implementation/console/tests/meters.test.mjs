import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

globalThis.sessionStorage = {getItem: () => null, setItem() {}};
const {finalMeters, labelLayout, MEASURE} = await import('../js/meters.js');
const {packageHTML} = await import('../js/package.js');

const R = n => ({round: n, label: n ? 'Repair round ' + n : 'Original deal'});
const G = (round, label, extra = {}) => ({label, round, result: 'pass', zone: 'ok', exposure: '10.00', limit: '100.00', cap: '110.00', ...extra});
const L = (round, label, line) => ({label, round, line, product_id: 'P', band: 'routine', discount_pct: '5.00', director_pct: '10', vp_pct: '20', cap_pct: '35'});

test('needs correction with a verified corrected deal: only that round\'s meters', () => {
  const n = {repair_stop_reason: 'passed', rounds: [R(0), R(1), R(2), R(3), R(4)],
    gauges: [G(0, 'Original deal'), G(3, 'Repair round 3'), G(4, 'Repair round 4 (verified corrected deal)')],
    ladders: [L(0, 'Original deal', 1), L(4, 'Repair round 4 (verified corrected deal)', 1), L(4, 'Repair round 4 (verified corrected deal)', 2)]};
  const f = finalMeters(n);
  assert.equal(f.round, 4);
  assert.equal(f.label, 'Repair round 4 (verified corrected deal)');
  assert.deepEqual([f.gauges.length, f.ladders.length], [1, 2]);
  assert.ok([...f.gauges, ...f.ladders].every(m => m.round === 4));
});

test('a ready deal with one round shows that deal\'s meters', () => {
  const f = finalMeters({repair_stop_reason: 'not_started', rounds: [R(0)], gauges: [G(0, 'Original deal')], ladders: [L(0, 'Original deal', 1)]});
  assert.equal(f.round, 0);
  assert.equal(f.label, 'Original deal');
  assert.deepEqual([f.gauges.length, f.ladders.length], [1, 1]);
});

test('no verified round: the original deal\'s meters, else the last round that has meters', () => {
  const base = {repair_stop_reason: 'no_safe_alternative', rounds: [R(0), R(1), R(2)]};
  assert.equal(finalMeters({...base, gauges: [G(0, 'Original deal'), G(2, 'Repair round 2')], ladders: []}).round, 0);
  const f = finalMeters({...base, gauges: [G(1, 'Repair round 1'), G(2, 'Repair round 2')], ladders: [L(1, 'Repair round 1', 1)]});
  assert.equal(f.round, 2);
  assert.equal(f.label, 'Repair round 2');
});

test('no meters at all: no block, no new words', () => {
  assert.equal(finalMeters({repair_stop_reason: 'not_started', rounds: [R(0)], gauges: [], ladders: []}), null);
  assert.equal(finalMeters(null), null);
});

const pkg = () => ({
  header: {deal_id: 'D-1', customer_id: 'C-1', customer_name: 'T', sales_region: 'Germany', rule_set: 'B', destination: 'DE-BE', requested_date: '2027-02-01', data_as_of: '2027-01-20T06:00:00Z'},
  run: {run_state: 'completed', outcome: 'ready_for_approval'}, summary: {outcome_sentence: 'Ok.', next_step_sentence: 'Go.'}, actions: [],
  problems: {fixable: [], could_not_confirm: []}, candidate: {stop_reason: 'not_started', rounds: 0, round_log: []}, findings: [], notes: [], wording: {items: []},
  run_record: {timeline: []}});
const page = n => packageHTML({id: 'x', pkg: pkg(), numbers: n, trace: [{event: 'intake', attrs: {result: 'accepted'}}], item: null});

test('the numbers block: one heading with the round label, titled meters, line text as a small tag', () => {
  const html = page({repair_stop_reason: 'passed', rounds: [R(0), R(4)], original_deal: {},
    gauges: [G(0, 'Original deal'), G(4, 'Repair round 4 (verified corrected deal)')], ladders: [L(0, 'Original deal', 1), L(4, 'Repair round 4 (verified corrected deal)', 1)]});
  assert.equal((html.match(/class="viz meter"/g) || []).length, 1);
  assert.equal((html.match(/Repair round 4 \(verified corrected deal\)/g) || []).length, 1);
  assert.match(html, /<h3 class="pk-sub">Repair round 4 \(verified corrected deal\)<\/h3><div class="vizgrid">/);
  assert.ok(html.includes(`<b class="vtitle">${MEASURE.credit}</b>`));
  assert.ok(html.includes(`<b class="vtitle">${MEASURE.discount}</b> <span class="vtag">Line 1</span>`));
  assert.doesNotMatch(html, /Original deal, line/);
  const none = page({repair_stop_reason: 'not_started', rounds: [R(0)], gauges: [], ladders: [], original_deal: {}});
  assert.doesNotMatch(none, /sec-numbers|Numbers at a glance|vizgrid/);
});

test('limit and cap are separate ticks with their own labels', () => {
  const html = page({repair_stop_reason: 'not_started', rounds: [R(0)], gauges: [G(0, 'Original deal', {limit: '100.00', cap: '110.00'})], ladders: [], original_deal: {}});
  const lim = /class="mark limit" style="left:([\d.]+)%"/.exec(html), cap = /class="mark cap" style="left:([\d.]+)%"/.exec(html);
  assert.ok(lim && cap && Number(lim[1]) < Number(cap[1]));
  assert.match(html, /<span class="glab limit"[^>]*>Limit €100\.00<\/span><span class="glab cap"[^>]*>Cap €110\.00<\/span>/);
  assert.match(html, /class="glead limit"/);
  assert.match(html, /class="glead cap"/);
  assert.doesNotMatch(html, /<em class="(up|dn)"/);
});

test('label layout: one row when they fit, two rows when the ticks are close, never overlapping or outside', () => {
  const far = labelLayout(600, 200, 450, 120, 100);
  assert.equal(far.rows, 1);
  const close = labelLayout(358, 280, 320, 125, 105);
  assert.equal(close.rows, 2);
  assert.ok(close.limitLeft + 125 <= 280 + 0.001, 'the limit label ends at its tick');
  assert.ok(close.capLeft >= 320 - 0.001 || close.capLeft + 105 === 358);
  assert.ok(close.capLeft + 105 <= 358 && close.limitLeft >= 0);
  for (const [w, lx, cx] of [[358, 280, 320], [300, 255, 267], [600, 480, 520]]) {
    const r = labelLayout(w, lx, cx, 125, 105);
    assert.ok(r.limitLeft >= 0 && r.limitLeft + 125 <= w && r.capLeft >= 0 && r.capLeft + 105 <= w, [w, lx, cx].join());
    if (r.rows === 1) assert.ok(r.limitLeft + 125 + 6 <= r.capLeft);
  }
});

test('limit equal to cap: both ticks at one place, labels on two rows, no NaN', () => {
  const html = page({repair_stop_reason: 'not_started', rounds: [R(0)], gauges: [G(0, 'Original deal', {limit: '100.00', cap: '100.00'})], ladders: [], original_deal: {}});
  const lim = /class="mark limit" style="left:([\d.]+)%"/.exec(html)[1], cap = /class="mark cap" style="left:([\d.]+)%"/.exec(html)[1];
  assert.equal(lim, cap);
  assert.doesNotMatch(html, /NaN/);
  const r = labelLayout(358, 300, 300, 125, 105);
  assert.equal(r.rows, 2);
  assert.ok(Number.isFinite(r.limitLeft) && Number.isFinite(r.capLeft));
});

test('meter.css: different forms (solid, dashed), tokens only, movement only without reduced motion, no hover rule', () => {
  const css = readFileSync(new URL('../css/meter.css', import.meta.url), 'utf8');
  assert.match(css, /\.mark\.limit\{[^}]*solid/);
  assert.match(css, /\.mark\.cap\{[^}]*dashed/);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(|url\(/i);
  assert.doesNotMatch(css, /:hover/);
  const outside = css.slice(0, css.indexOf('@media (prefers-reduced-motion:no-preference)'));
  assert.doesNotMatch(outside, /transition\s*:|animation\s*:/);
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /css\/meter\.css/);
});

test('the footer sentence is gone from every console file', async () => {
  const {readdirSync} = await import('node:fs');
  const root = new URL('../', import.meta.url);
  const files = ['index.html', 'console.css', ...readdirSync(new URL('js/', root)).map(f => 'js/' + f), ...readdirSync(new URL('css/', root)).map(f => 'css/' + f)];
  for (const f of files) {
    const t = readFileSync(new URL(f, root), 'utf8');
    assert.doesNotMatch(t, /Every outcome comes from the rule checks/i, f);
    assert.doesNotMatch(t, /AI only words text/i, f);
  }
  assert.doesNotMatch(readFileSync(new URL('index.html', root), 'utf8'), /<footer/);
});
