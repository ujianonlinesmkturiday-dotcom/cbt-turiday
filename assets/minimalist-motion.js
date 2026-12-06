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

    // 1. Hero / Entry Entrance
    const heroTargets = document.querySelectorAll('.gsap-hero, [data-gsap="hero"], header, .login-card, .portal-hero');
    if (heroTargets.length) {
      gsap.from(heroTargets, {
        y: 16,
        opacity: 0,
        duration: 0.55,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform,opacity'
      });
    }

    // 2. ScrollTrigger Reveal for Cards & Sections (skip if inside active exam)
    const isExamActive = Boolean(document.querySelector('#exam-workspace:not(.hidden), .exam-active'));
    if (!isExamActive && typeof window.ScrollTrigger !== 'undefined') {
      const revealTargets = gsap.utils.toArray('.gsap-reveal, .bento-card, .turiday-card, .card-minimal');
      revealTargets.forEach(function (el, idx) {
        if (el.dataset.gsapBound) return;
        el.dataset.gsapBound = '1';
        gsap.from(el, {
          y: 18,
          opacity: 0,
          duration: 0.48,
          delay: (idx % 4) * 0.05,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 90%',
            once: true
          }
        });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMinimalistMotion);
  } else {
    initMinimalistMotion();
  }
})();
