import Lenis from 'https://cdn.jsdelivr.net/npm/lenis@1.3.30/+esm';
import { animate } from 'https://cdn.jsdelivr.net/npm/motion@15.0.0/+esm';

(function () {
  'use strict';

  const mounted = new WeakMap();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function refresh(root) {
    const state = mounted.get(root);
    if (!state || reducedMotion.matches) return;

    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    if (!gsap || !ScrollTrigger || !state.context) return;

    const fresh = Array.from(root.querySelectorAll('[data-sr-reveal]'))
      .filter(function (element) { return element.dataset.srAnimated !== '1'; });
    if (!fresh.length) return;

    state.context.add(function () {
      fresh.forEach(function (element, index) {
        element.dataset.srAnimated = '1';
        gsap.fromTo(element,
          { autoAlpha: 0, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.52,
            delay: Math.min(index * 0.035, 0.18),
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: element,
              start: 'top 94%',
              once: true
            }
          }
        );
      });
    });

    ScrollTrigger.refresh();
  }

  function mount(root) {
    if (!root || mounted.has(root)) return;
    const state = { lenis: null, context: null, ticker: null, onOver: null, onOut: null };
    mounted.set(root, state);

    if (!reducedMotion.matches) {
      const gsap = window.gsap;
      const ScrollTrigger = window.ScrollTrigger;
      if (gsap && ScrollTrigger) {
        gsap.registerPlugin(ScrollTrigger);
        state.context = gsap.context(function () {}, root);
        state.lenis = new Lenis({
          autoRaf: false,
          smoothWheel: true,
          lerp: 0.085,
          duration: 1.05
        });
        state.lenis.on('scroll', ScrollTrigger.update);
        state.ticker = function (time) {
          if (state.lenis) state.lenis.raf(time * 1000);
        };
        gsap.ticker.add(state.ticker);
      } else {
        state.lenis = new Lenis({ autoRaf: true, smoothWheel: true, lerp: 0.085 });
      }

      state.onOver = function (event) {
        const target = event.target && event.target.closest
          ? event.target.closest('button, a, [data-sr-interactive]') : null;
        const related = event.relatedTarget && event.relatedTarget.closest
          ? event.relatedTarget.closest('button, a, [data-sr-interactive]') : null;
        if (target && root.contains(target) && related !== target) {
          animate(target, { scale: 1.02 }, { duration: 0.16, ease: 'easeOut' });
        }
      };
      state.onOut = function (event) {
        const target = event.target && event.target.closest
          ? event.target.closest('button, a, [data-sr-interactive]') : null;
        const related = event.relatedTarget && event.relatedTarget.closest
          ? event.relatedTarget.closest('button, a, [data-sr-interactive]') : null;
        if (target && root.contains(target) && related !== target) {
          animate(target, { scale: 1 }, { duration: 0.18, ease: 'easeOut' });
        }
      };
      root.addEventListener('pointerover', state.onOver);
      root.addEventListener('pointerout', state.onOut);
    }

    refresh(root);
  }

  function unmount(root) {
    if (!root) return;
    const state = mounted.get(root);
    if (!state) return;

    if (state.onOver) root.removeEventListener('pointerover', state.onOver);
    if (state.onOut) root.removeEventListener('pointerout', state.onOut);
    if (state.ticker && window.gsap) window.gsap.ticker.remove(state.ticker);
    if (state.lenis) state.lenis.destroy();
    if (state.context) state.context.revert();

    root.querySelectorAll('[data-sr-animated]').forEach(function (element) {
      delete element.dataset.srAnimated;
    });
    mounted.delete(root);
  }

  window.SRUX = { mount: mount, refresh: refresh, unmount: unmount };
})();
