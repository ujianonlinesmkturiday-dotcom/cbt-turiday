(function () {
  'use strict';

  function initRotatingCodes(host) {
    if (!host || host.dataset.rotatingReady === 'true') return;
    host.dataset.rotatingReady = 'true';

    var role = host.getAttribute('data-rotating-codes');
    var list = host.querySelector('[data-rotating-list]');
    var countdown = host.querySelector('[data-rotating-countdown]');
    var refreshButton = host.querySelector('[data-rotating-refresh]');
    var expiresAt = 0;
    var refreshTimer = null;
    var tickTimer = null;
    var inFlight = false;
    var lastError = '';

    function setMessage(message, isError) {
      if (!list) return;
      var empty = document.createElement('div');
      empty.className = 'cbt-rotating-empty' + (isError ? ' cbt-rotating-error' : '');
      empty.textContent = message;
      list.replaceChildren(empty);
    }

    function addMeta(container, label, value) {
      if (value === undefined || value === null || String(value).trim() === '') return;
      var span = document.createElement('span');
      span.textContent = label + ': ' + String(value);
      container.appendChild(span);
    }

    function buildCard(item, index) {
      var card = document.createElement('article');
      card.className = 'cbt-rotating-card';
      card.style.animationDelay = Math.min(index * 35, 210) + 'ms';

      var top = document.createElement('div');
      top.className = 'cbt-rotating-card-top';
      var subject = document.createElement('strong');
      subject.className = 'cbt-rotating-subject';
      subject.textContent = item.mapel || 'Ujian';
      var status = document.createElement('span');
      status.className = 'cbt-rotating-status';
      status.textContent = 'SEDANG AKTIF';
      top.append(subject, status);

      var code = document.createElement('div');
      code.className = 'cbt-rotating-code';
      code.setAttribute('aria-label', 'Kode akses ' + String(item.kode || ''));
      var digits = String(item.kode || '').replace(/\D/g, '').padStart(6, '0').slice(-6);
      code.textContent = digits.split('').join(' ');

      var meta = document.createElement('div');
      meta.className = 'cbt-rotating-meta';
      addMeta(meta, 'Kelas', item.kelas);
      addMeta(meta, 'Jurusan', item.jurusan);
      addMeta(meta, 'Jenis', item.jenis);
      addMeta(meta, 'Mode', item.mode);

      card.append(top, code, meta);
      if (role === 'pengawas' && item.ruang) {
        var room = document.createElement('div');
        room.className = 'cbt-rotating-room';
        room.textContent = 'Ruang tugas: ' + item.ruang;
        card.appendChild(room);
      }
      return card;
    }

    function render(result) {
      if (!result || result.status !== 'success') {
        lastError = result && result.message ? result.message : 'Kode akses belum dapat dimuat.';
        setMessage(lastError, true);
        return;
      }

      expiresAt = Number(result.expiresAt) || 0;
      lastError = '';
      var codes = Array.isArray(result.kodeList) ? result.kodeList : [];
      if (!codes.length) {
        setMessage(role === 'pengawas'
          ? 'Tidak ada kode ujian aktif untuk ruang tugas Anda saat ini.'
          : 'Belum ada token ujian yang sedang berlangsung. Kode akan muncul otomatis saat jadwal dimulai.');
      } else {
        var fragment = document.createDocumentFragment();
        codes.forEach(function (item, index) {
          fragment.appendChild(buildCard(item || {}, index));
        });
        list.replaceChildren(fragment);
      }
      scheduleRefresh(codes.length > 0);
      updateCountdown();
    }

    function updateCountdown() {
      if (!countdown) return;
      var remaining = Math.max(0, expiresAt - Date.now());
      var totalSeconds = Math.ceil(remaining / 1000);
      var minutes = Math.floor(totalSeconds / 60);
      var seconds = totalSeconds % 60;
      countdown.textContent = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
      if (remaining === 0 && expiresAt && !inFlight) loadCodes();
    }

    function scheduleRefresh(hasActiveCodes) {
      if (refreshTimer) clearTimeout(refreshTimer);
      if (hasActiveCodes && expiresAt) {
        refreshTimer = setTimeout(loadCodes, Math.max(1000, expiresAt - Date.now() + 700));
      } else {
        refreshTimer = setTimeout(loadCodes, 60000);
      }
    }

    function loadCodes() {
      if (inFlight) return;
      if (!window.google || !google.script || !google.script.run) {
        setMessage('Layanan koneksi ke server belum siap. Muat ulang halaman.');
        return;
      }
      inFlight = true;
      if (refreshButton) refreshButton.disabled = true;
      google.script.run
        .withSuccessHandler(function (result) {
          inFlight = false;
          if (refreshButton) refreshButton.disabled = false;
          render(result);
        })
        .withFailureHandler(function (error) {
          inFlight = false;
          if (refreshButton) refreshButton.disabled = false;
          lastError = error && error.message ? error.message : 'Gangguan koneksi saat memuat kode.';
          setMessage(lastError, true);
          refreshTimer = setTimeout(loadCodes, 20000);
        })
        .getKodeMasukBergilir();
    }

    if (refreshButton) refreshButton.addEventListener('click', loadCodes);
    if (!tickTimer) tickTimer = setInterval(updateCountdown, 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && expiresAt && Date.now() >= expiresAt && !inFlight) loadCodes();
    });

    host.loadRotatingCodes = loadCodes;
    if (role === 'admin') window.loadKodeMasukBergilirAdmin = loadCodes;
    if (role === 'pengawas') window.loadKodeMasukBergilirPengawas = loadCodes;
    loadCodes();
  }

  function start() {
    document.querySelectorAll('[data-rotating-codes]').forEach(initRotatingCodes);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();