(function () {
  'use strict';

  function start() {
    var body = document.body;
    var role = body.classList.contains('admin-dashboard') ? 'admin' :
      body.classList.contains('teacher-dashboard') ? 'teacher' :
      body.classList.contains('invigilator-dashboard') ? 'invigilator' : '';
    if (!role) return;

    var source = role === 'admin' ? body.querySelector('nav > div > div:nth-child(2)') :
      role === 'teacher' ? document.getElementById('teacherMainNav') :
      body.querySelector('.invigilator-top-menu');
    var header = role === 'teacher' ?
      body.querySelector('nav > div:first-child > div:first-child') :
      body.querySelector('nav > div > div:first-child');
    if (!source || !header) return;

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tb-nav-toggle';
    toggle.setAttribute('aria-label', 'Buka menu navigasi');
    toggle.setAttribute('aria-controls', 'tbResponsiveDrawer');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span class="sr-only">Menu</span>';
    var toggleWrap = document.createElement('div');
    toggleWrap.className = 'tb-nav-toggle-wrap';
    toggleWrap.appendChild(toggle);
    header.insertBefore(toggleWrap, header.children[1] || null);

    var backdrop = document.createElement('button');
    backdrop.type = 'button';
    backdrop.className = 'tb-nav-backdrop';
    backdrop.setAttribute('aria-label', 'Tutup menu navigasi');
    backdrop.hidden = true;

    var drawer = document.createElement('aside');
    drawer.id = 'tbResponsiveDrawer';
    drawer.className = 'tb-nav-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', 'Menu utama');
    drawer.setAttribute('aria-labelledby', 'tbNavDrawerTitle');
    drawer.setAttribute('aria-modal', 'true');
    drawer.hidden = true;
    drawer.innerHTML = '<div class="tb-nav-drawer-head"><span class="tb-nav-drawer-title" id="tbNavDrawerTitle">Menu utama</span><button type="button" class="tb-nav-drawer-close" aria-label="Tutup menu"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><nav class="tb-nav-drawer-list" aria-label="Navigasi halaman"></nav>';
    var list = drawer.querySelector('.tb-nav-drawer-list');
    var closeButton = drawer.querySelector('.tb-nav-drawer-close');
    var isOpen = false;

    function sourceButtons() {
      var selector = role === 'invigilator' ? '.invigilator-top-link' : '.tab-btn';
      return Array.prototype.slice.call(source.querySelectorAll(selector)).filter(function (button) {
        return !button.hidden && !button.classList.contains('hidden') &&
          button.getAttribute('aria-hidden') !== 'true';
      });
    }

    function rebuildLinks() {
      list.replaceChildren();
      sourceButtons().forEach(function (original) {
        var item = document.createElement('button');
        item.type = 'button';
        item.className = 'tb-nav-drawer-link' + (original.classList.contains('active') ? ' active' : '');
        item.innerHTML = original.innerHTML;
        item.setAttribute('aria-label', original.textContent.trim().replace(/\s+/g, ' '));
        item.setAttribute('aria-current', original.classList.contains('active') ? 'page' : 'false');
        item.addEventListener('click', function () {
          original.click();
          closeMenu();
        });
        list.appendChild(item);
      });
    }

    function openMenu() {
      if (isOpen) return;
      rebuildLinks();
      if (!list.children.length) return;
      isOpen = true;
      drawer.hidden = false;
      backdrop.hidden = false;
      drawer.setAttribute('aria-hidden', 'false');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Tutup menu navigasi');
      requestAnimationFrame(function () {
        drawer.dataset.open = 'true';
        backdrop.dataset.open = 'true';
        closeButton.focus();
      });
      body.classList.add('tb-nav-open');
    }

    function closeMenu(returnFocus) {
      if (!isOpen) return;
      isOpen = false;
      drawer.dataset.open = 'false';
      backdrop.dataset.open = 'false';
      drawer.setAttribute('aria-hidden', 'true');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Buka menu navigasi');
      body.classList.remove('tb-nav-open');

      function finishClose() {
        drawer.hidden = true;
        backdrop.hidden = true;
      }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finishClose();
      } else {
        drawer.addEventListener('transitionend', function (event) {
          if (event.target === drawer && event.propertyName === 'transform' && drawer.dataset.open !== 'true') finishClose();
        }, { once: true });
      }
      if (returnFocus !== false) toggle.focus();
    }

    toggle.addEventListener('click', function () {
      if (isOpen) closeMenu();
      else openMenu();
    });
    closeButton.addEventListener('click', function () { closeMenu(); });
    backdrop.addEventListener('click', function () { closeMenu(); });
    document.addEventListener('keydown', function (event) {
      if (!isOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== 'Tab') return;
      var focusable = [closeButton].concat(Array.prototype.slice.call(list.querySelectorAll('button:not(:disabled)')));
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault();
        focusable[0].focus();
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1024 && isOpen) closeMenu(false);
    });
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();