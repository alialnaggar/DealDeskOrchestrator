/* What the console remembers in the browser. Nothing here is deal data from the backend except what a person
   typed, and the deals that intake rejected (the backend stores none of those): they live in this tab's
   session storage and disappear when the tab is closed. */

import {clone} from './util.js';

export const state = {filter: 'all', form: null, formData: null, chat: {}, drawer: false, drafts: {}};

const KEY = 'dd-rejected';

export function rejectedList() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
}

export function addRejected(deal, problems, summary) {
  const list = rejectedList();
  const item = {id: 'rej-' + (list.length + 1) + '-' + Date.now().toString(36), submitted_at: new Date().toISOString(),
    deal: clone(deal), problems, summary};
  list.unshift(item);
  try { sessionStorage.setItem(KEY, JSON.stringify(list.slice(0, 50))); } catch (e) { /* kept in this page only */ state.rejectedFallback = list; }
  return item;
}

export const getRejected = id => rejectedList().find(r => r.id === id) || (state.rejectedFallback || []).find(r => r.id === id);
