/* CBT TURIDAY — Shared UX states for every role and portal page. */
(function () {
  'use strict';
  if (window.CBTUX) return;

  const buttonSnapshots = new WeakMap();
  const skeletonSnapshots = new WeakMap();
  const activeToasts = new Map();
  let pendingApiRequests = 0;
  let manualProgressCount = 0;
  let progressDelay = null;
  let progressHide = null;

  const ICONS = {
    offline: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 8.5a15.5 15.5 0 0 1 18 0M6.5 12a10 10 0 0 1 8.2-2.2M10 15.5a4.5 4.5 0 0 1 3.1-.8M3 3l18 18" /></svg>',
    success: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.2 4.2L19 7" /></svg>',
    error: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5 21 20H3L12 3.5Z"/><path d="M12 9v4.5M12 16.5h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>',
    empty: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7.5h16v12H4zM3 4.5h18M8 11.5h8M8 15.5h5"/></svg>'
  };

  function setIcon(node, kind) {
    if (node && ICONS[kind]) node.innerHTML = ICONS[kind];
  }

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function ensureChrome() {
    if (!document.getElementById('cbt-ux-progress')) {
      const bar = create('div');
      bar.id = 'cbt-ux-progress';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', 'Sedang memuat data');
      bar.setAttribute('aria-valuetext', 'Sedang memuat data');
      document.body.appendChild(bar);
    }
    if (!document.getElementById('cbt-ux-loading-label')) {
      const label = create('div', 'cbt-ux-loading-note', 'Sedang memuat data...');
      label.id = 'cbt-ux-loading-label';
      label.setAttribute('role', 'status');
      label.setAttribute('aria-live', 'polite');
      document.body.appendChild(label);
    }
    if (!document.getElementById('cbt-ux-offline')) {
      const banner = create('div');
      banner.id = 'cbt-ux-offline';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      const icon = create('span', 'cbt-ux-offline-icon');
      setIcon(icon, 'offline');
      const copy = create('div');
      const title = create('strong', '', 'Koneksi internet terputus');
      const message = create('p', '', 'Data yang sudah tampil tetap dapat dibaca. Perubahan belum dapat disimpan sampai koneksi kembali.');
      copy.append(title, message);
      banner.append(icon, copy);
      document.body.appendChild(banner);
    }
    if (!document.getElementById('cbt-ux-toasts')) {
      const region = create('div');
      region.id = 'cbt-ux-toasts';
      region.setAttribute('aria-live', 'polite');
      region.setAttribute('aria-relevant', 'additions text');
      document.body.appendChild(region);
    }
  }

  function showOffline() {
    const banner = document.getElementById('cbt-ux-offline');
    if (banner) banner.classList.add('is-visible');
  }

  function hideOffline() {
    const banner = document.getElementById('cbt-ux-offline');
    if (banner) banner.classList.remove('is-visible');
  }

  function showProgress(message) {
    const bar = document.getElementById('cbt-ux-progress');
    const label = document.getElementById('cbt-ux-loading-label');
    if (bar) bar.classList.add('is-visible');
    if (label) {
      label.textContent = message || 'Sedang memuat data...';
      label.classList.add('is-visible');
    }
  }

  function hideProgress() {
    if (pendingApiRequests > 0 || manualProgressCount > 0) return;
    const bar = document.getElementById('cbt-ux-progress');
    const label = document.getElementById('cbt-ux-loading-label');
    if (bar) bar.classList.remove('is-visible');
    if (label) label.classList.remove('is-visible');
  }

  function beginApiRequest(url) {
    if (url.indexOf('/api/gas') === -1) return function () {};
    pendingApiRequests += 1;
    clearTimeout(progressHide);
    if (!progressDelay) {
      progressDelay = setTimeout(function () {
        progressDelay = null;
        if (pendingApiRequests > 0) showProgress('Sedang memuat data dari server...');
      }, 260);
    }
    let finished = false;
    return function () {
      if (finished) return;
      finished = true;
      pendingApiRequests = Math.max(0, pendingApiRequests - 1);
      if (pendingApiRequests === 0) {
        clearTimeout(progressDelay);
        progressDelay = null;
        progressHide = setTimeout(hideProgress, 180);
      }
    };
  }

  function toast(kind, title, message, options) {
    ensureChrome();
    const opts = options || {};
    const key = kind + ':' + title + ':' + message;
    if (activeToasts.has(key)) return activeToasts.get(key);
    const region = document.getElementById('cbt-ux-toasts');
    const item = create('div', 'cbt-ux-toast');
    item.dataset.kind = kind;
    item.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    const icon = create('span', 'cbt-ux-toast-icon');
    setIcon(icon, kind === 'success' ? 'success' : kind === 'error' ? 'error' : 'info');
    const copy = create('div', 'cbt-ux-toast-copy');
    copy.append(create('strong', '', title), create('p', '', message));
    item.append(icon, copy);
    if (typeof opts.retry === 'function') {
      const retry = create('button', '', opts.retryLabel || 'Coba lagi');
      retry.type = 'button';
      retry.addEventListener('click', function () {
        close();
        opts.retry();
      });
      item.append(retry);
    }
    region.appendChild(item);
    let timer = null;
    function close() {
      if (!item.isConnected) return;
      clearTimeout(timer);
      item.classList.add('is-leaving');
      activeToasts.delete(key);
      setTimeout(function () { item.remove(); }, 190);
    }
    activeToasts.set(key, item);
    timer = setTimeout(close, Number(opts.duration) || (kind === 'error' ? 6500 : 3500));
    item.addEventListener('mouseenter', function () { clearTimeout(timer); });
    item.addEventListener('mouseleave', function () { timer = setTimeout(close, 1800); });
    return item;
  }

  function setButtonBusy(button, label) {
    if (!button || buttonSnapshots.has(button)) return;
    buttonSnapshots.set(button, {
      html: button.innerHTML,
      disabled: button.disabled,
      ariaBusy: button.getAttribute('aria-busy')
    });
    button.disabled = true;
    button.classList.add('cbt-ux-busy');
    button.setAttribute('aria-busy', 'true');
    const spinner = create('span', 'cbt-ux-spinner');
    spinner.setAttribute('aria-hidden', 'true');
    const text = create('span', '', label || 'Sedang memproses...');
    button.replaceChildren(spinner, text);
  }

  function restoreButton(button) {
    const snapshot = buttonSnapshots.get(button);
    if (!snapshot) return;
    button.innerHTML = snapshot.html;
    button.disabled = snapshot.disabled;
    if (snapshot.ariaBusy === null) button.removeAttribute('aria-busy');
    else button.setAttribute('aria-busy', snapshot.ariaBusy);
    button.classList.remove('cbt-ux-busy');
    buttonSnapshots.delete(button);
  }

  function empty(container, options) {
    if (!container) return null;
    const opts = options || {};
    const panel = create('section', 'cbt-ux-empty');
    panel.setAttribute('role', 'status');
    const emptyIcon = create('div', 'cbt-ux-empty-icon');
    setIcon(emptyIcon, 'empty');
    panel.appendChild(emptyIcon);
    panel.appendChild(create('strong', '', opts.title || 'Belum ada data'));
    panel.appendChild(create('p', '', opts.description || 'Data akan ditampilkan di sini setelah tersedia.'));
    if (opts.actionLabel && typeof opts.onAction === 'function') {
      const action = create('button', '', opts.actionLabel);
      action.type = 'button';
      action.addEventListener('click', opts.onAction);
      panel.appendChild(action);
    }
    container.replaceChildren(panel);
    return panel;
  }

  function skeleton(container, options) {
    if (!container) return null;
    const opts = options || {};
    if (!skeletonSnapshots.has(container)) {
      skeletonSnapshots.set(container, Array.from(container.childNodes));
    }
    const rows = Math.max(1, Math.min(12, Number(opts.rows) || 4));
    const wrapper = create('div', 'cbt-ux-skeleton');
    wrapper.setAttribute('aria-label', 'Sedang memuat tampilan');
    wrapper.setAttribute('aria-busy', 'true');
    for (let i = 0; i < rows; i += 1) {
      const row = create('div', 'cbt-ux-skeleton-row');
      if (opts.avatar) row.appendChild(create('span', 'cbt-ux-skeleton-block is-avatar'));
      row.appendChild(create('span', 'cbt-ux-skeleton-block' + (i % 3 === 0 ? ' is-medium' : '')));
      row.appendChild(create('span', 'cbt-ux-skeleton-block is-short'));
      wrapper.appendChild(row);
    }
    container.replaceChildren(wrapper);
    return wrapper;
  }

  function restoreSkeleton(container) {
    if (!container || !skeletonSnapshots.has(container)) return;
    container.replaceChildren.apply(container, skeletonSnapshots.get(container));
    skeletonSnapshots.delete(container);
  }

  function setDisabledReason(element, reason) {
    if (!element) return;
    const text = String(reason || '').trim();
    if (!text) return;
    element.dataset.cbtDisabledReason = text;
    element.setAttribute('aria-description', text);
    element.title = text;
  }

  function showReasonTooltip(element) {
    const reason = element && element.dataset.cbtDisabledReason;
    if (!reason) return;
    const previous = document.querySelector('.cbt-ux-reason-tooltip');
    if (previous) previous.remove();
    const tip = create('div', 'cbt-ux-reason-tooltip', reason);
    tip.id = 'cbt-ux-reason-tooltip';
    const rect = element.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(window.innerWidth - 270, rect.left)) + 'px';
    tip.style.top = Math.min(window.innerHeight - 54, rect.bottom + 8) + 'px';
    document.body.appendChild(tip);
  }

  function hideReasonTooltip() {
    const tip = document.querySelector('.cbt-ux-reason-tooltip');
    if (tip) tip.remove();
  }

  function formBusy(form, label) {
    if (!form || form.dataset.cbtBusy === 'true') return false;
    form.dataset.cbtBusy = 'true';
    form.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(function (button) {
      if (button instanceof HTMLButtonElement) setButtonBusy(button, label || 'Sedang menyimpan...');
      else {
        buttonSnapshots.set(button, { value: button.value, disabled: button.disabled });
        button.disabled = true;
        button.value = label || 'Sedang menyimpan...';
      }
    });
    return true;
  }

  function formDone(form) {
    if (!form) return;
    form.dataset.cbtBusy = 'false';
    form.querySelectorAll('button[type="submit"],input[type="submit"]').forEach(function (button) {
      const snapshot = buttonSnapshots.get(button);
      if (!snapshot) return;
      if (button instanceof HTMLButtonElement) restoreButton(button);
      else {
        button.value = snapshot.value;
        button.disabled = snapshot.disabled;
        buttonSnapshots.delete(button);
      }
    });
  }

  window.CBTUX = Object.freeze({
    loading: function (message) {
      ensureChrome();
      manualProgressCount += 1;
      showProgress(message || 'Sedang memuat data...');
      let finished = false;
      return {
        done: function () {
          if (finished) return;
          finished = true;
          manualProgressCount = Math.max(0, manualProgressCount - 1);
          if (pendingApiRequests === 0 && manualProgressCount === 0) setTimeout(hideProgress, 180);
        }
      };
    },
    success: function (message, options) {
      return toast('success', 'Berhasil', message || 'Proses berhasil dilakukan.', options);
    },
    error: function (message, options) {
      return toast('error', 'Terjadi kesalahan', message || 'Proses belum berhasil. Periksa kembali dan coba lagi.', options);
    },
    info: function (message, options) {
      return toast('info', 'Informasi', message || '', options);
    },
    empty: empty,
    skeleton: skeleton,
    restoreSkeleton: restoreSkeleton,
    setButtonBusy: setButtonBusy,
    restoreButton: restoreButton,
    setDisabledReason: setDisabledReason,
    formBusy: formBusy,
    formDone: formDone,
    offline: function () { showOffline(); },
    online: function () { hideOffline(); }
  });

  function boot() {
    ensureChrome();
    if (!navigator.onLine) showOffline();
    document.addEventListener('click', function (event) {
      const button = event.target.closest && event.target.closest('button[data-cbt-once]');
      if (!button || button.disabled) return;
      setTimeout(function () {
        if (button.isConnected && !button.disabled) setButtonBusy(button, button.dataset.cbtLoadingLabel || 'Memproses...');
      }, 0);
    });
    document.addEventListener('click', function (event) {
      const button = event.target.closest && event.target.closest('button[data-cbt-loading]');
      if (!button || button.disabled || buttonSnapshots.has(button)) return;
      setTimeout(function () {
        if (button.isConnected && !button.disabled) setButtonBusy(button, button.dataset.cbtLoading || 'Sedang memproses...');
      }, 0);
      const timeout = Number(button.dataset.cbtLoadingTimeout) || 30000;
      setTimeout(function () { restoreButton(button); }, timeout);
    });
    document.addEventListener('submit', function (event) {
      const form = event.target;
      if (!(form instanceof HTMLFormElement) || !form.hasAttribute('data-cbt-guard')) return;
      if (!formBusy(form, form.dataset.cbtSubmitLabel || 'Sedang menyimpan...')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);
    document.addEventListener('pointerover', function (event) {
      const target = event.target.closest && event.target.closest('[data-cbt-disabled-reason]');
      if (target) showReasonTooltip(target);
    });
    document.addEventListener('pointerout', function (event) {
      if (event.target.closest && event.target.closest('[data-cbt-disabled-reason]')) hideReasonTooltip();
    });
    document.addEventListener('focusin', function (event) {
      const target = event.target.closest && event.target.closest('[data-cbt-disabled-reason]');
      if (target) showReasonTooltip(target);
    });
    document.addEventListener('focusout', hideReasonTooltip);
    window.addEventListener('offline', showOffline);
    window.addEventListener('online', function () {
      hideOffline();
      toast('success', 'Koneksi pulih', 'Koneksi internet kembali tersedia.', { duration: 2200 });
    });

    const originalFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
      const finish = beginApiRequest(rawUrl);
      return originalFetch(input, init).then(function (response) {
        finish();
        return response;
      }).catch(function (error) {
        finish();
        if (!navigator.onLine) showOffline();
        throw error;
      });
    };

    document.querySelectorAll('[data-cbt-empty]').forEach(function (container) {
      if (!container.children.length && !container.textContent.trim()) {
        empty(container, {
          title: container.dataset.cbtEmptyTitle || 'Belum ada data',
          description: container.dataset.cbtEmptyDescription || 'Data akan muncul setelah tersedia.'
        });
      }
    });
    document.querySelectorAll('[data-cbt-skeleton]').forEach(function (container) {
      skeleton(container, {
        rows: container.dataset.cbtSkeletonRows,
        avatar: container.dataset.cbtSkeletonAvatar === 'true'
      });
    });
    document.querySelectorAll('[data-cbt-disabled-reason]').forEach(function (element) {
      setDisabledReason(element, element.dataset.cbtDisabledReason);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();