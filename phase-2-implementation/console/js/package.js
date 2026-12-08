/* The review package screen: a view of the package JSON (plus the stored numbers and the run's trace).
   Every text is escaped. Text is marked AI only where the package says its source is AI. */

import {api} from './api.js';
import {esc, eur, pct, when, day, dataAsOf, ms, pill, opill, aiTag, hero, crumb, notice, REDUCE, OSHAPE, STATUS, OUTCOME, OLABEL, ROW_TITLE, CHECKS} from './util.js';
import {matrixHTML, exactRounds} from './matrix.js';
import {state} from './store.js';
import {stagger, revealOnce, packageScroll} from './motion.js';
import {MEASURE, finalMeters, watchMeters} from './meters.js';
import {codeHTML, sentenceHTML, phraseOf, lookup, withNames} from './labels.js';

/* ---- loading ---------------------------------------------------------------------------------------------- */
export async function loadPackage(id) {
  const [pkg, numbers, trace, list] = await Promise.all([
    api(`/demo/assessments/${id}/review`),
    api(`/demo/assessments/${id}/numbers`).catch(() => null),
    api(`/demo/assessments/${id}/trace`).then(r => r.events).catch(() => null),
    api('/demo/assessments').then(r => r.assessments).catch(() => []),
  ]);
  return {id, pkg, numbers, trace, item: list.find(a => a.assessment_id === id) || null};
}

export async function loadDrafts(id, ai) {
  const reply = await api(`/demo/assessments/${id}/drafts`, {method: 'POST', body: {ai: !!ai}});
  state.drafts[id] = reply;
  return reply;
}

/* ---- small helpers ----------------------------------------------------------------------------------------- */
const codeFold = code => { const e = lookup(code); return `<details class="fold"><summary>details</summary><span class="foldbody">${esc(e.meaning)} <code>${esc(code)}</code></span></details>`; };
const REF_WORD = {rule_hit: 'Rule', engine_finding: 'Finding', quote_line: 'Line', block: 'Finding', supported_path: 'Finding', gap: 'Gap'};

function labelMap(pkg) {
  const map = {};
  (pkg.findings || []).forEach(f => (f.evidence || []).forEach(e => {
    map[e.id] = {label: e.label, kind: e.kind};
    if (e.line_id && e.line_label) map[e.line_id] = {label: e.line_label, kind: 'quote_line'};
  }));
  (pkg.actions || []).forEach(a => (a.references || []).forEach(r => { map[r.id] = {label: r.label, kind: r.type}; }));
  return map;
}

const refPill = (id, map) => {
  const m = map[id] || {};
  const line = /-L(\d+)$/.exec(id);
  const word = REF_WORD[m.kind] || (line ? 'Line' : 'Ref');
  const known = !line && lookup(id);
  const shown = known ? known.phrase : (line ? 'line ' + line[1] : id);
  const tip = m.label ? ` data-tip="${esc(m.label)}" title="${esc(m.label)}"` : '';
  const aria = esc(m.label ? `${word} ${shown}: ${m.label}` : `${word} ${shown}`);
  const pill = `<span class="ref" data-id="${esc(id)}"${tip} tabindex="0" role="group" aria-label="${aria}"><b>${esc(word)}</b> ${esc(shown)}</span>`;
  if (known) return `<span class="refwrap">${pill} <details class="fold"><summary>details</summary><span class="foldbody">${esc(known.meaning)} <code>${esc(id)}</code></span></details></span>`;
  return pill;
};

const words = pkg => Object.fromEntries(((pkg.wording && pkg.wording.items) || []).map(i => [i.issue_id, i]));
const said = (w, id, fallback) => (w[id] ? {t: w[id].text, ai: w[id].source === 'ai'} : {t: fallback, ai: false});
const textHTML = x => sentenceHTML(x.t) + (x.ai ? aiTag : '');

export const outcomeOf = pkg => (pkg.run.run_state === 'run_failed' ? 'failed' : OUTCOME[pkg.run.outcome]);
/* The first problem of a needs-correction package, in the package's own words (AI wording only if the package holds it). */
export function firstProblem(pkg) {
  const p = pkg && pkg.problems && (pkg.problems.fixable || [])[0];
  if (!p) return null;
  const w = said(words(pkg), p.id, p.explanation);
  return w.t ? w : null;
}

const HEADING = {ready: 'Ready for approval.', needs_correction: 'Needs correction.', cannot_confirm: 'Cannot confirm.', failed: 'The run failed. There is no assessment for this deal.'};

export function resultHero(pkg, id, where) {
  const o = outcomeOf(pkg);
  const link = o === 'failed' ? `<a class="btn primary" href="#deal-${esc(id)}">Open run record</a>` : `<a class="btn primary" href="#deal-${esc(id)}">Open review package</a>`;
  return hero(o, esc(where), esc(HEADING[o]), sentenceHTML(pkg.summary.outcome_sentence), sentenceHTML(pkg.summary.next_step_sentence), link);
}

/* ---- numbers ------------------------------------------------------------------------------------------------ */
function gaugeHTML(g) {
  const limit = Number(g.limit), cap = Number(g.cap), max = cap * 1.12;
  const pc = v => Math.min(100, v / max * 100);
  const unknown = g.exposure === null;
  const zone = unknown ? 'unk' : g.zone;
  const lp = pc(limit), cp = pc(cap);
  return `<div class="viz meter" data-limit="${lp}" data-cap="${cp}"><div class="viz-top"><span><b class="vtitle">${esc(MEASURE.credit)}</b></span><strong>${unknown ? 'Cannot be computed' : eur(g.exposure)}</strong></div>
  <div class="gauge ${zone}"><div class="zones"><i style="width:${lp}%"></i><i style="width:${cp - lp}%"></i><i style="flex:1"></i></div>${unknown ? '' : `<div class="fill" style="--w:${pc(Number(g.exposure))}%"></div>`}<span class="mark limit" style="left:${lp}%"></span><span class="mark cap" style="left:${cp}%"></span></div>
  <div class="glabels" data-rows="2"><span class="glead limit" style="left:${lp}%"></span><span class="glead cap" style="left:${cp}%"></span><span class="glab limit" style="left:${lp}%">Limit ${eur(g.limit)}</span><span class="glab cap" style="left:${cp}%">Cap ${eur(g.cap)}</span></div></div>`;
}

const BAND = {routine: 'Routine', director: 'Sales Director', vp: 'VP Sales', above_cap: 'Above cap'};
function ladderHTML(l) {
  const a = Number(l.director_pct), b = Number(l.vp_pct), c = Number(l.cap_pct), max = c * 1.2;
  const pc = v => v / max * 100;
  const w = [pc(a), pc(b) - pc(a), pc(c) - pc(b)], names = ['Routine', 'Sales Director', 'VP Sales'];
  return `<div class="viz"><div class="viz-top"><span><b class="vtitle">${esc(MEASURE.discount)}</b> <span class="vtag">Line ${esc(l.line)}</span></span><strong>${pct(l.discount_pct)} <span class="muted small">${esc(BAND[l.band])}</span></strong></div><div class="ladderwrap"><div class="ladder">${w.map(x => `<span style="width:${x}%"></span>`).join('')}<span style="flex:1"></span><div class="pin" style="--to:${Math.min(100, pc(Number(l.discount_pct)))}%"></div></div></div><div class="ladlbl">${w.map((x, i) => `<span style="width:${x}%">${names[i]}</span>`).join('')}<span style="flex:1">Above cap</span></div></div>`;
}

/* ---- changes ------------------------------------------------------------------------------------------------ */
const list = v => (Array.isArray(v) ? (v.length ? v.join(', ') : 'none') : String(v ?? 'none'));
function changeRow(c) {
  const b = c.before, a = c.after, line = c.line ? `Line ${c.line} ` : '';
  switch (c.type) {
    case 'add_line': return [`Line ${c.line} added`, '—', `${a.quantity} × ${a.product_id} at ${eur(a.quoted_unit_price)}`];
    case 'switch_option': return [`${line}options`, list(b), list(a)];
    case 'set_price': return [`${line}unit price`, eur(b), eur(a)];
    case 'set_advance_payment': return ['Advance payment', pct(b ?? 0), pct(a)];
    case 'set_payment_days': return ['Payment days', String(b), String(a)];
    case 'set_requested_date': return ['Requested date', String(b), String(a)];
    default: return [phraseOf(c.type) + (c.line ? ` (line ${c.line})` : ''), JSON.stringify(b ?? null), JSON.stringify(a ?? null)];
  }
}

const STOP_TEXT = {not_started: '', no_safe_alternative: 'The system found no safe change that fixes this deal.',
  repeated_candidate: 'The repair loop produced the same candidate twice and stopped.', loop_limit: 'The repair loop reached its limit of 5 rounds without a deal that passes every check.',
  candidate_run_failed: 'A corrected copy could not be checked, so the repair loop stopped.'};

const isNum = s => /^[€\d][\d.,%€\s]*$/.test(String(s).trim());

const SHAPE = OSHAPE;
const READY = 'Ready-to-send message';
const sec = (id, eyebrow, title, note, body) => `<section class="pk-sec sectionhold" id="${id}"><div class="pk-head"><div><span class="eyebrow">${eyebrow}</span><h2>${title}</h2></div>${note ? `<span class="pk-note">${note}</span>` : ''}</div>${body}</section>`;
const dl = (k, v, num) => `<div><dt>${esc(k)}</dt><dd${num ? ' class="num"' : ''}>${v}</dd></div>`;

/* ---- the package ------------------------------------------------------------------------------------------------ */
export function packageHTML(d) {
  const {pkg, numbers, trace, item, id} = d;
  const w = words(pkg), map = labelMap(pkg), h = pkg.header, o = outcomeOf(pkg);
  const total = numbers && numbers.rounds[0].deal_total;
  const cand = pkg.candidate, suggested = cand && cand.suggested && cand.stop_reason === 'passed' ? cand.suggested : null;
  const drafts = (state.drafts[id] && state.drafts[id].drafts) || [];
  const used = new Set();

  const actions = pkg.actions.map(a => {
    const t = said(w, a.id, a.what);
    const mine = a.kind === 'approver' ? drafts.find(x => x.kind === 'approver_message' && x.to === a.who && !used.has(x.id)) : null;
    if (mine) used.add(mine.id);
    return `<div class="action"><div class="who">${esc(a.who)}</div><div><div><b>${textHTML(t)}</b></div><div class="why">${sentenceHTML(a.why_label || a.why)}</div>${mine ? draftHTML(mine, READY) : ''}</div></div>`;
  }).join('');
  const others = drafts.filter(x => !used.has(x.id));
  const aiOn = state.drafts[id] && state.drafts[id].aiAsked;
  const draftNote = state.drafts[id] && state.drafts[id].aiNote ? notice(esc(state.drafts[id].aiNote), 'info') : '';
  const draftPanel = drafts.length ? sec('sec-messages', 'Ready to send', 'Drafted messages', `<button class="btn small" data-action="aidrafts" data-id="${esc(id)}">${aiOn ? 'Reword with AI again' : 'Reword with AI'}</button>`, `${draftNote}
    <div class="stack">${others.map(x => `<div class="pk-item">${draftHTML(x, x.kind.replace(/_/g, ' '))}</div>`).join('') || '<p class="muted">Messages to approvers are inside the actions above.</p>'}</div>`) : '';

  const problems = (pkg.problems.fixable.length || pkg.problems.could_not_confirm.length) ? sec('sec-problems', 'What is wrong', 'Problems, grouped by root cause', '', `
    ${pkg.problems.fixable.map(p => {
      const t = said(w, p.id, p.explanation), fix = p.suggested_fix;
      const fixText = fix ? fix.changes.map(c => {
        const act = pkg.actions.find(a => a.kind === 'sales_fix' && a.numbers && a.numbers.candidate_round === fix.candidate_round && a.numbers.type === c.type && (a.numbers.line ?? null) === (c.line ?? null));
        return act ? textHTML(said(w, act.id, act.what)) : withNames(esc(changeRow(c).join(': ')));
      }).join('<br>') : 'No safe change was found for this problem.';
      return `<div class="issue"><div class="row"><h3>Problem ${esc(p.id)}</h3><span class="muted small">${esc(ROW_TITLE[p.check] || p.check)}</span></div><p>${textHTML(t)}</p><div class="fix ${fix ? '' : 'gap'}">${fixText}</div><div class="refs">${(p.items || []).map(i => refPill(i, map)).join('')}${p.line_id ? refPill(p.line_id, map) : ''}</div></div>`;
    }).join('')}
    ${pkg.problems.could_not_confirm.map(p => `<div class="issue"><div class="row"><h3>${sentenceHTML(p.what_is_missing)}</h3><span class="muted small">${esc(ROW_TITLE[p.check] || p.check)}</span></div><div class="fix gap">Missing information. Who can supply it: ${esc(p.who_supplies)}.</div><div class="refs"><span class="refwrap"><span class="ref"><b>Gap</b> ${esc(phraseOf(p.gap_code))}</span> ${lookup(p.gap_code) ? codeFold(p.gap_code) : ''}</span>${p.line_id ? refPill(p.line_id, map) : ''}</div></div>`).join('')}`) : '';

  let candidate = '';
  if (cand && cand.rounds > 0) {
    const rows = (cand.round_log || []).flatMap(r => r.changes).map(changeRow);
    const finalRound = numbers && suggested ? numbers.rounds.find(r => r.round === cand.rounds) : null;
    if (finalRound && finalRound.deal_total && total && finalRound.deal_total !== total) rows.push(['Deal value', eur(total), eur(finalRound.deal_total)]);
    const result = suggested ? CHECKS.map(c => {
      const e = suggested.chain.checks[c];
      return `<div class="resrow">${pill(STATUS[e.result] || 'error')}<span><b>${esc(ROW_TITLE[c])}.</b> ${e.findings.filter(f => f.result !== 'information').map(f => codeHTML(f.id)).join(', ') || 'No item.'}</span></div>`;
    }).join('') + (suggested.approvers.length ? `<p class="muted small" style="margin-top:12px"><b>Approvals the corrected deal would need:</b> ${suggested.approvers.map(a => esc(a.role)).join(', ')}</p>` : '') : '';
    const matrix = numbers
      ? `<h3 class="pk-sub">Check results by round</h3><div class="matrix" tabindex="0" role="region" aria-label="Check results by round, scrolls sideways">${matrixHTML(exactRounds(numbers, introResult(trace)), true)}</div>`
      : `<h3 class="pk-sub">Check results by round</h3><p class="pk-empty">The results by round could not be loaded. <button class="btn small" data-action="retry">Load them again</button></p>`;
    candidate = sec('sec-candidate', suggested ? 'The fix, verified' : 'Repair attempts', suggested ? 'Corrected deal' : 'What the repair loop tried', `${cand.rounds} round${cand.rounds > 1 ? 's' : ''} of 5 at most${suggested ? '. The corrected deal passes every check.' : ''}`, `
      ${suggested ? '' : `<p class="muted" style="margin-bottom:14px">${esc(STOP_TEXT[cand.stop_reason] || '')}</p>`}
      <div class="tablewrap" tabindex="0" role="region" aria-label="What changes, scrolls sideways"><table class="cmp"><thead><tr><th>What changes</th><th class="num">Original</th><th class="num">${suggested ? 'Corrected' : 'Tried'}</th></tr></thead><tbody>${rows.map(c => `<tr><td>${esc(c[0])}</td><td${isNum(c[1]) ? ' class="num"' : ''}>${withNames(esc(c[1]))}</td><td class="to${isNum(c[2]) ? ' num' : ''}">${withNames(esc(c[2]))}</td></tr>`).join('')}</tbody></table></div>
      ${suggested ? `<h3 class="pk-sub">Corrected deal, result by check</h3>${result}` : ''}
      ${matrix}`);
  }

  const fin = finalMeters(numbers);
  const gauges = fin ? `<h3 class="pk-sub">${esc(fin.label)}</h3><div class="vizgrid">${fin.gauges.map(gaugeHTML).join('')}${fin.ladders.map(ladderHTML).join('')}</div>` : '';
  const numbersPanel = gauges ? sec('sec-numbers', 'How close to the limits', 'Numbers at a glance', `Limits for ${esc(h.sales_region || 'this region')}`, gauges) : '';

  const checks = pkg.findings.map((c, i) => `<div class="checkcard"><div class="row"><h3>${i + 1}. ${esc(c.title)}</h3>${pill(STATUS[c.result] || 'error')}</div><p>${sentenceHTML(c.explanation)}</p>${(c.evidence || []).map(e => `<div class="finding"><span>${sentenceHTML(e.label)}</span>${e.detail ? `<span class="calc">${sentenceHTML(e.detail)}</span>` : ''}<div class="refs">${refPill(e.id, map)}${e.line_id ? refPill(e.line_id, map) : ''}</div></div>`).join('')}</div>`).join('');

  /* Every round the package and the stored numbers hold. The package keeps the full findings of the original deal and of the verified
     corrected deal; for the rounds between it keeps only the check where the chain stopped and the ids of its failing items, and the
     stored numbers keep one result per check for every round. Nothing is made up for a round that is not stored. */
  const later = numbers ? numbers.rounds.filter(r => r.round > 0) : [];
  const roundRows = r => {
    const log = (cand && cand.round_log || []).find(e => e.round === r.round) || {};
    const isFinal = suggested && r.round === cand.rounds;
    return CHECKS.map(c => {
      const v = r.checks && r.checks[c];
      if (!v) return `<div class="resrow">${pill('error')}<span><b>${esc(ROW_TITLE[c])}.</b> The candidate could not be checked</span></div>`;
      const ids = isFinal && suggested.chain.checks[c] ? suggested.chain.checks[c].findings.filter(f => f.result !== 'information').map(f => f.id)
        : (log.stopped_at === c ? log.finding_ids || [] : []);
      return `<div class="resrow">${pill(STATUS[v.result] || 'error')}<span><b>${esc(ROW_TITLE[c])}.</b> ${v.counted ? (ids.map(codeHTML).join(', ') || 'No item.') : ''}</span></div>`;
    }).join('');
  };
  const rounds = later.length ? `<h3 class="pk-sub">${esc(numbers.rounds[0].label)}</h3>${checks}${later.map(r => `<h3 class="pk-sub" id="round-${r.round}">${esc(r.label)}</h3>${roundRows(r)}`).join('')}` : checks;

  const timeline = pkg.run_record.timeline.map(t => `<li class="${t.step === 'candidate_round' ? 'round' : t.status === 'completed' ? 't-pass' : t.status === 'failed' ? 't-error' : ''}"><span>${esc(t.label)}</span><span class="when">${esc(ms(t.duration_ms))}</span>${t.produced || t.note ? `<span class="tn">${sentenceHTML([t.produced, t.note].filter(Boolean).join('. '))}</span>` : ''}</li>`).join('');

  const nav = [problems ? ['sec-problems', 'Problems'] : null, gauges ? ['sec-numbers', 'Numbers'] : null, candidate ? ['sec-candidate', suggested ? 'Corrected deal' : 'Repair attempts'] : null, ['sec-actions', 'Actions'], drafts.length ? ['sec-messages', 'Messages'] : null, ['sec-findings', 'Findings by check'], ['sec-trace', 'Run record']].filter(Boolean);
  const resultsTarget = gauges ? 'sec-numbers' : candidate ? 'sec-candidate' : 'sec-findings';
  const resub = numbers && (suggested || numbers.original_deal) ? `<button class="btn" data-action="resubmit" data-id="${esc(id)}">${suggested ? 'Resubmit corrected deal' : 'Resubmit this deal'}</button>` : '';
  const missing = numbers ? '' : '<p class="pk-empty">The limits and the results by round could not be loaded. <button class="btn small" data-action="retry">Load them again</button></p>';
  return `<div class="pk"><div id="readprog" aria-hidden="true"></div>${crumb('Review package')}
  <div class="pk-bar" aria-hidden="true"><span class="pk-bar-id">${esc(h.deal_id)}</span><span class="pk-bar-sep"></span><span class="pk-bar-cust">${esc(h.customer_name)}</span><span class="pk-bar-sep"></span><span class="pk-bar-st o-${o}">${SHAPE[o] || ''}<span>${esc(OLABEL[o] || o)}</span></span></div>
  <div class="pk-top"><div class="pk-who"><span class="eyebrow"><span class="pk-id">${esc(h.deal_id)}</span> / Review package</span><h1 class="pk-status o-${o}">${SHAPE[o] || ''}<span>${esc(HEADING[o])}</span></h1></div><div class="pk-pill">${opill(o)}</div></div>
  <div class="pk-lede"><div class="pk-out">${sentenceHTML(pkg.summary.outcome_sentence)}</div></div>
  <div class="pk-jump"><div class="pk-jump-main"><button class="btn outline" data-scroll="${resultsTarget}">Jump to results</button><button class="btn outline" data-scroll="sec-actions">Jump to actions</button>${resub}</div>
  <div class="journey" role="group" aria-label="Jump to a section">${nav.map(n => `<button class="chip" data-scroll="${n[0]}">${n[1]}</button>`).join('')}</div></div>
  <dl class="summary">${dl('Customer', esc(h.customer_name) + ' (' + esc(h.customer_id) + ')')}${dl('Sales region', esc(h.sales_region))}${dl('Destination', `<span class="mono">${esc(h.destination)}</span>`)}${dl('Requested date', day(h.requested_date), true)}${total ? dl('Deal value', `<b>${eur(total)}</b>`, true) : ''}${item ? dl('Submitted', esc(when(item.submitted_at)), true) : ''}${dl('Company data as of', dataAsOf(h.data_as_of), true)}${dl('Rule set', codeHTML(h.rule_set))}</dl>
  ${problems}
  ${missing}
  ${numbersPanel}${candidate}
  ${sec('sec-actions', 'What to do', 'Actions', 'Roles, not people', `<div class="pk-next"><b>Next step.</b> ${sentenceHTML(pkg.summary.next_step_sentence)}</div>${actions || '<p class="muted">No action is needed.</p>'}${pkg.notes.length ? `<p class="muted small" style="margin-top:14px">${pkg.notes.map(sentenceHTML).join(' ')}</p>` : ''}`)}
  ${draftPanel}
  ${sec('sec-findings', 'How each check ended', 'Findings by check', 'In the order the checks run', rounds)}
  ${sec('sec-trace', 'How the run went', 'Run record', `Built from the one trace of this run${pkg.run_record.summary ? ` · ${esc(pkg.run_record.summary.steps_completed ?? pkg.run_record.summary.steps ?? '')} steps, ${esc(pkg.run_record.summary.candidate_rounds ?? '')} repair rounds` : ''}`, `<ol class="timeline">${timeline}</ol>`)}
  <button class="btn primary fab" data-action="chat"><svg class="fab-glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5a2 2 0 012-2h7a2 2 0 012 2v5a2 2 0 01-2 2H7l-3 2.2v-2.2h0a1.5 1.5 0 01-1.5-1.5z"/><path d="M5.5 6.5h5M5.5 8.8h3"/></svg>Ask about this package</button></div>`;
}

/* Sections fade and slide in once when they scroll into view; with reduced motion, or no IntersectionObserver, all show at once.
   The sticky block sits under the top bar, whose height is measured. */
export function initPackage() {
  const root = document.querySelector('.pk');
  if (!root) return;
  const bar = document.querySelector('.topbar');
  const place = () => root.style.setProperty('--pk-top', (bar ? bar.offsetHeight : 0) + 'px');
  place();
  window.addEventListener('resize', place);
  watchMeters();
  const secs = [...root.querySelectorAll('.pk-sec')];
  const bars = [...root.querySelectorAll('.viz')];
  stagger(root.querySelectorAll('.timeline li'), 24);
  revealOnce(root.querySelectorAll('.timeline'), 'in', '0px 0px -12% 0px');
  packageScroll(root);
  if (REDUCE() || typeof IntersectionObserver === 'undefined') { secs.forEach(s => s.classList.add('in')); bars.forEach(growBar); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'});
  secs.forEach(s => io.observe(s));
  const grow = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { growBar(e.target); grow.unobserve(e.target); } }), {rootMargin: '0px 0px -12% 0px'});
  bars.forEach(b => grow.observe(b));
}

/* A gauge fill or ladder pin moves to its real value (set in the markup) once; nothing is shown before it is known. */
function growBar(viz) {
  if (!viz.querySelectorAll) return;
  viz.classList.add('in');
  viz.querySelectorAll('.gauge').forEach(g => g.classList.add('in'));
  viz.querySelectorAll('.pin').forEach(p => { p.style.left = p.style.getPropertyValue('--to'); });
}

const introResult = trace => ((trace || []).find(e => e.event === 'intake') || {attrs: {}}).attrs.result;

/* A message is cut into lines for reading only: after a sentence, and after a lead-in that ends with a colon. The words are the stored words. */
export function messageLines(text) {
  const out = [];
  String(text ?? '').split(/(?<=[.!?])\s+/).forEach(piece => {
    const m = /^(.+?):\s+(?=\S)/.exec(piece);
    const lead = m && (m[1].trim().split(/\s+/).length >= 3 || /^what changed$/i.test(m[1].trim()));
    if (lead) { out.push(m[0].trim()); out.push(piece.slice(m[0].length)); } else out.push(piece);
  });
  return out.filter(l => l.trim());
}

const FOLD_AT_END = /\s*<details class="fold">.*<\/details>$/s;
function linesHTML(text) {
  const tail = FOLD_AT_END.exec(sentenceHTML(text));
  const lines = messageLines(text).map(l => {
    const cls = /\bonly if\b/i.test(l) ? ' cond' : /:$/.test(l) ? ' lead' : '';
    return `<p class="mline${cls}">${sentenceHTML(l).replace(FOLD_AT_END, '')}</p>`;
  }).join('');
  return lines + (tail ? `<p class="mline">${tail[0].trim()}</p>` : '');
}

function draftHTML(x, subject) {
  const email = `<div class="email"><dl class="email-head"><div><dt>To</dt><dd>${esc(x.to)}</dd></div><div><dt>Subject</dt><dd>${esc(subject)}</dd></div></dl><div class="msgbody">${linesHTML(x.text)}${x.source === 'ai' ? aiTag : ''}</div></div><div class="row" style="margin-top:8px"><button class="btn small" data-action="copy" data-text="${esc(x.text)}">Copy message</button>${(x.references || []).length ? `<span class="muted small">References: ${x.references.map(codeHTML).join(', ')}</span>` : ''}</div>`;
  return subject === READY ? `<details class="msg"><summary>${READY}</summary>${email}</details>` : email;
}

/* ---- failed, stopped, rejected ---------------------------------------------------------------------------------- */
export function failedHTML(d) {
  const {pkg, numbers, id} = d;
  const timeline = pkg.run_record.timeline.map(t => `<li class="${t.status === 'completed' ? 't-pass' : t.status === 'failed' ? 't-error' : ''}"><span>${esc(t.label)}</span><span class="when">${esc(ms(t.duration_ms))}</span>${t.produced || t.note ? `<span class="tn">${sentenceHTML([t.produced, t.note].filter(Boolean).join('. '))}</span>` : ''}</li>`).join('');
  const btn = numbers && numbers.original_deal ? `<button class="btn primary" data-action="resubmit" data-id="${esc(id)}">Open pre-filled form</button>` : '';
  return `${crumb(esc(pkg.header.deal_id || id))}
  ${hero('failed', esc(pkg.header.deal_id || id) + ' / System problem', esc(HEADING.failed), sentenceHTML(pkg.summary.outcome_sentence), sentenceHTML(pkg.summary.next_step_sentence), btn)}
  <section class="panel"><div class="sec-head"><div><span class="eyebrow">What happened</span><h2>Run record</h2></div><span class="muted small">Complete up to the failure${pkg.run.run_failed_reason ? ' · ' + sentenceHTML(pkg.run.run_failed_reason) : ''}</span></div><ol class="timeline">${timeline}</ol></section>`;
}

export function stoppedHTML(id, status, events) {
  const rows = (events || []).filter(e => e.event !== 'model_call').map(e => `<li class="${e.status === 'completed' ? 't-pass' : e.status === 'failed' ? 't-error' : ''}"><span>${esc(e.label)}</span><span class="when">${esc(ms(e.duration_ms))}</span><span class="tn">${esc(e.event.replace(/_/g, ' '))}</span></li>`).join('');
  return `${crumb(esc(id))}
  ${hero('failed', 'System problem', 'The run did not finish.', 'The run was stopped or lost its worker before it reached a result. This is a system problem, not a finding about the deal, and it is different from “cannot confirm”.', 'Submit the deal again. If it stops again, tell the system owner.', '')}
  <section class="panel"><div class="sec-head"><div><span class="eyebrow">What happened</span><h2>Run record</h2></div><span class="muted small">Registry state: ${esc(status)}</span></div><ol class="timeline">${rows}</ol></section>`;
}

export function rejectedHTML(r) {
  const n = r.problems.length;
  return `${crumb('Intake rejected')}
  ${hero('rejected', 'Intake', `Not assessed. Fix ${n} problem${n === 1 ? '' : 's'} and submit again.`,
    esc((r.summary && r.summary.outcome_sentence) || 'Intake stopped this deal before any check ran, so there is no outcome for it.'),
    esc((r.summary && r.summary.next_step_sentence) || 'All problems are listed together so they can be fixed in one go.'),
    `<button class="btn primary" data-action="prefill" data-id="${esc(r.id)}">Open pre-filled form</button>`)}
  ${notice('The backend does not store a rejected deal. This one is kept only in this browser tab (session storage) and disappears when the tab is closed.', 'info')}
  <section class="panel"><div class="sec-head"><div><span class="eyebrow">What to change</span><h2>Problems to fix</h2></div><span class="muted small">Submitted ${esc(when(r.submitted_at))}</span></div>
  ${r.problems.map(p => `<div class="problem"><h3>${esc(p.message)}</h3><p class="tech"><code>${esc(p.path || 'deal')}</code> · ${codeHTML(p.code)}</p></div>`).join('')}</section>`;
}
