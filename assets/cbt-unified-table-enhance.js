/* CBT Turiday — add Monitoring-style name avatars and status pills to plain table cells. */
(() => {
  'use strict';
  const palette = [
    ['#e0f2fe','#0369a1'],['#dcfce7','#166534'],['#fef3c7','#92400e'],
    ['#ede9fe','#5b21b6'],['#ffe4e6','#9f1239'],['#ccfbf1','#0f766e'],
    ['#e0e7ff','#3730a3'],['#fce7f3','#9d174d']
  ];
  const hash = value => {
    let h=0;
    for(const ch of String(value||'')) h=(h*31+ch.charCodeAt(0))>>>0;
    return h;
  };
  const initials = value => String(value||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]||'').join('').toUpperCase() || '?';
  const plainCellText = cell => {
    if(!cell || cell.children.length || cell.dataset.cdbtDecorated) return '';
    return (cell.textContent||'').replace(/\s+/g,' ').trim();
  };
  function decorateName(cell){
    const value=plainCellText(cell);
    if(!value || value==='-' || value.length>100) return;
    const color=palette[hash(value)%palette.length];
    const wrap=document.createElement('span');wrap.className='cdbt-name-cell';
    const avatar=document.createElement('span');avatar.className='cdbt-avatar';
    avatar.setAttribute('aria-hidden','true');avatar.textContent=initials(value);
    avatar.style.background=color[0];avatar.style.color=color[1];
    const name=document.createElement('span');name.className='cdbt-name-text';name.textContent=value;
    wrap.append(avatar,name);cell.replaceChildren(wrap);cell.dataset.cdbtDecorated='name';
  }
  function statusVariant(value){
    const s=String(value||'').toLowerCase();
    if(/terkunci|dikunci|nonaktif|gagal|ditolak|dibatalkan|expired/.test(s)) return 'danger';
    if(/sedang|proses|berlangsung|dikerjakan|diproses/.test(s)) return 'progress';
    if(/offline|menunggu|pending|tertunda|perlu/.test(s)) return 'warning';
    if(/selesai|lunas|berhasil|terverifikasi|terkirim/.test(s)) return 'done';
    if(/aktif|disetujui/.test(s)) return 'success';
    if(/belum|timeout|draft|kosong|tidak ada/.test(s)) return 'muted';
    return '';
  }
  function decorateStatus(cell){
    const value=plainCellText(cell);
    if(!value || value==='-' || value.length>48) return;
    const variant=statusVariant(value);
    if(!variant) return;
    const pill=document.createElement('span');pill.className='cdbt-status cdbt-status--'+variant;
    const dot=document.createElement('i');dot.className='cdbt-status-dot';dot.setAttribute('aria-hidden','true');
    const label=document.createElement('span');label.textContent=value;
    pill.append(dot,label);cell.replaceChildren(pill);cell.dataset.cdbtDecorated='status';
  }
  function decorateActions(cell){
    if(!cell) return;
    cell.querySelectorAll('button').forEach(button=>{
      const label=(button.textContent||'').trim().toLowerCase();
      if(/kunci|hapus|tolak|kick|nonaktif|reset|batal|delete/.test(label)) button.classList.add('cdbt-action--danger');
      else if(/buka|aktifkan|simpan|setujui|pulihkan|unlock/.test(label)) button.classList.add('cdbt-action--success');
      else if(/edit|detail|lihat|ubah|riwayat/.test(label)) button.classList.add('cdbt-action--neutral');
    });
  }
  function enhanceTable(table){
    if(table.closest('.mtx,.ident,.print-area,.print-only,[data-no-table-style]') || table.classList.contains('dt')) return;
    const header=table.tHead && table.tHead.rows.length ? table.tHead.rows[table.tHead.rows.length-1] : null;
    if(!header) return;
    const heads=Array.from(header.cells);
    const findIndex=regex=>heads.findIndex(th=>regex.test((th.textContent||'').replace(/\s+/g,' ').trim().toLowerCase()));
    const nameIndex=findIndex(/^nama\b(?!.*(?:sekolah|mapel|pelajaran))/);
    const statusIndex=findIndex(/^status\b/);
    const actionIndex=findIndex(/^(aksi|tindakan|action)\b/);
    table.querySelectorAll('tbody tr').forEach(row=>{
      const cells=Array.from(row.cells);
      if(cells.length===1 && cells[0].colSpan>1) return;
      if(nameIndex>=0 && cells[nameIndex]) decorateName(cells[nameIndex]);
      if(statusIndex>=0 && cells[statusIndex]) decorateStatus(cells[statusIndex]);
      if(actionIndex>=0 && cells[actionIndex]) decorateActions(cells[actionIndex]);
    });
  }
  function refresh(){
    document.querySelectorAll('body.admin-dashboard main table,body.teacher-dashboard main table,body.invigilator-dashboard main table,body.student-dashboard main table').forEach(enhanceTable);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',refresh,{once:true});
  else refresh();
  if(window.MutationObserver){
    let queued=false;
    const observer=new MutationObserver(()=>{
      if(queued) return;
      queued=true;
      requestAnimationFrame(()=>{queued=false;refresh();});
    });
    const start=()=>{if(document.body)observer.observe(document.body,{childList:true,subtree:true});};
    if(document.body) start(); else document.addEventListener('DOMContentLoaded',start,{once:true});
  }
})();