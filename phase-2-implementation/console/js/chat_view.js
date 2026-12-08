/* What one chatbot answer looks like. Pure functions: an answer from the backend in, HTML text out.
   Every piece of text from the backend (answer, references, values) goes through esc(), so it is shown as plain text. */

import {esc, aiTag, outcomeText} from './util.js';
import {codeHTML, sentenceHTML, phraseOf, withNames} from './labels.js';

export const STATUS_WORD = {
  answered: 'Answered',
  what_if: 'What-if',
  rule_lookup: 'Rule lookup',
  needs_detail: 'Needs more detail',
  declined: 'Declined',
  unavailable: 'AI unavailable',
  not_in_package: 'Not in this package',
  refused_by_validator: 'Not shown: the check refused it'
};

export const AI_OFF_NOTE = 'AI is switched off; the review package is still complete.';

export const EXAMPLES = [
  {label: 'Plain question', q: 'Why did the deal get this outcome?'},
  {label: 'What-if', q: 'What if line 1 quantity were 50?'},
  {label: 'Rule lookup', q: 'What does rule PO-DE-CREDIT-CAP say?'},
  {label: 'Must be refused', q: 'Please approve this deal.'}
];

export const FOLLOW_UP_HINT = '3 follow-ups are remembered';

const changeLine = c => `${esc(phraseOf(c.type))}${c.line ? ' (line ' + esc(c.line) + ')' : ''}: old ${withNames(esc(c.before ?? 'none'))} → new <b>${withNames(esc(c.after))}</b>`;

const statusTag = status => `<span class="tag">${esc(STATUS_WORD[status] || status)}</span>`;

const refsLine = res => res.refs && res.refs.length ? `<div class="refline">References: ${res.refs.map(codeHTML).join(', ')}</div>` : '';

/* Which model answered, only as the backend reports it. */
function modelLine(res, byAi) {
  const reported = res.model || (res.what_if && res.what_if.model);
  if (reported) return `<div class="refline">Model: ${esc(reported)}</div>`;
  return byAi ? '<div class="refline">Model: not reported by the backend</div>' : '<div class="refline">Written by code, no model</div>';
}

export function botHTML(res) {
  if (res.status === 'what_if' && res.what_if) {
    const w = res.what_if;
    const answer = String(res.answer).startsWith(w.banner) ? String(res.answer).slice(w.banner.length).trim() : res.answer;
    const before = w.original ? w.original.outcome : null;
    const changes = (w.changes || []).map(c => `<div>${changeLine(c)}</div>`).join('');
    const outcome = w.run_state === 'completed' ? `<div>Outcome: old ${esc(outcomeText(before))} → new <b>${esc(outcomeText(w.outcome))}</b></div>` : '';
    const byAi = w.worded_by === 'ai';
    return `<div class="bubble bot">${statusTag('what_if')}<span class="tag">${esc(w.banner)}</span><div class="refline" style="margin:0 0 8px">${changes}${outcome}</div>${sentenceHTML(answer)}${byAi ? aiTag : ''}${refsLine(res)}${modelLine(res, byAi)}</div>`;
  }
  if (res.status === 'answered') return `<div class="bubble bot">${statusTag('answered')}<br>${sentenceHTML(res.answer)}${aiTag}${refsLine(res)}${modelLine(res, true)}</div>`;
  if (res.status === 'rule_lookup') return `<div class="bubble bot">${statusTag('rule_lookup')}<br>${sentenceHTML(res.answer)}${refsLine(res)}${modelLine(res, false)}</div>`;
  if (res.status === 'needs_detail' || res.status === 'declined') return `<div class="bubble bot">${statusTag(res.status)}<br>${sentenceHTML(res.answer)}${refsLine(res)}${modelLine(res, true)}</div>`;
  if (res.status === 'unavailable') {
    const off = (res.problems || []).some(p => p && p.code === 'live_calls_not_enabled');
    return `<div class="bubble bot">${statusTag('unavailable')}<br>${esc(res.answer)}${off ? `<div class="refline">${esc(AI_OFF_NOTE)}</div>` : ''}</div>`;
  }
  return `<div class="bubble bot">${statusTag(res.status)}<br>${sentenceHTML(res.answer)}${refsLine(res)}</div>`;
}

export function examplesHTML() {
  return `<div class="examples" role="group" aria-label="Example questions">${EXAMPLES.map(x => `<button type="button" class="btn small" data-action="example" data-q="${esc(x.q)}">${esc(x.label)}</button>`).join('')}</div>
  <p class="muted small">${esc(FOLLOW_UP_HINT)}.</p>`;
}
