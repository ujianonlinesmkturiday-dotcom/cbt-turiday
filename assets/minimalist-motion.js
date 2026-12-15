/* ==========================================================================
   CBT Turiday — Motion system
   Selective transitions for navigation, dashboard panels and explicit counters.
   ========================================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.__cbtMotionSystem) return;
  window.__cbtMotionSystem = true;

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const panelSelector = '.panel-view:not(.hidden), [role="tabpanel"]:not([hidden]), main > section:not(.hidden)';
  const isExamActive = () => {
    const exam = document.getElementById('stateSedangUjian');
    return exam && !exam.classList.contains('hidden');
  };

  function animateCounters(gsap) {
    const selector = '[data-count], .stat-card h3, .sr-stats strong, main .grid.grid-cols-2.lg\\:grid-cols-4 > .monitor-card h3';
    const scan = () => {
      document.querySelectorAll(selector).forEach((el) => {
        if (el.dataset.countAnimated === '1') return;
        const raw = el.hasAttribute('data-count') ? el.dataset.count : el.textContent.trim();
        const target = Number(raw);
        if (!raw || !Number.isFinite(target)) return;
        el.dataset.countAnimated = '1';
        const decimals = Math.max(0, Math.min(4, Number(el.dataset.countDecimals) || 0));
        const counter = { value: 0 };
        gsap.to(counter, {
          value: target,
          duration: 0.85,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = counter.value.toLocaleString('id-ID', {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals
            });
          }
        });
      });
    };
    scan();
    const root = document.querySelector('main') || document.body;
    const observer = new MutationObserver(() => requestAnimationFrame(scan));
    observer.observe(root, { childList: true, characterData: true, subtree: true });
  }

  function bindPanelTransitions(gsap) {
    if (document.documentElement.dataset.cbtPanelMotion === '1') return;
    document.documentElement.dataset.cbtPanelMotion = '1';
    const layoutSelector = '.stat-card, .sr-stats article, .monitor-card, .glass-card, .panel-view';

    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('.tab-btn, .invigilator-top-link, [data-tab]');
      if (!trigger || motionQuery.matches || isExamActive()) return;

      const beforePanels = Array.from(document.querySelectorAll(panelSelector));
      const beforeRects = new Map();
      document.querySelectorAll(layoutSelector).forEach((el) => {
        if (el.offsetParent === null) return;
        beforeRects.set(el, el.getBoundingClientRect());
      });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const afterPanels = Array.from(document.querySelectorAll(panelSelector));
          afterPanels.forEach((panel) => {
            if (beforePanels.includes(panel) || panel.dataset.cbtPanelAnimated === '1') return;
            panel.dataset.cbtPanelAnimated = '1';
            gsap.fromTo(panel,
              { opacity: 0, y: 8, scale: 0.996, transformOrigin: 'top center' },
              {
                opacity: 1, y: 0, scale: 1, duration: 0.32,
                ease: 'back.out(1.1)', clearProps: 'transform,opacity'
              }
            );
          });

          beforeRects.forEach((oldRect, el) => {
            if (!el.isConnected || el.offsetParent === null) return;
            const nextRect = el.getBoundingClientRect();
            const dx = oldRect.left - nextRect.left;
            const dy = oldRect.top - nextRect.top;
            const sx = nextRect.width ? oldRect.width / nextRect.width : 1;
            const sy = nextRect.height ? oldRect.height / nextRect.height : 1;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
            gsap.fromTo(el,
              { x: dx, y: dy, scaleX: sx, scaleY: sy, transformOrigin: 'top left' },
              { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.38, ease: 'back.out(1.08)', clearProps: 'transform' }
            );
          });
        });
      });
    }, true);
  }
  function initMotion() {
    if (motionQuery.matches || isExamActive() || typeof window.gsap === 'undefined') return;
    const gsap = window.gsap;
    if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

    const headers = document.querySelectorAll('body > nav, body > header.header-modern, body > header.site-header');
    headers.forEach((header) => header.classList.add('cbt-shared-header'));
    const sharedHero = document.querySelector('.account-workspace-hero, .sr-hero, .token-entry-card, .portal-intro');
    if (sharedHero) sharedHero.classList.add('cbt-shared-hero');

    const heroTargets = document.querySelectorAll(
      '.gsap-hero, [data-gsap="hero"], .account-workspace-hero, .sr-hero, .token-entry-card'
    );
    if (heroTargets.length && !document.documentElement.dataset.cbtHeroMotion) {
      document.documentElement.dataset.cbtHeroMotion = '1';
      gsap.from(heroTargets, {
        y: 12, opacity: 0, duration: 0.48, stagger: 0.06,
        ease: 'back.out(1.08)', clearProps: 'transform,opacity'
      });
    }

    if (window.ScrollTrigger) {
      const revealTargets = gsap.utils.toArray(
        '.gsap-reveal, .glass-card, .monitor-card, .overview-chart-card, .overview-detail-card, .panel-view, .cbt-table-wrap'
      );
      revealTargets.forEach((el, index) => {
        if (el.dataset.gsapBound || el.closest('.hidden') || el.offsetParent === null) return;
        el.dataset.gsapBound = '1';
        gsap.from(el, {
          y: 13, opacity: 0, duration: 0.4,
          delay: (index % 4) * 0.035,
          ease: 'power2.out', clearProps: 'transform,opacity',
          scrollTrigger: { trigger: el, start: 'top 93%', once: true }
        });
      });
    }

    animateCounters(gsap);
    bindPanelTransitions(gsap);
  }

  window.refreshMinimalistMotion = initMotion;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMotion, { once: true });
  } else {
    initMotion();
  }

})();
