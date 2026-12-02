import { useEffect } from 'react';

// Scroll reveal for the customer site. Finds blocks by selector (no per-component wiring), and fades and lifts
// each one in as it enters the screen. Only opacity and transform change, so it stays on the GPU at 60fps.
// Content is never hidden without JavaScript, and nothing animates when the visitor prefers reduced motion.
const REVEAL = [
  '.hero-copy > *', '.hero-media', '.quick-price', '.trust-grid > div',
  '.shead', '.rail > .room-card', '.fab-grid > *', '.studio-grid > *', '.steps > *', '.light-head', '.light-grid > *',
  '.stylist-copy > *', '.chat', '.how-grid > li', '.homes-grid > *', '.visit-grid > *',
  '.shop-head > *', '.cat-chips > *', '.fgrid > *', '.compare', '.fd-gallery', '.fd-info > *', '.studio-top',
  '.vh-photo', '.vform', '.quote-windows > *', '.quote-side > *', '.ft-top > *',
].join(',');
const STAGGER_MS = 70;
const MAX_STAGGER = 6;

export function useMotion(routeKey: string) {
  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) return;
    root.classList.add('reveal-ready');

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    // Elements this run watches. Kept per run, so after a page change (or React's double setup in development)
    // anything tagged earlier but not yet shown is watched again instead of staying hidden.
    const watched = new WeakSet<Element>();
    const tag = () => {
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
    // Content that arrives later (fabrics from the API, filters) gets tagged too. Batched to one pass per frame.
    let raf = 0;
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tag); });
    const main = document.querySelector('.site');
    if (main) mo.observe(main, { childList: true, subtree: true });

    return () => { io.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); };
  }, [routeKey]);

  // Navbar gets a soft shadow once the page scrolls. One passive listener, one class toggle per frame at most.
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
