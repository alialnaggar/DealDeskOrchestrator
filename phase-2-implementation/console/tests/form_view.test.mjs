import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const listeners = {};
globalThis.document = {addEventListener: (type, fn) => { listeners[type] = fn; }};

const {state} = await import('../js/store.js');
const {formHTML, blankDeal} = await import('../js/form.js');

const fd = {customers: [{customer_id: 'C1', customer_name: 'A'}], destinations: [{destination: 'Berlin'}], payment_days: [30, 60],
  contract_changes: ['None', 'Longer term'], business_date: '2027-01-20', examples: [{name: 'Ex 1', deal: {}}],
  products: [{product_id: 'P1', product_name: 'Pump', list_price: '10', options: ['Opt A']}]};

const fresh = () => { state.formData = fd; state.form = blankDeal(fd); return state.form; };

test('every id and data attribute the scripts use is still there', () => {
  fresh();
  const h = formHTML();
  for (const needle of ['id="upload"', 'id="upload-excel"', 'id="example"', 'data-action="template"', 'id="deal-form"', 'id="submitbtn"', 'id="preview"',
    'id="formnote"', 'data-action="addline"', 'data-action="resetform"', 'data-path="customer_id"', 'data-change="Longer term"', 'data-product="0"', 'data-option="0"'])
    assert.ok(h.includes(needle), needle);
});

test('the form is one column: no field grid, no inline style, label above each field', () => {
  fresh();
  const h = formHTML();
  assert.ok(!/grid2|grid3|style=/.test(h));
  for (const m of h.matchAll(/<div class="field"><label for="([^"]+)"/g)) assert.ok(h.includes(`id="${m[1]}"`), m[1]);
});

test('the upload area shows the chosen file name, and no extra words before', () => {
  fresh();
  assert.ok(!formHTML().includes('No file chosen'));
  listeners.change({target: {id: 'upload-excel', files: [{name: 'deal <1>.xlsx'}]}});
  const h = formHTML();
  assert.ok(h.includes('deal &lt;1&gt;.xlsx'));
  assert.ok(!h.includes('deal <1>'));
  blankDeal(fd);
  assert.ok(!formHTML().includes('deal &lt;1&gt;'));
});

test('reader problems are listed one line each, in the reader\'s own words', () => {
  const F = fresh();
  F._listTitle = 'The Excel file has problems, so the form was not changed. Fix them in the workbook and upload it again:';
  F._list = ['Lines, row 2: quantity must be a whole number (abc)', 'Deal, cell B3: the date is missing'];
  const h = formHTML();
  assert.ok(h.includes(`<li>${F._list[0].replace(/&/g, '&amp;')}</li>`));
  assert.equal((h.match(/<li>/g) || []).length, 2);
  assert.ok(h.includes('role="alert"') && h.includes('<svg'));
});

test('the new stylesheet uses only console.css tokens and none of the banned looks', () => {
  const css = readFileSync(new URL('../css/chat-form.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(css), 'no hard-coded colour');
  assert.ok(!/gradient|backdrop-filter|box-shadow:(?!none)|border-left:\s*[2-9]px/.test(css));
  assert.ok(!/animation|@keyframes|pulse/.test(css));
  for (const m of css.matchAll(/transition:([^;}]+)/g)) assert.ok(m[1] === 'none' || /^(transform|opacity)\b/.test(m[1].trim()), m[1]);
  assert.ok(readFileSync(new URL('../index.html', import.meta.url), 'utf8').includes('css/chat-form.css'));
});
