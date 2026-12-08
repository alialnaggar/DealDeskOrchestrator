/* The deal queue: the backend's list of this owner's assessments, plus the deals intake rejected in this tab. */

import {api} from './api.js';
import {esc, OUTCOME, OLABEL, OSHAPE, ICON} from './util.js';
import {HOME} from './words.js';
import {state, rejectedList} from './store.js';

/* One row of the queue, from a backend item or a locally kept rejected deal. */
export function rowOf(a) {
  let status = 'running';
  if (a.state === 'run_failed') status = 'failed';
  else if (a.state === 'completed') status = OUTCOME[a.outcome] || 'failed';
  else if (a.state === 'stopped' || a.state === 'uncertain') status = a.state;
  return {id: a.assessment_id, href: 'deal-' + a.assessment_id, dealId: a.deal_id, customerId: a.customer_id,
    customerName: a.customer_name, region: a.sales_region, value: a.deal_value, submitted: a.submitted_at, status};
}

export function rejectedRow(r) {
  return {id: r.id, href: 'deal-' + r.id, dealId: 'Not stored', customerId: r.deal && typeof r.deal.customer_id === 'string' ? r.deal.customer_id : '',
    customerName: null, region: null, value: null, submitted: r.submitted_at, status: 'rejected', rejected: true};
}

export async function loadRows() {
  const reply = await api('/demo/assessments');
  const rows = reply.assessments.map(rowOf).concat(rejectedList().map(rejectedRow));
  rows.sort((a, b) => (a.submitted < b.submitted ? 1 : -1));
  return rows;
}

const bucket = r => (['ready', 'needs_correction', 'cannot_confirm'].includes(r.status) ? r.status : 'other');

/* A status as a word with a small shape (the shape differs per status, so colour is never the only cue). */
export const shapeHTML = status => (OSHAPE[status] ? `<span class="qshape" aria-hidden="true">${OSHAPE[status]}</span>` : '<i class="qshape" aria-hidden="true"></i>');
export const statusHTML = r => `<span class="qstatus q-${esc(r.status)}">${shapeHTML(r.status)}${esc(OLABEL[r.status] || r.status)}</span>`;

/* The row that J and K have selected, kept by its link so a refresh of the list keeps it. */
let selectedGo = null;

export function queueHTML(rows) {
  const counts = {all: rows.length};
  rows.forEach(r => { counts[bucket(r)] = (counts[bucket(r)] || 0) + 1; });
  const chips = [['all', 'All'], ['ready', 'Ready for approval'], ['needs_correction', 'Needs correction'], ['cannot_confirm', 'Cannot confirm'], ['other', 'Not processed']];
  const chipShape = k => (k === 'all' ? '' : k === 'other' ? ICON.skip : OSHAPE[k]);
  const shown = rows.filter(r => state.filter === 'all' || bucket(r) === state.filter);
  if (!shown.some(r => r.href === selectedGo)) selectedGo = null;
  const body = shown.map(r => `<tr class="qrow${r.href === selectedGo ? ' is-selected' : ''}" data-go="${esc(r.href)}">
    <td class="c-id"><a class="deal-id" href="#${esc(r.href)}">${esc(r.dealId)}</a>${r.rejected ? '<span class="sub">Kept in this browser tab only</span>' : ''}</td>
    <td class="c-customer" title="${esc(r.customerName || '')}">${r.customerName ? esc(r.customerName) : (r.customerId ? 'Customer ' + esc(r.customerId) : 'Unknown')}</td>
    <td class="c-status">${statusHTML(r)}</td></tr>`).join('');
  const empty = rows.length
    ? '<div class="empty queue-empty"><p>No deals in this view.</p><button class="btn" data-filter="all">Show all deals</button></div>'
    : `<div class="empty queue-empty"><p>${esc(HOME.empty)}</p></div>`;
  return `<section class="welcome"><h1>${esc(HOME.headline)}</h1><p class="welcome-intro">${esc(HOME.intro)}</p>
  <div class="welcome-act"><a class="btn primary big" href="#new">${esc(HOME.button)}</a>
  <ol class="welcome-steps">${HOME.steps.map((t, i) => `<li><span class="stepn" aria-hidden="true">${i + 1}</span><span>${esc(t)}</span></li>`).join('')}</ol></div></section>
  <section class="checked"><h2>${esc(HOME.listTitle)}</h2><p class="checked-hint">${esc(HOME.listHint)}</p>
  <div class="filters" role="group" aria-label="Filter by outcome">${chips.map(([k, t]) => `<button class="chip" data-filter="${k}" aria-pressed="${state.filter === k}" data-outcome="${k}">${chipShape(k) ? `<span class="chipshape" aria-hidden="true">${chipShape(k)}</span>` : ''}${t}<b>${counts[k] || 0}</b></button>`).join('')}</div>
  <div class="panel flush tablewrap queue-list">${body ? `<table class="queue-table"><thead><tr><th>Deal</th><th>Customer</th><th>Outcome</th></tr></thead><tbody>${body}</tbody></table>` : empty}</div></section>`;
}

export const anyRunning = rows => rows.some(r => r.status === 'running');

/* ---- keyboard: J and K move the selection, Enter opens it ------------------------------------------------------------- */

/* The next selected link after a J (+1) or K (-1); none selected yet means the first row. */
export function stepSelection(links, current, delta) {
  if (!links.length) return null;
  const i = links.indexOf(current);
  if (i < 0) return links[0];
  return links[Math.max(0, Math.min(links.length - 1, i + delta))];
}

const TYPING = ['input', 'textarea', 'select'];

function onKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((location.hash.slice(1) || 'queue') !== 'queue') return;
  const t = e.target || {};
  if (TYPING.includes((t.tagName || '').toLowerCase()) || t.isContentEditable) return;
  const open = id => { const el = document.getElementById(id); return !!el && (el.classList.contains('open') || el.getAttribute('aria-hidden') === 'false'); };
  if (open('palette') || open('drawer')) return;
  const rows = [...document.querySelectorAll('tr.qrow[data-go]')];
  if (!rows.length) return;
  const key = e.key.toLowerCase();
  if (key === 'j' || key === 'k') {
    selectedGo = stepSelection(rows.map(r => r.dataset.go), selectedGo, key === 'j' ? 1 : -1);
    rows.forEach(r => {
      const on = r.dataset.go === selectedGo;
      r.classList.toggle('is-selected', on);
      if (on) { r.setAttribute('aria-current', 'true'); r.scrollIntoView({block: 'nearest'}); } else r.removeAttribute('aria-current');
    });
    e.preventDefault();
  } else if (e.key === 'Enter' && selectedGo && (t === document.body || t.classList && t.classList.contains('qrow'))) {
    e.preventDefault();
    location.hash = selectedGo;
  }
}

if (typeof document !== 'undefined') document.addEventListener('keydown', onKey);
