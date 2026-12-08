'use client';
import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { landingMotion } from './config';

export default function LandingMotion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const root = document.querySelector<HTMLElement>('[data-landing]');
    if (!root) return;

    const media = gsap.matchMedia();
    const header = root.querySelector<HTMLElement>(':scope > header');
    const progress = root.querySelector<HTMLElement>('[data-scroll-progress]');
    const sections = Array.from(root.querySelectorAll<HTMLElement>('main > section[id]'));
    const targets = new Map(sections.map(section => [section.id, section]));
    const navLinks = Array.from(root.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]'));
    const navIds = new Set(navLinks.map(link => link.hash.slice(1)));
    const navSections = sections.filter(section => navIds.has(section.id));

    let lenis: Lenis | null = null;
    let pendingSection: string | null = null;
    let navigationFrame = 0;
    let updateFrame = 0;
    let hashFrame = 0;
    let navigationVersion = 0;

    // A single offset, shared with the CSS fallback, tracks the actual sticky header.
    const headerOffset = () => Math.ceil(header?.getBoundingClientRect().height ?? 0) + 8;
    const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const targetTop = (section: HTMLElement) =>
      Math.max(0, Math.min(maxScroll(), Math.round(window.scrollY + section.getBoundingClientRect().top - headerOffset())));

    function update() {
      const max = maxScroll();
      if (progress) progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0) + ')';
      root!.toggleAttribute('data-scrolled', window.scrollY > 40);

      // Keep the selected destination active during navigation; use scrollspy otherwise.
      const probe = headerOffset() + 18;
      let active = pendingSection;
      if (!active) {
        active = navSections.filter(section => section.getBoundingClientRect().top <= probe).at(-1)?.id ?? null;
        if (max > 0 && window.scrollY >= max - 4) active = navSections.at(-1)?.id ?? active;
      }
      navLinks.forEach(link => {
        if (link.hash === '#' + active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    function queueUpdate() {
      if (updateFrame) return;
      updateFrame = requestAnimationFrame(() => {
        updateFrame = 0;
        update();
      });
    }

    function refreshOffset() {
      root!.style.setProperty('--landing-header-offset', headerOffset() + 'px');
      queueUpdate();
    }

    function cancelNavigation() {
      navigationVersion++;
      cancelAnimationFrame(navigationFrame);
      navigationFrame = 0;
      pendingSection = null;
      queueUpdate();
    }

    function jumpTo(top: number) {
      if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
      else window.scrollTo({ top, behavior: 'instant' });
    }

    function goTo(id: string, pushHash: boolean, immediate = false) {
      const section = targets.get(id);
      if (!section) return;
      cancelNavigation();
      const version = navigationVersion;
      pendingSection = id;
      if (pushHash && window.location.hash !== '#' + id) {
        window.history.pushState(window.history.state, '', '#' + encodeURIComponent(id));
      }
      update();

      const top = targetTop(section);
      const instant = immediate || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (instant) jumpTo(top);
      else if (lenis) lenis.scrollTo(top, { duration: 0.85, force: true });
      else window.scrollTo({ top, behavior: 'smooth' });

      const started = performance.now();
      const settle = () => {
        if (version !== navigationVersion) return;
        const elapsed = performance.now() - started;
        if ((elapsed >= (instant ? 360 : 650) && Math.abs(window.scrollY - top) <= 3) || elapsed >= 1700) {
          // The header shrinks while scrolling. Recalculate once after its transition.
          const finalTop = targetTop(section);
          if (Math.abs(window.scrollY - finalTop) > 2) jumpTo(finalTop);
          pendingSection = null;
          navigationFrame = 0;
          refreshOffset();
          update();
          return;
        }
        navigationFrame = requestAnimationFrame(settle);
      };
      navigationFrame = requestAnimationFrame(settle);
    }

    function hashId(hash: string) {
      try { return decodeURIComponent(hash.slice(1)); } catch { return ''; }
    }

    // Capture ordinary in-page links before Next Link or Lenis can scroll them a second time.
    function onAnchorClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const id = hashId(link.hash);
      if (!targets.has(id)) return;
      event.preventDefault();
      goTo(id, true);
    }

    function syncHash() {
      cancelAnimationFrame(hashFrame);
      hashFrame = requestAnimationFrame(() => {
        const id = hashId(window.location.hash);
        if (targets.has(id)) goTo(id, false, true);
        else cancelNavigation();
      });
    }

    function onScrollIntent() {
      if (pendingSection) cancelNavigation();
    }

    function onScrollKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) onScrollIntent();
    }

    root.addEventListener('click', onAnchorClick, true);
    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', refreshOffset);
    window.addEventListener('hashchange', syncHash);
    window.addEventListener('popstate', syncHash);
    window.addEventListener('wheel', onScrollIntent, { passive: true });
    window.addEventListener('touchstart', onScrollIntent, { passive: true });
    window.addEventListener('keydown', onScrollKey);
    let refreshFrame = 0;
    const queueScrollRefresh = () => {
      if (refreshFrame) return;
      refreshFrame = requestAnimationFrame(() => {
        refreshFrame = 0;
        ScrollTrigger.refresh();
      });
    };
    const observer = new ResizeObserver(refreshOffset);
    if (header) observer.observe(header);
    const main = root.querySelector<HTMLElement>('main');
    const layoutObserver = new ResizeObserver(queueScrollRefresh);
    if (main) layoutObserver.observe(main);
    document.fonts?.ready.then(queueScrollRefresh).catch(() => {});
    refreshOffset();
    update();

    media.add('(prefers-reduced-motion: no-preference) and (pointer: fine)', () => {
      const instance = new Lenis({ anchors: false, smoothWheel: true });
      lenis = instance;
      const tick = (time: number) => instance.raf(time * 1000);
      const onScroll = () => { ScrollTrigger.update(); queueUpdate(); };
      instance.on('scroll', onScroll);
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        instance.destroy();
        if (lenis === instance) lenis = null;
      };
    });
    media.add('(prefers-reduced-motion: no-preference)', () => {
      root.querySelectorAll<HTMLElement>('section[id] h2').forEach(heading => {
        gsap.from(heading, { y: 22, opacity: 0, duration: landingMotion.duration, ease: landingMotion.gsapEase, clearProps: 'transform,opacity', scrollTrigger: { trigger: heading, start: 'top 96%', once: true } });
      });
      root.querySelectorAll<SVGElement>('[data-chart-ring]').forEach(ring => gsap.from(ring, {strokeDasharray: '0 100', duration: 1.2, ease: landingMotion.gsapEase, scrollTrigger: {trigger: ring, start: 'top 96%', once:true}}));
      root.querySelectorAll<HTMLElement>('[data-chart-bar]').forEach(bar => gsap.from(bar, {scaleX:0,duration:1.2,ease:landingMotion.gsapEase,scrollTrigger:{trigger:bar,start:'top 96%',once:true}}));
      root.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach(group => {
        const items = Array.from(group.children) as HTMLElement[];
        if (!items.length) return;
        gsap.from(items, {
          y: 18,
          opacity: 0,
          duration: landingMotion.duration,
          stagger: landingMotion.stagger,
          ease: landingMotion.gsapEase,
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: group, start: 'top bottom-=8px', once: true },
        });
      });
    });
    if (window.location.hash) syncHash();

    return () => {
      cancelAnimationFrame(navigationFrame);
      cancelAnimationFrame(updateFrame);
      cancelAnimationFrame(hashFrame);
      cancelAnimationFrame(refreshFrame);
      observer.disconnect();
      layoutObserver.disconnect();
      root.removeEventListener('click', onAnchorClick, true);
      window.removeEventListener('scroll', queueUpdate);
      window.removeEventListener('resize', refreshOffset);
      window.removeEventListener('hashchange', syncHash);
      window.removeEventListener('popstate', syncHash);
      window.removeEventListener('wheel', onScrollIntent);
      window.removeEventListener('touchstart', onScrollIntent);
      window.removeEventListener('keydown', onScrollKey);
      media.revert();
      root.style.removeProperty('--landing-header-offset');
    };
  }, []);
  return <div data-scroll-progress aria-hidden="true" />;
}
