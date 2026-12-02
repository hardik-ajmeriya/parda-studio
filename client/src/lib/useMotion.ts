import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

// Motion for the customer site:
// 1. Smooth wheel scrolling (Lenis): a mouse wheel moves the page in steps of ~100 px; this glides between them.
//    Touch screens keep their native scrolling. Off for visitors who prefer reduced motion.
// 2. Scroll reveal: blocks fade and rise in as they reach the screen. Only opacity and transform change.
// 3. Images decode off the main thread, so a photo coming into view doesn't stall a frame.

const REVEAL = [
  '.hero-copy > *', '.hero-media', '.quick-price',
  '.shead', '.rail', '.fab-grid', '.studio-grid', '.light-head', '.light-grid',
  '.stylist-copy', '.chat', '.how-grid', '.homes-grid', '.visit-grid',
  '.shop-head', '.fgrid > *', '.compare', '.fd-gallery', '.fd-info', '.studio-top',
  '.vh-photo', '.vform', '.quote-windows > *', '.quote-side', '.ft-top',
].join(',');
const STAGGER_MS = 60;
const MAX_STAGGER = 5;

let lenis: Lenis | null = null;
const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Scroll the page (smoothly when Lenis runs). `immediate` jumps without animation. */
export function scrollToTarget(target: number | HTMLElement, immediate = false) {
  // The gap under the sticky navbar comes from CSS scroll-padding-top, which Lenis and scrollIntoView both honour.
  if (lenis) lenis.scrollTo(target, { immediate });
  else if (typeof target === 'number') window.scrollTo({ top: target, behavior: immediate ? 'instant' : 'smooth' });
  else target.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth' });
}
/** Pause page scrolling (e.g. while the phone menu is open). */
export function lockScroll(locked: boolean) {
  if (lenis) { if (locked) lenis.stop(); else lenis.start(); }
  document.body.style.overflow = locked ? 'hidden' : '';
}

export function useMotion(routeKey: string) {
  // Smooth wheel scrolling, created once for the site.
  useEffect(() => {
    if (prefersReduced()) return;
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.11, // how quickly it catches up with the wheel: higher = snappier
      smoothWheel: true,
      syncTouch: false, // phones and tablets keep native scrolling
      anchors: true,
      // Inner scroll areas keep their own scrolling
      prevent: (node) => !!node.closest('.nav-mobile, .chat-list, dialog, .nav-panel, [data-lenis-prevent]'),
    });
    return () => { lenis?.destroy(); lenis = null; };
  }, []);

  // Scroll reveal for this page.
  useEffect(() => {
    const reduced = prefersReduced();
    const canReveal = !reduced && 'IntersectionObserver' in window;
    if (canReveal) document.documentElement.classList.add('reveal-ready');

    const io = canReveal ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io!.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }) : null;

    // Watched per run, so anything tagged earlier but not yet shown is watched again after a page change.
    const watched = new WeakSet<Element>();
    const tag = () => {
      document.querySelectorAll<HTMLImageElement>('.site img:not([decoding])').forEach((img) => { img.decoding = 'async'; });
      if (!io) return;
      const found = document.querySelectorAll<HTMLElement>(`.site main :is(${REVEAL}), .site footer :is(${REVEAL})`);
      const perParent = new Map<Element | null, number>();
      found.forEach((el) => {
        if (watched.has(el) || el.closest('dialog')) return;
        watched.add(el);
        const n = perParent.get(el.parentElement) ?? 0;
        perParent.set(el.parentElement, n + 1);
        if (el.classList.contains('in')) return;
        if (el.dataset.reveal === undefined) {
          el.dataset.reveal = '';
          el.style.setProperty('--d', `${Math.min(n, MAX_STAGGER) * STAGGER_MS}ms`);
        }
        io.observe(el);
      });
    };
    tag();
    // Content that arrives later (fabrics from the API, filters) is picked up too, at most once per frame.
    let raf = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tag); });
    const site = document.querySelector('.site');
    if (site) mo.observe(site, { childList: true, subtree: true });
    return () => { io?.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); };
  }, [routeKey]);

  // Navbar shadow once the page scrolls: one passive listener, one class toggle per frame at most.
  useEffect(() => {
    const nav = document.querySelector('.nav');
    if (!nav) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { nav.classList.toggle('scrolled', window.scrollY > 8); ticking = false; });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
}
