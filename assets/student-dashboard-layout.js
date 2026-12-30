(function () {
  'use strict';

  const PAGE_SIZE = 4;
  let scheduleItems = [];
  let activeFilter = 'SEMUA';
  let currentPage = 1;

  const byId = function (id) { return document.getElementById(id); };
  const text = function (value, fallback) {
    const valueText = String(value == null ? '' : value).trim();
    return valueText || (fallback === undefined ? '-' : fallback);
  };

  function setText(id, value) {
    const node = byId(id);
    if (node) node.textContent = value;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SUBJECT_ICON_PATHS = {
    calculator: 'M7 3.75h10A1.75 1.75 0 0 1 18.75 5.5v13A1.75 1.75 0 0 1 17 20.25H7A1.75 1.75 0 0 1 5.25 18.5v-13A1.75 1.75 0 0 1 7 3.75Z M8 7.25h8 M8.25 11h.01 M12 11h.01 M15.75 11h.01 M8.25 15h.01 M12 15h.01 M15.75 15h.01',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M3 12h18 M12 3c2.35 2.55 3.55 5.55 3.55 9S14.35 18.45 12 21 M12 3c-2.35 2.55-3.55 5.55-3.55 9S9.65 18.45 12 21',
    book: 'M12 6.2c-2.4-1.55-5.2-1.8-8.5-1.2v13.2c3.3-.6 6.1-.35 8.5 1.2m0-13.2c2.4-1.55 5.2-1.8 8.5-1.2v13.2c-3.3-.6-6.1-.35-8.5 1.2m0-13.2v13.2',
    history: 'M3.5 9.25 12 4l8.5 5.25H3.5Zm2 0v8.1m4.3-8.1v8.1m4.4-8.1v8.1m4.3-8.1v8.1M3 19h18M2 21.5h20',
    tools: 'M14.8 6.2a4 4 0 0 0-5.3 5.3L4.2 16.8a1.7 1.7 0 0 0 2.4 2.4l5.3-5.3a4 4 0 0 0 5.3-5.3l-2.1 2.1-2.8-2.8 2.5-1.7Z',
    sports: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z M12 7l3.1 2.2-1.2 3.6h-3.8L8.9 9.2 12 7Zm0-3.5v3.5m3.1 2.2 3.2-1.2m-4.4 4.8 1.9 3m-6.8-6.6-3.3-1.2m4.5 4.8-1.9 3',
    scales: 'M12 4v16M8 20h8M6 7h12M6 7l-2.5 6h5L6 7Zm12 0-2.5 6h5L18 7Z',
    laptop: 'M5 5.25h14A1.75 1.75 0 0 1 20.75 7v9H3.25V7A1.75 1.75 0 0 1 5 5.25ZM2 19h20l-1 1.25H3L2 19Z',
    flask: 'M9 3.75h6M10 3.75v5L5 17.5a2 2 0 0 0 1.75 2.75h10.5A2 2 0 0 0 19 17.5L14 8.75v-5M7.5 15h9'
  };

  function subjectIconKey(subject) {
    const value = String(subject || '').toLowerCase();
    if (value.includes('matematika')) return 'calculator';
    if (value.includes('bahasa inggris') || value.includes('geografi')) return 'globe';
    if (value.includes('sejarah')) return 'history';
    if (value.includes('produktif') || value.includes('kejuruan') || value.includes('teknik')) return 'tools';
    if (value.includes('olahraga') || value.includes('pjok')) return 'sports';
    if (value.includes('pkn') || value.includes('pancasila')) return 'scales';
    if (value.includes('informatika') || value.includes('komputer')) return 'laptop';
    if (value.includes('fisika') || value.includes('kimia') || value.includes('biologi')) return 'flask';
    return 'book';
  }

  function makeSubjectIcon(subject) {
    const iconKey = subjectIconKey(subject);
    const wrapper = makeNode('span', 'cbt-student-subject-icon');
    wrapper.dataset.subjectIcon = iconKey;
    wrapper.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', 'cbt-student-subject-svg');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', SUBJECT_ICON_PATHS[iconKey]);
    svg.appendChild(path);
    wrapper.appendChild(svg);
    return wrapper;
  }

  function makeNode(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  }

  function updateStudentIdentity() {
    const name = text(sessionStorage.getItem('cbt_nama'), 'Siswa');
    const nis = text(sessionStorage.getItem('cbt_nis'), '-');
    const initials = name.split(/\s+/).slice(0, 2).map(function (part) {
      return part.charAt(0);
    }).join('').toUpperCase() || 'S';

    setText('studentProfileName', name);
    setText('studentProfileNis', nis);
    setText('studentProfileInitials', initials);
    setText('studentCurrentDate', new Intl.DateTimeFormat('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(new Date()));
  }

  function countsFor(items) {
    return {
      upcoming: items.filter(function (item) { return item.status === 'AKAN_DATANG'; }).length,
      live: items.filter(function (item) { return item.status === 'BERLANGSUNG'; }).length,
      done: items.filter(function (item) { return item.status === 'SELESAI'; }).length
    };
  }

  function updateSummary(items) {
    const counts = countsFor(items);
    const statusCounts = {
      SEMUA: items.length,
      AKAN_DATANG: counts.upcoming,
      BERLANGSUNG: counts.live,
      SELESAI: counts.done
    };
    setText('studentUpcomingCount', counts.upcoming);
    setText('studentLiveCount', counts.live);
    setText('studentDoneCount', counts.done);
    document.querySelectorAll('[data-student-filter]').forEach(function (button) {
      const count = statusCounts[button.dataset.studentFilter] || 0;
      const target = button.querySelector('[data-filter-count]');
      if (target) target.textContent = String(count);
    });
    document.querySelectorAll('[data-filter-select-option]').forEach(function (option) {
      const status = option.dataset.filterSelectOption;
      const count = statusCounts[status] || 0;
      const label = status === 'SEMUA' ? 'Semua jadwal' :
        status === 'AKAN_DATANG' ? 'Akan datang' :
        status === 'BERLANGSUNG' ? 'Sedang berlangsung' : 'Selesai';
      option.textContent = label + ' (' + count + ')';
    });
  }

  function focusTokenEntry() {
    const card = byId('studentAccessCard');
    const input = byId('tokenInput');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (card) card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    if (input) {
      window.setTimeout(function () {
        input.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 180);
    }
  }

  function createScheduleCard(item) {
    const card = makeNode('article', 'cbt-student-schedule-card');
    const top = makeNode('div', 'cbt-student-schedule-card-top');
    const subject = makeNode('div', 'cbt-student-subject');
    const icon = makeSubjectIcon(item.mapel);
    const copy = makeNode('div', 'cbt-student-subject-copy');
    const title = makeNode('h3', '', text(item.mapel, 'Ujian'));
    const meta = makeNode('p', '', [item.kelas, item.jurusan, item.jenis].filter(Boolean).join(' • ') || 'Mata pelajaran');
    const status = makeNode('span', 'cbt-student-status');
    copy.append(title, meta);
    subject.append(icon, copy);

    if (item.status === 'BERLANGSUNG') {
      status.classList.add('is-live');
      status.textContent = 'Berlangsung';
    } else if (item.status === 'SELESAI') {
      status.classList.add('is-done');
      status.textContent = 'Selesai';
    } else {
      status.textContent = 'Akan datang';
    }
    top.append(subject, status);

    const details = makeNode('div', 'cbt-student-card-details');
    const date = makeNode('div');
    date.append(makeNode('span', '', 'Tanggal'));
    date.append(makeNode('strong', '', item.tanggalSelesai
      ? text(item.tanggal) + ' – ' + text(item.tanggalSelesai)
      : text(item.tanggal)));
    const time = makeNode('div');
    time.append(makeNode('span', '', 'Waktu'));
    time.append(makeNode('strong', '', text(item.jamMulai, '--:--') + ' – ' + text(item.jamSelesai, '--:--')));
    details.append(date, time);

    const room = makeNode('p', 'cbt-student-card-room', 'Ruang: ' + text(item.ruang, 'Belum ditentukan'));
    const footer = makeNode('div', 'cbt-student-card-footer');
    const hint = makeNode('small');
    const action = makeNode('button', 'cbt-student-card-action');
    action.type = 'button';

    if (item.status === 'BERLANGSUNG') {
      hint.textContent = 'Kode dari pengawas diperlukan';
      action.textContent = 'Masukkan token';
      action.addEventListener('click', focusTokenEntry);
    } else if (item.status === 'SELESAI') {
      hint.textContent = 'Waktu ujian telah selesai';
      action.textContent = 'Selesai';
      action.disabled = true;
    } else {
      hint.textContent = 'Tombol aktif saat jadwal dimulai';
      action.textContent = 'Belum dimulai';
      action.disabled = true;
    }

    footer.append(hint, action);
    card.append(top, details, room, footer);
    return card;
  }

  function createPagination(totalItems, totalPages, startIndex) {
    const pagination = makeNode('nav', 'cbt-student-pagination');
    pagination.setAttribute('aria-label', 'Navigasi halaman jadwal ujian');

    const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
    pagination.append(makeNode('span', 'cbt-student-pagination-summary',
      'Menampilkan ' + (startIndex + 1) + '–' + endIndex + ' dari ' + totalItems + ' ujian'));

    const controls = makeNode('div', 'cbt-student-pagination-controls');
    const previous = makeNode('button', 'cbt-student-page-button', '← Sebelumnya');
    previous.type = 'button';
    previous.disabled = currentPage <= 1;
    previous.addEventListener('click', function () {
      if (currentPage <= 1) return;
      currentPage -= 1;
      renderSchedule();
    });

    const pageLabel = makeNode('span', 'cbt-student-page-current',
      'Halaman ' + currentPage + ' / ' + totalPages);
    pageLabel.setAttribute('aria-live', 'polite');

    const next = makeNode('button', 'cbt-student-page-button is-primary', 'Selanjutnya →');
    next.type = 'button';
    next.disabled = currentPage >= totalPages;
    next.addEventListener('click', function () {
      if (currentPage >= totalPages) return;
      currentPage += 1;
      renderSchedule();
    });

    controls.append(previous, pageLabel, next);
    pagination.append(controls);
    return pagination;
  }

  function renderSchedule() {
    const list = byId('siswaScheduleList');
    if (!list) return;

    const query = text((byId('studentScheduleSearch') || {}).value, '').toLowerCase();
    const searched = scheduleItems.filter(function (item) {
      const haystack = [item.mapel, item.kelas, item.jurusan, item.jenis].join(' ').toLowerCase();
      return !query || haystack.includes(query);
    });
    updateSummary(scheduleItems);

    const filtered = searched.filter(function (item) {
      return activeFilter === 'SEMUA' || item.status === activeFilter;
    });
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    currentPage = Math.min(Math.max(currentPage, 1), totalPages);
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    const visible = filtered.slice(startIndex, startIndex + PAGE_SIZE);

    list.replaceChildren();
    if (!filtered.length) {
      const empty = query
        ? 'Tidak ada jadwal yang cocok dengan pencarianmu.'
        : activeFilter === 'AKAN_DATANG'
          ? 'Belum ada ujian yang dijadwalkan.'
          : activeFilter === 'BERLANGSUNG'
            ? 'Tidak ada ujian yang sedang berlangsung.'
            : activeFilter === 'SELESAI'
              ? 'Belum ada ujian yang selesai.'
              : 'Belum ada jadwal ujian untuk akun ini.';
      list.append(makeNode('div', 'cbt-student-schedule-empty', empty));
      return;
    }

    const grid = makeNode('div', 'cbt-student-schedule-grid');
    visible.forEach(function (item) {
      grid.append(createScheduleCard(item));
    });
    list.append(grid);

    if (filtered.length > PAGE_SIZE) {
      list.append(createPagination(filtered.length, totalPages, startIndex));
    }
  }

  function setActiveFilter(status) {
    activeFilter = status;
    currentPage = 1;
    document.querySelectorAll('[data-student-filter]').forEach(function (button) {
      const active = button.dataset.studentFilter === status;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const mobileSelect = byId('studentScheduleStatusSelect');
    if (mobileSelect && mobileSelect.value !== status) mobileSelect.value = status;
    renderSchedule();
  }

  function showScheduleError(message) {
    const list = byId('siswaScheduleList');
    if (!list) return;
    list.setAttribute('aria-busy', 'false');
    const panel = makeNode('div', 'cbt-student-schedule-empty');
    panel.append(makeNode('p', '', text(message, 'Jadwal belum dapat dimuat.')));
    const retry = makeNode('button', 'cbt-student-retry-button', 'Coba lagi');
    retry.type = 'button';
    retry.addEventListener('click', loadSchedule);
    panel.append(retry);
    list.replaceChildren(panel);
  }

  function loadSchedule() {
    const list = byId('siswaScheduleList');
    const nis = sessionStorage.getItem('cbt_nis') || '';
    if (!list) return;

    list.setAttribute('aria-busy', 'true');
    list.replaceChildren(makeNode('div', 'cbt-student-schedule-empty', 'Memuat jadwal ujian...'));

    if (!nis) {
      scheduleItems = [];
      updateSummary([]);
      showScheduleError('Identitas siswa belum terbaca. Silakan keluar, lalu login kembali.');
      return;
    }

    if (!window.google || !google.script || !google.script.run) {
      scheduleItems = [];
      updateSummary([]);
      showScheduleError('Layanan jadwal belum tersedia. Muat ulang halaman untuk mencoba kembali.');
      return;
    }

    google.script.run
      .withSuccessHandler(function (response) {
        list.setAttribute('aria-busy', 'false');
        if (!response || response.status !== 'success' || !Array.isArray(response.jadwal)) {
          scheduleItems = [];
          updateSummary([]);
          showScheduleError(response && response.message
            ? response.message
            : 'Data jadwal belum dapat dibaca. Silakan coba lagi.');
          return;
        }
        scheduleItems = response.jadwal;
        currentPage = 1;
        renderSchedule();
      })
      .withFailureHandler(function (error) {
        scheduleItems = [];
        updateSummary([]);
        showScheduleError(error && error.message
          ? error.message
          : 'Koneksi ke server jadwal terputus. Periksa internet, lalu coba lagi.');
      })
      .getJadwalUjianSiswa(nis);
  }


  function escapeNotificationHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char];
    });
  }

  function updateNotificationBadge(count) {
    const unread = Math.max(0, Number(count) || 0);
    ['cbtNotifBadge', 'cbtSidebarNotifBadge'].forEach(function (id) {
      const badge = byId(id);
      if (!badge) return;
      badge.textContent = unread > 99 ? '99+' : String(unread);
      badge.classList.toggle('hidden', unread === 0);
      badge.classList.toggle('flex', unread > 0);
    });
  }

  function fetchStudentNotifications(callback) {
    const nis = sessionStorage.getItem('cbt_nis') || '';
    if (!nis || !window.google || !google.script || !google.script.run) {
      callback({ status: 'error', message: 'Layanan notifikasi belum tersedia.', items: [], unread: 0 });
      return;
    }
    google.script.run
      .withSuccessHandler(function (result) { callback(result || { status: 'error', items: [], unread: 0 }); })
      .withFailureHandler(function (error) {
        callback({ status: 'error', message: error && error.message ? error.message : 'Notifikasi gagal dimuat.', items: [], unread: 0 });
      })
      .getNotifikasiSaya('SISWA', nis);
  }

  function refreshStudentNotificationBadge() {
    fetchStudentNotifications(function (result) {
      if (result && result.status === 'success') updateNotificationBadge(result.unread);
    });
  }

  window.openCbtNotifications = function () {
    if (!window.Swal) return;
    Swal.fire({
      title: 'Notifikasi',
      html: '<div class="cbt-student-notification-list" style="text-align:left"><p style="color:#64748b;padding:18px 8px">Memuat notifikasi...</p></div>',
      width: 560,
      showConfirmButton: false,
      showCloseButton: true,
      didOpen: function (popup) {
        const list = popup.querySelector('.cbt-student-notification-list');
        fetchStudentNotifications(function (result) {
          if (!list) return;
          if (!result || result.status !== 'success') {
            list.textContent = result && result.message ? result.message : 'Notifikasi belum dapat dimuat.';
            return;
          }
          updateNotificationBadge(result.unread);
          if (!Array.isArray(result.items) || !result.items.length) {
            list.innerHTML = '<div style="padding:28px 12px;text-align:center;color:#64748b"><div style="font-size:28px;margin-bottom:8px">🔔</div><strong style="display:block;color:#243b5b;margin-bottom:4px">Belum ada notifikasi</strong><span style="font-size:13px">Pengumuman dan pengingat ujian akan muncul di sini.</span></div>';
            return;
          }
          list.innerHTML = result.items.map(function (item, index) {
            return '<button type="button" data-notif-index="' + index + '" style="display:block;width:100%;text-align:left;padding:13px 14px;margin:0 0 9px;border:1px solid ' + (item.dibaca ? '#e5ebf4' : '#bfd4fb') + ';border-radius:12px;background:' + (item.dibaca ? '#fff' : '#f3f7ff') + ';cursor:pointer">' +
              '<span style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong style="font-size:13px;color:#203653">' + escapeNotificationHtml(item.judul || 'Notifikasi') + '</strong>' +
              (item.dibaca ? '' : '<span style="width:7px;height:7px;flex:0 0 7px;border-radius:50%;background:#2866c7"></span>') + '</span>' +
              '<span style="display:block;margin-top:5px;font-size:12px;line-height:1.55;color:#52627a">' + escapeNotificationHtml(item.pesan || '') + '</span>' +
              '<span style="display:block;margin-top:7px;font-size:10px;color:#8492a6">' + escapeNotificationHtml(item.dibuat || '') + '</span></button>';
          }).join('');
          list.querySelectorAll('[data-notif-index]').forEach(function (button) {
            button.addEventListener('click', function () {
              const item = result.items[Number(button.dataset.notifIndex)];
              if (!item) return;
              const nis = sessionStorage.getItem('cbt_nis') || '';
              const openLink = function () {
                if (item.link && (item.link.charAt(0) === '/' || /^https:\/\//i.test(item.link))) {
                  window.location.href = item.link;
                }
              };
              if (item.dibaca) { openLink(); return; }
              google.script.run
                .withSuccessHandler(function () {
                  item.dibaca = true;
                  updateNotificationBadge(Math.max(0, (Number(result.unread) || 0) - 1));
                  if (item.link) {
                    Swal.close();
                    openLink();
                  } else {
                    window.openCbtNotifications();
                  }
                })
                .withFailureHandler(function () { Swal.showValidationMessage('Notifikasi belum dapat ditandai dibaca.'); })
                .tandaiNotifikasiDibaca(item.id, 'SISWA', nis);
            });
          });
        });
      }
    });
  };

  function initStudentDashboard() {
    if (!byId('stateBelumMulai')) return;
    updateStudentIdentity();
    refreshStudentNotificationBadge();

    document.querySelectorAll('[data-student-filter]').forEach(function (button) {
      button.addEventListener('click', function () {
        setActiveFilter(button.dataset.studentFilter || 'SEMUA');
      });
    });

    const mobileStatusSelect = byId('studentScheduleStatusSelect');
    if (mobileStatusSelect) {
      mobileStatusSelect.addEventListener('change', function () {
        setActiveFilter(mobileStatusSelect.value || 'SEMUA');
      });
    }

    const search = byId('studentScheduleSearch');
    if (search) {
      search.addEventListener('input', function () {
        currentPage = 1;
        renderSchedule();
      });
    }

    document.querySelectorAll('[data-student-nav]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        const target = byId(link.dataset.studentNav);
        if (!target) return;
        event.preventDefault();
        document.querySelectorAll('[data-student-nav]').forEach(function (item) {
          const active = item === link;
          item.classList.toggle('active', active);
          if (active) item.setAttribute('aria-current', 'page');
          else item.removeAttribute('aria-current');
        });
        target.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start'
        });
      });
    });

    loadSchedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudentDashboard, { once: true });
  } else {
    initStudentDashboard();
  }
})();