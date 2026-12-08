/* Look and motion helpers shared by every screen. Nothing here reads or changes a value shown on screen: it only adds classes,
   CSS custom properties and View Transitions around changes the router already makes.
   With prefers-reduced-motion nothing moves (no view transitions, no reveals, no pointer glow); without a mouse the glow is off. */

import {REDUCE} from './util.js';

const hasDoc = typeof document !== 'undefined';
const canMove = () => hasDoc && !REDUCE() && typeof IntersectionObserver !== 'undefined';

/* <html class="motion"> tells the CSS that elements may wait hidden for their reveal; without it everything shows at once. */
export function initMotion() {
  if (!hasDoc) return;
  const set = () => document.documentElement.classList.toggle('motion', canMove());
  set();
  if (typeof matchMedia !== 'undefined') {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.addEventListener) mq.addEventListener('change', set);
  }
  initPointerGlow();
}

/* ---- the glow under the pointer on the glass surfaces: one pointermove listener, one style write per frame ------------------- */
const GLASS = '.topbar, .pk-bar, .fab, .pbox';
function initPointerGlow() {
  if (typeof matchMedia === 'undefined' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let el = null, x = 0, y = 0, raf = 0;
  const paint = () => {
    raf = 0;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', Math.round(x - r.left) + 'px');
    el.style.setProperty('--my', Math.round(y - r.top) + 'px');
  };
  document.addEventListener('pointermove', e => {
    if (REDUCE()) return;
    el = e.target && e.target.closest ? e.target.closest(GLASS) : null;
    x = e.clientX; y = e.clientY;
    if (el && !raf) raf = requestAnimationFrame(paint);
  }, {passive: true});
}

/* ---- one-after-another entrances: each element gets its place in the line as --i ---------------------------------------- */
export function stagger(els, cap = 14) {
  [...els].forEach((el, i) => { if (el.style && el.style.setProperty) el.style.setProperty('--i', Math.min(i, cap)); });
}

/* Adds `cls` to each element once, when it scrolls into view (or at once when motion is off). */
export function revealOnce(els, cls = 'in', margin = '0px 0px -10% 0px', then) {
  const list = [...els];
  const done = el => { el.classList.add(cls); if (then) then(el); };
  if (!canMove()) { list.forEach(done); return null; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { done(e.target); io.unobserve(e.target); } }), {rootMargin: margin});
  list.forEach(el => io.observe(el));
  return io;
}

/* ---- the package while it scrolls: reading progress line and the compact title bar -------------------------------------- */
export function packageScroll(root) {
  if (!hasDoc || typeof window === 'undefined' || !root || !root.querySelector) return;
  const prog = root.querySelector('#readprog'), bar = root.querySelector('.pk-bar'), top = root.querySelector('.pk-top');
  const topbar = document.querySelector('.topbar');
  if (bar && top && typeof IntersectionObserver !== 'undefined') {
    const under = topbar ? Math.round(topbar.getBoundingClientRect().bottom) : 0;
    const io = new IntersectionObserver(([e]) => {
      if (!bar.isConnected) { io.disconnect(); return; }
      bar.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < under);
    }, {rootMargin: `-${under}px 0px 0px 0px`});
    io.observe(top);
  }
  if (!prog) return;
  let raf = 0;
  const paint = () => {
    raf = 0;
    if (!prog.isConnected) { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); return; }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const k = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    prog.style.transform = 'scaleX(' + k.toFixed(4) + ')';
  };
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(paint); };
  window.addEventListener('scroll', onScroll, {passive: true});
  window.addEventListener('resize', onScroll, {passive: true});
  paint();
}

/* ---- page changes: a View Transition where the browser has one (Safari 18+, Chrome 111+), otherwise a plain swap -------- */
export const canTransition = () => hasDoc && typeof document.startViewTransition === 'function' && !REDUCE();

export function transition(update) {
  if (!canTransition()) { update(); return false; }
  try { document.startViewTransition(update); return true; } catch (e) { update(); return false; }
}

/* The deal id and its outcome travel from a queue row to the package heading (and back): both ends carry the same names. */
const SHARED = [['.deal-id', 'deal-id'], ['.qstatus', 'deal-status']];
export function nameRow(go) {
  if (!hasDoc || !go) return;
  const row = document.querySelector(`tr.qrow[data-go="${CSS.escape(go)}"]`);
  SHARED.forEach(([sel]) => document.querySelectorAll(sel).forEach(el => { el.style.viewTransitionName = ''; }));
  if (row) SHARED.forEach(([sel, name]) => { const el = row.querySelector(sel); if (el) el.style.viewTransitionName = name; });
}

/* The theme switch: the new colours open as a circle from the button that was pressed. */
export function themeTransition(btn, apply) {
  if (!canTransition()) { apply(); return; }
  const r = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : {left: innerWidth, top: 0, width: 0, height: 0};
  const root = document.documentElement;
  root.style.setProperty('--vt-x', Math.round(r.left + r.width / 2) + 'px');
  root.style.setProperty('--vt-y', Math.round(r.top + r.height / 2) + 'px');
  root.classList.add('theme-vt');
  const t = document.startViewTransition(apply);
  t.finished.finally(() => root.classList.remove('theme-vt'));
}
