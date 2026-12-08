/* The command bar (press / or Ctrl+K): search deals from the queue, or run a command. */

import {$, esc, OLABEL} from './util.js';
import {state} from './store.js';
import {shapeHTML} from './queue.js';

let sel = 0, items = [];
export const setTheme = t => {
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('dd-theme', t); } catch (e) { /* the choice is not kept */ }
};
export const toggleTheme = () => setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');

function itemsFor(q) {
  const base = [['New deal', 'Open the deal form', () => { location.hash = 'new'; }], ['Deal queue', 'Go to the queue', () => { location.hash = 'queue'; }],
    ['Theme: Dark', 'Switch colours', () => setTheme('dark')], ['Theme: Light', 'Switch colours', () => setTheme('light')]];
  const deals = (state.rows || []).map(r => [`${r.dealId}  ${r.customerName || r.customerId || ''}`, OLABEL[r.status] || r.status, () => { location.hash = (r.status === 'running' ? 'run-' : 'deal-') + r.id; }, r.status]);
  const all = base.concat(deals), t = q.trim().toLowerCase();
  return t ? all.filter(i => (i[0] + ' ' + i[1]).toLowerCase().includes(t)) : all;
}

function paint() {
  $('#plist').innerHTML = items.length ? items.map((it, i) => `<li role="option" data-pi="${i}" aria-selected="${i === sel}"><span>${esc(it[0])}</span><span class="muted small pstatus">${it[3] ? shapeHTML(it[3]) : ''}${esc(it[1])}</span></li>`).join('') : '<li class="muted">Nothing matches.</li>';
}

export const isOpen = () => $('#palette').classList.contains('open');
export function open() { $('#palette').classList.add('open'); $('#pq').value = ''; sel = 0; items = itemsFor(''); paint(); setTimeout(() => $('#pq').focus(), 20); }
export const close = () => $('#palette').classList.remove('open');
export function run(i) { const it = items[i]; if (it) { close(); it[2](); } }
export function search(q) { items = itemsFor(q); sel = 0; paint(); }
export function move(d) { sel = Math.max(0, Math.min(items.length - 1, sel + d)); paint(); }
export const current = () => sel;
