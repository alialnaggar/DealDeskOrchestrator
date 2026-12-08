/* Router, page events and start-up. Every value shown comes from the backend (see api.js). */

import {api, ApiError, initToken, hasToken, downloadTemplate, uploadWorkbook} from './api.js';
import {$, esc, clone, crumb, notice, REDUCE} from './util.js';
import {state, getRejected} from './store.js';
import {loadRows, queueHTML, anyRunning} from './queue.js';
import {loadFormData, blankDeal, newLine, fillDeal, formHTML, updatePreview, setPath, submitDeal} from './form.js';
import {runShell, startRun, stopRun} from './run.js';
import {loadPackage, loadDrafts, packageHTML, initPackage, failedHTML, stoppedHTML, rejectedHTML} from './package.js';
import {initChat, paintChat, askQuestion, openDrawer, closeDrawer} from './chat.js';
import * as palette from './palette.js';
import {initMotion, transition, nameRow, stagger, themeTransition} from './motion.js';
import {ensureProductNames} from './labels.js';

let seq = 0, queueTimer = null, current = null, fresh = false, shown = '', freshTimer = null;

/* ---- errors the person should understand -------------------------------------------------------------------- */
function errorView(e) {
  const kind = e instanceof ApiError ? e.kind : 'other';
  const box = (title, text, extra = '') => `<div class="panel" role="alert"><span class="eyebrow">${esc(title)}</span><h2>${esc(title)}</h2><p class="lede" style="margin-top:12px">${text}</p>${extra}</div>`;
  if (kind === 'unauthorised') return box('Not authorised', 'This page needs the access link printed by <code>run_console.py</code> when it started. Open that link again (it ends with <code>#access=…</code>). The token is kept for this browser tab only.');
  if (kind === 'down') return box('The backend is not reachable', 'The console could not reach the Deal Desk backend. Check that <code>run_console.py</code> is still running, then try again.', '<p style="margin-top:16px"><button class="btn primary" data-action="retry">Try again</button></p>');
  if (kind === 'not_found') return box('Deal not found', 'The backend has no deal with this ID for you.', '<p style="margin-top:16px"><a class="btn" href="#queue">Back to the queue</a></p>');
  if (kind === 'not_ready') return box('The run is still going', 'The review package is not ready yet. Open the run screen to follow it.', '<p style="margin-top:16px"><button class="btn primary" data-action="retry">Check again</button></p>');
  if (kind === 'storage') return box('Storage problem', 'The backend could not read its local storage. Try again in a moment.', '<p style="margin-top:16px"><button class="btn primary" data-action="retry">Try again</button></p>');
  return box('Something went wrong', 'The backend refused or could not answer this request' + (e && e.detail ? ' (' + esc(e.detail) + ')' : '') + '.', '<p style="margin-top:16px"><a class="btn" href="#queue">Back to the queue</a></p>');
}

/* ---- motion helpers ----------------------------------------------------------------------------------------------- */
/* Values are shown as the backend sent them from the first frame: nothing counts up. Gauges and ladder pins outside a package
   settle at once; inside a package they grow when they scroll into view (see package.js). */
function afterRender() {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll('.gauge').forEach(g => { if (!g.closest('.pk')) g.classList.add('in'); });
    document.querySelectorAll('.pin').forEach(p => { if (!p.closest('.pk')) p.style.left = p.style.getPropertyValue('--to'); });
  }));
}

/* ---- views ------------------------------------------------------------------------------------------------------------ */
async function viewFor(h) {
  if (!hasToken()) throw new ApiError('unauthorised', 401, 'No access token');
  if (h === 'queue') {
    const rows = await loadRows();
    state.rows = rows;
    return {html: queueHTML(rows), after: () => { if (anyRunning(rows)) queueTimer = setTimeout(() => { if ((location.hash.slice(1) || 'queue') === 'queue') route(true); }, 2000); }};
  }
  if (h === 'new') {
    const fd = await loadFormData();
    if (!state.form) state.form = blankDeal(fd);
    return {html: formHTML(), after: updatePreview};
  }
  const [kind, ...rest] = [h.slice(0, h.indexOf('-')), h.slice(h.indexOf('-') + 1)];
  const id = rest.join('-');
  if (kind === 'deal' && id.startsWith('rej-')) {
    const r = getRejected(id);
    return {html: r ? rejectedHTML(r) : errorView(new ApiError('not_found', 404))};
  }
  if (kind === 'run' || kind === 'deal') await ensureProductNames();
  if (kind === 'run') {
    const rows = await loadRows();
    state.rows = rows;
    const row = rows.find(r => r.id === id);
    return {html: runShell(id, row && row.customerName), after: () => startRun(id, {done: () => loadRows().then(r => { state.rows = r; setCount(r); }).catch(() => {})})};
  }
  if (kind === 'deal') {
    const st = await api(`/demo/assessments/${id}`);
    if (st.status === 'accepted' || st.status === 'running') { location.replace('#run-' + id); return null; }
    if (st.status === 'stopped' || st.status === 'uncertain') {
      const tr = await api(`/demo/assessments/${id}/trace`);
      return {html: stoppedHTML(id, st.status, tr.events)};
    }
    if (st.status === 'failed') {
      const d = await loadPackage(id);
      current = d;
      return {html: failedHTML(d)};
    }
    await loadDrafts(id, false).catch(() => { state.drafts[id] = {drafts: [], status: 'unavailable'}; });
    const d = await loadPackage(id);
    current = d;
    return {html: packageHTML(d), after: () => { initPackage(); initChat(id, d.pkg.header.deal_id || id); }};
  }
  return {html: '<div class="empty"><h1>Page not found</h1><p><a class="btn" href="#queue">Back to the queue</a></p></div>'};
}

const setCount = rows => { $('#qcount').textContent = rows.length; };

async function route(quiet) {
  const my = ++seq;
  stopRun();
  clearTimeout(queueTimer);
  if (!quiet) closeDrawer();
  const h = location.hash.slice(1) || 'queue';
  let view;
  try {
    view = await viewFor(h);
  } catch (e) {
    view = {html: errorView(e)};
  }
  if (my !== seq || !view) return;
  const mn = $('#main');
  const scroll = window.scrollY;
  const from = shown, enter = !quiet || fresh;
  fresh = false;
  const swap = () => {
    if (my !== seq) return;
    mn.innerHTML = view.html;
    shown = h;
    $('#nav-queue').setAttribute('aria-current', h === 'queue' || h.startsWith('deal-') || h.startsWith('run-') ? 'page' : 'false');
    if (state.rows) setCount(state.rows);
    document.title = h === 'queue' ? 'Deal Desk Review Console' : (h === 'new' ? 'New deal' : h.replace(/^(deal|run)-/, '')) + ' · Deal Desk';
    window.scrollTo(0, quiet ? scroll : 0);
    if (enter) { stagger(mn.querySelectorAll('.queue-table tbody tr')); mn.classList.remove('fresh'); void mn.offsetWidth; mn.classList.add('fresh'); clearTimeout(freshTimer); freshTimer = setTimeout(() => mn.classList.remove('fresh'), 1400); }
    if (h === 'queue' && /^(deal|run)-/.test(from)) nameRow(from.replace(/^run-/, 'deal-'));
    afterRender();
    if (view.after) view.after();
  };
  if (quiet) { swap(); return; }
  if (from === 'queue' && /^(deal|run)-/.test(h)) nameRow(h.replace(/^run-/, 'deal-'));
  if (!transition(swap)) { mn.classList.remove('page-in'); void mn.offsetWidth; mn.classList.add('page-in'); }
}

window.addEventListener('hashchange', () => route());

/* ---- page events ---------------------------------------------------------------------------------------------------- */
/* The backend reads the workbook; the form is filled only when it could be read. Intake's own problems are listed, not hidden. */
async function importExcel(file) {
  const F = state.form;
  F._note = ''; F._list = []; F._listTitle = '';
  try {
    const r = await uploadWorkbook(file);
    if (r.stage === 'workbook') {
      F._listTitle = 'The Excel file has problems, so the form was not changed. Fix them in the workbook and upload it again:';
      F._list = r.problems.map(p => p.message + (p.text ? ' (' + p.text + ')' : ''));
    } else {
      state.form = fillDeal(r.deal_json, state.formData);
      state.form._from = {label: 'the uploaded Excel file'};
      if (!r.intake.accepted) {
        state.form._listTitle = 'The form is filled from the workbook. Intake would not accept this deal yet:';
        state.form._list = r.intake.problems.map(p => (p.path ? p.path + ': ' : '') + p.message);
      }
    }
  } catch (err) {
    F._note = err instanceof ApiError && err.kind === 'unauthorised' ? 'Not authorised. Open the access link printed by run_console.py again.'
      : err instanceof ApiError && err.detail ? String(err.detail) : 'The Excel file could not be sent.';
  }
  rerenderForm();
}

const rerenderForm = () => { $('#main').innerHTML = formHTML(); updatePreview(); };
const fillFrom = (deal, label, fixed) => {
  state.form = fillDeal(deal, state.formData);
  state.form._from = {label, fixed: !!fixed};
  location.hash = 'new';
  if (location.hash === '#new') route();
};

const actions = {
  addline: () => { state.form.lines.push(newLine(state.formData.products[0])); rerenderForm(); },
  rmline: el => { state.form.lines.splice(+el.dataset.i, 1); rerenderForm(); },
  template: async () => { try { await downloadTemplate(); } catch (err) { state.form._note = err instanceof ApiError && err.detail ? String(err.detail) : 'The template could not be downloaded.'; rerenderForm(); } },
  resetform: () => { state.form = blankDeal(state.formData); rerenderForm(); },
  retry: () => route(),
  chat: () => openDrawer(),
  closechat: () => closeDrawer(),
  example: el => { const q = $('#chatq'); if (q) { q.value = el.dataset.q; q.focus(); } },
  copy: el => { navigator.clipboard && navigator.clipboard.writeText(el.dataset.text).then(() => { el.textContent = 'Copied'; }, () => { el.textContent = 'Copy not allowed'; }); },
  prefill: async el => {
    const r = getRejected(el.dataset.id);
    if (!r) return;
    await loadFormData();
    fillFrom(r.deal, 'the rejected deal', false);
  },
  resubmit: async el => {
    if (!current) return;
    await loadFormData();
    const cand = current.pkg.candidate, fixed = cand && cand.stop_reason === 'passed' && cand.suggested;
    fillFrom(fixed ? cand.suggested.deal : current.numbers.original_deal, current.pkg.header.deal_id || el.dataset.id, !!fixed);
  },
  aidrafts: async el => {
    const id = el.dataset.id;
    el.disabled = true;
    try {
      const r = await loadDrafts(id, true);
      r.aiAsked = true;
      const aiUsed = r.summary && r.summary.ai > 0;
      r.aiNote = aiUsed ? 'Some messages were reworded by AI; every number and reference was checked by code.'
        : 'AI wording is not available' + (r.summary && r.summary.reason ? ' (' + String(r.summary.reason).replace(/_/g, ' ') + ')' : '') + '. The scripted messages are shown.';
    } catch (e) {
      state.drafts[id] = Object.assign(state.drafts[id] || {drafts: []}, {aiNote: 'AI wording could not be reached. The scripted messages are shown.'});
    }
    route(true);
  },
};

document.addEventListener('click', e => {
  const sc = e.target.closest('[data-scroll]');
  if (sc) { const el = document.getElementById(sc.dataset.scroll); if (el) el.scrollIntoView({behavior: REDUCE() ? 'auto' : 'smooth', block: 'start'}); return; }
  const f = e.target.closest('[data-filter]');
  if (f) { state.filter = f.dataset.filter; fresh = true; route(true); return; }
  const tb = e.target.closest('[data-action="theme"]');
  if (tb) { themeTransition(tb, palette.toggleTheme); return; }
  if (e.target.closest('[data-action="palette"]')) { palette.open(); return; }
  const pi = e.target.closest('[data-pi]');
  if (pi) { palette.run(+pi.dataset.pi); return; }
  if (e.target.id === 'palette') { palette.close(); return; }
  const a = e.target.closest('[data-action]');
  if (a && actions[a.dataset.action]) { actions[a.dataset.action](a); return; }
  const r = e.target.closest('tr[data-go]');
  if (r && !e.target.closest('a')) location.hash = r.dataset.go;
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pq') { palette.search(t.value); return; }
  if (!state.form || !t.dataset) return;
  if (t.dataset.change) {
    const cc = state.form.terms.contract_changes, c = t.dataset.change;
    if (t.checked && !cc.includes(c)) cc.push(c);
    if (!t.checked) state.form.terms.contract_changes = cc.filter(x => x !== c);
    updatePreview();
  } else if (t.dataset.option !== undefined) {
    const l = state.form.lines[+t.dataset.option];
    l.options = t.checked ? [...l.options.filter(o => o !== t.value), t.value] : l.options.filter(o => o !== t.value);
    updatePreview();
  } else if (t.dataset.path && t.dataset.product === undefined) {
    let v = t.value;
    if (t.dataset.type === 'num') v = v === '' ? null : Number(v);
    if (t.dataset.type === 'bool') v = t.checked;
    setPath(state.form, t.dataset.path, v);
    updatePreview();
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.product !== undefined && state.form) {
    const l = state.form.lines[+t.dataset.product], p = state.formData.products.find(x => x.product_id === t.value);
    const oldList = state.formData.products.find(x => x.product_id === l.product_id);
    l.product_id = t.value;
    l.options = [];
    if (p && (l.quoted_unit_price === null || l.quoted_unit_price === '' || (oldList && Number(oldList.list_price) === l.quoted_unit_price))) l.quoted_unit_price = Number(p.list_price);
    rerenderForm();
  } else if (t.id === 'example' && t.value) {
    const ex = state.formData.examples.find(x => x.name === t.value);
    if (ex) { state.form = fillDeal(ex.deal, state.formData); state.form._from = {label: 'example ' + ex.name}; rerenderForm(); }
  } else if (t.id === 'upload-excel' && t.files[0]) {
    const file = t.files[0];
    t.value = '';
    importExcel(file);
  } else if (t.id === 'upload' && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => {
      let j;
      try { j = JSON.parse(fr.result); } catch (err) { state.form._note = 'The file is not valid JSON, so nothing was sent. Fix the syntax and upload it again.'; rerenderForm(); return; }
      if (!j || typeof j !== 'object' || Array.isArray(j)) { state.form._note = 'A deal file must be one JSON object.'; rerenderForm(); return; }
      state.form = fillDeal(j, state.formData);
      state.form._from = {label: 'the uploaded file'};
      rerenderForm();
    };
    fr.readAsText(t.files[0]);
  }
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'deal-form') {
    const btn = $('#submitbtn');
    btn.disabled = true;
    try {
      const done = await submitDeal();
      state.form = null;
      location.hash = done.href;
    } catch (err) {
      btn.disabled = false;
      const k = err instanceof ApiError ? err.kind : 'other';
      $('#formnote').innerHTML = notice(esc(k === 'unauthorised' ? 'Not authorised. Open the access link printed by run_console.py again.'
        : k === 'down' ? 'The backend is not reachable. Check that run_console.py is running, then submit again.'
          : k === 'invalid' ? 'The backend could not read this as a deal. Check the file or fields and try again.' : 'The backend refused this submission' + (err.detail ? ' (' + err.detail + ')' : '') + '.'));
      window.scrollTo(0, 0);
    }
  }
  if (e.target.id === 'chatform') {
    const id = e.target.dataset.id, q = $('#chatq').value.trim();
    if (!q) return;
    $('#chatq').value = '';
    askQuestion(id, q);
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (palette.isOpen()) palette.close(); else if (state.drawer) closeDrawer(); return; }
  if (palette.isOpen()) {
    if (e.key === 'ArrowDown') { e.preventDefault(); palette.move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palette.move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); palette.run(palette.current()); }
    return;
  }
  const tag = (e.target.tagName || '').toLowerCase();
  if ((e.key === '/' && !['input', 'textarea', 'select'].includes(tag)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); palette.open(); }
});

/* The same reference shown elsewhere lights up under the pointer (only where there is a real pointer that hovers) and under focus,
   which a tap also gives. Focus also shows the longer text of the reference (a hover-only title otherwise), see package.css. */
const canHover = () => typeof matchMedia === 'function' && matchMedia('(hover:hover)').matches;
const lightUp = r => document.querySelectorAll('.ref').forEach(x => x.classList.toggle('hl', x.dataset.id === r.dataset.id));
const lightOff = () => document.querySelectorAll('.ref.hl').forEach(x => x.classList.remove('hl'));
document.addEventListener('mouseover', e => { if (!canHover()) return; const r = e.target.closest('.ref'); if (r) lightUp(r); });
document.addEventListener('mouseout', e => { if (canHover() && e.target.closest('.ref')) lightOff(); });
document.addEventListener('focusin', e => {
  const r = e.target.closest && e.target.closest('.ref');
  if (!r) return;
  lightUp(r);
  r.classList.toggle('tip-end', r.getBoundingClientRect().left > innerWidth / 2);
});
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('.ref')) lightOff(); });

/* ---- start ----------------------------------------------------------------------------------------------------------- */
initToken();
initMotion();
route();
