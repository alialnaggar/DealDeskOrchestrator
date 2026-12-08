/* The chat drawer: questions go to the backend's chat route for one finished package.
   The answer is shown as the backend returns it. The AI mark appears only for text a model wrote. */

import {api, ApiError} from './api.js';
import {$, esc} from './util.js';
import {botHTML, examplesHTML} from './chat_view.js';
import {state} from './store.js';

const session = () => 's' + Math.random().toString(16).slice(2, 12);

export function initChat(id, label) {
  const dr = $('#drawer');
  if (!state.chat[id]) state.chat[id] = {session: session(), msgs: []};
  dr.innerHTML = `<div class="dhead"><div><h2>Ask about <span class="idtext">${esc(label)}</span></h2><p class="muted small">Answers come from this package only. The chatbot cannot approve, change an outcome or reserve stock. A what-if runs the checks on a changed copy and saves nothing.</p></div><button class="btn small" data-action="closechat" aria-label="Close chat">Close</button></div>
  <div class="dlog" id="dlog" role="log" aria-live="polite"></div>
  <div class="dexamples">${examplesHTML()}</div>
  <form class="dform" id="chatform" data-id="${esc(id)}"><input id="chatq" aria-label="Your question" placeholder="Why did the check fail?" autocomplete="off" maxlength="500"><button class="btn primary" type="submit">Ask</button></form>`;
  paintChat(id);
}

/* A failed question: a plain sentence and one action. */
const ERROR_ACTION = {retry: ['chatretry', 'Try again'], ask: ['chatfocus', 'Ask something else'], close: ['closechat', 'Close chat']};

function errorHTML(id, e) {
  const [action, label] = ERROR_ACTION[e.act] || ERROR_ACTION.close;
  return `<div class="bubble bot"><span class="tag">${esc(e.title)}</span><br>${esc(e.text)}<div class="chatact"><button type="button" class="btn small" data-action="${action}" data-id="${esc(id)}">${label}</button></div></div>`;
}

export function paintChat(id) {
  const log = $('#dlog');
  if (!log || !state.chat[id]) return;
  const m = state.chat[id].msgs;
  log.innerHTML = (m.length ? '' : '<div class="muted small">Ask a question about this deal, or a what-if such as a different advance payment.</div>')
    + m.map(x => x.me ? `<div class="bubble me">${esc(x.t)}</div>` : x.typing ? '<div class="bubble bot waiting" role="status" aria-label="Waiting for the answer"><div class="shimmer"><i></i><i></i><i></i></div></div>'
      : x.error ? errorHTML(id, x.error) : botHTML(x.res)).join('');
  log.scrollTop = log.scrollHeight;
}

export async function askQuestion(id, q) {
  const c = state.chat[id];
  c.msgs.push({me: true, t: q}, {typing: true});
  paintChat(id);
  try {
    const res = await api(`/demo/assessments/${id}/chat`, {method: 'POST', body: {question: q, session: c.session}});
    c.msgs.pop();
    c.msgs.push({res});
  } catch (e) {
    c.msgs.pop();
    const k = e instanceof ApiError ? e.kind : 'other';
    c.msgs.push({q, error: k === 'unauthorised' ? {title: 'Not authorised', act: 'close', text: 'The access token is missing or wrong. Open the link printed by run_console.py again.'}
      : k === 'down' ? {title: 'Backend not reachable', act: 'retry', text: 'The backend did not answer. Is run_console.py still running?'}
        : k === 'not_ready' ? {title: 'Run still going', act: 'retry', text: 'This package is not ready yet.'}
          : {title: 'Not answered', act: 'ask', text: 'The backend refused this question.'}});
  }
  paintChat(id);
}

/* Ask the last question again: the failed answer and the question before it are taken out first. */
function retryLast(id) {
  const c = state.chat[id];
  const last = c && c.msgs[c.msgs.length - 1];
  if (!last || !last.error) return;
  c.msgs.splice(-2, 2);
  askQuestion(id, last.q);
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-action="chatretry"], [data-action="chatfocus"]');
    if (!a) return;
    if (a.dataset.action === 'chatretry') retryLast(a.dataset.id);
    else if ($('#chatq')) $('#chatq').focus();
  });
}

export function openDrawer() {
  const dr = $('#drawer');
  document.body.classList.add('chat-open');
  dr.classList.add('open');
  dr.setAttribute('aria-hidden', 'false');
  setTimeout(() => $('#chatq') && $('#chatq').focus(), 260);
  state.drawer = true;
}

export function closeDrawer() {
  const dr = $('#drawer');
  if (!dr) return;
  const hadFocus = dr.contains(document.activeElement);
  document.body.classList.remove('chat-open');
  dr.classList.remove('open');
  dr.setAttribute('aria-hidden', 'true');
  state.drawer = false;
  const opener = document.querySelector('.fab');
  if (hadFocus && opener) opener.focus();
}
