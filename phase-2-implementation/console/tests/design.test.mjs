import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

/* The rules of overhaul/design.md sections 2 and 3 that a machine can check. */
const dir = new URL('../', import.meta.url);
const files = ['console.css', ...readdirSync(new URL('css/', dir)).filter(f => f.endsWith('.css')).map(f => 'css/' + f)];
const read = f => readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/* Every style rule with the at-rules around it: [{media: ['(hover:hover)', ...], selector, body}]. */
function rules(css) {
  const out = [], stack = [];
  let i = 0, start = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '{') {
      const head = css.slice(start, i).trim();
      if (head.startsWith('@')) { stack.push(head); start = i + 1; }
      else {
        const end = css.indexOf('}', i);
        out.push({media: [...stack], selector: head, body: css.slice(i + 1, end)});
        i = end; start = i + 1;
      }
    } else if (c === '}') { stack.pop(); start = i + 1; }
    i++;
  }
  return out;
}
const all = files.flatMap(f => rules(read(f)).map(r => ({...r, file: f})));
const inMedia = (r, re) => r.media.some(m => re.test(m.replace(/\s+/g, '')));

test('every :hover rule sits inside @media (hover:hover)', () => {
  const loose = all.filter(r => r.selector.includes(':hover') && !inMedia(r, /\(hover:hover\)/));
  assert.deepEqual(loose.map(r => r.file + ': ' + r.selector), []);
});

test('movement on hover, press or focus only happens without reduced motion', () => {
  const moving = all.filter(r => /:(hover|active|focus-visible|focus-within)/.test(r.selector)
    && /(^|;)\s*(translate|scale|rotate|transform)\s*:\s*(?!none)/.test(r.body)
    && !inMedia(r, /prefers-reduced-motion:no-preference/));
  assert.deepEqual(moving.map(r => r.file + ': ' + r.selector), []);
});

test('reduced motion: a block switches the reveals, rows and page transitions off', () => {
  const css = read('css/motion.css');
  const reduce = rules(css).filter(r => inMedia(r, /prefers-reduced-motion:reduce/));
  const text = reduce.map(r => r.selector + '{' + r.body + '}').join('\n');
  for (const s of ['.pk-sec', '.matrix', '::view-transition-group(*)']) assert.ok(text.includes(s), s);
  assert.match(read('console.css'), /@media \(prefers-reduced-motion:reduce\)\{html\{scroll-behavior:auto\}[^{]*\{animation-duration:\.001s!important;transition-duration:\.001s!important/);
  for (const r of all.filter(x => /animation\s*:\s*[a-z-]+\s/.test(x.body) && /row-|pop-|vt-|theme-open/.test(x.body))) {
    assert.ok(inMedia(r, /prefers-reduced-motion:no-preference/), r.file + ': ' + r.selector);
  }
});

test('reduced motion: no view transition and no hidden reveal in the script', async () => {
  globalThis.matchMedia = q => ({matches: /reduce/.test(q), addEventListener() {}});
  let started = 0, updated = 0;
  const classes = new Set();
  globalThis.document = {startViewTransition: () => { started++; }, documentElement: {classList: {toggle: (c, on) => (on ? classes.add(c) : classes.delete(c))}}, addEventListener() {}};
  const m = await import('../js/motion.js');
  m.transition(() => { updated++; });
  assert.deepEqual([started, updated], [0, 1]);
  m.initMotion();
  assert.ok(!classes.has('motion'));
  const shown = [];
  m.revealOnce([{classList: {add: c => shown.push(c)}}]);
  assert.deepEqual(shown, ['in']);
  delete globalThis.document;
});

test('no invented numbers: values are printed as the backend sent them and nothing counts up', () => {
  const app = readFileSync(new URL('js/app.js', dir), 'utf8'), pkg = readFileSync(new URL('js/package.js', dir), 'utf8');
  for (const src of [app, pkg, readFileSync(new URL('js/motion.js', dir), 'utf8')]) {
    assert.ok(!/data-count|countUp|toLocaleString\([^)]*\)\s*:\s*final/.test(src));
  }
  assert.match(pkg, /dl\('Deal value', `<b>\$\{eur\(total\)\}<\/b>`, true\)/);
});

test('glass is only on the top bar and always has a solid fallback', () => {
  const glassy = all.filter(r => /backdrop-filter\s*:\s*blur/.test(r.body)).map(r => r.selector.replace(/\s+/g, ''));
  assert.deepEqual([...new Set(glassy)], ['.topbar']);
  const css = read('css/glass.css');
  assert.match(css, /@supports not \(\(-webkit-backdrop-filter:blur\(1px\)\) or \(backdrop-filter:blur\(1px\)\)\)\{[^}]*background:var\(--glass-solid\)/);
  assert.match(css, /@media \(prefers-reduced-transparency:reduce\)\{[^}]*background:var\(--glass-solid\);-webkit-backdrop-filter:none;backdrop-filter:none/);
  for (const f of ['css/glass.css', 'css/motion.css']) assert.ok(!/#[0-9a-f]{3,8}\b|rgb\(/i.test(read(f)), f + ' uses tokens only');
  for (const f of files) assert.ok(!/url\(\s*["']?(?:https?:)?\/\//.test(read(f)), f + ' loads nothing from outside');
});

test('status shapes: ready is a circle with a tick, a failed check a triangle, needs correction a diamond, cannot confirm a dashed circle', async () => {
  const {ICON, OSHAPE} = await import('../js/util.js');
  assert.match(ICON.ready, /<circle cx="8" cy="8" r="6\.2"\/><path d="M5\.2 8\.3l2 2 3\.6-4"\/>/);
  assert.match(ICON.unknown, /stroke-dasharray/);
  assert.deepEqual([OSHAPE.ready, OSHAPE.needs_correction, OSHAPE.cannot_confirm, OSHAPE.failed], [ICON.ready, ICON.correct, ICON.unknown, ICON.fail]);
  assert.match(ICON.fail, /M8 1\.9l6\.4 11\.4H1\.6z/);
  assert.match(ICON.correct, /M8 1\.8l6\.2 6\.2L8 14\.2 1\.8 8z/);
  assert.match(read('css/polish.css'), /\.timeline li\.t-fail::after\{border-radius:0;clip-path:polygon\(50% 0,100% 100%,0 100%\)\}/);
});

test('the chat panel, the compact title bar, the command bar and the Ask pill have no translucent background in any state', () => {
  const rootTokens = all.filter(r => r.selector.includes(':root') || r.selector.includes('[data-theme')).map(r => r.body).join(';');
  for (const m of rootTokens.matchAll(/--glass-solid:\s*([^;]+)/g)) assert.match(m[1].trim(), /^#[0-9a-f]{6}$/i, '--glass-solid is an opaque colour: ' + m[1]);
  const solid = /^(var\(--(glass-solid|surface|raised|bg|inner)\)|#[0-9a-f]{6})$/i;
  for (const surface of ['.drawer', '.pk-bar', '.btn.fab', '.pbox']) {
    const mine = all.filter(r => r.selector.split(',').some(sel => sel.trim().replace(/\s+/g, ' ').match(new RegExp('^' + surface.replace(/\./g, '\\.') + '(?![\\w-])(?:[:.][\\w()-]+)*$'))));
    assert.ok(mine.length > 0, surface + ' has rules');
    let sawBackground = false;
    for (const r of mine) {
      for (const m of r.body.matchAll(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/g)) {
        sawBackground = true;
        assert.match(m[1].trim(), solid, `${surface} (${r.file}) background ${m[1]}`);
      }
      assert.ok(!/(?:^|;)\s*opacity\s*:\s*0?\.\d/.test(r.body), `${surface} is not semi-transparent`);
      assert.ok(!/backdrop-filter/.test(r.body), `${surface} has no blur`);
    }
    assert.ok(sawBackground, surface + ' sets a solid background');
  }
});

test('phones: the Search button is shown with its word, 44 px high, and without the "/" key hint; it is never display:none', () => {
  const rs = rules(read('css/polish.css')).filter(r => (r.media || []).some(m => /max-width:520px/.test(m)));
  const kbd = rs.find(r => r.selector.trim() === '.nav .kbd');
  assert.ok(kbd, 'a phone rule for .nav .kbd');
  assert.doesNotMatch(kbd.body, /display:none/);
  assert.match(kbd.body, /min-height:44px/);
  assert.match(kbd.body, /min-width:44px/);
  assert.match(rs.find(r => r.selector.trim() === '.nav .kbd span').body, /display:inline/);
  assert.match(rs.find(r => r.selector.trim() === '.nav .kbd kbd').body, /display:none/);
  assert.match(readFileSync(new URL('index.html', dir), 'utf8'), /<span>Search<\/span><kbd>\/<\/kbd>/);
});

test('reduced motion: the check spinner has no animation and is a still mark', () => {
  const r = rules(read('css/polish.css')).find(x => (x.media || []).some(m => /prefers-reduced-motion:reduce/.test(m)) && x.selector.trim() === '.mcell.running .spin');
  assert.ok(r, 'a reduced-motion rule for the spinner');
  assert.match(r.body, /animation:none/);
  assert.match(r.body, /background:var\(--ink2\)/);
});

test('the jump buttons are outlined (transparent, no shadow), never the filled primary style', () => {
  const r = rules(read('css/polish.css')).find(x => x.selector.trim() === '.btn.outline');
  assert.ok(r);
  assert.match(r.body, /background:transparent/);
  assert.match(r.body, /box-shadow:none/);
  const js = readFileSync(new URL('js/package.js', dir), 'utf8');
  assert.doesNotMatch(js, /class="btn primary" data-scroll=/);
});
