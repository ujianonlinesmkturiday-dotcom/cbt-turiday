(() => {
  'use strict';

  const palette = [
    ['#e0f2fe', '#0369a1'], ['#dcfce7', '#166534'],
    ['#fef3c7', '#92400e'], ['#ede9fe', '#5b21b6'],
    ['#ffe4e6', '#9f1239'], ['#ccfbf1', '#0f766e'],
    ['#e0e7ff', '#3730a3'], ['#fce7f3', '#9d174d']
  ];

  const hash = value => {
    let result = 0;
    for (const char of String(value || '')) result = (result * 31 + char.charCodeAt(0)) >>> 0;
    return result;
  };

  const initials = value => String(value || '').trim()
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(part => part[0] || '').join('').toUpperCase() || '?';

  const plainCellText = cell => {
    if (!cell || cell.children.length || cell.dataset.cdbtDecorated) return '';
    return (cell.textContent || '').replace(/\s+/g, ' ').trim();
  };

  function statusVariant(value) {
    const status = String(value || '').trim().toLocaleLowerCase('id-ID');
    if (/^(tidak aktif|nonaktif|non-aktif|terkunci|dikunci|gagal|ditolak|dibatalkan|expired)(\b|$)/.test(status)) return 'danger';
    if (/^(sedang|proses|berlangsung|dikerjakan|diproses)(\b|$)/.test(status)) return 'progress';
    if (/^(offline|menunggu|pending|tertunda|perlu)(\b|$)/.test(status)) return 'warning';
    if (/^(selesai|lunas|berhasil|terverifikasi|terkirim)(\b|$)/.test(status)) return 'done';
    if (/^(aktif|disetujui)(\b|$)/.test(status)) return 'success';
    if (/^(belum|timeout|draft|kosong|tidak ada|belum dinilai)(\b|$)/.test(status)) return 'muted';
    return '';
  }

  function decorateName(cell) {
    const value = plainCellText(cell);
    if (!value || value === '-' || value.length > 100) return;

    const [background, color] = palette[hash(value) % palette.length];
    const wrapper = document.createElement('span');
    wrapper.className = 'cdbt-name-cell';

    const avatar = document.createElement('span');
    avatar.className = 'cdbt-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = initials(value);
    avatar.style.background = background;
    avatar.style.color = color;

    const name = document.createElement('span');
    name.className = 'cdbt-name-text';
    name.textContent = value;

    wrapper.append(avatar, name);
    cell.replaceChildren(wrapper);
    cell.dataset.cdbtDecorated = 'name';
  }

  function decorateStatus(cell) {
    const value = plainCellText(cell);
    if (!value || value === '-' || value.length > 48) return;
    const variant = statusVariant(value);
    if (!variant) return;

    const pill = document.createElement('span');
    pill.className = 'cdbt-status cdbt-status--' + variant;

    const dot = document.createElement('i');
    dot.className = 'cdbt-status-dot';
    dot.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = value;

    pill.append(dot, label);
    cell.replaceChildren(pill);
    cell.dataset.cdbtDecorated = 'status';
  }

  function decorateActions(cell) {
    cell.querySelectorAll('button').forEach(button => {
      const label = (button.textContent || '').trim().toLocaleLowerCase('id-ID');
      if (/kunci|hapus|tolak|kick|nonaktif|reset|batal|delete/.test(label)) {
        button.classList.add('cdbt-action--danger');
      } else if (/buka|aktifkan|simpan|setujui|pulihkan|unlock/.test(label)) {
        button.classList.add('cdbt-action--success');
      } else if (/edit|detail|lihat|ubah|riwayat/.test(label)) {
        button.classList.add('cdbt-action--neutral');
      }
    });
  }

  function enhanceTable(table) {
    if (!table || table.closest('.mtx,.ident,.print-area,.print-only,[data-no-table-style]') || table.classList.contains('dt')) return;

    const headerRows = table.tHead && table.tHead.rows;
    if (!headerRows || !headerRows.length) return;

    const headers = Array.from(headerRows[headerRows.length - 1].cells);
    const findColumn = pattern => headers.findIndex(cell =>
      pattern.test((cell.textContent || '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('id-ID'))
    );

    const nameColumn = findColumn(/^nama\b(?!.*(?:sekolah|mapel|pelajaran))/);
    const statusColumn = findColumn(/^status\b/);
    const actionColumn = findColumn(/^(aksi|tindakan|action)\b/);

    table.querySelectorAll('tbody tr').forEach(row => {
      const cells = Array.from(row.cells);
      if (cells.length === 1 && cells[0].colSpan > 1) return;
      if (nameColumn >= 0) decorateName(cells[nameColumn]);
      if (statusColumn >= 0) decorateStatus(cells[statusColumn]);
      if (actionColumn >= 0 && cells[actionColumn]) decorateActions(cells[actionColumn]);
    });
  }

  function collectInsertedTables(node, tables) {
    if (!node || node.nodeType !== 1) return;
    if (node.matches('table')) tables.add(node);
    node.querySelectorAll('table').forEach(table => tables.add(table));
  }

  function init() {
    const root = document.querySelector('main') || document.body;
    if (!root) return;

    root.querySelectorAll('table').forEach(enhanceTable);
    if (!window.MutationObserver) return;

    const observer = new MutationObserver(records => {
      const changedTables = new Set();
      records.forEach(record => {
        const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
        const owner = target && target.closest ? target.closest('table') : null;
        if (owner) changedTables.add(owner);
        record.addedNodes.forEach(node => collectInsertedTables(node, changedTables));
      });
      changedTables.forEach(enhanceTable);
    });

    observer.observe(root, { childList: true, characterData: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();