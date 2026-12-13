(function () {
  'use strict';

  var ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    monitoring: '<path d="M3 12h4l3-8 4 16 3-8h4"/><path d="M3 20h18"/>',
    notification: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    health: '<path d="M20.8 8.6c0 5.1-8.8 10.4-8.8 10.4S3.2 13.7 3.2 8.6A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4Z"/><path d="M4 12h4l2-3 3 6 2-3h5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    token: '<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/>',
    school: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M9 21v-7h6v7M3 10h18"/>',
    archive: '<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22Z"/><path d="M4 5.5V22M8 7h8M8 11h8"/>',
    correction: '<path d="M9 5H5a2 2 0 0 0-2 2v13h18V7a2 2 0 0 0-2-2h-4"/><path d="M9 3h6v4H9zM7 13l2 2 4-4m2 3h3"/>',
    score: '<path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/>',
    analysis: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/>',
    pkl: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h3m-3 3h6"/>',
    access: '<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/>'
  };

  var ADMIN_GROUPS = [
    { label: 'Overview', direct: 'overview', icon: 'overview' },
    { label: 'Pemantauan', caption: 'Pantau kondisi dan aktivitas ujian.', icon: 'monitoring', items: [
      { target: 'monitoring', title: 'Monitoring', description: 'Pantau peserta dan ruang ujian.', icon: 'monitoring' },
      { target: 'notifikasi', title: 'Notifikasi', description: 'Lihat pemberitahuan sistem.', icon: 'notification' },
      { target: 'health', title: 'Kesehatan Sistem', description: 'Periksa status layanan CBT.', icon: 'health' }
    ]},
    { label: 'Pengelolaan', caption: 'Kelola akun dan administrasi sekolah.', icon: 'users', items: [
      { target: 'akun', title: 'Akun', description: 'Kelola akun siswa dan staf.', icon: 'users' },
      { target: 'token', title: 'Token Ujian', description: 'Kelola token dan akses ujian.', icon: 'token' },
      { target: 'settings', title: 'Sekolah', description: 'Atur identitas dan pengaturan.', icon: 'school' },
      { target: 'arsip', title: 'Arsip', description: 'Buka data ujian yang tersimpan.', icon: 'archive' }
    ]}
  ];

  var TEACHER_GROUPS = [
    { label: 'Pembelajaran', caption: 'Siapkan dan tinjau materi ujian.', icon: 'book', items: [
      { target: 'buatSoal', title: 'Bank Soal', description: 'Buat dan kelola soal ujian.', icon: 'book' },
      { target: 'koreksi', title: 'Koreksi Esai', description: 'Periksa jawaban uraian siswa.', icon: 'correction' }
    ]},
    { label: 'Penilaian', caption: 'Analisis hasil belajar siswa.', icon: 'score', items: [
      { target: 'nilai', title: 'Nilai Akhir', description: 'Lihat dan kelola hasil penilaian.', icon: 'score' },
      { target: 'analisis', title: 'Analisis Butir Soal', description: 'Tinjau kualitas setiap butir.', icon: 'analysis' },
      { target: 'pkl', title: 'Penilaian PKL', description: 'Kelola penilaian kegiatan PKL.', icon: 'pkl' }
    ]},
    { label: 'Arsip', direct: 'arsip', icon: 'archive' }
  ];

  function svgIcon(name, className) {
    return '<svg class="' + (className || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.overview) + '</svg>';
  }

  function targetOf(button, role) {
    if (button.getAttribute('data-tab-target')) return button.getAttribute('data-tab-target');
    var code = button.getAttribute('onclick') || '';
    var match = role === 'invigilator' ? code.match(/switchPengawasView\(['"]([^'"]+)/) : code.match(/switchTab\(['"]([^'"]+)/);
    return match ? match[1] : '';
  }

  function isAvailable(button) {
    return !button.hidden && !button.disabled &&
      !button.classList.contains('hidden') &&
      button.getAttribute('aria-hidden') !== 'true';
  }

  function makeItem(item, original, menuEntry) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'tb-mega-link';
    button.setAttribute('aria-label', item.title);
    button.innerHTML = '<span class="tb-mega-icon">' + svgIcon(item.icon) + '</span><span class="tb-mega-copy"><strong></strong><small></small></span>';
    button.querySelector('strong').textContent = item.title;
    button.querySelector('small').textContent = item.description;
    button.addEventListener('click', function () {
      original.click();
      closeAll(menuEntry.ownerDocument);
    });
    return button;
  }

  function closeAll(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('.tb-mega-entry.is-open'), function (entry) {
      entry.classList.remove('is-open');
      var trigger = entry.querySelector('.tb-mega-trigger');
      var panel = entry.querySelector('.tb-mega-panel');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      if (panel) panel.dataset.open = 'false';
    });
  }

  function buildDashboardNav(role, source, groups) {
    if (!source || source.dataset.tbMegaEnhanced === 'true') return;
    source.dataset.tbMegaEnhanced = 'true';
    source.classList.add('tb-mega-source');

    var originals = Array.prototype.slice.call(source.querySelectorAll('button'));
    var byTarget = {};
    originals.forEach(function (button) {
      var target = targetOf(button, role);
      if (target) byTarget[target] = button;
    });

    var tabs = [];
    groups.forEach(function (group) {
      if (group.direct) {
        tabs.push({ target: group.direct, label: group.label });
      } else {
        (group.items || []).forEach(function (item) {
          tabs.push({ target: item.target, label: item.title });
        });
      }
    });
    tabs = tabs.map(function (tab) {
      return { label: tab.label, original: byTarget[tab.target] };
    }).filter(function (tab) {
      return tab.original && isAvailable(tab.original);
    });
    if (!tabs.length) return;

    var nav = document.createElement('nav');
    nav.className = 'tb-animated-tabs tb-animated-tabs-' + role;
    nav.setAttribute('aria-label', 'Navigasi utama');
    var shell = document.createElement('div');
    shell.className = 'tb-animated-tabs-shell';
    var indicator = document.createElement('div');
    indicator.className = 'tb-animated-tabs-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    var indicatorInner = document.createElement('div');
    indicatorInner.className = 'tb-animated-tabs-indicator-inner';
    indicator.appendChild(indicatorInner);
    var overlay = document.createElement('div');
    overlay.className = 'tb-animated-tabs-overlay';
    var row = document.createElement('div');
    row.className = 'tb-animated-tabs-row';

    tabs.forEach(function (tab, index) {
      var ghost = document.createElement('span');
      ghost.className = 'tb-animated-tabs-ghost';
      ghost.textContent = tab.label;
      indicatorInner.appendChild(ghost);

      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'tb-animated-tab';
      button.textContent = tab.label;
      button.setAttribute('aria-label', tab.label);
      button.addEventListener('click', function () {
        tab.original.click();
        sync();
      });
      row.appendChild(button);
      tab.button = button;
      tab.index = index;
    });

    overlay.appendChild(indicator);
    shell.append(overlay, row);
    nav.appendChild(shell);
    source.insertAdjacentElement('afterend', nav);

    function activeTab() {
      return tabs.find(function (tab) {
        return tab.original.classList.contains('active') ||
          tab.original.getAttribute('aria-selected') === 'true' ||
          tab.original.getAttribute('aria-current') === 'page';
      }) || tabs[0];
    }

    function sync() {
      var active = activeTab();
      tabs.forEach(function (tab) {
        var selected = tab === active;
        tab.button.classList.toggle('is-active', selected);
        tab.button.setAttribute('aria-current', selected ? 'page' : 'false');
        tab.button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });
      requestAnimationFrame(function () {
        var button = active.button;
        var left = button.offsetLeft;
        var right = left + button.offsetWidth;
        var width = shell.scrollWidth || shell.offsetWidth;
        if (!width) return;
        var clipLeft = Math.max(0, left);
        var clipRight = Math.min(width, right);
        indicator.style.clipPath = 'inset(0 ' +
          Math.max(0, 100 - (clipRight / width) * 100).toFixed(3) + '% 0 ' +
          (clipLeft / width * 100).toFixed(3) + '% round 999px)';
        indicatorInner.style.transform = 'translateX(' + (-left) + 'px)';
      });
    }

    tabs.forEach(function (tab) {
      if (window.MutationObserver) {
        new MutationObserver(sync).observe(tab.original, {
          attributes: true,
          attributeFilter: ['class', 'aria-selected', 'aria-current']
        });
      }
    });
    window.addEventListener('resize', sync, { passive: true });
    sync();
  }

  function buildStudentSidebar(source) {
    if (!source || source.dataset.tbStudentEnhanced === 'true') return;
    var originals = Array.prototype.slice.call(source.querySelectorAll('a[data-student-nav]'));
    var byTarget = {};
    originals.forEach(function (anchor) { byTarget[anchor.getAttribute('data-student-nav')] = anchor; });
    if (!byTarget.studentOverview || !byTarget.studentScheduleSection || !byTarget.studentAccessCard) return;

    source.dataset.tbStudentEnhanced = 'true';
    source.classList.add('tb-student-nav-source');
    var nav = document.createElement('nav');
    nav.className = 'tb-student-nav';
    nav.setAttribute('aria-label', 'Menu dashboard siswa');

    function makeStudentItem(target, label, icon, subitem) {
      var original = byTarget[target];
      var button = document.createElement('button');
      button.type = 'button';
      button.className = subitem ? 'tb-student-nav-subitem' : 'tb-student-nav-link';
      if (!subitem) button.innerHTML = '<span class="tb-student-nav-leading">' + svgIcon(icon) + '</span><span></span>';
      else button.textContent = label;
      if (!subitem) button.querySelector('span:last-child').textContent = label;
      button.addEventListener('click', function () { original.click(); });
      function sync() {
        var active = original.classList.contains('active') || original.getAttribute('aria-current') === 'page';
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-current', active ? 'page' : 'false');
        return active;
      }
      sync();
      if (window.MutationObserver) new MutationObserver(sync).observe(original, { attributes: true, attributeFilter: ['class', 'aria-current'] });
      return { button: button, sync: sync };
    }

    var overview = makeStudentItem('studentOverview', 'Ringkasan', 'overview', false);
    nav.appendChild(overview.button);

    var group = document.createElement('div');
    group.className = 'tb-student-nav-group';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tb-student-nav-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<span class="tb-student-nav-toggle-main"><span class="tb-student-nav-leading">' + svgIcon('calendar') + '</span><span>Ujian</span></span>' + svgIcon('chevron', 'tb-student-nav-chevron');
    var submenu = document.createElement('div');
    submenu.className = 'tb-student-nav-submenu';
    submenu.innerHTML = '<div class="tb-student-nav-submenu-inner"><div class="tb-student-nav-submenu-list"></div></div>';
    var submenuList = submenu.querySelector('.tb-student-nav-submenu-list');
    var schedule = makeStudentItem('studentScheduleSection', 'Jadwal Ulangan', 'calendar', true);
    var access = makeStudentItem('studentAccessCard', 'Akses Ujian', 'access', true);
    submenuList.append(schedule.button, access.button);
    group.append(toggle, submenu);
    nav.appendChild(group);

    function syncGroup() {
      var scheduleActive = schedule.sync();
      var accessActive = access.sync();
      var active = scheduleActive || accessActive;
      if (active) group.classList.add('is-open');
      toggle.setAttribute('aria-expanded', group.classList.contains('is-open') ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () {
      group.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', group.classList.contains('is-open') ? 'true' : 'false');
    });
    if (window.MutationObserver) {
      new MutationObserver(syncGroup).observe(source, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-current'] });
    }
    source.insertAdjacentElement('afterend', nav);
    syncGroup();
  }

  function start() {
    var body = document.body;
    if (body.classList.contains('admin-dashboard')) {
      buildDashboardNav('admin', body.querySelector('nav > div > div:nth-child(2)'), ADMIN_GROUPS);
    } else if (body.classList.contains('teacher-dashboard')) {
      buildDashboardNav('teacher', document.getElementById('teacherMainNav'), TEACHER_GROUPS);
    } else if (body.classList.contains('student-dashboard')) {
      buildStudentSidebar(body.querySelector('.cbt-student-sidebar-nav'));
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();