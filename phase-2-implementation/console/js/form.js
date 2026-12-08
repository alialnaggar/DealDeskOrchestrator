/* The new deal form. Its choices (customers, destinations, products, payment days, contract changes, examples)
   come from the backend. The browser does not check the deal: the backend's intake does, and its problems are shown. */

import {api} from './api.js';
import {esc, clone, newKey, ICON} from './util.js';
import {state, addRejected} from './store.js';

export async function loadFormData() {
  if (!state.formData) state.formData = await api('/demo/form-data');
  return state.formData;
}

const product = (fd, id) => fd.products.find(p => p.product_id === id);

/* The names of the files the person chose, for the upload area. app.js reads the file itself; this listener is
   registered first (app.js imports this module), so it still sees the file before app.js clears the input. */
const chosen = {excel: '', json: ''};

if (typeof document !== 'undefined') {
  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.files && t.files[0] && (t.id === 'upload-excel' || t.id === 'upload')) chosen[t.id === 'upload' ? 'json' : 'excel'] = t.files[0].name;
  });
}

export function blankDeal(fd) {
  chosen.excel = chosen.json = '';
  const first = fd.products[0];
  return {customer_id: '', destination: fd.destinations.length ? fd.destinations[0].destination : '', requested_date: '',
    terms: {payment_days: fd.payment_days.includes(30) ? 30 : fd.payment_days[0], advance_payment_pct: 0, contract_months: 12,
      allow_partial_delivery: false, contract_changes: ['None']},
    lines: [newLine(first)]};
}

export function newLine(p) {
  return {product_id: p ? p.product_id : '', quantity: 1, quoted_unit_price: p ? Number(p.list_price) : '', options: [], group_code: '',
    installation_requested: false};
}

/* A deal from a file or a package fills the form as it is; the form shows what is there and adds nothing. */
export function fillDeal(deal, fd) {
  const out = clone(deal);
  out.terms = Object.assign({payment_days: '', advance_payment_pct: 0, contract_months: '', allow_partial_delivery: false, contract_changes: ['None']}, out.terms || {});
  if (!Array.isArray(out.terms.contract_changes)) out.terms.contract_changes = ['None'];
  out.lines = Array.isArray(out.lines) ? out.lines.map(l => Object.assign({options: [], group_code: '', installation_requested: false}, l)) : [];
  out.lines.forEach(l => { if (l.group_code === null) l.group_code = ''; if (!Array.isArray(l.options)) l.options = []; });
  return out;
}

export function formHTML() {
  const fd = state.formData, F = state.form, from = F._from;
  const sel = (v, a) => (v === a ? 'selected' : '');
  const destOptions = fd.destinations.map(d => `<option value="${esc(d.destination)}" ${sel(F.destination, d.destination)}>${esc(d.destination)}</option>`).join('')
    + (F.destination && !fd.destinations.some(d => d.destination === F.destination) ? `<option value="${esc(F.destination)}" selected>${esc(F.destination)}</option>` : '');
  const lines = F.lines.map((l, i) => {
    const p = product(fd, l.product_id);
    const known = p || !l.product_id;
    const prodOptions = (known ? '' : `<option value="${esc(l.product_id)}" selected>${esc(l.product_id)} (not in the product list)</option>`)
      + fd.products.map(x => `<option value="${esc(x.product_id)}" ${sel(l.product_id, x.product_id)}>${esc(x.product_id)}  ${esc(x.product_name)}</option>`).join('');
    const opts = p && p.options.length ? `<div class="field"><div class="legend">Options</div><div class="checks" role="group" aria-label="Options of line ${i + 1}">${p.options.map(o =>
      `<label class="check"><input type="checkbox" data-option="${i}" value="${esc(o)}" ${l.options.includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div></div>` : '';
    return `<div class="linebox"><div class="linehead"><h3>Line ${i + 1}</h3>${F.lines.length > 1 ? `<button type="button" class="btn small" data-action="rmline" data-i="${i}">Remove line</button>` : ''}</div>
      <div class="field"><label for="l${i}p">Product</label><select id="l${i}p" data-path="lines.${i}.product_id" data-product="${i}">${prodOptions}</select></div>
      <div class="field"><label for="l${i}q">Quantity</label><input id="l${i}q" type="number" min="1" data-type="num" data-path="lines.${i}.quantity" value="${esc(l.quantity)}"></div>
      <div class="field"><label for="l${i}u">Quoted unit price (EUR)</label><input id="l${i}u" type="number" min="0" step="any" data-type="num" data-path="lines.${i}.quoted_unit_price" value="${esc(l.quoted_unit_price)}"></div>
      <div class="field"><label for="l${i}g">Group code (optional)</label><input id="l${i}g" data-path="lines.${i}.group_code" value="${esc(l.group_code)}"></div>
      ${opts}
      <label class="check"><input type="checkbox" data-type="bool" data-path="lines.${i}.installation_requested" ${l.installation_requested ? 'checked' : ''}> Installation requested</label></div>`;
  }).join('');
  const payOptions = fd.payment_days.map(d => `<option ${d == F.terms.payment_days ? 'selected' : ''}>${d}</option>`).join('')
    + (fd.payment_days.some(d => d == F.terms.payment_days) ? '' : `<option selected>${esc(F.terms.payment_days)}</option>`);
  const examples = fd.examples.map(e => `<option value="${esc(e.name)}">${esc(e.name)}</option>`).join('');
  const fileName = (id, name, label) => `<div class="uploadrow"><input id="${id}" class="filepick" type="file" accept="${id === 'upload' ? '.json,application/json' : '.xlsx'}">
      <label class="dropzone" for="${id}"><span class="btn">${label}</span><span class="filename chosen" aria-live="polite">${name ? esc(name) : ''}</span></label></div>`;
  const list = F._list && F._list.length ? `<div class="banner problems" role="alert"><p>${ICON.fail}<span>${esc(F._listTitle || '')}</span></p><ul>${F._list.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>` : '';
  return `<div class="newdeal"><div class="page-head"><div><span class="eyebrow">Deal Desk / Submit</span><h1>Submit a deal for review.</h1><p>Fill in the form or upload a deal as JSON. Both produce the same deal record, shown on the right. The system's own intake checks it when you submit.</p></div></div>
  <div class="startfile">
    ${fileName('upload', chosen.json, 'Upload JSON')}
    <p class="templatelink"><button type="button" class="linkbtn" data-action="template">Download Excel template</button></p>
    ${fileName('upload-excel', chosen.excel, 'Upload Excel')}
    <div class="field"><select id="example" aria-label="Load an example deal"><option value="">Load an example</option>${examples}</select></div>
  </div>
  <div id="formnote" aria-live="polite">${F._note ? `<div class="banner problems" role="alert"><p>${ICON.fail}<span>${esc(F._note)}</span></p></div>` : ''}</div>
  ${list}
  ${from ? `<div class="banner info">Pre-filled from ${esc(from.label)}${from.fixed ? ' with the suggested corrections applied' : ''}. Review the fields, then submit. It is saved as a new deal.</div>` : ''}
  <div class="formgrid"><form id="deal-form" class="stack" novalidate>
    <section class="formsec stack"><h2>Deal</h2>
     <div class="field"><label for="cust">Customer ID</label><input id="cust" list="custs" data-path="customer_id" value="${esc(F.customer_id)}" placeholder="For example ${esc(fd.customers.length ? fd.customers[0].customer_id : '')}" autocomplete="off"><datalist id="custs">${fd.customers.map(c => `<option value="${esc(c.customer_id)}">${esc(c.customer_name)}</option>`).join('')}</datalist></div>
     <div class="field"><label for="dest">Delivery destination</label><select id="dest" data-path="destination">${destOptions}</select></div>
     <div class="field"><label for="rdate">Requested delivery date</label><input id="rdate" type="date" data-path="requested_date" value="${esc(F.requested_date)}" min="${esc(fd.business_date)}"></div>
     <div class="field"><label for="months">Contract length (months)</label><input id="months" type="number" min="1" data-type="num" data-path="terms.contract_months" value="${esc(F.terms.contract_months)}"></div>
     <p class="muted small">Business date: ${esc(fd.business_date)}. The date cannot be earlier.</p></section>
    <section class="formsec stack"><h2>Terms</h2>
     <div class="field"><label for="pay">Payment days</label><select id="pay" data-type="num" data-path="terms.payment_days">${payOptions}</select></div>
     <div class="field"><label for="adv">Advance payment (%)</label><input id="adv" type="number" step="any" data-type="num" data-path="terms.advance_payment_pct" value="${esc(F.terms.advance_payment_pct)}"></div>
     <label class="check"><input type="checkbox" data-type="bool" data-path="terms.allow_partial_delivery" ${F.terms.allow_partial_delivery ? 'checked' : ''}> Partial delivery allowed</label>
     <div class="field"><div class="legend">Requested contract changes</div><div class="checks" role="group" aria-label="Requested contract changes">${fd.contract_changes.map(c => `<label class="check"><input type="checkbox" data-change="${esc(c)}" ${F.terms.contract_changes.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div></div></section>
    <section class="formsec stack"><h2>Lines</h2>${lines}<div><button type="button" class="btn" data-action="addline">Add line</button></div></section>
    <div class="row formactions"><button type="submit" class="btn primary" id="submitbtn">Submit for review</button><button type="button" class="btn" data-action="resetform">Clear form</button></div></form>
    <div class="recordpane"><h2>Deal record</h2><pre class="json" id="preview" aria-live="polite"></pre></div></div></div>`;
}

export function dealOf(F) {
  const o = clone(F);
  delete o._from;
  delete o._note;
  delete o._list;
  delete o._listTitle;
  (o.lines || []).forEach(l => { if (l.group_code === '') l.group_code = null; });
  return o;
}

export function updatePreview() {
  const p = document.querySelector('#preview');
  if (p && state.form) p.textContent = JSON.stringify(dealOf(state.form), null, 2);
}

export function setPath(o, path, v) {
  const k = path.split('.');
  let t = o;
  for (let i = 0; i < k.length - 1; i++) t = t[k[i]];
  t[k[k.length - 1]] = v;
}

/* Send the deal. The reply is either a started assessment or intake's problems for a deal that was not stored. */
export async function submitDeal() {
  const deal = dealOf(state.form);
  const reply = await api('/demo/assessments', {method: 'POST', body: {deal}, key: newKey()});
  if (reply.run_state === 'intake_rejected') {
    const rej = addRejected(deal, reply.problems, reply.package && reply.package.summary);
    return {href: 'deal-' + rej.id};
  }
  return {href: 'run-' + reply.assessment_id};
}
