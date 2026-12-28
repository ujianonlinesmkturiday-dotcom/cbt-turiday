(function () {
  'use strict';

  var CACHE_KEY = 'cbt_school_identity_cache_v1';

  function applyIdentity(data) {
    if (!data || typeof data !== 'object') return;

    var school = String(data.school_name || data.sekolah || '').trim();
    var app = String(data.app_name || '').trim();
    var logo = String(data.school_logo || '').trim();

    document.querySelectorAll('[data-school-name]').forEach(function (el) {
      if (school) el.textContent = school;
    });

    document.querySelectorAll('[data-app-name]').forEach(function (el) {
      if (app) el.textContent = app;
    });

    if (app) document.title = app;

    if (logo) {
      var favicon = document.getElementById('school-favicon');
      if (!favicon) {
        favicon = document.createElement('link');
        favicon.id = 'school-favicon';
        favicon.rel = 'icon';
        document.head.appendChild(favicon);
      }
      favicon.type = /^data:image\/png/i.test(logo) ? 'image/png' :
        (/^data:image\/webp/i.test(logo) ? 'image/webp' :
        (/^data:image\/jpe?g/i.test(logo) ? 'image/jpeg' : ''));
      favicon.href = logo;

      var touchIcon = document.getElementById('school-touch-icon');
      if (!touchIcon) {
        touchIcon = document.createElement('link');
        touchIcon.id = 'school-touch-icon';
        touchIcon.rel = 'apple-touch-icon';
        document.head.appendChild(touchIcon);
      }
      touchIcon.href = logo;
    }

    document.querySelectorAll('img[data-school-logo]').forEach(function (img) {
      if (!logo) {
        img.removeAttribute('src');
        img.style.display = 'none';
        return;
      }
      var fallbackId = img.getAttribute('data-school-logo-fallback');
      var fallback = fallbackId ? document.getElementById(fallbackId) : null;
      img.onload = function () {
        img.style.display = '';
        if (fallback) fallback.style.display = 'none';
      };
      img.onerror = function () {
        img.style.display = 'none';
        if (fallback) fallback.style.display = '';
      };
      img.src = logo;
    });
  }

  function loadIdentity() {
    // Tampilkan identitas tersimpan lebih dulu agar logo tidak menunggu server.
    try {
      var cached = localStorage.getItem(CACHE_KEY);
      if (cached) applyIdentity(JSON.parse(cached));
    } catch (error) {
      console.warn('[branding] Cache identitas tidak dapat dibaca.');
    }

    // Ambil identitas terbaru; hasilnya sekaligus memperbarui cache browser.
    fetch('/api/gas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        action: 'public_identity',
        functionName: 'getPublicIdentitasSekolah',
        args: []
      })
    })
    .then(function (response) {
      if (!response.ok) throw new Error('Gagal mengambil identitas sekolah.');
      return response.json();
    })
    .then(function (data) {
      if (!data || data.ok !== true) throw new Error((data && data.message) || 'Identitas sekolah tidak tersedia.');
      var identity = data.result || {};
      applyIdentity(identity);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(identity));
      } catch (error) {
        console.warn('[branding] Cache identitas tidak dapat disimpan.');
      }
    })
    .catch(function (error) {
      console.warn('[branding] Identitas sekolah belum dapat dimuat:', error.message);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadIdentity, { once: true });
  } else {
    loadIdentity();
  }
})();