/* ==========================================================================
   CBT Turiday — Minimalist GSAP + ScrollTrigger Motion Controller
   ========================================================================== */
(function () {
  if (typeof window === 'undefined') return;
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) return;

  function initMinimalistMotion() {
    if (typeof window.gsap === 'undefined') return;
    const gsap = window.gsap;

    if (typeof window.ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(window.ScrollTrigger);
    }

    // Skip distracting motion when student is actively taking an exam
    const examWorkspace = document.getElementById('stateSedangUjian');
    if (examWorkspace && !examWorkspace.classList.contains('hidden')) return;

    // 1. Subtle entrance for top bars and hero panels
    const heroTargets = document.querySelectorAll('.gsap-hero, [data-gsap="hero"], .account-workspace-hero, .sr-hero, .token-entry-card');
    if (heroTargets.length) {
      gsap.from(heroTargets, {
        y: 14,
        opacity: 0,
        duration: 0.5,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity'
      });
    }

    // 2. ScrollTrigger staggered reveal for cards and tables
    if (typeof window.ScrollTrigger !== 'undefined') {
      const revealTargets = gsap.utils.toArray(
        '.gsap-reveal, .glass-card, .monitor-card, .overview-chart-card, .overview-detail-card, .panel-view, .cbt-table-wrap'
      );
      revealTargets.forEach(function (el, idx) {
        if (el.dataset.gsapBound || el.closest('.hidden') || el.offsetParent === null) return;
        el.dataset.gsapBound = '1';
        gsap.from(el, {
          y: 16,
          opacity: 0,
          duration: 0.45,
          delay: (idx % 4) * 0.04,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 92%',
            once: true
          }
        });
      });
    }
  }

  window.refreshMinimalistMotion = initMinimalistMotion;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMinimalistMotion);
  } else {
    initMinimalistMotion();
  }
})();
