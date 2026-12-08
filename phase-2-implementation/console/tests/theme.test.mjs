import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const css = readFileSync(new URL('../console.css', import.meta.url), 'utf8');
const themeJs = readFileSync(new URL('../theme.js', import.meta.url), 'utf8');

const block = selector => {
  const i = css.indexOf(selector + '{');
  assert.ok(i >= 0, `${selector} block exists`);
  return css.slice(i, css.indexOf('}', i));
};
const defined = text => new Set([...text.matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1]));

test('dark and light themes define the same colour tokens', () => {
  const dark = defined(block(':root,:root[data-theme="dark"]'));
  const light = defined(block(':root[data-theme="light"]'));
  assert.ok(dark.size > 25);
  assert.deepEqual([...light].sort(), [...dark].sort());
});

test('every token used in the stylesheet is defined', () => {
  const all = defined(css);
  const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map(m => m[1]));
  const missing = [...used].filter(n => !all.has(n) && !['--w', '--stripe', '--dot'].includes(n));
  assert.deepEqual(missing, []);
});

test('the stylesheet holds no loose hex colours outside the token blocks', () => {
  const body = css.split('/* ---- base ---')[1];
  const loose = (body.match(/#[0-9a-fA-F]{3,8}\b/g) || []).filter(c => c.toLowerCase() !== '#fff');
  assert.deepEqual(loose, []);
});

const run = (stored, prefersLight) => {
  const attrs = {};
  const sandbox = {
    localStorage: {getItem: () => stored},
    matchMedia: () => ({matches: prefersLight}),
    document: {documentElement: {setAttribute: (k, v) => { attrs[k] = v; }}},
  };
  vm.runInNewContext(themeJs, sandbox);
  return attrs['data-theme'];
};

test('theme.js uses the saved choice, else the system setting, else dark', () => {
  assert.equal(run('light', false), 'light');
  assert.equal(run('dark', true), 'dark');
  assert.equal(run(null, true), 'light');
  assert.equal(run(null, false), 'dark');
  assert.equal(run('teal', false), 'dark');
});
