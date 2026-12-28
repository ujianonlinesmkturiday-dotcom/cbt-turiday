// =========================================================
// 🗄️ ARSIP: INISIALISASI KOLOM (JALANKAN SEKALI SAJA)
// =========================================================

// =========================================================
// KONFIGURASI DATABASE UTAMA
// Dipulihkan dari versi Code.gs sebelum pembaruan arsip ASTS/ASAS.
// =========================================================
/* Development safety: this file keeps the current spreadsheet and image-folder IDs. For an isolated test deployment, duplicate the data spreadsheet and image folder, then replace both IDs below before publishing a separate Apps Script Web App. Do not publish this file directly over the production Web App for localhost testing. */
const SPREADSHEET_ID = '1tfe84CWcH3SMKpwmVRIZmLLxB-IfGcMRCNtiL79cxrs';
const FOLDER_ID_GAMBAR = '1HYFqtsConhDdYESWfbPTrK-9HmOl-JZg';


// =========================================================
// BACKUP & PEMULIHAN DATA SPREADSHEET
// Backup menyimpan salinan penuh spreadsheet ke Google Drive.
// Restore menyalin kembali seluruh tab data ke spreadsheet aktif.
// =========================================================
function _cbtBackupFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('CBT_BACKUP_FOLDER_ID');
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); } catch (e) {}
  }
  const sourceFile = DriveApp.getFileById(SPREADSHEET_ID);
  const parents = sourceFile.getParents();
  const parent = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  const folder = parent.createFolder('CBT Turiday - Backup Data');
  props.setProperty('CBT_BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

function _buatBackupData_(jenis) {
  const folder = _cbtBackupFolder_();
  const now = new Date();
  const stamp = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
  const label = jenis === 'OTOMATIS' ? 'AUTO' : (jenis || 'MANUAL');
  const file = DriveApp.getFileById(SPREADSHEET_ID).makeCopy('CBT_BACKUP_' + label + '_' + stamp, folder);
  file.setDescription('Backup spreadsheet Ujian Online SMK Turiday. Jenis: ' + label + '. Dibuat: ' + now.toISOString());
  _rapikanBackupData_(folder, 30);
  return {
    status: 'success',
    id: file.getId(),
    nama: file.getName(),
    dibuat: Utilities.formatDate(file.getDateCreated(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss'),
    jenis: label
  };
}

function _rapikanBackupData_(folder, batas) {
  const regular = [], safety = [];
  const iterator = folder.getFiles();
  while (iterator.hasNext()) {
    const file = iterator.next(), name = file.getName();
    if (/^CBT_BACKUP_(AUTO|MANUAL)_/.test(name)) regular.push(file);
    else if (/^CBT_BACKUP_PRE_RESTORE_/.test(name)) safety.push(file);
  }
  const newestFirst = function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); };
  regular.sort(newestFirst); safety.sort(newestFirst);
  for (let i = batas; i < regular.length; i++) regular[i].setTrashed(true);
  for (let i = 5; i < safety.length; i++) safety[i].setTrashed(true);
}

function buatBackupDataManual() {
  try { return _buatBackupData_('MANUAL'); }
  catch (e) { return { status: 'error', message: 'Backup gagal: ' + e.message }; }
}

function backupOtomatisTerjadwal() {
  try { return _buatBackupData_('OTOMATIS'); }
  catch (e) { console.error('Backup otomatis gagal:', e); return { status: 'error', message: e.message }; }
}

function aktifkanBackupOtomatis() {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    const exists = triggers.some(function(t) { return t.getHandlerFunction() === 'backupOtomatisTerjadwal'; });
    if (!exists) {
      ScriptApp.newTrigger('backupOtomatisTerjadwal')
        .timeBased().everyDays(1).atHour(2)
        .inTimezone(Session.getScriptTimeZone()).create();
    }
    return { status: 'success', message: exists ? 'Backup otomatis harian sudah aktif.' : 'Backup otomatis harian diaktifkan pukul 02.00 waktu proyek Apps Script.' };
  } catch (e) { return { status: 'error', message: 'Gagal mengaktifkan backup otomatis: ' + e.message }; }
}

function getStatusBackupOtomatis() {
  try {
    const active = ScriptApp.getProjectTriggers().some(function(t) {
      return t.getHandlerFunction() === 'backupOtomatisTerjadwal';
    });
    return {
      status: 'success',
      aktif: active,
      jadwal: 'Setiap hari sekitar pukul 02.00 (' + Session.getScriptTimeZone() + ')'
    };
  } catch (e) {
    return { status: 'error', message: 'Gagal membaca status backup: ' + e.message };
  }
}

function nonaktifkanBackupOtomatis() {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    let removed = 0;
    triggers.forEach(function(t) {
      if (t.getHandlerFunction() === 'backupOtomatisTerjadwal') {
        ScriptApp.deleteTrigger(t);
        removed++;
      }
    });
    return {
      status: 'success',
      message: removed
        ? 'Backup otomatis harian berhasil dinonaktifkan. Backup manual dan data backup lama tetap aman.'
        : 'Backup otomatis harian memang sudah nonaktif.'
    };
  } catch (e) {
    return { status: 'error', message: 'Gagal menonaktifkan backup otomatis: ' + e.message };
  }
}

function getDaftarBackupData() {
  try {
    const folder = _cbtBackupFolder_();
    const files = [];
    const iterator = folder.getFiles();
    while (iterator.hasNext()) {
      const file = iterator.next();
      if (!/^CBT_BACKUP_(AUTO|MANUAL|PRE_RESTORE)_/.test(file.getName())) continue;
      files.push({
        id: file.getId(),
        nama: file.getName(),
        dibuat: Utilities.formatDate(file.getDateCreated(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss'),
        jenis: file.getName().indexOf('_AUTO_') !== -1 ? 'Otomatis' : (file.getName().indexOf('_PRE_RESTORE_') !== -1 ? 'Pengaman Restore' : 'Manual')
      });
    }
    files.sort(function(a, b) {
      const pa = a.nama.match(/_(\d{8}-\d{6})$/), pb = b.nama.match(/_(\d{8}-\d{6})$/);
      return pa && pb ? pb[1].localeCompare(pa[1]) : b.nama.localeCompare(a.nama);
    });
    return { status: 'success', backups: files.slice(0, 30), folderName: folder.getName() };
  } catch (e) { return { status: 'error', message: 'Gagal membaca daftar backup: ' + e.message, backups: [] }; }
}

function pulihkanBackupData(backupId) {
  const lock = LockService.getScriptLock();
  try {
    if (!backupId) return { status: 'error', message: 'Pilih file backup terlebih dahulu.' };
    lock.waitLock(30000);
    const folder = _cbtBackupFolder_();
    const file = DriveApp.getFileById(String(backupId));
    const parents = file.getParents();
    let ownedBackup = false;
    while (parents.hasNext()) if (parents.next().getId() === folder.getId()) ownedBackup = true;
    if (!ownedBackup || !/^CBT_BACKUP_(AUTO|MANUAL|PRE_RESTORE)_/.test(file.getName())) {
      return { status: 'error', message: 'File bukan backup resmi sistem ini.' };
    }

    // Buat titik pengaman sebelum data aktif ditimpa.
    const safetyBackup = _buatBackupData_('PRE_RESTORE');
    const source = SpreadsheetApp.openById(file.getId());
    const target = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sourceSheets = source.getSheets();
    if (!sourceSheets.length) throw new Error('Backup tidak memiliki sheet.');

    const sourceNames = {};
    sourceSheets.forEach(function(src) {
      const name = src.getName();
      sourceNames[name] = true;
      let dst = target.getSheetByName(name);
      if (!dst) dst = target.insertSheet(name);
      dst.getMergedRanges().forEach(function(range) { try { range.breakApart(); } catch (e) {} });
      dst.clear();
      const rows = Math.max(1, src.getLastRow());
      const cols = Math.max(1, src.getLastColumn());
      if (dst.getMaxRows() < rows) dst.insertRowsAfter(dst.getMaxRows(), rows - dst.getMaxRows());
      if (dst.getMaxColumns() < cols) dst.insertColumnsAfter(dst.getMaxColumns(), cols - dst.getMaxColumns());
      src.getRange(1, 1, rows, cols).copyTo(dst.getRange(1, 1, rows, cols), { contentsOnly: false });
      dst.setFrozenRows(src.getFrozenRows());
      dst.setFrozenColumns(src.getFrozenColumns());
      dst.setHiddenGridlines(src.hasHiddenGridlines());
      try { dst.setTabColor(src.getTabColor()); } catch (e) {}
    });

    // Hapus tab tambahan yang tidak ada di snapshot terpilih.
    target.getSheets().forEach(function(sheet) {
      if (!sourceNames[sheet.getName()] && target.getSheets().length > 1) target.deleteSheet(sheet);
    });
    SpreadsheetApp.flush();
    return {
      status: 'success',
      message: 'Data berhasil dipulihkan dari ' + file.getName() + '.',
      safetyBackup: safetyBackup.nama,
      jumlahSheet: sourceSheets.length
    };
  } catch (e) {
    console.error('Restore backup gagal:', e);
    return { status: 'error', message: 'Pemulihan gagal: ' + e.message + '. Backup pengaman sebelum restore tetap disimpan jika sudah berhasil dibuat.' };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}


function _sheetNotifikasiSistem_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName('Notifikasi_Sistem');
  if (!sh) { sh = ss.insertSheet('Notifikasi_Sistem'); sh.appendRow(['ID','Dibuat_Pada','Target_Role','Target_User','Kategori','Prioritas','Judul','Pesan','Link','Dibuat_Oleh']); }
  return sh;
}
function _sheetNotifikasiDibaca_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName('Notifikasi_Dibaca');
  if (!sh) { sh = ss.insertSheet('Notifikasi_Dibaca'); sh.appendRow(['Notifikasi_ID','Role','Username','Dibaca_Pada']); }
  return sh;
}
function _buatNotifikasiSistem_(targetRole,targetUser,kategori,prioritas,judul,pesan,link,pembuat) {
  const sh=_sheetNotifikasiSistem_(), id='NTF-'+Utilities.getUuid().replace(/-/g,'').slice(0,16).toUpperCase();
  sh.appendRow([id,new Date(),String(targetRole||'SEMUA').toUpperCase(),String(targetUser||'').trim(),String(kategori||'INFO').toUpperCase(),String(prioritas||'NORMAL').toUpperCase(),String(judul||'').trim().slice(0,120),String(pesan||'').trim().slice(0,1500),String(link||'').trim().slice(0,300),String(pembuat||'Sistem').trim().slice(0,100)]);
  return id;
}
function buatNotifikasiAdmin(targetRole,judul,pesan,prioritas,kategori,link) {
  try {
    const role=String(targetRole||'SEMUA').trim().toUpperCase(), title=String(judul||'').trim(), body=String(pesan||'').trim(), url=String(link||'').trim();
    if(!['SEMUA','ADMIN','GURU','PENGAWAS','SISWA'].includes(role)) return {status:'error',message:'Target penerima tidak valid.'};
    if(!title||!body) return {status:'error',message:'Judul dan pesan wajib diisi.'};
    if(url&&!url.startsWith('/')&&!/^https:\/\//i.test(url)) return {status:'error',message:'Tautan harus berupa path internal atau HTTPS.'};
    const id=_buatNotifikasiSistem_(role,'',kategori||'PENGUMUMAN',prioritas||'NORMAL',title,body,url,'Admin');
    return {status:'success',id:id,message:'Notifikasi berhasil dikirim.'};
  } catch(e) { return {status:'error',message:e.message}; }
}
function getNotifikasiAdmin(limit) {
  try {
    const sh=_sheetNotifikasiSistem_(),last=sh.getLastRow(); if(last<2)return {status:'success',items:[]};
    const count=Math.max(1,Math.min(200,Number(limit)||100)),start=Math.max(2,last-count+1),rows=sh.getRange(start,1,last-start+1,10).getValues();
    return {status:'success',items:rows.reverse().map(function(r){return {id:String(r[0]||''),dibuat:r[1] instanceof Date?Utilities.formatDate(r[1],Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm:ss'):String(r[1]||''),targetRole:String(r[2]||''),targetUser:String(r[3]||''),kategori:String(r[4]||''),prioritas:String(r[5]||''),judul:String(r[6]||''),pesan:String(r[7]||''),link:String(r[8]||''),pembuat:String(r[9]||'')};})};
  } catch(e) { return {status:'error',message:e.message,items:[]}; }
}
function getNotifikasiSaya(role,username) {
  try {
    const myRole=String(role||'').trim().toUpperCase(),myUser=String(username||'').trim();
    if(!['ADMIN','GURU','PENGAWAS','SISWA'].includes(myRole)||!myUser)return {status:'error',message:'Identitas penerima tidak valid.',items:[]};
    const sh=_sheetNotifikasiSistem_(),readSh=_sheetNotifikasiDibaca_(),last=sh.getLastRow();
    if(last<2)return {status:'success',items:[],unread:0};
    const rows=sh.getRange(2,1,last-1,10).getValues(),readMap={};
    if(readSh.getLastRow()>1)readSh.getRange(2,1,readSh.getLastRow()-1,3).getDisplayValues().forEach(function(r){if(String(r[1]||'').toUpperCase()===myRole&&String(r[2]||'')===myUser)readMap[String(r[0]||'')]=true;});
    const items=[];
    for(let i=rows.length-1;i>=0&&items.length<50;i--){
      const r=rows[i],tr=String(r[2]||'').toUpperCase(),tu=String(r[3]||'');
      if(tr!=='SEMUA'&&tr!==myRole)continue;if(tu&&tu!==myUser)continue;
      const id=String(r[0]||'');items.push({id:id,dibuat:r[1] instanceof Date?Utilities.formatDate(r[1],Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm:ss'):String(r[1]||''),kategori:String(r[4]||''),prioritas:String(r[5]||''),judul:String(r[6]||''),pesan:String(r[7]||''),link:String(r[8]||''),dibaca:!!readMap[id]});
    }
    return {status:'success',items:items,unread:items.filter(function(x){return !x.dibaca;}).length};
  } catch(e) { return {status:'error',message:e.message,items:[],unread:0}; }
}
function tandaiNotifikasiDibaca(id,role,username) {
  try {
    const key=String(id||'').trim(),myRole=String(role||'').trim().toUpperCase(),myUser=String(username||'').trim();
    if(!key||!myUser||!['ADMIN','GURU','PENGAWAS','SISWA'].includes(myRole))return {status:'error',message:'Identitas notifikasi tidak valid.'};
    const source=_sheetNotifikasiSistem_(),sourceRows=source.getLastRow()>1?source.getRange(2,1,source.getLastRow()-1,4).getDisplayValues():[];
    let recipientAllowed=false;
    for(let i=0;i<sourceRows.length;i++){
      if(sourceRows[i][0]!==key)continue;
      const targetRole=String(sourceRows[i][2]||'').toUpperCase(),targetUser=String(sourceRows[i][3]||'');
      recipientAllowed=(targetRole==='SEMUA'||targetRole===myRole)&&(!targetUser||targetUser===myUser);
      break;
    }
    if(!recipientAllowed)return {status:'error',message:'Notifikasi tidak ditujukan untuk akun ini.'};
    const sh=_sheetNotifikasiDibaca_(),rows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,3).getDisplayValues():[];
    for(let i=0;i<rows.length;i++)if(rows[i][0]===key&&rows[i][1].toUpperCase()===myRole&&rows[i][2]===myUser)return {status:'success'};
    sh.appendRow([key,myRole,myUser,new Date()]);return {status:'success'};
  } catch(e) { return {status:'error',message:e.message}; }
}
function getInsidenAdmin(limit) {
  try {
    const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Log_Pelanggaran');
    if(!sh||sh.getLastRow()<2)return {status:'success',items:[]};
    if(sh.getLastColumn()<9)sh.getRange(1,7,1,3).setValues([['Status_Penanganan','Ditangani_Oleh','Ditangani_Pada']]);
    const last=sh.getLastRow(),count=Math.max(1,Math.min(200,Number(limit)||100)),start=Math.max(2,last-count+1),rows=sh.getRange(start,1,last-start+1,9).getValues();
    return {status:'success',items:rows.reverse().map(function(r,idx){return {row:last-idx,waktu:r[0] instanceof Date?Utilities.formatDate(r[0],Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm:ss'):String(r[0]||''),nis:String(r[1]||''),nama:String(r[2]||''),mapel:String(r[3]||''),alasan:String(r[4]||''),sumber:String(r[5]||''),status:String(r[6]||'BARU'),ditanganiOleh:String(r[7]||'')};})};
  } catch(e) { return {status:'error',message:e.message,items:[]}; }
}
function tandaiInsidenDitangani(rowNumber) {
  try {
    const row=Number(rowNumber),sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Log_Pelanggaran');
    if(!sh||!Number.isInteger(row)||row<2||row>sh.getLastRow())return {status:'error',message:'Data insiden tidak ditemukan.'};
    if(sh.getLastColumn()<9)sh.getRange(1,7,1,3).setValues([['Status_Penanganan','Ditangani_Oleh','Ditangani_Pada']]);
    sh.getRange(row,7,1,3).setValues([['DITANGANI','Admin',new Date()]]);return {status:'success',message:'Insiden ditandai sudah ditangani.'};
  } catch(e) { return {status:'error',message:e.message}; }
}


function getStatusKesehatanServer() {
  const started=Date.now();
  const checks=[];
  try {
    const ss=SpreadsheetApp.openById(SPREADSHEET_ID);
    const required=['Akun_Siswa','Soal','Jawaban','Token','Penggunaan_Token'];
    required.forEach(function(name){
      const sh=ss.getSheetByName(name);
      checks.push({name:name,status:sh?'OK':'MISSING',rows:sh?Math.max(0,sh.getLastRow()-1):0});
    });
    const optional=['Draft_Jawaban','Log_Pelanggaran','Jadwal_Ujian','Notifikasi_Sistem'];
    optional.forEach(function(name){
      const sh=ss.getSheetByName(name);
      checks.push({name:name,status:sh?'OK':'BELUM ADA',rows:sh?Math.max(0,sh.getLastRow()-1):0,optional:true});
    });
    let drive='OK';
    try { DriveApp.getFolderById(FOLDER_ID_GAMBAR).getName(); } catch(e) { drive='ERROR'; }
    const missing=checks.filter(function(x){return !x.optional&&x.status!=='OK';});
    const status=missing.length||drive!=='OK'?'WARNING':'HEALTHY';
    return {status:'success',health:status,latencyMs:Date.now()-started,checkedAt:Utilities.formatDate(new Date(),Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm:ss'),spreadsheet:ss.getName(),checks:checks,drive:drive,message:status==='HEALTHY'?'Layanan spreadsheet dan folder media dapat diakses.':'Ada komponen yang perlu diperiksa.'};
  } catch(e) {
    return {status:'error',health:'ERROR',latencyMs:Date.now()-started,checkedAt:new Date().toISOString(),message:e.message,checks:checks};
  }
}


function _sheetLogNotifikasiJadwal_() {
  const ss=SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh=ss.getSheetByName('Notifikasi_Jadwal_Log');
  if(!sh){sh=ss.insertSheet('Notifikasi_Jadwal_Log');sh.appendRow(['Token','NIS','Jenis_Pengingat','Waktu_Dikirim','Waktu_Mulai']);}
  return sh;
}
function notifikasiJadwalTerjadwal() {
  try {
    const ss=SpreadsheetApp.openById(SPREADSHEET_ID),shToken=ss.getSheetByName('Token'),shSiswa=ss.getSheetByName('Akun_Siswa');
    if(!shToken||!shSiswa)return {status:'error',message:'Sheet Token atau Akun_Siswa tidak ditemukan.'};
    const tokens=shToken.getDataRange().getValues(),students=shSiswa.getDataRange().getValues(),log=_sheetLogNotifikasiJadwal_();
    const sentRows=log.getLastRow()>1?log.getRange(2,1,log.getLastRow()-1,3).getDisplayValues():[],sent={};
    sentRows.forEach(function(r){sent[String(r[0])+'|'+String(r[1])+'|'+String(r[2])]=true;});
    const now=new Date();let total=0;
    for(let i=1;i<tokens.length;i++){
      const t=tokens[i],token=String(t[0]||'').trim(),status=String(t[4]||'').trim().toUpperCase();
      if(!token||status!=='AKTIF'||!t[5])continue; // pengingat juga berlaku untuk awal jendela token rentang
      const date=t[5] instanceof Date?new Date(t[5]):new Date(t[5]);
      let startText=t[6] instanceof Date?Utilities.formatDate(t[6],Session.getScriptTimeZone(),'HH:mm'):String(t[6]||'').trim();
      const hm=startText.split(':');if(isNaN(date.getTime())||hm.length<2)continue;
      const start=new Date(date);start.setHours(Number(hm[0]),Number(hm[1]),0,0);
      const diff=start.getTime()-now.getTime();
      const reminderType=diff>15*60000&&diff<=45*60000?'30_MENIT':(diff<=0&&diff>=-15*60000?'DIMULAI':'');
      if(!reminderType)continue;
      const kelasToken=String(t[2]||'').trim().toUpperCase(),jurToken=String(t[3]||'SEMUA').trim().toUpperCase();
      for(let j=1;j<students.length;j++){
        const siswa=students[j],nis=String(siswa[0]||'').trim(),access=String(siswa[3]||'AKTIF').trim().toUpperCase(),kelasSiswa=String(siswa[4]||'').trim().toUpperCase();
        if(!nis||access==='NON AKTIF')continue;
        const parts=kelasSiswa.split(/\s+/),kelasSiswaUtama=parts[0]||'';
        if(kelasToken&&kelasSiswaUtama!==kelasToken)continue;
        const jurSiswa=parts.slice(1).join(' ');
        if(jurToken&&jurToken!=='SEMUA'&&jurSiswa!==jurToken&&!jurSiswa.includes(jurToken))continue;
        const key=token+'|'+nis+'|'+reminderType;if(sent[key])continue;
        const mapel=String(t[1]||'ujian').trim(),jam=Utilities.formatDate(start,Session.getScriptTimeZone(),'HH:mm'),tgl=Utilities.formatDate(start,Session.getScriptTimeZone(),'dd/MM/yyyy');
        const title=reminderType==='30_MENIT'?'Ujian dimulai 30 menit lagi':'Jadwal ujian sudah dimulai';
        const message='Ujian '+mapel+' dijadwalkan '+tgl+' pukul '+jam+'. Siapkan perangkat dan masuk ke portal ujian sesuai jadwal.';
        _buatNotifikasiSistem_('SISWA',nis,'JADWAL','TINGGI',title,message,'/login.html?role=siswa','Sistem Jadwal');
        log.appendRow([token,nis,reminderType,new Date(),start]);sent[key]=true;total++;
      }
    }
    return {status:'success',terkirim:total,checkedAt:Utilities.formatDate(now,Session.getScriptTimeZone(),'dd/MM/yyyy HH:mm:ss')};
  } catch(e) { console.error('Notifikasi jadwal gagal:',e);return {status:'error',message:e.message}; }
}
function aktifkanNotifikasiJadwal() {
  try {
    const exists=ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='notifikasiJadwalTerjadwal';});
    if(!exists)ScriptApp.newTrigger('notifikasiJadwalTerjadwal').timeBased().everyMinutes(15).create();
    return {status:'success',message:exists?'Pengingat jadwal sudah aktif.':'Pengingat jadwal otomatis aktif dan berjalan setiap 15 menit.'};
  } catch(e) { return {status:'error',message:e.message}; }
}
function getStatusNotifikasiJadwal() {
  try {
    const active=ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='notifikasiJadwalTerjadwal';});
    const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Notifikasi_Jadwal_Log');
    return {status:'success',active:active,totalSent:sh&&sh.getLastRow()>1?sh.getLastRow()-1:0};
  } catch(e) { return {status:'error',message:e.message,active:false,totalSent:0}; }
}

// =========================================================
// JENIS UJIAN: NORMALISASI, IDENTITAS JAWABAN, DAN AUDIT ARSIP
// =========================================================
function _cbtNormalisasiJenisUjianArsip_(value) {
  const v = String(value || '').trim().toUpperCase();
  if (v === 'PSTS' || v === 'STS') return 'ASTS';
  if (v === 'PSAT') return 'ASAS';
  return v || 'UMUM';
}

function _cbtBuildIndexSoalUjian_(sheetSoal) {
  const index = { byId: Object.create(null), ambiguousIds: Object.create(null), byMapelYear: Object.create(null), byMapel: Object.create(null), rows: [] };
  if (!sheetSoal || sheetSoal.getLastRow() < 2) return index;
  const rows = sheetSoal.getRange(2, 1, sheetSoal.getLastRow() - 1, Math.max(23, sheetSoal.getLastColumn())).getValues();
  rows.forEach(function(r) {
    const id = String(r[0] || '').trim();
    if (!id) return;
    const meta = {
      id: id, tipe: String(r[2] || '').toLowerCase().trim(),
      mapel: String(r[10] || '').trim(), kelas: String(r[11] || '').trim(),
      jurusan: String(r[12] || '').trim(), jenis: _cbtNormalisasiJenisUjianArsip_(r[19]),
      tahunAjaran: String(r[21] || '').trim(), status: String(r[22] || '').trim().toUpperCase()
    };
    if (index.byId[id]) {
      const old = index.byId[id];
      if (old.mapel !== meta.mapel || old.jenis !== meta.jenis || old.tahunAjaran !== meta.tahunAjaran || old.kelas !== meta.kelas) {
        index.ambiguousIds[id] = true;
        delete index.byId[id];
      }
    } else if (!index.ambiguousIds[id]) {
      index.byId[id] = meta;
    }
    index.rows.push(meta);
    const key = meta.mapel + '|' + meta.tahunAjaran;
    if (!index.byMapelYear[key]) index.byMapelYear[key] = Object.create(null);
    index.byMapelYear[key][meta.jenis] = true;
    if (!index.byMapel[meta.mapel]) index.byMapel[meta.mapel] = Object.create(null);
    index.byMapel[meta.mapel][meta.jenis] = true;
  });
  return index;
}

function _cbtBuildIndexTokenUjian_(sheetToken) {
  const index = Object.create(null);
  if (!sheetToken || sheetToken.getLastRow() < 2) return index;
  const rows = sheetToken.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const token = String(rows[i][0] || '').trim().toUpperCase();
    if (!token) continue;
    index[token] = { mapel: String(rows[i][1] || '').trim(), kelas: String(rows[i][2] || '').trim(), jurusan: String(rows[i][3] || '').trim(), jenis: _cbtNormalisasiJenisUjianArsip_(rows[i][8]) };
  }
  return index;
}

function _cbtCariKolomTokenJawaban_(sheetJawaban) {
  if (!sheetJawaban || sheetJawaban.getLastRow() < 1) return 0;
  const headers = sheetJawaban.getRange(1, 1, 1, Math.max(1, sheetJawaban.getLastColumn())).getDisplayValues()[0];
  for (let i = 0; i < headers.length; i++) if (String(headers[i] || '').trim().toLowerCase() === 'token_ujian') return i + 1;
  return 0;
}

function _cbtResolveKonteksJawabanUjian_(row, tokenColumn, tokenIndex, questionIndex) {
  const mapel = String(row[4] || '').trim();
  let tahunAjaran = String(row[7] || '').trim();
  const token = tokenColumn > 0 ? String(row[tokenColumn - 1] || '').trim().toUpperCase() : '';
  const tokenMeta = token ? tokenIndex[token] : null;
  const tokenJenis = tokenMeta ? _cbtNormalisasiJenisUjianArsip_(tokenMeta.jenis) : '';
  let answerObject = {};
  try {
    const parsed = typeof row[2] === 'string' ? JSON.parse(row[2] || '{}') : row[2];
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) answerObject = parsed;
  } catch (e) {}
  const types = Object.create(null), years = Object.create(null);
  Object.keys(answerObject).forEach(function(key) {
    if (/_filename$/.test(key)) return;
    const rawId = key.replace(/_file$/, '');
    const id = rawId.indexOf('soal_') === 0 ? rawId.slice(5) : rawId;
    const meta = questionIndex && questionIndex.byId ? questionIndex.byId[id] : null;
    if (!meta || (mapel && meta.mapel !== mapel)) return;
    if (tahunAjaran && meta.tahunAjaran && meta.tahunAjaran !== tahunAjaran) return;
    types[meta.jenis] = true;
    if (meta.tahunAjaran) years[meta.tahunAjaran] = true;
  });
  const typeList = Object.keys(types);
  const yearList = Object.keys(years);
  if (!tahunAjaran && yearList.length === 1) tahunAjaran = yearList[0];
  if (tokenJenis && tokenJenis !== 'SEMUA') {
    if (typeList.length > 1 || (typeList.length === 1 && typeList[0] !== tokenJenis)) {
      return { mapel: mapel, tahunAjaran: tahunAjaran, jenis: '', token: token, conflict: true, source: 'TOKEN_KONFLIK_SOAL' };
    }
    return { mapel: mapel || (tokenMeta ? tokenMeta.mapel : ''), tahunAjaran: tahunAjaran, jenis: tokenJenis, token: token, conflict: false, source: 'TOKEN' };
  }
  if (typeList.length === 1) return { mapel: mapel, tahunAjaran: tahunAjaran, jenis: typeList[0], token: token, conflict: false, source: 'ID_SOAL' };
  if (typeList.length > 1) return { mapel: mapel, tahunAjaran: tahunAjaran, jenis: '', token: token, conflict: true, source: 'MULTI_JENIS_ID_SOAL' };
  const candidates = questionIndex && questionIndex.byMapelYear
    ? (tahunAjaran ? questionIndex.byMapelYear[mapel + '|' + tahunAjaran] : questionIndex.byMapel[mapel])
    : null;
  const candidateTypes = candidates ? Object.keys(candidates) : [];
  if (candidateTypes.length === 1) return { mapel: mapel, tahunAjaran: tahunAjaran, jenis: candidateTypes[0], token: token, conflict: false, source: 'KANDIDAT_UNIK' };
  return { mapel: mapel, tahunAjaran: tahunAjaran, jenis: '', token: token, conflict: candidateTypes.length > 1, source: 'TIDAK_DAPAT_DITENTUKAN' };
}

function _cbtCocokFilterJenisUjian_(jenisData, jenisFilter) {
  const target = _cbtNormalisasiJenisUjianArsip_(jenisFilter || 'SEMUA');
  return !target || target === 'SEMUA' || _cbtNormalisasiJenisUjianArsip_(jenisData) === target;
}

function _cbtStatusArsipPaketUjian_(questionIndex, mapel, tahunAjaran, jenis) {
  if (!questionIndex || !Array.isArray(questionIndex.rows)) return '';
  let aktif = 0, arsip = 0;
  const jenisNorm = _cbtNormalisasiJenisUjianArsip_(jenis);
  questionIndex.rows.forEach(function(q) {
    if (q.mapel !== String(mapel || '').trim()) return;
    if (String(q.tahunAjaran || '').trim() !== String(tahunAjaran || '').trim()) return;
    if (_cbtNormalisasiJenisUjianArsip_(q.jenis) !== jenisNorm) return;
    if (q.status === 'ARSIP') arsip++; else aktif++;
  });
  if (!aktif && arsip) return 'ARSIP';
  if (aktif && !arsip) return 'AKTIF';
  return ''; // campuran atau paket tidak ditemukan: fallback ke status baris jawaban
}

function _cbtCocokFilterTahunAjaran_(tahunData, tahunFilter) {
  const target = String(tahunFilter || 'SEMUA').trim();
  return !target || target === 'SEMUA' || String(tahunData || '').trim() === target;
}

function _cbtBuatKunciNilaiUjian_(nis, mapel, jenis, tahunAjaran) {
  return [nis, mapel, _cbtNormalisasiJenisUjianArsip_(jenis), String(tahunAjaran || '').trim()].join('|');
}

function initArsipColumns() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // --- Sheet Soal: tambah kolom V (Tahun_Ajaran) & W (Status_Arsip) ---
  const sheetSoal = ss.getSheetByName('Soal');
  if (sheetSoal) {
    if (sheetSoal.getLastColumn() < 23) {
      sheetSoal.getRange(1, 22).setValue('Tahun_Ajaran');   // Kolom V
      sheetSoal.getRange(1, 23).setValue('Status_Arsip');   // Kolom W
    }
    const lastRow = sheetSoal.getLastRow();
    if (lastRow > 1) {
      const range = sheetSoal.getRange(2, 22, lastRow - 1, 2);
      const vals = range.getValues();
      let changed = false;
      for (let i = 0; i < vals.length; i++) {
        if (!vals[i][0] || String(vals[i][0]).trim() === '') {
          vals[i][0] = '';          // Tahun ajaran kosong
          vals[i][1] = 'ARSIP';    // Data lama → ARSIP
          changed = true;
        }
        if (!vals[i][1] || String(vals[i][1]).trim() === '') {
          vals[i][1] = 'ARSIP';
          changed = true;
        }
      }
      if (changed) range.setValues(vals);
    }
    Logger.log('✅ Sheet Soal: kolom arsip siap');
  }

  // --- Sheet Jawaban: tambah kolom H (Tahun_Ajaran) & I (Status_Arsip) ---
  const sheetJwb = ss.getSheetByName('Jawaban');
  if (sheetJwb) {
    if (sheetJwb.getLastColumn() < 9) {
      sheetJwb.getRange(1, 8).setValue('Tahun_Ajaran');    // Kolom H
      sheetJwb.getRange(1, 9).setValue('Status_Arsip');    // Kolom I
    }
    const lastRow = sheetJwb.getLastRow();
    if (lastRow > 1) {
      const range = sheetJwb.getRange(2, 8, lastRow - 1, 2);
      const vals = range.getValues();
      let changed = false;
      for (let i = 0; i < vals.length; i++) {
        if (!vals[i][0] || String(vals[i][0]).trim() === '') {
          vals[i][0] = '';
          vals[i][1] = 'ARSIP';
          changed = true;
        }
        if (!vals[i][1] || String(vals[i][1]).trim() === '') {
          vals[i][1] = 'ARSIP';
          changed = true;
        }
      }
      if (changed) range.setValues(vals);
    }
    Logger.log('✅ Sheet Jawaban: kolom arsip siap');
  }

  // --- Sheet Nilai_Esai: tambah kolom F (Tahun_Ajaran) & G (Status_Arsip) ---
  const sheetEsai = ss.getSheetByName('Nilai_Esai');
  if (sheetEsai) {
    if (sheetEsai.getLastColumn() < 7) {
      sheetEsai.getRange(1, 6).setValue('Tahun_Ajaran');   // Kolom F
      sheetEsai.getRange(1, 7).setValue('Status_Arsip');   // Kolom G
    }
    const lastRow = sheetEsai.getLastRow();
    if (lastRow > 1) {
      const range = sheetEsai.getRange(2, 6, lastRow - 1, 2);
      const vals = range.getValues();
      let changed = false;
      for (let i = 0; i < vals.length; i++) {
        if (!vals[i][0] || String(vals[i][0]).trim() === '') {
          vals[i][0] = '';
          vals[i][1] = 'ARSIP';
          changed = true;
        }
        if (!vals[i][1] || String(vals[i][1]).trim() === '') {
          vals[i][1] = 'ARSIP';
          changed = true;
        }
      }
      if (changed) range.setValues(vals);
    }
    Logger.log('✅ Sheet Nilai_Esai: kolom arsip siap');
  }

  Logger.log('🎉 Inisialisasi arsip selesai! Jalankan SEKALI SAJA.');
}

// =========================================================
// 🗄️ ARSIP: HELPER — AMBIL TAHUN AJARAN AKTIF
// =========================================================
function getTahunAjaranAktif() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Settings');
    if (sheet) {
      const data = sheet.getDataRange().getValues();
      for (let i = 0; i < data.length; i++) {
        if (String(data[i][0]).trim() === 'tahun_ajaran_aktif') {
          return String(data[i][1]).trim();
        }
      }
    }
    // Default: hitung otomatis dari tanggal
    const now = new Date();
    const bulan = now.getMonth(); // 0 = Jan
    const tahun = now.getFullYear();
    if (bulan >= 6) { // Juli - Desember
      return tahun + '/' + (tahun + 1);
    } else { // Januari - Juni
      return (tahun - 1) + '/' + tahun;
    }
  } catch (e) {
    return '2025/2026';
  }
}

function setTahunAjaranAktif(tahunAjaran) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Settings');
    if (!sheet) return { status: 'error', message: 'Sheet Settings tidak ditemukan' };
    const data = sheet.getDataRange().getValues();
    let found = false;
    for (let i = 0; i < data.length; i++) {
      if (String(data[i][0]).trim() === 'tahun_ajaran_aktif') {
        sheet.getRange(i + 1, 2).setValue(tahunAjaran);
        found = true;
        break;
      }
    }
    if (!found) {
      sheet.appendRow(['tahun_ajaran_aktif', tahunAjaran]);
    }
    return { status: 'success', message: 'Tahun ajaran aktif: ' + tahunAjaran };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// =========================================================
// 🗄️ ARSIP: ADMIN — ARSIPKAN PERIODE
// =========================================================
function arsipkanPeriode(tahunAjaran, jenisUjian, mapelFilter) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const mapel = String(mapelFilter || '').trim();
    const taFilter = String(tahunAjaran || 'SEMUA').trim();
    const jenisFilter = _cbtNormalisasiJenisUjianArsip_(jenisUjian || 'SEMUA');
    if (!mapel) return { status: 'error', message: 'Mapel wajib dipilih! Arsip dilakukan per mata pelajaran.' };
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetJwb = ss.getSheetByName('Jawaban');
    const sheetEsai = ss.getSheetByName('Nilai_Esai');
    const sheetToken = ss.getSheetByName('Token');
    const questionIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const tokenIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJwb);
    let countSoal = 0, countJawaban = 0, countEsai = 0, unresolvedJawaban = 0, unresolvedEsai = 0;

    if (sheetSoal && sheetSoal.getLastRow() > 1) {
      const rows = sheetSoal.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const status = String(rows[i][22] || '').trim().toUpperCase();
        const qMapel = String(rows[i][10] || '').trim();
        const qTa = String(rows[i][21] || '').trim();
        const qJenis = _cbtNormalisasiJenisUjianArsip_(rows[i][19]);
        if (status !== 'AKTIF' || qMapel !== mapel) continue;
        if (!_cbtCocokFilterTahunAjaran_(qTa, taFilter) || !_cbtCocokFilterJenisUjian_(qJenis, jenisFilter)) continue;
        sheetSoal.getRange(i + 1, 23).setValue('ARSIP');
        countSoal++;
      }
    }

    // Setiap baris Jawaban diarsipkan menurut token ujian atau ID soal di JSON,
    // bukan hanya berdasarkan mapel+tahun ajaran.
    if (sheetJwb && sheetJwb.getLastRow() > 1) {
      const rows = sheetJwb.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const status = String(rows[i][8] || '').trim().toUpperCase();
        if (status === 'ARSIP') continue;
        const rowMapel = String(rows[i][4] || '').trim();
        if (rowMapel !== mapel) continue;
        const ctx = _cbtResolveKonteksJawabanUjian_(rows[i], tokenColumn, tokenIndex, questionIndex);
        const rowTa = ctx.tahunAjaran || String(rows[i][7] || '').trim();
        if (!_cbtCocokFilterTahunAjaran_(rowTa, taFilter)) continue;
        if (jenisFilter !== 'SEMUA' && !ctx.jenis) { unresolvedJawaban++; continue; }
        if (!_cbtCocokFilterJenisUjian_(ctx.jenis, jenisFilter)) continue;
        sheetJwb.getRange(i + 1, 9).setValue('ARSIP');
        countJawaban++;
      }
    }

    // Nilai_Esai: kolom Mapel adalah D (index 3), bukan E.
    if (sheetEsai && sheetEsai.getLastRow() > 1) {
      const rows = sheetEsai.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const status = String(rows[i][6] || '').trim().toUpperCase();
        if (status === 'ARSIP') continue;
        const rowMapel = String(rows[i][3] || '').trim();
        const soalId = String(rows[i][1] || '').trim();
        const meta = questionIndex.byId[soalId];
        const rowTa = String(rows[i][5] || '').trim() || (meta ? meta.tahunAjaran : '');
        if (rowMapel !== mapel || !_cbtCocokFilterTahunAjaran_(rowTa, taFilter)) continue;
        if (!meta || meta.mapel !== rowMapel) { if (jenisFilter !== 'SEMUA') unresolvedEsai++; continue; }
        if (jenisFilter !== 'SEMUA' && !meta.jenis) { unresolvedEsai++; continue; }
        if (!_cbtCocokFilterJenisUjian_(meta.jenis, jenisFilter)) continue;
        sheetEsai.getRange(i + 1, 7).setValue('ARSIP');
        countEsai++;
      }
    }

    SpreadsheetApp.flush();
    return {
      status: 'success',
      message: 'Berhasil mengarsipkan ' + mapel + ' / ' + jenisFilter + ' / ' + taFilter + ': ' + countSoal + ' soal, ' + countJawaban + ' jawaban, ' + countEsai + ' nilai esai.',
      detail: { soal: countSoal, jawaban: countJawaban, esai: countEsai, jawabanTidakTeridentifikasi: unresolvedJawaban, esaiTidakTeridentifikasi: unresolvedEsai }
    };
  } catch (e) {
    return { status: 'error', message: e && e.message ? e.message : String(e) };
  }
}

function aktifkanUlangArsip(tahunAjaran, jenisUjian, mapelFilter) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const mapel = String(mapelFilter || '').trim();
    const taFilter = String(tahunAjaran || 'SEMUA').trim();
    const jenisFilter = _cbtNormalisasiJenisUjianArsip_(jenisUjian || 'SEMUA');
    if (!mapel) return { status: 'error', message: 'Mapel wajib dipilih! Aktivasi dilakukan per mata pelajaran.' };
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetJwb = ss.getSheetByName('Jawaban');
    const sheetEsai = ss.getSheetByName('Nilai_Esai');
    const sheetToken = ss.getSheetByName('Token');
    const questionIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const tokenIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJwb);
    let countSoal = 0, countJawaban = 0, countEsai = 0, unresolvedJawaban = 0, unresolvedEsai = 0;

    if (sheetSoal && sheetSoal.getLastRow() > 1) {
      const rows = sheetSoal.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][22] || '').trim().toUpperCase() !== 'ARSIP') continue;
        if (String(rows[i][10] || '').trim() !== mapel) continue;
        const qTa = String(rows[i][21] || '').trim();
        const qJenis = _cbtNormalisasiJenisUjianArsip_(rows[i][19]);
        if (!_cbtCocokFilterTahunAjaran_(qTa, taFilter) || !_cbtCocokFilterJenisUjian_(qJenis, jenisFilter)) continue;
        sheetSoal.getRange(i + 1, 23).setValue('AKTIF');
        countSoal++;
      }
    }

    if (sheetJwb && sheetJwb.getLastRow() > 1) {
      const rows = sheetJwb.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][8] || '').trim().toUpperCase() !== 'ARSIP') continue;
        if (String(rows[i][4] || '').trim() !== mapel) continue;
        const ctx = _cbtResolveKonteksJawabanUjian_(rows[i], tokenColumn, tokenIndex, questionIndex);
        const rowTa = ctx.tahunAjaran || String(rows[i][7] || '').trim();
        if (!_cbtCocokFilterTahunAjaran_(rowTa, taFilter)) continue;
        if (jenisFilter !== 'SEMUA' && !ctx.jenis) { unresolvedJawaban++; continue; }
        if (!_cbtCocokFilterJenisUjian_(ctx.jenis, jenisFilter)) continue;
        sheetJwb.getRange(i + 1, 9).setValue('TERKIRIM');
        countJawaban++;
      }
    }

    if (sheetEsai && sheetEsai.getLastRow() > 1) {
      const rows = sheetEsai.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][6] || '').trim().toUpperCase() !== 'ARSIP') continue;
        const rowMapel = String(rows[i][3] || '').trim();
        const soalId = String(rows[i][1] || '').trim();
        const meta = questionIndex.byId[soalId];
        const rowTa = String(rows[i][5] || '').trim() || (meta ? meta.tahunAjaran : '');
        if (rowMapel !== mapel || !_cbtCocokFilterTahunAjaran_(rowTa, taFilter)) continue;
        if (!meta || meta.mapel !== rowMapel) { if (jenisFilter !== 'SEMUA') unresolvedEsai++; continue; }
        if (jenisFilter !== 'SEMUA' && !meta.jenis) { unresolvedEsai++; continue; }
        if (!_cbtCocokFilterJenisUjian_(meta.jenis, jenisFilter)) continue;
        sheetEsai.getRange(i + 1, 7).setValue('AKTIF');
        countEsai++;
      }
    }

    SpreadsheetApp.flush();
    return { status: 'success', message: 'Berhasil mengaktifkan ulang ' + mapel + ' / ' + jenisFilter + ' / ' + taFilter + ': ' + countSoal + ' soal, ' + countJawaban + ' jawaban, ' + countEsai + ' nilai esai.', detail: { soal: countSoal, jawaban: countJawaban, esai: countEsai, jawabanTidakTeridentifikasi: unresolvedJawaban, esaiTidakTeridentifikasi: unresolvedEsai } };
  } catch (e) { return { status: 'error', message: e && e.message ? e.message : String(e) }; }
}

function auditPemisahanArsipJenisUjian() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetJawaban = ss.getSheetByName('Jawaban');
    const sheetEsai = ss.getSheetByName('Nilai_Esai');
    const sheetToken = ss.getSheetByName('Token');
    const qIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const tIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJawaban);
    const summary = { jawaban:{}, nilaiEsai:{}, soal:{}, totalAnomali:0 };
    const anomalies = [];
    function bucket(target, mapel, ta, jenis, status) {
      const key = [mapel || '-', ta || '-', jenis || 'TIDAK_DIKETAHUI', status || '-'].join(' | ');
      target[key] = (target[key] || 0) + 1;
    }
    function addAnomaly(item) { summary.totalAnomali++; if (anomalies.length < 300) anomalies.push(item); }
    const qGroup = Object.create(null);
    qIndex.rows.forEach(function(q) {
      const key = [q.mapel,q.tahunAjaran,q.jenis].join('|');
      if (!qGroup[key]) qGroup[key] = { active:0, archived:0, total:0 };
      qGroup[key].total++;
      if (q.status === 'ARSIP') qGroup[key].archived++; else qGroup[key].active++;
      bucket(summary.soal, q.mapel, q.tahunAjaran, q.jenis, q.status || 'KOSONG');
    });
    if (sheetJawaban && sheetJawaban.getLastRow() > 1) {
      const rows = sheetJawaban.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i], status = String(row[8] || '').trim().toUpperCase();
        const ctx = _cbtResolveKonteksJawabanUjian_(row, tokenColumn, tIndex, qIndex);
        const mapel = ctx.mapel || String(row[4] || '').trim();
        const ta = ctx.tahunAjaran || String(row[7] || '').trim();
        bucket(summary.jawaban, mapel, ta, ctx.jenis, status || 'KOSONG');
        if (!ctx.jenis || ctx.conflict) {
          if (status === 'ARSIP' || status === 'TERKIRIM' || status === 'AKTIF') addAnomaly({ sheet:'Jawaban', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:'TIDAK_DIKETAHUI', status:status, masalah:ctx.source });
          continue;
        }
        const qKey = [mapel,ta,ctx.jenis].join('|');
        const qState = qGroup[qKey];
        if (qState && status === 'ARSIP' && qState.active > 0) addAnomaly({ sheet:'Jawaban', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:ctx.jenis, status:status, masalah:'HASIL_DIARSIPKAN_TAPI_SOAL_JENIS_INI_MASIH_AKTIF' });
        if (qState && (status === 'TERKIRIM' || status === 'AKTIF') && qState.archived > 0 && qState.active === 0) addAnomaly({ sheet:'Jawaban', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:ctx.jenis, status:status, masalah:'HASIL_AKTIF_TAPI_SOAL_JENIS_INI_SUDAH_ARSIP' });
      }
    }
    if (sheetEsai && sheetEsai.getLastRow() > 1) {
      const rows = sheetEsai.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i], status = String(row[6] || '').trim().toUpperCase();
        const mapel = String(row[3] || '').trim(), soalId = String(row[1] || '').trim();
        const meta = qIndex.byId[soalId];
        const ta = String(row[5] || '').trim() || (meta ? meta.tahunAjaran : '');
        const jenis = meta ? meta.jenis : '';
        bucket(summary.nilaiEsai, mapel, ta, jenis, status || 'KOSONG');
        if (!meta || meta.mapel !== mapel) {
          if (status === 'ARSIP' || status === 'AKTIF' || status === '') addAnomaly({ sheet:'Nilai_Esai', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:'TIDAK_DIKETAHUI', status:status, masalah:'ID_SOAL_TIDAK_UNIK_ATAU_TIDAK_DITEMUKAN' });
          continue;
        }
        if (status === 'ARSIP' && meta.status !== 'ARSIP') addAnomaly({ sheet:'Nilai_Esai', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:jenis, status:status, masalah:'NILAI_ESAI_DIARSIPKAN_TAPI_SOAL_MASIH_AKTIF' });
        if (status !== 'ARSIP' && meta.status === 'ARSIP') addAnomaly({ sheet:'Nilai_Esai', row:i+1, mapel:mapel, tahunAjaran:ta, jenis:jenis, status:status || 'KOSONG', masalah:'NILAI_ESAI_AKTIF_TAPI_SOAL_SUDAH_ARSIP' });
      }
    }
    const report = { status:'success', readOnly:true, dibuatPada:new Date().toISOString(), summary:summary, anomalies:anomalies, anomalyListTruncated:summary.totalAnomali > anomalies.length, note:'Audit ini hanya membaca data. Tidak ada status arsip atau nilai yang diubah.' };
    Logger.log(JSON.stringify(report));
    return report;
  } catch (e) { return { status:'error', message:e && e.message ? e.message : String(e), readOnly:true }; }
}

function getDaftarTahunAjaran() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const tahunSet = new Set();

    const sheetSoal = ss.getSheetByName('Soal');
    if (sheetSoal && sheetSoal.getLastRow() > 1) {
      const data = sheetSoal.getRange(2, 22, sheetSoal.getLastRow() - 1, 1).getValues();
      data.forEach(row => {
        const ta = String(row[0] || '').trim();
        if (ta) tahunSet.add(ta);
      });
    }

    const sheetJwb = ss.getSheetByName('Jawaban');
    if (sheetJwb && sheetJwb.getLastRow() > 1) {
      const data = sheetJwb.getRange(2, 8, sheetJwb.getLastRow() - 1, 1).getValues();
      data.forEach(row => {
        const ta = String(row[0] || '').trim();
        if (ta) tahunSet.add(ta);
      });
    }

    const tahunAktif = getTahunAjaranAktif();
    tahunSet.add(tahunAktif);

    return Array.from(tahunSet).sort().reverse();
  } catch (e) {
    return [getTahunAjaranAktif()];
  }
}

// =========================================================
// 🗄️ ARSIP: ADMIN — OVERVIEW DATA ARSIP
// =========================================================
function getDataArsipAdmin() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const result = [];
    const sheetSoal = ss.getSheetByName('Soal');
    if (!sheetSoal || sheetSoal.getLastRow() < 2) return [];
    const data = sheetSoal.getDataRange().getValues();
    const arsipMap = {};
    for (let i = 1; i < data.length; i++) {
      const status = String(data[i][22] || '').trim();
      if (status !== 'ARSIP') continue;
      const ta = String(data[i][21] || '').trim() || 'Tanpa Tahun';
      const jenis = _cbtNormalisasiJenisUjianArsip_(data[i][19]) || '-';
      const mapel = String(data[i][10] || '').trim() || '-'; // ✅ MAPEL
      const key = ta + '||' + jenis + '||' + mapel;
      if (!arsipMap[key]) {
        arsipMap[key] = { tahunAjaran: ta, jenis: jenis, mapel: mapel, jumlahSoal: 0 };
      }
      arsipMap[key].jumlahSoal++;
    }
    Object.keys(arsipMap).forEach(key => result.push(arsipMap[key]));
    result.sort((a, b) => b.tahunAjaran.localeCompare(a.tahunAjaran) || a.mapel.localeCompare(b.mapel));
    return result;
  } catch (e) {
    return [];
  }
}

// =========================================================
// 🗄️ ARSIP: GURU — AMBIL SOAL ARSIP
// =========================================================
function getArsipSoal(usernameGuru, tahunAjaran, jenis) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    const sheetAkses = ss.getSheetByName('Akses_Guru');
    if (!sheet || !sheetAkses) return [];

    // Ambil akses guru
    const dataAkses = sheetAkses.getDataRange().getValues();
    const aksesRules = [];
    for (let i = 1; i < dataAkses.length; i++) {
      if (String(dataAkses[i][0] || '').trim() === usernameGuru) {
        aksesRules.push({
          mapel: String(dataAkses[i][1] || '').trim(),
          kelas: String(dataAkses[i][2] || '').trim(),
          jurusan: String(dataAkses[i][3] || '').trim()
        });
      }
    }
    if (aksesRules.length === 0) return [];

    const data = sheet.getDataRange().getValues();
    const result = [];

    for (let i = 1; i < data.length; i++) {
      const status = String(data[i][22] || '').trim();
      if (status !== 'ARSIP') continue;

      const ta = String(data[i][21] || '').trim();
      const jenisSoal = _cbtNormalisasiJenisUjianArsip_(data[i][19]);
      const mapel = String(data[i][10] || '').trim();
      const kelas = String(data[i][11] || '').trim();
      const jurusan = String(data[i][12] || '').trim();

      // Filter tahun ajaran & jenis
      if (tahunAjaran !== 'SEMUA' && ta !== tahunAjaran) continue;
      if (!_cbtCocokFilterJenisUjian_(jenisSoal, jenis)) continue;

      if (!_cbtGuruPunyaAksesArsip_(aksesRules, mapel, kelas, jurusan)) continue;

      // Parse opsi
      let opsiArray = [];
      const colE = String(data[i][4] || '').trim();
      if (colE.startsWith('{') && colE.includes('"teks"')) {
        try {
          const parsed = JSON.parse(colE);
          opsiArray = [
            { teks: parsed.A?.teks || '', gambar: convertDriveLink(String(parsed.A?.gambar || '')) },
            { teks: parsed.B?.teks || '', gambar: convertDriveLink(String(parsed.B?.gambar || '')) },
            { teks: parsed.C?.teks || '', gambar: convertDriveLink(String(parsed.C?.gambar || '')) },
            { teks: parsed.D?.teks || '', gambar: convertDriveLink(String(parsed.D?.gambar || '')) },
            { teks: parsed.E?.teks || '', gambar: convertDriveLink(String(parsed.E?.gambar || '')) }
          ];
        } catch (e) {
          opsiArray = [];
        }
      } else {
        opsiArray = [
          { teks: String(data[i][4] || ''), gambar: convertDriveLink(String(data[i][14] || '')) },
          { teks: String(data[i][5] || ''), gambar: convertDriveLink(String(data[i][15] || '')) },
          { teks: String(data[i][6] || ''), gambar: convertDriveLink(String(data[i][16] || '')) },
          { teks: String(data[i][7] || ''), gambar: convertDriveLink(String(data[i][17] || '')) },
          { teks: String(data[i][8] || ''), gambar: convertDriveLink(String(data[i][18] || '')) }
        ];
      }

      result.push({
        id: data[i][0],
        tipe: String(data[i][2] || 'pg').toLowerCase(),
        pertanyaan: data[i][3],
        opsi: opsiArray,
        jawabanBenar: data[i][9],
        mapel: mapel,
        kelas: kelas,
        jurusan: jurusan,
        gambarSoal: convertDriveLink(String(data[i][13] || '')),
        jenisUjian: jenisSoal,
        tahunAjaran: ta,
        durasi: data[i][20] || 90
      });
    }

    return result.reverse();
  } catch (e) {
    console.error('Error getArsipSoal:', e);
    return [];
  }
}

// =========================================================
// 🗄️ ARSIP: GURU — REKAP NILAI ARSIP (dengan Jenis per baris)
// =========================================================
function getRekapArsipNilai(usernameGuru, tahunAjaran, jenis) {
  return _cbtBangunRekapNilaiGuru_(usernameGuru, true, tahunAjaran || 'SEMUA', jenis || 'SEMUA');}

function getArsipKoreksi(usernameGuru, tahunAjaran, jenis) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetJawaban = ss.getSheetByName('Jawaban');
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetNilaiEsai = ss.getSheetByName('Nilai_Esai');
    const sheetAkses = ss.getSheetByName('Akses_Guru');
    const sheetToken = ss.getSheetByName('Token');
    if (!sheetJawaban || !sheetSoal || !sheetAkses) return [];
    const accessRows = sheetAkses.getDataRange().getValues();
    const rules = accessRows.slice(1).filter(r => String(r[0] || '').trim() === String(usernameGuru || '').trim()).map(r => ({ mapel:String(r[1] || '').trim(), kelas:String(r[2] || '').trim(), jurusan:String(r[3] || '').trim() })).filter(r => r.mapel);
    if (!rules.length) return [];
    const questionIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const rawQuestionRows = sheetSoal.getDataRange().getValues();
    const questionTextById = Object.create(null);
    for (let qi = 1; qi < rawQuestionRows.length; qi++) questionTextById[String(rawQuestionRows[qi][0] || '').trim()] = { pertanyaan:rawQuestionRows[qi][3] || '', gambarSoal:convertDriveLink(String(rawQuestionRows[qi][13] || '')) };
    const tokenIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJawaban);
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const students = Object.create(null);
    for (let i = 1; i < dataSiswa.length; i++) students[String(dataSiswa[i][0] || '').trim()] = { nama:String(dataSiswa[i][1] || ''), kelas:String(dataSiswa[i][4] || '') };
    const nilaiMap = Object.create(null);
    if (sheetNilaiEsai) {
      const scores = sheetNilaiEsai.getDataRange().getValues();
      for (let i = 1; i < scores.length; i++) {
        const scoreQuestionMeta = questionIndex.byId[String(scores[i][1] || '').trim()];
        if (!scoreQuestionMeta || scoreQuestionMeta.status !== 'ARSIP') continue;
        nilaiMap[String(scores[i][0] || '').trim() + '_' + String(scores[i][1] || '').trim()] = scores[i][2];
      }
    }
    const result = [];
    const answers = sheetJawaban.getDataRange().getValues();
    for (let i = 1; i < answers.length; i++) {
      const row = answers[i];
      const rowStatus = String(row[8] || '').trim().toUpperCase();
      if (rowStatus !== 'ARSIP' && rowStatus !== 'TERKIRIM' && rowStatus !== 'AKTIF') continue;
      const nis = String(row[1] || '').trim();
      const mapel = String(row[4] || '').trim();
      const info = students[nis];
      if (!nis || !mapel || !info) continue;
      const ctx = _cbtResolveKonteksJawabanUjian_(row, tokenColumn, tokenIndex, questionIndex);
      if (!ctx.jenis || ctx.conflict || !ctx.tahunAjaran) continue;
      const packageStatus = _cbtStatusArsipPaketUjian_(questionIndex, ctx.mapel || mapel, ctx.tahunAjaran, ctx.jenis);
      const effectivelyArchived = packageStatus ? packageStatus === 'ARSIP' : rowStatus === 'ARSIP';
      if (!effectivelyArchived) continue;
      if (!_cbtCocokFilterTahunAjaran_(ctx.tahunAjaran, tahunAjaran || 'SEMUA') || !_cbtCocokFilterJenisUjian_(ctx.jenis, jenis || 'SEMUA')) continue;
      const canSee = _cbtGuruPunyaAksesArsip_(rules, mapel, info.kelas, '');
      if (!canSee) continue;
      let answerMap = {};
      try { answerMap = JSON.parse(String(row[2] || '{}')); } catch (e) { continue; }
      questionIndex.rows.forEach(function(soal) {
        if (soal.status !== 'ARSIP' || soal.tipe !== 'esai' || soal.mapel !== mapel) return;
        if (soal.jenis !== ctx.jenis || soal.tahunAjaran !== ctx.tahunAjaran) return;
        if (soal.kelas && !_cbtClassMatches_(info.kelas, soal.kelas)) return;
        if (soal.jurusan && soal.jurusan.toLowerCase() !== 'semua' && !soal.jurusan.split(',').map(v => v.trim()).some(j => j && String(info.kelas || '').toUpperCase().includes(j.toUpperCase()))) return;
        const allowed = _cbtGuruPunyaAksesArsip_(rules, soal.mapel, info.kelas, soal.jurusan);
        if (!allowed) return;
        const jawaban = answerMap[soal.id] || '';
        const gambarJawaban = answerMap[soal.id + '_file'] || '';
        if (!jawaban && !gambarJawaban) return;
        const key = nis + '_' + soal.id;
        const qText = questionTextById[soal.id] || { pertanyaan:'', gambarSoal:'' };
        result.push({ username:nis, nama:info.nama, kelas:info.kelas, idSoal:soal.id, pertanyaan:qText.pertanyaan, gambarSoal:qText.gambarSoal, jawabanSiswa:jawaban, gambarJawaban:gambarJawaban, mapel:mapel, nilai:Object.prototype.hasOwnProperty.call(nilaiMap,key) ? nilaiMap[key] : '', tahunAjaran:ctx.tahunAjaran, jenisUjian:ctx.jenis });
      });
    }
    return result;
  } catch (e) { console.error('Error getArsipKoreksi:', e); return []; }
}


function doGet(e) {
  const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ujian Online SMK Turiday</title></head><body style="font-family:system-ui;padding:32px;max-width:720px;margin:auto"><h2>Portal ujian sudah dipindahkan</h2><p>Gunakan portal resmi Ujian Online SMK Turiday di Vercel.</p><p><a href="https://ujian-online-smk-turiday.vercel.app">Buka portal Ujian Online</a></p><p>Endpoint ini hanya menerima permintaan API server-ke-server yang sudah diautentikasi.</p></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Ujian Online SMK Turiday');
}

// =========================================================
// 3. FUNGSI LOGIN
// =========================================================
function cekLogin(userInput, passInput, role) {
  return cekLoginServer(userInput, passInput, role);
}

  
function simpanSoal(data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    
    if (!sheet) {
      return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    }
    
    const id = 'Q-' + new Date().getTime();
    
    sheet.appendRow([
      id,
      data.pembuat,
      data.tipe,
      data.pertanyaan,
      data.opsiA,
      data.opsiB,
      data.opsiC,
      data.opsiD,
      data.opsiE,
      data.jawabanBenar,
      data.mapel,
      data.kelas,
      data.jurusan,
      ''
    ]);
    
    return { status: 'success', message: 'Soal berhasil disimpan' };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// ==================== FUNGSI BARU: SIMPAN SOAL MANUAL + UPLOAD DRIVE ====================
function simpanSoalManual(data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };

    const id = 'Q-' + new Date().getTime() + '-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    
    // Akses Folder Google Drive
    let folder;
    try {
      folder = DriveApp.getFolderById(FOLDER_ID_GAMBAR);
    } catch (e) {
      return { status: 'error', message: 'Folder Google Drive tidak ditemukan. Pastikan ID Folder benar.' };
    }

    // Fungsi Helper: Upload Base64 ke Drive & Kembalikan Link Langsung
    function uploadBase64ToDrive(base64String, fileName) {
      if (!base64String || base64String.length < 50) return ''; // Abaikan jika kosong
      try {
        const base64Data = base64String.replace(/^data:image\/\w+;base64,/, '');
        const contentType = base64String.match(/^data:(image\/\w+);base64/)?.[1] || 'image/png';
        const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), contentType, fileName);
        const file = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

        // ✅ Gunakan thumbnail format
        return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
      } catch (e) {
        console.error('Gagal upload gambar:', e);
        return '';
      }
    }

    // 1. Upload Gambar Soal Utama
    const urlGambarSoal = uploadBase64ToDrive(data.gambarSoal, 'soal_' + id);

    // 2. Upload Gambar Opsi (A, B, C, D, E)
    const gambarOpsi = data.gambarOpsi || {};
    const urlA = uploadBase64ToDrive(gambarOpsi.A, 'opsi_A_' + id);
    const urlB = uploadBase64ToDrive(gambarOpsi.B, 'opsi_B_' + id);
    const urlC = uploadBase64ToDrive(gambarOpsi.C, 'opsi_C_' + id);
    const urlD = uploadBase64ToDrive(gambarOpsi.D, 'opsi_D_' + id);
    const urlE = uploadBase64ToDrive(gambarOpsi.E, 'opsi_E_' + id);

    // 3. Simpan ke Sheet dengan Format JSON yang Benar
    sheet.appendRow([
      id,                       // A: ID
      data.pembuat,             // B: Pembuat
      data.tipe,                // C: Tipe
      data.pertanyaan,          // D: Pertanyaan
      JSON.stringify({          // E: Opsi (JSON) - Format standar sistem
        A: { teks: data.opsiA || '', gambar: urlA },
        B: { teks: data.opsiB || '', gambar: urlB },
        C: { teks: data.opsiC || '', gambar: urlC },
        D: { teks: data.opsiD || '', gambar: urlD },
        E: { teks: data.opsiE || '', gambar: urlE }
      }),
      '', '', '', '',           // F-I: Kosong (legacy)
      data.jawabanBenar,        // J: Kunci
      data.mapel,               // K: Mapel
      data.kelas,               // L: Kelas
      data.jurusan,             // M: Jurusan
      urlGambarSoal,            // N: URL Gambar Soal (Direct Link)
      data.jenisUjian || 'UH',  // O: Jenis Ujian
      data.durasi || 90         // P: Durasi
    ]);

    return { status: 'success', message: 'Soal berhasil disimpan & gambar diupload ke Drive!' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}


function simpanSoalBulk(dataArray) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Soal');
  const rowsToAppend = dataArray.map(row => {
    let idSoal = "Q-" + Math.floor(Math.random() * 1000000);
    return [idSoal, ...row];
  });
  if (rowsToAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, rowsToAppend[0].length).setValues(rowsToAppend);
  }
  return { status: 'success', message: rowsToAppend.length + ' Soal berhasil diimport!' };
}


function simpanJawabanSiswa(username, idSoal, jawaban) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJwb = ss.getSheetByName('Jawaban');
  const sheetSoal = ss.getSheetByName('Soal');

  const dataJwb = sheetJwb.getDataRange().getValues();
  const dataSoal = sheetSoal.getDataRange().getValues();

  let nilai = 0;
  let soal = dataSoal.find(s => s[0] === idSoal);
  
  let jawabanText = jawaban;
  try {
    const parsed = JSON.parse(jawaban);
    jawabanText = parsed.text || '';
  } catch(e) {}

  if (soal && soal[2] === 'pg' && /^[A-E]$/.test(jawabanText.toUpperCase())) {
    nilai = (jawabanText.toUpperCase() === soal[9].toUpperCase()) ? 100 : 0;
  }

  for (let i = 1; i < dataJwb.length; i++) {
    if (dataJwb[i][0] === username && dataJwb[i][1] === idSoal) {
      sheetJwb.getRange(i + 1, 3).setValue(jawaban);
      sheetJwb.getRange(i + 1, 4).setValue(nilai);
      return { status: 'updated' };
    }
  }
  sheetJwb.appendRow([username, idSoal, jawaban, nilai]);
  return { status: 'saved' };
}


/**
 * Autosave draft jawaban ujian. Identitas siswa diverifikasi oleh sesi RPC,
 * sedangkan token harus memiliki sesi PROSES pada Penggunaan_Token.
 */
function _getDraftUjianContext_(nis, token) {
  const cleanNis = String(nis || '').trim();
  const cleanToken = String(token || '').trim().toUpperCase();
  if (!cleanNis || !cleanToken) throw new Error('Identitas siswa atau token kosong.');
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const usage = ss.getSheetByName('Penggunaan_Token');
  const tokenSheet = ss.getSheetByName('Token');
  const soalSheet = ss.getSheetByName('Soal');
  if (!usage || !tokenSheet || !soalSheet) throw new Error('Database sesi ujian belum lengkap.');
  const usageLastRow = usage.getLastRow();
  const usageRows = usageLastRow > 0 ? usage.getRange(1, 1, usageLastRow, 4).getDisplayValues() : [];
  let active = false;
  for (let i = 1; i < usageRows.length; i++) {
    if (String(usageRows[i][0] || '').trim() === cleanNis &&
        String(usageRows[i][1] || '').trim().toUpperCase() === cleanToken &&
        String(usageRows[i][3] || '').trim().toUpperCase() === 'PROSES') {
      active = true;
      break;
    }
  }
  if (!active) throw new Error('Sesi ujian tidak aktif atau sudah selesai.');
  const tokenLastRow = tokenSheet.getLastRow();
  const tokenRows = tokenLastRow > 0 ? tokenSheet.getRange(1, 1, tokenLastRow, 9).getDisplayValues() : [];
  let tokenInfo = null;
  for (let i = 1; i < tokenRows.length; i++) {
    if (String(tokenRows[i][0] || '').trim().toUpperCase() === cleanToken) {
      tokenInfo = {
        mapel: String(tokenRows[i][1] || '').trim(),
        kelas: String(tokenRows[i][2] || '').trim(),
        jurusan: String(tokenRows[i][3] || '').trim(),
        jenis: String(tokenRows[i][8] || '').trim()
      };
      break;
    }
  }
  if (!tokenInfo) throw new Error('Token ujian tidak ditemukan.');
  const siswa = ss.getSheetByName('Akun_Siswa');
  const siswaLastRow = siswa ? siswa.getLastRow() : 0;
  const siswaRows = (siswa && siswaLastRow > 0) ? siswa.getRange(1, 1, siswaLastRow, 5).getDisplayValues() : [];
  let studentClass = '';
  for (let i = 1; i < siswaRows.length; i++) {
    if (String(siswaRows[i][0] || '').trim() === cleanNis) {
      if (String(siswaRows[i][3] || '').trim().toUpperCase() !== 'AKTIF') throw new Error('Akun siswa tidak aktif.');
      studentClass = String(siswaRows[i][4] || '').trim();
      break;
    }
  }
  if (!studentClass) throw new Error('Akun siswa tidak ditemukan atau kelas belum diatur.');
  if (tokenInfo.kelas && !_cbtClassMatches_(studentClass, tokenInfo.kelas)) throw new Error('Kelas siswa tidak sesuai dengan token ujian.');
  const soalLastRow = soalSheet.getLastRow();
  const soalRows = soalLastRow > 0 ? soalSheet.getRange(1, 1, soalLastRow, 23).getDisplayValues() : [];
  const taAktif = getTahunAjaranAktif();
  const allowed = {};
  for (let i = 1; i < soalRows.length; i++) {
    const row = soalRows[i];
    const id = String(row[0] || '').trim();
    if (!id || String(row[22] || '').trim().toUpperCase() === 'ARSIP') continue;
    if (String(row[10] || '').trim() !== tokenInfo.mapel ||
        String(row[11] || '').trim() !== tokenInfo.kelas) continue;
    const jurusan = String(row[12] || '').trim();
    if (!(jurusan === tokenInfo.jurusan || jurusan === 'Semua' || jurusan === '')) continue;
    if (row[21] && String(row[21]).trim() !== taAktif) continue;
    const jenis = String(row[19] || '').trim();
    if (tokenInfo.jenis && tokenInfo.jenis !== 'SEMUA' && jenis && jenis !== tokenInfo.jenis) continue;
    allowed[id] = String(row[2] || 'pg').toLowerCase().trim();
  }
  return { ss: ss, nis: cleanNis, token: cleanToken, allowed: allowed };
}

function _hapusDraftKedaluwarsa_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, Math.max(6, sheet.getLastColumn())).getValues();
  const now = Date.now();
  for (let i = rows.length - 1; i >= 0; i--) {
    const exp = rows[i][5] instanceof Date ? rows[i][5].getTime() : Number(rows[i][5]) || 0;
    if (exp && exp <= now) sheet.deleteRow(i + 2);
  }
}

function getDraftJawabanUjian(nis, token) {
  try {
    const ctx = _getDraftUjianContext_(nis, token);
    const sheet = ctx.ss.getSheetByName('Draft_Jawaban');
    if (!sheet || sheet.getLastRow() < 2) return { status: 'success', jawaban: {}, updatedAt: 0 };
    _hapusDraftKedaluwarsa_(sheet);
    const rows = sheet.getDataRange().getValues();
    let found = null;
    for (let i = rows.length - 1; i >= 1; i--) {
      if (String(rows[i][0] || '').trim() !== ctx.nis) continue;
      const expiry = rows[i][5] instanceof Date ? rows[i][5].getTime() : Number(rows[i][5]) || 0;
      if (expiry && expiry <= Date.now()) continue;
      let jawaban = {};
      try { jawaban = JSON.parse(String(rows[i][2] || '{}')); } catch (e) {}
      const filtered = {};
      Object.keys(jawaban || {}).forEach(function(key) {
        const qid = key.endsWith('_file') ? key.slice(0, -5) : key;
        if (ctx.allowed[qid]) filtered[key] = jawaban[key];
      });
      if (String(rows[i][1] || '').trim().toUpperCase() === ctx.token) {
        const updatedAt = rows[i][4] instanceof Date ? rows[i][4].getTime() : Number(rows[i][4]) || 0;
        return { status: 'success', jawaban: filtered, updatedAt: updatedAt };
      }
    }
    return { status: 'success', jawaban: {}, updatedAt: 0 };
  } catch (err) {
    return { status: 'error', message: err.message || 'Gagal memulihkan draft.' };
  }
}

function saveDraftJawabanUjian(nis, token, jawabanJson, clientUpdatedAt) {
  const lock = LockService.getScriptLock();
  let lockHeld = false;
  try {
    
    const ctx = _getDraftUjianContext_(nis, token);
    const raw = String(jawabanJson || '{}');
    if (raw.length > 150000) throw new Error('Ukuran draft jawaban terlalu besar.');
    const incoming = JSON.parse(raw);
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming) || Object.keys(incoming).length > 600) {
      throw new Error('Format draft jawaban tidak valid.');
    }
    const clean = {};
    Object.keys(incoming).forEach(function(key) {
      if (key.endsWith('_filename')) return;
      const isFile = key.endsWith('_file');
      const questionId = isFile ? key.slice(0, -5) : key;
      const type = ctx.allowed[questionId];
      if (!type || typeof incoming[key] !== 'string') return;
      const value = incoming[key];
      if (isFile) {
        if (type === 'esai' && value.length <= 500 &&
            /^https:\/\/drive\.google\.com\/thumbnail\?id=[A-Za-z0-9_-]+(?:&sz=w\d{1,4})?$/.test(value)) clean[key] = value;
      } else if (type === 'pg') {
        const choice = value.trim().toUpperCase();
        if (/^[A-E]$/.test(choice)) clean[key] = choice;
      } else if (type === 'esai') {
        clean[key] = value.slice(0, 10000);
      }
    });
    const clientTime = Math.min(Date.now() + 30000, Math.max(0, Number(clientUpdatedAt) || Date.now()));
    lock.waitLock(5000);
    lockHeld = true;
    
    let sheet = ctx.ss.getSheetByName('Draft_Jawaban');
    if (!sheet) {
      sheet = ctx.ss.insertSheet('Draft_Jawaban');
      sheet.getRange(1, 1, 1, 6).setValues([['NIS', 'Token_Ujian', 'Jawaban_JSON', 'Disimpan_Pada', 'Client_Updated_At', 'Expires_At']]);
      sheet.setFrozenRows(1);
    }
    const rows = sheet.getDataRange().getValues();
    let target = 0;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === ctx.nis &&
          String(rows[i][1] || '').trim().toUpperCase() === ctx.token) {
        target = i + 1;
        const oldClientTime = Number(rows[i][4]) || 0;
        if (oldClientTime > clientTime) {
          return { status: 'success', updatedAt: oldClientTime, stale: true };
        }
        break;
      }
    }
    const record = [ctx.nis, ctx.token, JSON.stringify(clean), new Date(), clientTime];
    if (target) {
      sheet.getRange(target, 1, 1, 5).setValues([record]);
      if (sheet.getLastColumn() >= 6) sheet.getRange(target, 6).clearContent();
    } else sheet.appendRow(record);
    return { status: 'success', updatedAt: clientTime };
  } catch (err) {
    return { status: 'error', message: err.message || 'Gagal menyimpan draft.' };
  } finally {
    if (lockHeld) { try { lock.releaseLock(); } catch (e) {} }
  }
}

function _deleteDraftJawabanUjian_(nis, token) {
  try {
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Draft_Jawaban');
    if (!sheet || sheet.getLastRow() < 2) return;
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][0] || '').trim() === String(nis || '').trim() &&
          String(rows[i][1] || '').trim().toUpperCase() === String(token || '').trim().toUpperCase()) {
        sheet.deleteRow(i + 2);
      }
    }
  } catch (err) {
    console.error('_deleteDraftJawabanUjian_:', err);
  }
}

function _normalisasiJawabanPGUjian_(value) {
  if (value && typeof value === 'object') {
    value = value.text != null ? value.text :
      (value.jawaban != null ? value.jawaban :
      (value.value != null ? value.value :
      (value.answer != null ? value.answer : value.pilihan)));
  }
  if (value == null) return '';
  const text = String(value).trim().toUpperCase();
  if (/^[A-E]$/.test(text)) return text;
  const match = text.match(/^([A-E])(?:[.)]|\s+-|\s+)/);
  return match ? match[1] : '';
}

/**
 * Rekap PG dari jawaban yang sudah tersimpan, untuk respons submit idempoten.
 */
function _ringkasanPGDariJawabanTersimpan_(sheetSoal, mapel, kelasToken, jurusanToken, jenisToken, tahunAjaran, jawabanTersimpan) {
  let answers = {};
  if (jawabanTersimpan && typeof jawabanTersimpan === 'object' && !Array.isArray(jawabanTersimpan)) {
    answers = jawabanTersimpan;
  } else if (typeof jawabanTersimpan === 'string' && jawabanTersimpan.trim()) {
    try {
      const parsed = JSON.parse(jawabanTersimpan);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) answers = parsed;
    } catch (err) {
      console.warn('JSON jawaban tersimpan tidak dapat dibaca untuk rekap PG:', err);
    }
  }

  const lastRow = sheetSoal.getLastRow();
  const rows = lastRow > 1 ? sheetSoal.getRange(2, 1, lastRow - 1, 23).getDisplayValues() : [];
  const idSeen = Object.create(null);
  let pgBenar = 0;
  let totalPG = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const qId = String(r[0] || '').trim();
    const qMapel = String(r[10] || '').trim();
    const qKelas = String(r[11] || '').trim();
    const qJurusan = String(r[12] || '').trim();
    const qJenis = String(r[19] || '').trim();
    const qTA = String(r[21] || '').trim();
    const qStatus = String(r[22] || '').trim().toUpperCase();

    if (qStatus === 'ARSIP') continue;
    if (!qId || idSeen[qId]) continue;
    if (qMapel !== mapel || qKelas !== kelasToken) continue;
    if (!(qJurusan === jurusanToken || qJurusan === 'Semua' || qJurusan === '')) continue;
    if (qTA && qTA !== tahunAjaran) continue;
    if (jenisToken && _cbtNormalisasiJenisUjianArsip_(jenisToken) !== 'SEMUA' && qJenis && _cbtNormalisasiJenisUjianArsip_(qJenis) !== _cbtNormalisasiJenisUjianArsip_(jenisToken)) continue;
    idSeen[qId] = true;

    if (String(r[2] || '').toLowerCase().trim() !== 'pg') continue;
    totalPG++;
    const answerKey = String(r[9] || '').trim().toUpperCase();
    const submittedChoice = _normalisasiJawabanPGUjian_(answers[qId]);
    if (answerKey && submittedChoice === answerKey) pgBenar++;
  }
  return { pgBenar: pgBenar, totalPG: totalPG };
}

function submitUjian(nis, tokenUsed, jawabanSiswa) {
  const submitLock = LockService.getScriptLock();
  let submitLockHeld = false;
  try {
    console.log('=== SUBMIT UJIAN START ===');
    
    
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetToken = ss.getSheetByName('Token');
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetJwb = ss.getSheetByName('Jawaban');
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    if (!sheetToken || !sheetSoal || !sheetSiswa || !sheetJwb || !sheetPenggunaan) return { status: 'error', message: 'Komponen database ujian belum lengkap.' };
    if (!jawabanSiswa || typeof jawabanSiswa !== 'object' || Array.isArray(jawabanSiswa) || Object.keys(jawabanSiswa).length > 600) {
      return { status: 'error', message: 'Format atau jumlah data jawaban tidak valid.' };
    }
    const cleanNis = String(nis || '').trim();
    const cleanToken = String(tokenUsed || '').trim().toUpperCase();
    if (!cleanNis || !cleanToken) return { status: 'error', message: 'Identitas siswa atau token kosong.' };

    // 1. AMBIL INFO TOKEN (Mapel, Kelas, Jurusan, Jenis)
    const tokenLastRow = sheetToken.getLastRow();
    const dataToken = tokenLastRow > 1 ? sheetToken.getRange(2, 1, tokenLastRow - 1, 12).getDisplayValues() : [];
    let mapel = "", kelasToken = "", jurusanToken = "", jenisToken = "", targetTokenRow = null;
    for (let i = 0; i < dataToken.length; i++) {
      if (String(dataToken[i][0]).trim().toUpperCase() === cleanToken &&
          String(dataToken[i][4]).trim().toUpperCase() === 'AKTIF') {
        mapel        = String(dataToken[i][1]).trim();
        kelasToken   = String(dataToken[i][2]).trim();
        jurusanToken = String(dataToken[i][3]).trim();
        jenisToken   = String(dataToken[i][8] || '').trim();
        targetTokenRow = dataToken[i];
        break;
      }
    }
    if (!mapel) return { status: 'error', message: 'Token tidak valid atau tidak aktif.' };
    if (!_cbtTokenTargetAllowsNis_(targetTokenRow, cleanNis)) return { status: 'error', message: 'Token remedial ini tidak ditujukan untuk akun Anda.' };

    // Token_Ujian menjadi marker idempotensi. Kolom lama A:I tidak diubah sehingga
    // dashboard lama tetap kompatibel. Retry setelah timeout tidak membuat baris ganda.
    const jawabanHeader = sheetJwb.getRange(1, 1, 1, Math.max(sheetJwb.getLastColumn(), 9)).getDisplayValues()[0];
    let tokenColumn = jawabanHeader.findIndex(function (h) { return String(h || '').trim().toLowerCase() === 'token_ujian'; }) + 1;
    if (!tokenColumn) {
      submitLock.waitLock(5000);
      submitLockHeld = true;
      
      try {
        const refreshedHeader = sheetJwb.getRange(1, 1, 1, Math.max(sheetJwb.getLastColumn(), 9)).getDisplayValues()[0];
        tokenColumn = refreshedHeader.findIndex(function (h) { return String(h || '').trim().toLowerCase() === 'token_ujian'; }) + 1;
        if (!tokenColumn) {
          tokenColumn = Math.max(sheetJwb.getLastColumn() + 1, 10);
          sheetJwb.getRange(1, tokenColumn).setValue('Token_Ujian');
        }
      } finally {
        submitLock.releaseLock();
        submitLockHeld = false;
      }
    }
    const jawabanLastRow = sheetJwb.getLastRow();
    const existingNis = jawabanLastRow > 1 ? sheetJwb.getRange(2, 2, jawabanLastRow - 1, 1).getDisplayValues() : [];
    const existingScores = jawabanLastRow > 1 ? sheetJwb.getRange(2, 4, jawabanLastRow - 1, 1).getValues() : [];
    const existingAnswers = jawabanLastRow > 1 ? sheetJwb.getRange(2, 3, jawabanLastRow - 1, 1).getValues() : [];
    const existingStatus = jawabanLastRow > 1 ? sheetJwb.getRange(2, 9, jawabanLastRow - 1, 1).getDisplayValues() : [];
    const existingTokens = jawabanLastRow > 1 ? sheetJwb.getRange(2, tokenColumn, jawabanLastRow - 1, 1).getDisplayValues() : [];
    for (let i = 0; i < existingNis.length; i++) {
      if (String(existingNis[i][0] || '').trim() === cleanNis &&
          String(existingTokens[i][0] || '').trim().toUpperCase() === cleanToken &&
          String(existingStatus[i][0] || '').trim().toUpperCase() !== 'ARSIP') {
        // Retry idempoten: kunci hanya selama rekonsiliasi singkat.
        submitLock.waitLock(10000);
        submitLockHeld = true;
      
        const usageLastExisting = sheetPenggunaan.getLastRow();
        const usageRowsExisting = usageLastExisting > 1 ? sheetPenggunaan.getRange(2, 1, usageLastExisting - 1, 2).getDisplayValues() : [];
        for (let u = 0; u < usageRowsExisting.length; u++) {
          if (String(usageRowsExisting[u][0] || '').trim() === cleanNis &&
              String(usageRowsExisting[u][1] || '').trim().toUpperCase() === cleanToken) {
            sheetPenggunaan.getRange(u + 2, 4).setValue('SELESAI');
            sheetPenggunaan.getRange(u + 2, 6).setValue(new Date());
          }
        }
        const siswaLastExisting = sheetSiswa.getLastRow();
        const siswaRowsExisting = siswaLastExisting > 1 ? sheetSiswa.getRange(2, 1, siswaLastExisting - 1, 1).getDisplayValues() : [];
        for (let u = 0; u < siswaRowsExisting.length; u++) {
          if (String(siswaRowsExisting[u][0] || '').trim() === cleanNis) {
            sheetSiswa.getRange(u + 2, 6, 1, 3).setValues([['SELESAI', false, '']]);
            sheetSiswa.getRange(u + 2, 10).setValue(new Date());
            break;
          }
        }
        SpreadsheetApp.flush();
        submitLock.releaseLock();
        submitLockHeld = false;
        _deleteDraftJawabanUjian_(cleanNis, cleanToken);
        const savedSummary = _ringkasanPGDariJawabanTersimpan_(sheetSoal, mapel, kelasToken, jurusanToken, jenisToken, getTahunAjaranAktif(), existingAnswers[i][0]);
        return {
          status: 'success',
          skorAkhir: Number(existingScores[i][0]) || 0,
          pgBenar: savedSummary.pgBenar,
          totalPG: savedSummary.totalPG,
          message: 'Jawaban sudah tersimpan sebelumnya.'
        };
      }
    }

    const usageLastRow = sheetPenggunaan.getLastRow();
    const usageRows = usageLastRow > 1 ? sheetPenggunaan.getRange(2, 1, usageLastRow - 1, 4).getDisplayValues() : [];
    let usageRowNumber = 0;
    let usageFinished = false;
    for (let i = 0; i < usageRows.length; i++) {
      const rowNis = String(usageRows[i][0] || '').trim();
      const rowToken = String(usageRows[i][1] || '').trim().toUpperCase();
      const rowStatus = String(usageRows[i][3] || '').trim().toUpperCase();
      if (rowNis === cleanNis && rowToken === cleanToken) {
        if (rowStatus === 'SELESAI') usageFinished = true;
        if (rowStatus === 'PROSES') usageRowNumber = i + 2;
      }
    }
    if (usageFinished) return { status: 'error', message: 'Jawaban untuk token ini sudah pernah dikumpulkan.' };
    if (!usageRowNumber) return { status: 'error', message: 'Token belum divalidasi atau sesi ujian sudah berakhir. Silakan validasi token kembali.' };

    const siswaLastRow = sheetSiswa.getLastRow();
    const dataSiswaAktif = siswaLastRow > 1 ? sheetSiswa.getRange(2, 1, siswaLastRow - 1, 5).getValues() : [];
    let studentRow = null;
    let studentRowNumber = 0;
    for (let i = 0; i < dataSiswaAktif.length; i++) {
      if (String(dataSiswaAktif[i][0] || '').trim() === cleanNis) { studentRow = dataSiswaAktif[i]; studentRowNumber = i + 2; break; }
    }
    if (!studentRow) return { status: 'error', message: 'Akun siswa tidak ditemukan.' };
    const statusAkun = String(studentRow[3] || '').trim().toUpperCase();
    if (statusAkun && statusAkun !== 'AKTIF') return { status: 'error', message: 'Akun siswa tidak aktif.' };
    const kelasSiswa = String(studentRow[4] || '').trim();
    if (kelasToken && !_cbtClassMatches_(kelasSiswa, kelasToken)) return { status: 'error', message: 'Kelas siswa tidak sesuai dengan token ujian.' };
    if (jurusanToken && jurusanToken.toUpperCase() !== 'SEMUA' && !kelasSiswa.toUpperCase().includes(jurusanToken.toUpperCase())) {
      return { status: 'error', message: 'Jurusan siswa tidak sesuai dengan token ujian.' };
    }

    // 2. HITUNG NILAI — FILTER IDENTIK DENGAN getUjianSekaligus
    const soalLastRow = sheetSoal.getLastRow();
    const dataSoal = soalLastRow > 1 ? sheetSoal.getRange(2, 1, soalLastRow - 1, 23).getDisplayValues() : [];
    const taAktif = getTahunAjaranAktif();
    const idSeen = {};
    const activeQuestionTypes = {};
    const activeQuestionIds = [];
    const activeAnswerKeys = {};
    let pgBenar = 0;
    let totalPG = 0;

    for (let i = 0; i < dataSoal.length; i++) {
      const r = dataSoal[i];
      const qId      = String(r[0] || '').trim();
      const qMapel   = String(r[10] || '').trim();
      const qKelas   = String(r[11] || '').trim();
      const qJurusan = String(r[12] || '').trim();
      const qJenis   = String(r[19] || '').trim();
      const qTA      = String(r[21] || '').trim();
      const qStatus  = String(r[22] || '').trim().toUpperCase();

      if (qStatus === 'ARSIP') continue;                       // 1) bukan arsip
      if (!qId || idSeen[qId]) continue;                       // 2) buang ID duplikat
      if (qMapel !== mapel || qKelas !== kelasToken) continue; // 3) mapel & kelas wajib cocok
      if (!(qJurusan === jurusanToken || qJurusan === 'Semua' || qJurusan === '')) continue; // 4) jurusan
      if (qTA && qTA !== taAktif) continue;                    // 5) tahun ajaran aktif
      if (jenisToken && _cbtNormalisasiJenisUjianArsip_(jenisToken) !== 'SEMUA' && qJenis && _cbtNormalisasiJenisUjianArsip_(qJenis) !== _cbtNormalisasiJenisUjianArsip_(jenisToken)) continue; // 6) jenis ujian
      idSeen[qId] = true;

      const qTipe  = String(r[2] || '').toLowerCase().trim();
      const qKunci = r[9] ? String(r[9]).trim().toUpperCase() : '';
      activeQuestionTypes[qId] = qTipe;
      activeQuestionIds.push(qId);
      activeAnswerKeys[qId] = qKunci;

      if (qTipe === 'pg') {
        totalPG++;
        const jwb = jawabanSiswa[qId] ? String(jawabanSiswa[qId]).trim().toUpperCase() : '';
        if (jwb && jwb === qKunci) pgBenar++;
      }
    }

    // Simpan hanya jawaban dari soal aktif. Kunci asing, nilai non-string, file URL
    // eksternal, dan payload berukuran berlebihan tidak ikut disimpan.
    const cleanAnswers = {};
    Object.keys(jawabanSiswa).forEach(function (key) {
      if (key.endsWith('_filename')) return;
      const isFile = key.endsWith('_file');
      const questionId = isFile ? key.slice(0, -5) : key;
      const questionType = activeQuestionTypes[questionId];
      if (!questionType) return;
      const value = jawabanSiswa[key];
      if (isFile) {
        if (typeof value !== 'string' || questionType !== 'esai' || value.length > 500) return;
        if (!/^https:\/\/drive\.google\.com\/thumbnail\?id=[A-Za-z0-9_-]+(?:&sz=w\d{1,4})?$/.test(value)) return;
        cleanAnswers[key] = value;
      } else if (questionType === 'pg') {
        const choice = _normalisasiJawabanPGUjian_(value);
        if (choice) cleanAnswers[key] = choice;
      } else if (questionType === 'esai') {
        const text = value && typeof value === 'object'
          ? (value.text != null ? value.text : (value.jawaban != null ? value.jawaban : value.value))
          : value;
        if (text != null && (typeof text === 'string' || typeof text === 'number')) cleanAnswers[key] = String(text).slice(0, 10000);
      }
    });
    // Hitung ulang nilai dari jawaban yang sudah divalidasi di server.
    pgBenar = 0;
    totalPG = 0;
    // Gunakan ID unik yang lolos filter paket. Baris soal duplikat tidak boleh
    // menggandakan penyebut nilai dan membuat jawaban benar tampak salah.
    activeQuestionIds.forEach(function(qId) {
      if (activeQuestionTypes[qId] !== 'pg') return;
      totalPG++;
      const key = activeAnswerKeys[qId] || '';
      if (key && cleanAnswers[qId] === key) pgBenar++;
    });
    let skorPG = totalPG > 0 ? Math.round((pgBenar / totalPG) * 100) : 0;
    
    // 3. SIMPAN JAWABAN terlebih dahulu dengan marker token; jika tahap berikutnya
    // gagal, permintaan ulang akan mengenali marker dan tidak membuat duplikat.
    const answerRow = [
      new Date(), cleanNis, JSON.stringify(cleanAnswers), skorPG, mapel,
      '', '', taAktif, 'TERKIRIM'
    ];
    while (answerRow.length < tokenColumn - 1) answerRow.push('');
    answerRow[tokenColumn - 1] = cleanToken;
    // Kunci global hanya pada pemeriksaan duplikasi terakhir dan penulisan final.
    submitLock.waitLock(10000);
    submitLockHeld = true;
      
    const latestLast = sheetJwb.getLastRow();
    if (latestLast > 1) {
      const latestNis = sheetJwb.getRange(2, 2, latestLast - 1, 1).getDisplayValues();
      const latestTokens = sheetJwb.getRange(2, tokenColumn, latestLast - 1, 1).getDisplayValues();
      for (let i = 0; i < latestNis.length; i++) {
        if (String(latestNis[i][0] || '').trim() === cleanNis &&
            String(latestTokens[i][0] || '').trim().toUpperCase() === cleanToken) {
          const savedScore = Number(sheetJwb.getRange(i + 2, 4).getValue()) || 0;
          const savedAnswers = sheetJwb.getRange(i + 2, 3).getValue();
          sheetPenggunaan.getRange(usageRowNumber, 4).setValue('SELESAI');
          sheetPenggunaan.getRange(usageRowNumber, 6).setValue(new Date());
          sheetSiswa.getRange(studentRowNumber, 6, 1, 3).setValues([['SELESAI', false, '']]);
          sheetSiswa.getRange(studentRowNumber, 10).setValue(new Date());
          SpreadsheetApp.flush();
          submitLock.releaseLock();
          submitLockHeld = false;
          _deleteDraftJawabanUjian_(cleanNis, cleanToken);
          const savedSummary = _ringkasanPGDariJawabanTersimpan_(sheetSoal, mapel, kelasToken, jurusanToken, jenisToken, taAktif, savedAnswers);
          return {
            status: 'success',
            skorAkhir: savedScore,
            pgBenar: savedSummary.pgBenar,
            totalPG: savedSummary.totalPG,
            message: 'Jawaban sudah tersimpan sebelumnya.'
          };
        }
      }
    }
    const liveUsageStatus = String(sheetPenggunaan.getRange(usageRowNumber, 4).getDisplayValue() || '').trim().toUpperCase();
    if (liveUsageStatus !== 'PROSES') return { status: 'error', message: 'Sesi ujian sudah tidak aktif. Hubungi pengawas jika jawaban belum tercatat.' };

    sheetJwb.appendRow(answerRow);

    // 4. UPDATE STATUS SISWA & CATAT WAKTU SELESAI setelah jawaban tersimpan.
    sheetSiswa.getRange(studentRowNumber, 6, 1, 3).setValues([['SELESAI', false, '']]);
    sheetSiswa.getRange(studentRowNumber, 10).setValue(new Date());

    // 5. UPDATE STATUS TOKEN DI SHEET PENGGUNAAN_TOKEN
    sheetPenggunaan.getRange(usageRowNumber, 4).setValue('SELESAI');
    sheetPenggunaan.getRange(usageRowNumber, 6).setValue(new Date());
    SpreadsheetApp.flush();
    submitLock.releaseLock();
    submitLockHeld = false;
    _deleteDraftJawabanUjian_(cleanNis, cleanToken);
    
    return {
      status: 'success',
      skorAkhir: skorPG,
      pgBenar: pgBenar,
      totalPG: totalPG,
      message: 'Jawaban berhasil dikumpulkan'
    };
    
  } catch(err) {
    return { status: 'error', message: err && err.message ? err.message : 'Gagal mengumpulkan jawaban.' };
  } finally {
    if (submitLockHeld) { try { submitLock.releaseLock(); } catch (releaseError) {} }
  }
}
function bukaKunciServer(nis) {
  const startedAt = Date.now();
  try {
    const key = String(nis || '').trim();
    if (!key) return { status: 'error', message: 'NIS siswa tidak valid.' };

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', message: 'Sheet Akun_Siswa tidak ditemukan.' };

    // Cari NIS secara utuh dengan membaca kolom identitas saja.
    const lastStudentRow = sheet.getLastRow();
    if (lastStudentRow < 2) return { status: 'error', message: 'Siswa tidak ditemukan.' };
    const nisValues = sheet.getRange(2, 1, lastStudentRow - 1, 1).getValues();
    let row = 0;
    for (let i = 0; i < nisValues.length; i++) {
      if (String(nisValues[i][0] || '').trim() === key) { row = i + 2; break; }
    }
    if (!row) return { status: 'error', message: 'NIS ' + key + ' tidak ditemukan pada Akun_Siswa.' };

    // Kolom F:K = Status_Ujian, IsLocked, Mapel, Waktu_Mulai, Waktu_Selesai, Alasan.
    const statusRange = sheet.getRange(row, 6, 1, 6);
    const statusValues = statusRange.getValues()[0];
    statusValues[0] = '';       // F: hitung ulang status sesi aktif
    statusValues[1] = false;    // G: IsLocked benar-benar dihapus
    statusValues[5] = '';       // K: Alasan_Terkunci

    // Satu pembacaan bulk A:D menggantikan TextFinder.findAll() + banyak getRange().
    // Status sesi yang masih berjalan tetap dipertahankan.
    const usageSheet = ss.getSheetByName('Penggunaan_Token');
    if (usageSheet) {
      const lastUsageRow = usageSheet.getLastRow();
      if (lastUsageRow >= 2) {
        const usageRows = usageSheet.getRange(2, 1, lastUsageRow - 1, 4).getValues();
        for (let i = usageRows.length - 1; i >= 0; i--) {
          if (String(usageRows[i][0] || '').trim() !== key) continue;
          const usageStatus = String(usageRows[i][3] || '').trim().toUpperCase();
          if (usageStatus === 'PROSES' || usageStatus === 'SEDANG UJIAN') {
            statusValues[0] = 'SEDANG UJIAN';
            break;
          }
        }
      }
    }

    statusRange.setValues([statusValues]);
    SpreadsheetApp.flush();

    // Tetap verifikasi nilai yang tersimpan agar tidak mengirim sukses palsu.
    const verified = statusRange.getValues()[0];
    const stillLocked = verified[1] === true || String(verified[1] || '').trim().toUpperCase() === 'TRUE';
    if (stillLocked) {
      return { status: 'error', message: 'Perubahan belum tersimpan. IsLocked masih TRUE pada baris ' + row + '.' };
    }

    const durationMs = Date.now() - startedAt;
    console.log('Buka kunci terverifikasi untuk NIS ' + key + ' dalam ' + durationMs + ' ms');
    return {
      status: 'success',
      unlocked: true,
      isLocked: false,
      statusUjian: String(verified[0] || ''),
      message: 'Kunci berhasil dibuka dan sudah diverifikasi.',
      durationMs: durationMs
    };
  } catch (err) {
    console.error('Error bukaKunciServer:', err);
    return { status: 'error', unlocked: false, message: err && err.message ? err.message : 'Gagal membuka kunci siswa.' };
  }
}
function bukaKunciSemuaSiswaAdmin() {
  const startedAt = Date.now();
  // Tidak memakai ScriptLock global agar tidak menahan submitUjian atau RPC lain.
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', message: 'Sheet Akun_Siswa tidak ditemukan.' };
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { status: 'success', unlockedCount: 0, skippedInactiveCount: 0, message: 'Belum ada data siswa.' };
    }

    const studentCount = lastRow - 1;
    // Baca hanya kolom A:G: NIS, status akses, status ujian, dan IsLocked.
    const students = sheet.getRange(2, 1, studentCount, 7).getValues();
    const targets = [];
    let skippedInactiveCount = 0;
    for (let i = 0; i < students.length; i++) {
      const row = students[i];
      const nis = String(row[0] || '').trim();
      if (!nis) continue;
      const accessStatus = String(row[3] || '').trim().toUpperCase();
      if (accessStatus === 'NON AKTIF') {
        if (row[6] === true || String(row[6] || '').trim().toUpperCase() === 'TRUE') skippedInactiveCount++;
        continue;
      }
      const isLocked = row[6] === true || String(row[6] || '').trim().toUpperCase() === 'TRUE';
      if (isLocked) targets.push({ rowNumber: i + 2, nis: nis, restoreExamStatus: '' });
    }

    if (!targets.length) {
      return {
        status: 'success',
        unlockedCount: 0,
        skippedInactiveCount: skippedInactiveCount,
        durationMs: Date.now() - startedAt,
        message: 'Tidak ada siswa aktif yang sedang terkunci.'
      };
    }

    // Satu pembacaan A:D untuk mempertahankan status sesi yang masih berjalan.
    const usageSheet = ss.getSheetByName('Penggunaan_Token');
    const activeSessionNis = new Set();
    if (usageSheet) {
      const lastUsageRow = usageSheet.getLastRow();
      if (lastUsageRow >= 2) {
        const usageRows = usageSheet.getRange(2, 1, lastUsageRow - 1, 4).getValues();
        for (let i = 0; i < usageRows.length; i++) {
          const usageNis = String(usageRows[i][0] || '').trim();
          const usageStatus = String(usageRows[i][3] || '').trim().toUpperCase();
          if (usageNis && (usageStatus === 'PROSES' || usageStatus === 'SEDANG UJIAN')) activeSessionNis.add(usageNis);
        }
      }
    }
    targets.forEach(item => {
      item.restoreExamStatus = activeSessionNis.has(item.nis) ? 'SEDANG UJIAN' : '';
    });

    // Kelompokkan baris berurutan. Hanya kolom F:G dan K yang disentuh.
    // Kolom H:J (mapel/waktu sesi) tidak ditulis ulang.
    const runs = [];
    targets.forEach(item => {
      const lastRun = runs[runs.length - 1];
      if (lastRun && item.rowNumber === lastRun.endRow + 1) {
        lastRun.items.push(item);
        lastRun.endRow = item.rowNumber;
      } else {
        runs.push({ startRow: item.rowNumber, endRow: item.rowNumber, items: [item] });
      }
    });
    runs.forEach(run => {
      const statusAndLockValues = run.items.map(item => [item.restoreExamStatus, false]);
      sheet.getRange(run.startRow, 6, run.items.length, 2).setValues(statusAndLockValues);
      sheet.getRange(run.startRow, 11, run.items.length, 1).clearContent();
    });

    SpreadsheetApp.flush();
    const verifiedLocks = sheet.getRange(2, 7, studentCount, 1).getValues();
    const failedTargets = targets.filter(item => {
      const value = verifiedLocks[item.rowNumber - 2][0];
      return value === true || String(value || '').trim().toUpperCase() === 'TRUE';
    });
    const unlockedCount = targets.length - failedTargets.length;
    const durationMs = Date.now() - startedAt;
    console.log('Buka kunci massal Admin: ' + unlockedCount + '/' + targets.length + ' siswa terverifikasi dalam ' + durationMs + ' ms.');

    if (failedTargets.length) {
      return {
        status: 'error',
        unlockedCount: unlockedCount,
        failedCount: failedTargets.length,
        skippedInactiveCount: skippedInactiveCount,
        durationMs: durationMs,
        message: unlockedCount + ' siswa berhasil dibuka, tetapi ' + failedTargets.length + ' siswa masih terdeteksi terkunci. Periksa kembali daftar Monitoring.'
      };
    }
    return {
      status: 'success',
      unlockedCount: unlockedCount,
      skippedInactiveCount: skippedInactiveCount,
      activeSessionCount: targets.filter(item => item.restoreExamStatus === 'SEDANG UJIAN').length,
      durationMs: durationMs,
      message: unlockedCount + ' siswa berhasil dibuka kuncinya.'
    };
  } catch (err) {
    console.error('Error bukaKunciSemuaSiswaAdmin:', err);
    return { status: 'error', message: err && err.message ? err.message : 'Gagal membuka kunci semua siswa.' };
  }
}

function getDataAdminPencarian(keyword) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName("Akun_Siswa");
  if(!sheet) return [];
  const data = sheet.getDataRange().getValues();
  const results = [];
  const kw = keyword ? keyword.toString().toLowerCase() : "";

  for (let i = 1; i < data.length; i++) {
    let username = data[i][0] ? data[i][0].toString().trim() : "";
    if(!username) continue;
    let statusAkses = data[i][2] || "AKTIF";
    let kelas = data[i][3] || "";
    let isLocked = data[i][5] === true || data[i][5] === "TRUE";
    
    if (kw === "" || username.toLowerCase().includes(kw) || kelas.toLowerCase().includes(kw)) {
      results.push({ username: username, statusAkses: statusAkses, kelas: kelas, isLocked: isLocked });
    }
  }
  return results;
}

function updateStatusSiswaServer(username, statusBaru) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName("Akun_Siswa");
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === String(username).trim()) {
      sheet.getRange(i + 1, 4).setValue(statusBaru); // ✅ Kolom D: Status Akses
      return { status: 'success', message: 'Status diubah.' };
    }
  }  return { status: 'error', message: 'Siswa tidak ditemukan' };
}

    function lockSiswa(nis, alasan, sumber) {
    try {
    // ✅ GATE ANTI-CHEAT: kunci otomatis (Sistem) pada mode REMOTE → hanya peringatan
    const srcLock = String(sumber || 'Sistem').trim();
    if (srcLock !== 'Admin' && srcLock !== 'Pengawas' && getModeUjianSiswa(nis) === 'REMOTE') {
    return catatPeringatanRemote(nis, alasan);
    }
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    const data = sheet.getDataRange().getValues();
    let namaSiswa = '-';
    let mapelSiswa = '-';
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(nis).trim()) {
        namaSiswa = String(data[i][1] || '-').trim();
        mapelSiswa = String(data[i][7] || '-').trim(); // Kolom H
        
        // Update status terkunci di Akun_Siswa
        sheet.getRange(i + 1, 6).setValue('TERKUNCI'); // F: Status
        sheet.getRange(i + 1, 7).setValue('TRUE');     // G: IsLocked
        sheet.getRange(i + 1, 11).setValue(String(alasan || 'Melanggar peraturan').substring(0, 200)); // K: Alasan
        
        // ✅ CATAT KE LOG PELANGGARAN
        let sheetLog = ss.getSheetByName('Log_Pelanggaran');
        if (!sheetLog) {
          sheetLog = ss.insertSheet('Log_Pelanggaran');
          sheetLog.appendRow(['Timestamp', 'NIS', 'Nama', 'Mapel', 'Alasan', 'Sumber']);
        }
        sheetLog.appendRow([new Date(), nis, namaSiswa, mapelSiswa, alasan || 'Melanggar peraturan', sumber || 'Sistem']);
        try { _buatNotifikasiSistem_('ADMIN','','INSIDEN','TINGGI','Siswa terkunci: '+namaSiswa,'NIS '+nis+' • '+mapelSiswa+' • '+(alasan||'Melanggar peraturan'),'/admin.html?tab=monitoring',sumber||'Sistem'); }
        catch(notificationError) { console.error('Notifikasi insiden gagal:',notificationError); }
        
        SpreadsheetApp.flush();
        return { status: 'success', message: 'Siswa berhasil dikunci' };
      }
    }
    return { status: 'error', message: 'Siswa tidak ditemukan' };
  } catch (err) {
    console.error('Error lockSiswa:', err);
    return { status: 'error', message: err.message };
  }
}

function kickSesiUjian(nis, token, sumber) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const cleanNis = String(nis || '').trim();
    const cleanToken = String(token || '').trim().toUpperCase();
    const actor = String(sumber || '').trim();
    if (!cleanNis || !cleanToken) return { status: 'error', message: 'Identitas siswa/token tidak lengkap.' };
    if (actor !== 'Admin' && actor !== 'Pengawas') return { status: 'error', message: 'Sumber tindakan tidak diizinkan.' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shUse = ss.getSheetByName('Penggunaan_Token');
    const shToken = ss.getSheetByName('Token');
    const shSiswa = ss.getSheetByName('Akun_Siswa');
    if (!shUse || !shToken || !shSiswa) return { status: 'error', message: 'Database sesi tidak lengkap.' };
    const tokenRows = shToken.getDataRange().getValues();
    let tokenRow = null;
    for (let i = 1; i < tokenRows.length; i++) if (String(tokenRows[i][0] || '').trim().toUpperCase() === cleanToken) { tokenRow = tokenRows[i]; break; }
    if (!tokenRow) return { status: 'error', message: 'Token tidak ditemukan.' };
    const startDate = tokenRow[5] instanceof Date ? new Date(tokenRow[5]) : new Date(tokenRow[5]);
    let endDate;
    const endTimeRaw = tokenRow[7];
    const endTime = endTimeRaw instanceof Date ? Utilities.formatDate(endTimeRaw, Session.getScriptTimeZone(), 'HH:mm') : String(endTimeRaw || '').trim();
    const hm = endTime.split(':');
    if (tokenRow[10]) {
      const lastDate = tokenRow[10] instanceof Date ? new Date(tokenRow[10]) : new Date(tokenRow[10]);
      endDate = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate(), Number(hm[0]) || 23, Number(hm[1]) || 59, 59);
    } else {
      endDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), Number(hm[0]), Number(hm[1]), 59);
    }
    if (isNaN(endDate.getTime()) || Date.now() <= endDate.getTime()) return { status: 'error', message: 'Siswa hanya dapat di-kick setelah jam token ujian berakhir.' };
    const useRows = shUse.getDataRange().getDisplayValues();
    let useRow = 0;
    for (let i = useRows.length - 1; i >= 1; i--) {
      if (String(useRows[i][0] || '').trim() === cleanNis && String(useRows[i][1] || '').trim().toUpperCase() === cleanToken) {
        if (['PROSES','TIMEOUT'].includes(String(useRows[i][3] || '').trim().toUpperCase())) { useRow = i + 1; break; }
        if (String(useRows[i][3] || '').trim().toUpperCase() === 'KICKED') return { status: 'success', message: 'Sesi siswa sudah diakhiri sebelumnya.' };
      }
    }
    if (!useRow) return { status: 'error', message: 'Sesi aktif siswa untuk token ini tidak ditemukan.' };
    shUse.getRange(useRow, 4).setValue('KICKED');
    shUse.getRange(useRow, 6).setValue(new Date());
    const siswaRows = shSiswa.getDataRange().getValues();
    for (let i = 1; i < siswaRows.length; i++) {
      if (String(siswaRows[i][0] || '').trim() === cleanNis) {
        shSiswa.getRange(i + 1, 6).setValue('');
        shSiswa.getRange(i + 1, 7).setValue(false);
        shSiswa.getRange(i + 1, 8).setValue('');
        shSiswa.getRange(i + 1, 9).setValue('');
        shSiswa.getRange(i + 1, 11).setValue('');
        break;
      }
    }
    const draft = ss.getSheetByName('Draft_Jawaban');
    if (draft && draft.getLastRow() > 1) {
      if (draft.getLastColumn() < 6) draft.getRange(1, 6).setValue('Expires_At');
      const drows = draft.getRange(2, 1, draft.getLastRow() - 1, 2).getDisplayValues();
      for (let i = drows.length - 1; i >= 0; i--) {
        if (String(drows[i][0] || '').trim() === cleanNis && String(drows[i][1] || '').trim().toUpperCase() === cleanToken) {
          draft.getRange(i + 2, 6).setValue(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
        }
      }
    }
    SpreadsheetApp.flush();
    return { status: 'success', message: 'Sesi diakhiri. Draft jawaban dipertahankan selama 7 hari.' };
  } catch (err) {
    return { status: 'error', message: err.message || 'Gagal mengakhiri sesi siswa.' };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

function checkSiswaLocked(nis, token) {
  try {
    const key = String(nis || '').trim();
    if (!key) return { status: 'error', locked: true, alasan: 'Identitas siswa tidak tersedia.' };

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', locked: true, alasan: 'Sheet Akun_Siswa tidak ditemukan.' };

    // Cari NIS di kolom A, lalu baca hanya kolom G:K pada baris siswa tersebut.
    const studentLastRow = sheet.getLastRow();
    if (studentLastRow < 2) {
      return { status: 'error', locked: true, alasan: 'Data siswa tidak ditemukan saat memeriksa status kunci.' };
    }
    const studentMatch = sheet.getRange(2, 1, studentLastRow - 1, 1)
      .createTextFinder(key).matchCase(true).matchEntireCell(true).findNext();
    if (!studentMatch) {
      return { status: 'error', locked: true, alasan: 'Data siswa tidak ditemukan saat memeriksa status kunci.' };
    }

    const studentState = sheet.getRange(studentMatch.getRow(), 7, 1, 5).getValues()[0];
    const isLocked = studentState[0]; // Kolom G: IsLocked
    const locked = isLocked === true || String(isLocked || '').trim().toUpperCase() === 'TRUE';
    const alasan = String(studentState[4] || '').trim(); // Kolom K: Alasan_Terkunci
    let kicked = false;

    if (token) {
      const shUse = ss.getSheetByName('Penggunaan_Token');
      const usageLastRow = shUse ? shUse.getLastRow() : 0;
      if (usageLastRow > 1) {
        // Cari baris milik NIS ini saja; telusuri dari yang terbaru agar status sesi aktif tetap tepat.
        const usageMatches = shUse.getRange(2, 1, usageLastRow - 1, 1)
          .createTextFinder(key).matchCase(true).matchEntireCell(true).findAll();
        const expectedToken = String(token).trim().toUpperCase();
        for (let j = usageMatches.length - 1; j >= 0; j--) {
          const usageRow = usageMatches[j].getRow();
          const usageState = shUse.getRange(usageRow, 2, 1, 3).getDisplayValues()[0];
          if (String(usageState[0] || '').trim().toUpperCase() !== expectedToken) continue;
          kicked = String(usageState[2] || '').trim().toUpperCase() === 'KICKED';
          break;
        }
      }
    }
    return { status: 'success', locked: locked, alasan: alasan, kicked: kicked };
  } catch (err) {
    console.error('Error checkSiswaLocked:', err);
    // Fail-closed: kesalahan baca tidak boleh dianggap sebagai status unlocked.
    return { status: 'error', locked: true, alasan: 'Gagal memeriksa status kunci. Sistem akan mencoba kembali.' };
  }
}

function simpanPengaturan(namaBaru, logoBase64) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Settings');
  const data = sheet.getDataRange().getValues();
  for(let i=0; i<data.length; i++) {
    if(data[i][0] === 'school_name') sheet.getRange(i+1, 2).setValue(namaBaru);
    if(data[i][0] === 'school_logo' && logoBase64 && logoBase64.length > 20) {
    if (logoBase64.length > 49000) {
      return { status: 'error', message: 'Logo melebihi batas 50.000 karakter sel Google Sheets. Gunakan gambar yang lebih kecil (sistem admin terbaru sudah mengompres otomatis).' };
    }
    sheet.getRange(i+1, 2).setValue(logoBase64);
  }
  }
  return {status: 'success', message: 'Pengaturan diperbarui.'};
}

// 4. Ambil Master Mapel (untuk Dropdown Input Soal)
function getMasterMapel() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Master_Mapel');
    if (!sheet) return [];
    return sheet.getDataRange().getValues();
  } catch (e) {
    return [];
  }
}

function getListKoreksi(usernameGuru) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetJawaban = ss.getSheetByName('Jawaban');
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetNilaiEsai = ss.getSheetByName('Nilai_Esai');
    const sheetToken = ss.getSheetByName('Token');
    const questionIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const tokenIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJawaban);
    if (!sheetJawaban || !sheetSoal) return [];

    const dataJawaban = sheetJawaban.getDataRange().getValues();
    const dataSoal = sheetSoal.getDataRange().getValues();
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];

    // Nilai esai: key nis_soal -> {nilai, waktu}. Baris ARSIP dilewati, key di-trim.
    const nilaiEsaiMap = {};
    if (sheetNilaiEsai) {
      const dE = sheetNilaiEsai.getDataRange().getValues();
      for (let i = 1; i < dE.length; i++) {
        const scoreQuestionMeta = questionIndex.byId[String(dE[i][1] || '').trim()];
        if (!scoreQuestionMeta || scoreQuestionMeta.status === 'ARSIP') continue;
        const k = String(dE[i][0] || '').trim() + '_' + String(dE[i][1] || '').trim();
        nilaiEsaiMap[k] = {
          nilai: dE[i][2],
          waktu: dE[i][4] ? new Date(dE[i][4]).getTime() : 0
        };
      }
    }

    // Soal esai aktif; wajib dibatasi oleh mapel guru di server.
    const user = String(usernameGuru || '').trim();
    if (!user) return [];
    const sheetAksesGuru = ss.getSheetByName('Akses_Guru');
    const dataAksesGuru = sheetAksesGuru ? sheetAksesGuru.getDataRange().getValues() : [];
    const aksesRules = dataAksesGuru.slice(1).filter(r => String(r[0] || '').trim() === user).map(r => ({
      mapel: String(r[1] || '').trim(), kelas: String(r[2] || '').trim(), jurusan: String(r[3] || '').trim()
    })).filter(r => r.mapel);
    if (!aksesRules.length) return [];
    const soalEsai = [];
    for (let i = 1; i < dataSoal.length; i++) {
      if (String(dataSoal[i][2] || '').toLowerCase().trim() !== 'esai') continue;
      if (String(dataSoal[i][22] || '').trim().toUpperCase() === 'ARSIP') continue;
      const mapelSoal = String(dataSoal[i][10] || '').trim();
      const kelasSoal = String(dataSoal[i][11] || '').trim();
      const jurusanSoal = String(dataSoal[i][12] || 'Semua').trim();
      const punyaAkses = aksesRules.some(rule => {
        if (rule.mapel !== mapelSoal) return false;
        if (rule.kelas && kelasSoal && !_cbtClassMatches_(kelasSoal, rule.kelas)) return false;
        if (!rule.jurusan || rule.jurusan.toLowerCase() === 'semua') return true;
        return jurusanSoal === rule.jurusan || jurusanSoal.split(',').map(v => v.trim()).includes(rule.jurusan);
      });
      if (!punyaAkses) continue;
      soalEsai.push({
        id: String(dataSoal[i][0]).trim(),
        pertanyaan: String(dataSoal[i][3] || ''),
        mapel: String(dataSoal[i][10] || '').trim(),
        kelas: String(dataSoal[i][11] || '').trim(),
        jurusan: String(dataSoal[i][12] || 'Semua').trim(),
        jenisUjian: _cbtNormalisasiJenisUjianArsip_(dataSoal[i][19]),
        tahunAjaran: String(dataSoal[i][21] || '').trim(),
        gambarSoal: String(dataSoal[i][13] || '').trim()
      });
    }

    const siswaMap = {};
    for (let i = 1; i < dataSiswa.length; i++) {
      siswaMap[String(dataSiswa[i][0]).trim()] = {
        nama: String(dataSiswa[i][1] || ''),
        kelas: String(dataSiswa[i][4] || '')
      };
    }

    // Jawaban TERBARU menang. Baris ARSIP dilewati.
    const itemMap = {};
    for (let i = 1; i < dataJawaban.length; i++) {
      const submitStatus = String(dataJawaban[i][8] || '').trim().toUpperCase();
      if (submitStatus !== 'TERKIRIM' && submitStatus !== 'AKTIF' && submitStatus !== 'ARSIP') continue;
      const submittedAt = dataJawaban[i][0];
      if (!(submittedAt instanceof Date) && isNaN(new Date(submittedAt).getTime())) continue;
      const nis = String(dataJawaban[i][1] || '').trim();
      let mapelUjian = String(dataJawaban[i][4] || '').trim();
      if (!mapelUjian) mapelUjian = inferMapelDariJson(String(dataJawaban[i][2] || ''));
      const taJawaban = String(dataJawaban[i][7] || '').trim();
      const detailRaw = String(dataJawaban[i][2] || '').trim();
      if (!nis || !mapelUjian || !detailRaw || detailRaw === '{}') continue;
      let jm = {};
      try { jm = JSON.parse(detailRaw); } catch (e) { continue; }
      const waktuJwb = dataJawaban[i][0] ? new Date(dataJawaban[i][0]).getTime() : 0;
      const answerContext = _cbtResolveKonteksJawabanUjian_(dataJawaban[i], tokenColumn, tokenIndex, questionIndex);
      if (!answerContext.jenis || answerContext.conflict || !answerContext.tahunAjaran) continue;
      const packageStatus = _cbtStatusArsipPaketUjian_(questionIndex, answerContext.mapel || mapelUjian, answerContext.tahunAjaran, answerContext.jenis);
      const effectivelyArchived = packageStatus ? packageStatus === 'ARSIP' : submitStatus === 'ARSIP';
      if (effectivelyArchived) continue;
      const info = siswaMap[nis] || { nama: 'Unknown', kelas: '-' };

      soalEsai.forEach(soal => {
        if (soal.mapel !== mapelUjian) return;
       if (_cbtNormalisasiJenisUjianArsip_(soal.jenisUjian) !== answerContext.jenis) return;
       if (String(soal.tahunAjaran || '').trim() !== answerContext.tahunAjaran) return;
        const kelasSiswa = String(info.kelas || '').trim();
        if (soal.kelas && kelasSiswa && !_cbtClassMatches_(kelasSiswa, soal.kelas)) return;
        const jurusanSoal = String(soal.jurusan || 'Semua').trim();
        if (jurusanSoal.toLowerCase() !== 'semua' && !jurusanSoal.split(',').map(v => v.trim()).some(j => j && kelasSiswa.toUpperCase().includes(j.toUpperCase()))) return;
        const siswaPunyaAkses = aksesRules.some(rule => {
          if (rule.mapel !== soal.mapel) return false;
          if (rule.kelas && !_cbtClassMatches_(kelasSiswa, rule.kelas)) return false;
          if (rule.jurusan && rule.jurusan.toLowerCase() !== 'semua' && !kelasSiswa.toUpperCase().includes(rule.jurusan.toUpperCase())) return false;
          return true;
        });
        if (!siswaPunyaAkses) return;
        const teks = String(jm[soal.id] || jm['soal_' + soal.id] || '').trim();
        const file = String(jm[soal.id + '_file'] || jm['soal_' + soal.id + '_file'] || '').trim();
        if (!teks && !file) return;

        // Nilai hanya sah jika diberikan SETELAH jawaban ini dikumpulkan
        // (ujian ulang tidak lagi mewarisi nilai percobaan lama)
        const nv = nilaiEsaiMap[nis + '_' + soal.id];
        let nilai = '';
        if (nv && nv.nilai !== '' && nv.nilai !== null && nv.nilai !== undefined &&
            (!nv.waktu || nv.waktu >= waktuJwb)) {
          nilai = nv.nilai;
        }

        itemMap[nis + '_' + soal.id] = {
          username: nis, nama: info.nama, kelas: info.kelas, mapel: mapelUjian,
          jenisUjian: soal.jenisUjian,
          tahunAjaran: answerContext.tahunAjaran || taJawaban || soal.tahunAjaran || '-',
          id: soal.id, pertanyaan: soal.pertanyaan, gambarSoal: soal.gambarSoal,
          jawabanTeks: teks, jawabanFile: file,
          nilai: nilai
        };
      });
    }
    return Object.values(itemMap);
  } catch (e) { console.error('Error getListKoreksi:', e); return []; }
}

// 2. Update Nilai Esai
function updateNilaiEsai(username, soalId, nilai, mapel, usernameGuru) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sh = ss.getSheetByName('Nilai_Esai');
    if (!sh) {
      sh = ss.insertSheet('Nilai_Esai');
      sh.appendRow(['NIS','Soal_ID','Nilai','Mapel','Waktu_Update','Tahun_Ajaran','Status_Arsip']);
    }
    const nis = String(username).trim();
    const sid = String(soalId).trim();

    // Mapel & Tahun Ajaran diambil dari sheet Soal (sumber kebenaran)
    let mp = String(mapel || '').trim();
    let ta = getTahunAjaranAktif();
    const ds = ss.getSheetByName('Soal').getDataRange().getValues();
    for (let i = 1; i < ds.length; i++) {
      if (String(ds[i][0]).trim() === sid) {
        mp = String(ds[i][10] || '').trim() || mp;
        ta = String(ds[i][21] || '').trim() || ta;
        break;
      }
    }
    const guru = String(usernameGuru || '').trim();
    const aksesGuru = ss.getSheetByName('Akses_Guru');
    const aksesRows = aksesGuru ? aksesGuru.getDataRange().getValues() : [];
    const soalTarget = ds.find(r => String(r[0] || '').trim() === sid);
    if (!soalTarget) return { status: 'error', message: 'Soal esai tidak ditemukan.' };
    if (String(soalTarget[22] || '').trim().toUpperCase() === 'ARSIP') return { status: 'error', message: 'Soal ini sudah diarsipkan dan hanya dapat dilihat melalui arsip.' };
    const kelasTarget = soalTarget ? String(soalTarget[11] || '').trim() : '';
    const jurusanTarget = soalTarget ? String(soalTarget[12] || 'Semua').trim() : 'Semua';
    const punyaAkses = aksesRows.slice(1).some(r => {
      if (String(r[0] || '').trim() !== guru || String(r[1] || '').trim() !== mp) return false;
      const k = String(r[2] || '').trim(), j = String(r[3] || '').trim();
      if (k && kelasTarget && !_cbtClassMatches_(kelasTarget, k)) return false;
      if (j && j.toLowerCase() !== 'semua' && jurusanTarget !== j && !jurusanTarget.split(',').map(v => v.trim()).includes(j)) return false;
      return true;
    });
    if (!guru || !punyaAkses) return { status: 'error', message: 'Anda tidak memiliki akses untuk menilai mapel/kelas ini.' };
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const siswaTarget = dataSiswa.slice(1).find(r => String(r[0] || '').trim() === nis);
    if (!siswaTarget) return { status: 'error', message: 'Siswa tidak ditemukan.' };
    const kelasSiswaTarget = String(siswaTarget[4] || '').trim();
    const cocokKelas = !kelasTarget || _cbtClassMatches_(kelasSiswaTarget, kelasTarget);
    const cocokJurusan = !jurusanTarget || jurusanTarget.toLowerCase() === 'semua' || jurusanTarget.split(',').map(v => v.trim()).some(j => j && kelasSiswaTarget.toUpperCase().includes(j.toUpperCase()));
    if (!cocokKelas || !cocokJurusan) return { status: 'error', message: 'Siswa berada di luar kelas/jurusan yang menjadi hak koreksi Anda.' };
    const nilaiNumerik = Number(nilai);
    if (!Number.isFinite(nilaiNumerik) || nilaiNumerik < 0 || nilaiNumerik > 100) {
      return { status: 'error', message: 'Nilai esai harus berada pada rentang 0 sampai 100.' };
    }
    const sheetJawabanAktif = ss.getSheetByName('Jawaban');
    const rowsJawabanAktif = sheetJawabanAktif ? sheetJawabanAktif.getDataRange().getValues() : [];
    let jawabanDitemukan = false;
    for (let i = 1; i < rowsJawabanAktif.length; i++) {
      if (String(rowsJawabanAktif[i][1] || '').trim() !== nis) continue;
      if (String(rowsJawabanAktif[i][4] || '').trim() !== mp) continue;
      // Jawaban yang kolom statusnya salah ARSIP tetap diverifikasi dari ID soal aktif.
      try {
        const jawabanMap = JSON.parse(String(rowsJawabanAktif[i][2] || '{}'));
        if ((jawabanMap && (jawabanMap[sid] || jawabanMap['soal_' + sid] || jawabanMap[sid + '_file'] || jawabanMap['soal_' + sid + '_file']))) {
          jawabanDitemukan = true; break;
        }
      } catch (parseError) {}
    }
    if (!jawabanDitemukan) return { status: 'error', message: 'Jawaban esai siswa untuk soal ini tidak ditemukan.' };

    const d = sh.getDataRange().getValues();
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][0]).trim() === nis && String(d[i][1]).trim() === sid) {
        sh.getRange(i + 1, 3, 1, 3).setValues([[nilaiNumerik, mp, new Date()]]); // C, D, E
        if (!String(d[i][5] || '').trim()) sh.getRange(i + 1, 6).setValue(ta);
        sh.getRange(i + 1, 7).setValue('AKTIF');
        SpreadsheetApp.flush();
        return { status: 'success' };
      }
    }
    sh.appendRow([nis, sid, nilaiNumerik, mp, new Date(), ta, 'AKTIF']);
    SpreadsheetApp.flush();
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.message };
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function topVote(v) {
  let best = '', n = 0;
  for (const k in v) if (v[k] > n) { n = v[k]; best = k; }
  return best;
}

// 3. Ambil Mapel Akses Guru


function _cbtBangunRekapNilaiGuru_(usernameGuru, archived, tahunFilter, jenisFilter) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetJawaban = ss.getSheetByName('Jawaban');
    const sheetAkses = ss.getSheetByName('Akses_Guru');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetEsai = ss.getSheetByName('Nilai_Esai');
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetToken = ss.getSheetByName('Token');
    if (!sheetJawaban || !sheetAkses || !sheetSoal) return [];
    const accessRows = sheetAkses.getDataRange().getValues();
    const rules = accessRows.slice(1).filter(r => String(r[0] || '').trim() === String(usernameGuru || '').trim()).map(r => ({ mapel:String(r[1] || '').trim(), kelas:String(r[2] || '').trim(), jurusan:String(r[3] || '').trim() })).filter(r => r.mapel);
    if (!rules.length) return [];
    function hasAccess(mapel, kelas) {
      return _cbtGuruPunyaAksesArsip_(rules, mapel, kelas, '');
    }
    const students = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const studentMap = Object.create(null);
    for (let i = 1; i < students.length; i++) {
      const nis = String(students[i][0] || '').trim();
      if (nis) studentMap[nis] = { nama:String(students[i][1] || '').trim(), kelas:String(students[i][4] || '').trim() };
    }
    const questionIndex = _cbtBuildIndexSoalUjian_(sheetSoal);
    const tokenIndex = _cbtBuildIndexTokenUjian_(sheetToken);
    const tokenColumn = _cbtCariKolomTokenJawaban_(sheetJawaban);
    const groups = Object.create(null);
    const essayGroups = Object.create(null);
    const answerRows = sheetJawaban.getDataRange().getValues();
    for (let i = 1; i < answerRows.length; i++) {
      const row = answerRows[i];
      const status = String(row[8] || '').trim().toUpperCase();
      if (status !== 'ARSIP' && status !== 'TERKIRIM' && status !== 'AKTIF') continue;
      const nis = String(row[1] || '').trim();
      const info = studentMap[nis];
      if (!nis || !info) continue;
      const ctx = _cbtResolveKonteksJawabanUjian_(row, tokenColumn, tokenIndex, questionIndex);
      const mapel = ctx.mapel || String(row[4] || '').trim();
      const ta = ctx.tahunAjaran || String(row[7] || '').trim();
      const jenis = ctx.jenis;
      if (!mapel || !jenis || ctx.conflict || !hasAccess(mapel, info.kelas)) continue;
      if (!_cbtCocokFilterTahunAjaran_(ta, tahunFilter || 'SEMUA') || !_cbtCocokFilterJenisUjian_(jenis, jenisFilter || 'SEMUA')) continue;
      const packageStatus = _cbtStatusArsipPaketUjian_(questionIndex, mapel, ta, jenis);
      const effectivelyArchived = packageStatus ? packageStatus === 'ARSIP' : status === 'ARSIP';
      if (effectivelyArchived !== !!archived) continue;
      const detail = row[2];
      let parsed = detail;
      try { if (typeof detail === 'string') parsed = JSON.parse(detail || '{}'); } catch (e) { continue; }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
      const key = _cbtBuatKunciNilaiUjian_(nis, mapel, jenis, ta);
      if (!groups[key]) groups[key] = { nis:nis, mapel:mapel, jenis:jenis, tahunAjaran:ta, attempts:0, bestPG:-1, waktu:null };
      groups[key].attempts++;
      const pg = parseFloat(row[3]) || 0;
      if (pg > groups[key].bestPG) { groups[key].bestPG = pg; groups[key].waktu = row[0] ? new Date(row[0]).toLocaleString('id-ID') : '-'; }
    }
    if (sheetEsai) {
      const essayRows = sheetEsai.getDataRange().getValues();
      for (let i = 1; i < essayRows.length; i++) {
        const row = essayRows[i];
        const nis = String(row[0] || '').trim();
        const soalId = String(row[1] || '').trim();
        const nilai = Number(row[2]);
        const mapel = String(row[3] || '').trim();
        const meta = questionIndex.byId[soalId];
        const info = studentMap[nis];
        if (!nis || !mapel || !info || !meta || meta.mapel !== mapel || !Number.isFinite(nilai) || !hasAccess(mapel, info.kelas)) continue;
        const questionArchived = meta.status === 'ARSIP';
        if (questionArchived !== !!archived) continue;
        const jenis = meta.jenis;
        const ta = String(row[5] || '').trim() || meta.tahunAjaran;
        if (!jenis || !_cbtCocokFilterTahunAjaran_(ta, tahunFilter || 'SEMUA') || !_cbtCocokFilterJenisUjian_(jenis, jenisFilter || 'SEMUA')) continue;
        const key = _cbtBuatKunciNilaiUjian_(nis, mapel, jenis, ta);
        if (!essayGroups[key]) essayGroups[key] = { nis:nis, mapel:mapel, jenis:jenis, tahunAjaran:ta, sum:0, n:0 };
        essayGroups[key].sum += nilai;
        essayGroups[key].n++;
      }
    }
    const result = [];
    const resultKeys = Object.create(null);
    Object.keys(groups).forEach(function(key) { resultKeys[key] = true; });
    Object.keys(essayGroups).forEach(function(key) { resultKeys[key] = true; });
    Object.keys(resultKeys).forEach(function(key) {
      const g = groups[key] || essayGroups[key];
      const info = studentMap[g.nis] || { nama:g.nis, kelas:'-' };
      const essay = essayGroups[key];
      const hasEssay = !!(essay && essay.n);
      const nilaiEsai = hasEssay ? Math.round(essay.sum / essay.n) : 0;
      const nilaiPG = groups[key] && groups[key].bestPG >= 0 ? groups[key].bestPG : 0;
      const nilaiAkhir = hasEssay ? Math.round(0.5 * nilaiPG + 0.5 * nilaiEsai) : nilaiPG;
      result.push({
        waktu:g.waktu || '-',
        nis:g.nis,
        nama:info.nama,
        kelas:info.kelas,
        mapel:g.mapel,
        jenisUjian:g.jenis,
        tahunAjaran:g.tahunAjaran || '-',
        nilaiPG:nilaiPG,
        nilaiEsai:nilaiEsai,
        nilaiAkhir:nilaiAkhir,
        jumlahPercobaan:g.attempts || 0
      });
    });
    result.sort((a,b) => String(a.nama || '').localeCompare(String(b.nama || '')) || String(a.jenisUjian).localeCompare(String(b.jenisUjian)) || String(a.tahunAjaran).localeCompare(String(b.tahunAjaran)));
    return result;
  } catch (e) { Logger.log('Error rekap nilai guru: ' + (e && e.message ? e.message : e)); return []; }
}

function getRekapNilai(usernameGuru) {
  return _cbtBangunRekapNilaiGuru_(usernameGuru, false, 'SEMUA', 'SEMUA');
}

// ==========================================
// FUNGSI UTAMA: Get Ujian
// ==========================================
function getUjianSekaligus(tokenInput, username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    // 1. Cek Token
    const sheetToken = ss.getSheetByName('Token');
    if (!sheetToken) throw new Error("Sheet Token tidak ditemukan");
    const tokenLastRow = sheetToken.getLastRow();
    const tokenData = tokenLastRow > 0 ? sheetToken.getRange(1, 1, tokenLastRow, 12).getValues() : [];
    let mapel = "", kelas = "", jurusan = "", jenisToken = "", modeToken = "NORMAL", tokenRecord = null;
    const cleanToken = String(tokenInput).trim().toUpperCase();
    for (let i = 1; i < tokenData.length; i++) {
      const tokenRow = tokenData[i];
      if (String(tokenRow[0] || '').trim().toUpperCase() === cleanToken &&
          String(tokenRow[4] || '').trim().toUpperCase() === 'AKTIF') {
        mapel = String(tokenRow[1]).trim();
        kelas = String(tokenRow[2]).trim();
        jurusan = String(tokenRow[3]).trim();
        jenisToken = String(tokenRow[8] || '').trim(); // ✅ Kolom I: Jenis Ujian
        modeToken = (String(tokenRow[9] || 'NORMAL').trim().toUpperCase() || 'NORMAL'); // ✅ Kolom J: Mode
        tokenRecord = tokenRow;
        break;
      }
    }
    if (!mapel) throw new Error("Token tidak valid");
    if (!_cbtTokenTargetAllowsNis_(tokenRecord, username)) throw new Error("Token remedial ini tidak ditujukan untuk akun Anda.");
    // ✅ Blokir akun NON AKTIF
    const sheetSiswaSt = ss.getSheetByName('Akun_Siswa');
    if (sheetSiswaSt) {
      const siswaLastRowSt = sheetSiswaSt.getLastRow();
      const dataSt = siswaLastRowSt > 0 ? sheetSiswaSt.getRange(1, 1, siswaLastRowSt, 11).getValues() : [];
      for (let i = 1; i < dataSt.length; i++) {
        if (String(dataSt[i][0] || '').trim() === String(username).trim()) {
          const stAkun = String(dataSt[i][3] || '').trim().toUpperCase();
          if (stAkun && stAkun !== 'AKTIF') throw new Error("⛔ Akun Anda NON AKTIF. Hubungi administrator.");
          const lockFlag = dataSt[i][6];
          const locked = lockFlag === true || String(lockFlag || '').trim().toUpperCase() === 'TRUE';
          const lockStatus = String(dataSt[i][5] || '').trim().toUpperCase();
          if (locked || lockStatus === 'TERKUNCI') {
            const alasan = String(dataSt[i][10] || '').trim();
            throw new Error('🔒 Akun ujian Anda masih terkunci.' + (alasan ? ' Alasan: ' + alasan + '.' : '') + ' Hubungi pengawas untuk membuka kunci.');
          }
          break;
        }
      }
    }

    // 2. Ambil Soal
    const sheetSoal = ss.getSheetByName('Soal');
    if (!sheetSoal) throw new Error("Sheet Soal tidak ditemukan");
    const soalLastRow = sheetSoal.getLastRow();
    if (soalLastRow < 2) throw new Error('Belum ada soal');
    const allSoalRange = sheetSoal.getRange(1, 1, soalLastRow, 23);
    const allSoal = allSoalRange.getValues();
    // Gunakan nilai tampilan khusus untuk teks soal/pilihan agar format seperti 00044 tetap utuh.
    const allSoalDisplay = allSoalRange.getDisplayValues();
    let filtered = [];
    let examDuration = 90; // Default
    let durationFound = false;
    const taAktif = getTahunAjaranAktif(); // ✅ TA aktif dari Settings
    const idSet = new Set();               // ✅ anti duplikat

    for (let i = 1; i < allSoal.length; i++) {
      const currentRow = allSoal[i];
      const displayRow = allSoalDisplay[i];

      // Teks soal dan opsi memakai nilai tampilan Sheets agar nol di depan tidak hilang.
      let opsiArray = [];
      const rawOpsi = displayRow[4]; 
      if (typeof rawOpsi === 'string' && rawOpsi.trim().startsWith('{') && rawOpsi.includes('"teks"')) {
        try {
          const parsed = JSON.parse(rawOpsi);
          opsiArray = [
            { teks: parsed.A ? parsed.A.teks : '', gambar: parsed.A ? convertDriveLink(parsed.A.gambar) : '' },
            { teks: parsed.B ? parsed.B.teks : '', gambar: parsed.B ? convertDriveLink(parsed.B.gambar) : '' },
            { teks: parsed.C ? parsed.C.teks : '', gambar: parsed.C ? convertDriveLink(parsed.C.gambar) : '' },
            { teks: parsed.D ? parsed.D.teks : '', gambar: parsed.D ? convertDriveLink(parsed.D.gambar) : '' },
            { teks: parsed.E ? parsed.E.teks : '', gambar: parsed.E ? convertDriveLink(parsed.E.gambar) : '' }
          ];
        } catch (e) {
          opsiArray = [{ teks: rawOpsi, gambar: '' }, { teks: '', gambar: '' }, { teks: '', gambar: '' }, { teks: '', gambar: '' }, { teks: '', gambar: '' }];
        }
      } else {
        opsiArray = [
          { teks: String(displayRow[4] || ''), gambar: convertDriveLink(String(currentRow[14] || '')) },
          { teks: String(displayRow[5] || ''), gambar: convertDriveLink(String(currentRow[15] || '')) },
          { teks: String(displayRow[6] || ''), gambar: convertDriveLink(String(currentRow[16] || '')) },
          { teks: String(displayRow[7] || ''), gambar: convertDriveLink(String(currentRow[17] || '')) },
          { teks: String(displayRow[8] || ''), gambar: convertDriveLink(String(currentRow[18] || '')) }
        ];
      }

      // ---------- FILTER SOAL KETAT (ANTI CAMPUR PAKET) ----------
      const soalMapel   = String(currentRow[10] || '').trim();
      const soalKelas   = String(currentRow[11] || '').trim();
      const soalJurusan = String(currentRow[12] || '').trim();
      const soalJenis   = String(currentRow[19] || '').trim();   // Kolom T
      const soalTA      = String(currentRow[21] || '').trim();   // Kolom V
      const soalStatus  = String(currentRow[22] || '').trim().toUpperCase(); // Kolom W
      const soalId      = String(currentRow[0] || '').trim();

      // 1) SKIP soal ARSIP
      if (soalStatus === 'ARSIP') continue;
      // 2) SKIP ID duplikat
      if (idSet.has(soalId)) continue;
      // 3) Mapel & Kelas WAJIB cocok
      if (soalMapel !== mapel || soalKelas !== kelas) continue;
      // 4) Jurusan cocok (atau soal untuk Semua)
      if (!(soalJurusan === jurusan || soalJurusan === 'Semua' || soalJurusan === '')) continue;
      // 5) Tahun ajaran: hanya TA aktif
      if (soalTA && soalTA !== taAktif) continue;
      // 6) JENIS UJIAN: hanya sesuai token (jika token punya jenis)
      if (jenisToken && _cbtNormalisasiJenisUjianArsip_(jenisToken) !== 'SEMUA' && soalJenis && _cbtNormalisasiJenisUjianArsip_(soalJenis) !== _cbtNormalisasiJenisUjianArsip_(jenisToken)) continue;

      idSet.add(soalId);

      // Durasi dari Kolom U
      if (!durationFound) {
        const d = parseInt(currentRow[20]);
        if (d > 0 && !isNaN(d)) {
          examDuration = d;
          durationFound = true;
          console.log('✅ Durasi diambil dari soal ' + mapel + ': ' + d + ' menit');
        }
      }

      filtered.push({
        id: soalId,
        tipe: String(currentRow[2] || 'pg').toLowerCase(),
        tanya: String(displayRow[3]),
        opsi: opsiArray,
        gambarSoal: convertDriveLink(String(currentRow[13] || ''))
      });
    }

    if (filtered.length === 0) throw new Error("Belum ada soal");

    // Acak Soal
    let pg = filtered.filter(s => s.tipe === 'pg');
    let esai = filtered.filter(s => s.tipe === 'esai');
    pg = shuffleArray(pg);
    esai = shuffleArray(esai);
    const finalSoal = [...pg, ...esai];

    // Ambil Jawaban Tersimpan
    const sheetJwb = ss.getSheetByName('Jawaban');
    let saved = {};
    if (sheetJwb && sheetJwb.getLastRow() > 1) {
      const jwbLastRow = sheetJwb.getLastRow();
      const jwbData = jwbLastRow > 1 ? sheetJwb.getRange(2, 2, jwbLastRow - 1, 2).getValues() : [];
      for (let i = 0; i < jwbData.length; i++) {
        if (String(jwbData[i][0]) === String(username)) {
          try {
            const p = JSON.parse(jwbData[i][1]);
            saved[String(jwbData[i][0])] = p.text || p;
          } catch(e) {}
        }
      }
    }

    // Update Status Siswa
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    let isLocked = false;
    if (sheetSiswa) {
      const siswaLastRow = sheetSiswa.getLastRow();
      const siswaData = siswaLastRow > 0 ? sheetSiswa.getRange(1, 1, siswaLastRow, 9).getValues() : [];
      for (let i = 1; i < siswaData.length; i++) {
        if (String(siswaData[i][0]) === String(username)) {
          sheetSiswa.getRange(i + 1, 6).setValue('SEDANG UJIAN');
          sheetSiswa.getRange(i + 1, 8).setValue(mapel);
          sheetSiswa.getRange(i + 1, 9).setValue(new Date());
          isLocked = (String(siswaData[i][6] || '').toUpperCase() === 'TRUE');
          break;
        }
      }
    }

    console.log('⏱️ Durasi akhir yang dikirim: ' + examDuration);

    // Di dalam fungsi getUjianSekaligus
    console.log('⏱️ Durasi akhir yang dikirim: ' + examDuration);
    return {
    status: 'success',
    mapel: mapel,
    soal: finalSoal,
    jawaban: saved,
    isLocked: isLocked,
    durasi: examDuration,
    modeUjian: modeToken // ✅ NORMAL / REMOTE
    };
  } catch (err) {
    console.error('❌ Error getUjianSekaligus:', err);
    return { status: 'error', message: err.message };
  }
}
// Helper Shuffle
function shuffleArray(array) {
  if (!array || array.length === 0) return [];
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
// ==========================================
// MANAJEMEN AKUN (GURU & PENGAWAS)
// ==========================================

// 1. Ambil Data Akun
function getAkunData(role) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheetName = role === 'guru' ? 'Akun_Guru' : 'Akun_Pengawas';
  const sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) return [];
  
  const data = sheet.getDataRange().getDisplayValues();
  const results = [];
  
  // Skip header (i=1)
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) { // Jika username ada
      results.push({
        username: data[i][0],
        password: '', // password tidak pernah dikirim ke browser
        nama: data[i][2],
        status: data[i][3] || 'AKTIF',
        baris: i + 1 // Simpan nomor baris untuk edit/delete
      });
    }
  }
  return results;
}

// 2. Simpan / Tambah Akun Baru
function simpanAkunBaru(role, username, password, nama, status) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheetName = role === 'guru' ? 'Akun_Guru' : 'Akun_Pengawas';
  const sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) return { status: 'error', message: 'Sheet tidak ditemukan' };
  
  // Cek apakah username sudah ada
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString().trim() === username.toString().trim()) {
      return { status: 'error', message: 'Username sudah digunakan!' };
    }
  }
  
  // Tambah baris baru: Username, Password, Nama, Status
  sheet.appendRow([username, _hashCbtPassword_(password), nama, status]);
  return { status: 'success', message: 'Akun berhasil ditambahkan!' };
}

// 3. Edit Akun
function updateAkun(role, oldUsername, password, nama, status) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheetName = role === 'guru' ? 'Akun_Guru' : 'Akun_Pengawas';
    const sheet = ss.getSheetByName(sheetName);
    
    if (!sheet) {
      return { status: 'error', message: 'Sheet ' + sheetName + ' tidak ditemukan!' };
    }

    const data = sheet.getDataRange().getValues();
    
    // Bersihkan input username (hapus spasi depan/belakang, kecilkan huruf)
    const cleanInputUser = String(oldUsername).trim().toLowerCase();
    

    for (let i = 1; i < data.length; i++) {
      // Bersihkan username di sheet juga
      const sheetUser = String(data[i][0] || '').trim().toLowerCase();
      
      // Log baris yang dicek (biar kelihatan di log eksekusi)
      // Logger.log('Mengecek baris ' + (i+1) + ': "' + sheetUser + '"');

      if (sheetUser === cleanInputUser) {
        Logger.log('DITEMUKAN di baris ' + (i+1));
        
        // Update Password (Kolom B / Index 2)
        if (password) _storeCbtPassword_(sheet, i + 1, 2, password);
        // Update Nama (Kolom C / Index 3)
        sheet.getRange(i + 1, 3).setValue(nama);
        // Update Status (Kolom D / Index 4)
        sheet.getRange(i + 1, 4).setValue(status);
        
        return { status: 'success', message: 'Profil berhasil diperbarui!' };
      }
    }
    
    return { status: 'error', message: 'Username "' + oldUsername + '" tidak ditemukan di database.' };
    
  } catch (e) {
    return { status: 'error', message: 'Error sistem: ' + e.message };
  }
}
// 4. Hapus Akun
function hapusAkun(role, username) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheetName = role === 'guru' ? 'Akun_Guru' : 'Akun_Pengawas';
  const sheet = ss.getSheetByName(sheetName);
  
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (data[i][0].toString().trim() === username.toString().trim()) {
      sheet.deleteRow(i + 1);
      return { status: 'success', message: 'Akun berhasil dihapus.' };
    }
  }
  return { status: 'error', message: 'Data tidak ditemukan.' };
}
function resetTokenSiswa(nis, token) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    
    if (!sheetPenggunaan) {
      return { status: 'error', message: 'Sheet Penggunaan_Token tidak ditemukan' };
    }
    
    const data = sheetPenggunaan.getDataRange().getValues();
    let found = false;
    
    for (let i = 1; i < data.length; i++) {
      const dbNIS = String(data[i][0] || '').trim();
      const dbToken = String(data[i][1] || '').trim();
      
      if (dbNIS === nis && dbToken === token) {
      sheetPenggunaan.getRange(i + 1, 4).setValue('RESET');    // D: Status → RESET
      sheetPenggunaan.getRange(i + 1, 6).setValue(new Date()); // F: Waktu_Selesai
      found = true;
      break;
      }
    }
    
    if (found) {
      return { status: 'success', message: 'Token berhasil direset. Siswa bisa mengerjakan ulang.' };
    } else {
      return { status: 'error', message: 'Data tidak ditemukan' };
    }
    
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}
// Ambil riwayat penggunaan token
function getRiwayatPenggunaanToken() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    
    if (!sheetPenggunaan) {
      console.error('Sheet Penggunaan_Token tidak ditemukan!');
      return [];
    }
    
    const dataPenggunaan = sheetPenggunaan.getDataRange().getValues();
    console.log('Total baris di Penggunaan_Token:', dataPenggunaan.length);
    
    if (!sheetSiswa) {
      console.error('Sheet Akun_Siswa tidak ditemukan!');
      return [];
    }
    
    const dataSiswa = sheetSiswa.getDataRange().getValues();
    const hasil = [];
    
    // Loop dari baris 2 (index 1) karena baris 1 adalah header
    for (let i = 1; i < dataPenggunaan.length; i++) {
      const nis = String(dataPenggunaan[i][0] || '').trim(); // Kolom A
      const token = String(dataPenggunaan[i][1] || '').trim(); // Kolom B
      const waktu = dataPenggunaan[i][2]; // Kolom C
      const status = String(dataPenggunaan[i][3] || '').trim(); // Kolom D
      const mapel = String(dataPenggunaan[i][4] || '-').trim(); // Kolom E
      
      
      // Skip baris kosong
      if (!nis && !token) continue;
      
      // Cari nama siswa
      let nama = '-';
      for (let j = 1; j < dataSiswa.length; j++) {
        if (String(dataSiswa[j][0]).trim() === nis) {
          nama = String(dataSiswa[j][1] || '').trim();
          break;
        }
      }
      
      // Format waktu
      let waktuFormatted = '-';
      if (waktu instanceof Date) {
        waktuFormatted = Utilities.formatDate(waktu, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
      } else {
        waktuFormatted = String(waktu);
      }
      
      hasil.push({
        nis: nis,
        nama: nama,
        token: token,
        waktu: waktuFormatted,
        status: status,
        mapel: mapel
      });
    }
    
    console.log('Total data yang ditemukan:', hasil.length);
    
    // Urutkan dari yang terbaru
    hasil.sort((a, b) => {
      try {
        const dateA = new Date(a.waktu.split('/').reverse().join('-'));
        const dateB = new Date(b.waktu.split('/').reverse().join('-'));
        return dateB - dateA;
      } catch(e) {
        return 0;
      }
    });
    
    return hasil;
    
  } catch (err) {
    console.error('❌ Error getRiwayatPenggunaanToken:', err);
    return [];
  }
}

function hapusTokenRiwayat(nis, token) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    
    if (!sheetPenggunaan) {
      return { status: 'error', message: 'Sheet Penggunaan_Token tidak ditemukan' };
    }
    
    const data = sheetPenggunaan.getDataRange().getValues();
    let found = false;
    
    for (let i = 1; i < data.length; i++) {
      const dbNIS = String(data[i][0] || '').trim();
      const dbToken = String(data[i][1] || '').trim();
      
      if (dbNIS === nis && dbToken === token) {
        sheetPenggunaan.deleteRow(i + 1);
        found = true;
        break;
      }
    }
    
    if (found) {
      return { status: 'success', message: 'Riwayat token berhasil dihapus' };
    } else {
      return { status: 'error', message: 'Data tidak ditemukan' };
    }
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

// =========================================================
// 🧹 BERSIHKAN UJIAN SALAH KELAS / SALAH TOKEN
// Menghapus: baris Jawaban, Nilai_Esai, Penggunaan_Token,
// lalu me-reset sesi siswa agar bisa ujian ulang dengan token benar.// =========================================================
function bersihkanUjianSalahKelas(nis, mapel) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const log = [];
    const nisC = String(nis || '').trim();
    const mapelC = String(mapel || '').trim();
    if (!nisC || !mapelC) return { status: 'error', message: 'NIS dan Mapel wajib diisi' };

    // Kumpulan ID soal milik mapel tsb (untuk bersih-bersih Nilai_Esai)
    const idSoalMapel = {};
    const sheetSoal = ss.getSheetByName('Soal');
    if (sheetSoal) {
      const ds = sheetSoal.getDataRange().getValues();
      for (let i = 1; i < ds.length; i++) {
        if (String(ds[i][10] || '').trim() === mapelC) idSoalMapel[String(ds[i][0]).trim()] = true;
      }
    }

    // 1) Hapus baris Jawaban milik siswa untuk mapel tsb
    const sheetJwb = ss.getSheetByName('Jawaban');
    if (sheetJwb) {
      const d = sheetJwb.getDataRange().getValues();
      for (let i = d.length - 1; i >= 1; i--) {
        if (String(d[i][1] || '').trim() === nisC && String(d[i][4] || '').trim() === mapelC) {
          sheetJwb.deleteRow(i + 1);
          log.push('Jawaban baris ' + (i + 1));
        }
      }
    }

    // 2) Hapus Nilai_Esai milik siswa untuk soal-soal mapel tsb
    const sheetEsai = ss.getSheetByName('Nilai_Esai');
    if (sheetEsai) {
      const de = sheetEsai.getDataRange().getValues();
      for (let i = de.length - 1; i >= 1; i--) {
        const nisRow = String(de[i][0] || '').trim();
        const mapelRow = String(de[i][3] || '').trim();
        const soalRow = String(de[i][1] || '').trim();
        if (nisRow === nisC && (mapelRow === mapelC || idSoalMapel[soalRow])) {
          sheetEsai.deleteRow(i + 1);
          log.push('Nilai_Esai baris ' + (i + 1));
        }
      }
    }

    // 3) Hapus riwayat Penggunaan_Token siswa untuk mapel tsb
    const sheetPakai = ss.getSheetByName('Penggunaan_Token');
    if (sheetPakai) {
      const dp = sheetPakai.getDataRange().getValues();
      for (let i = dp.length - 1; i >= 1; i--) {
        if (String(dp[i][0] || '').trim() === nisC && String(dp[i][4] || '').trim() === mapelC) {
          sheetPakai.deleteRow(i + 1);
          log.push('Penggunaan_Token baris ' + (i + 1));
        }
      }
    }

    // 4) Reset sesi siswa di Akun_Siswa (F, H, I, J)
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    if (sheetSiswa) {
      const dsw = sheetSiswa.getDataRange().getValues();
      for (let i = 1; i < dsw.length; i++) {
        if (String(dsw[i][0] || '').trim() === nisC) {
          sheetSiswa.getRange(i + 1, 6).setValue('');  // F: status ujian
          sheetSiswa.getRange(i + 1, 8).setValue('');  // H: mapel sesi
          sheetSiswa.getRange(i + 1, 9).setValue('');  // I: waktu mulai
          sheetSiswa.getRange(i + 1, 10).setValue(''); // J: waktu selesai
          log.push('sesi siswa direset');
          break;
        }
      }
    }

    SpreadsheetApp.flush();
    return {
      status: 'success',
      message: '✅ Data ujian salah kelas berhasil dibersihkan (' +
               (log.length ? log.join(', ') : 'tidak ada baris yang cocok') +
               '). Siswa sekarang bisa mengerjakan token yang benar.'
    };
  } catch (e) {
    console.error('Error bersihkanUjianSalahKelas:', e);
    return { status: 'error', message: e.message };
  }
}

// Ambil daftar mapel dari Master_Mapel
function getMapelList() {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName('Master_Mapel');
    
    if(!sheet) return [];
    
    // Ambil data dari Kolom A (Baris 2 sampai akhir)
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return [];
    
    var data = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    
    // Ambil text, hapus yang kosong, dan hapus duplikat
    var mapelList = data.map(function(row) { return String(row[0]).trim(); })
                        .filter(function(mapel) { return mapel !== ''; });
    
    // Kembalikan data unik (tanpa dobel)
    return [...new Set(mapelList)];
    
  } catch(e) {
    console.error(e);
    return [];
  }
}

function _cbtRotatingCodeSecret_() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('CBT_ROTATING_CODE_SECRET');
  if (secret) return secret;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    secret = props.getProperty('CBT_ROTATING_CODE_SECRET');
    if (!secret) {
      secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      props.setProperty('CBT_ROTATING_CODE_SECRET', secret);
    }
  } finally {
    lock.releaseLock();
  }
  return secret;
}

function _cbtKodeMasukUntukSlot_(tokenMaster, slot) {
  const signature = Utilities.computeHmacSha256Signature(
    String(tokenMaster) + ':' + String(slot),
    _cbtRotatingCodeSecret_()
  );
  const number = (signature[0] & 255) * 16777216 +
    (signature[1] & 255) * 65536 +
    (signature[2] & 255) * 256 +
    (signature[3] & 255);
  return String(number % 1000000).padStart(6, '0');
}

function _cbtKodeMasukUnikUntukSlot_(rows, now, slot) {
  const assigned = Object.create(null);
  const occupied = Object.create(null);
  let activeCount = 0;
  let collisionCount = 0;

  // Sheet rows are append-only through the token form, so existing assignments stay stable.
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (String(row[4] || '').trim().toUpperCase() !== 'AKTIF') continue;
    const window = _cbtJendelaToken_(row);
    if (!window || now < window.start || now > window.end) continue;

    const tokenMaster = String(row[0] || '').trim();
    if (!tokenMaster) {
      return { ok: false, message: 'Ada token aktif tanpa ID. Periksa sheet Token.' };
    }
    if (Object.prototype.hasOwnProperty.call(assigned, tokenMaster)) {
      return { ok: false, message: 'Ada ID token aktif yang duplikat. Periksa sheet Token sebelum ujian dilanjutkan.' };
    }
    if (activeCount >= 1000000) {
      return { ok: false, message: 'Jumlah token aktif melebihi kapasitas kode akses 6 digit.' };
    }

    let codeNumber = Number(_cbtKodeMasukUntukSlot_(tokenMaster, slot));
    let probes = 0;
    while (occupied[String(codeNumber)] && probes < 1000000) {
      codeNumber = (codeNumber + 1) % 1000000;
      probes++;
    }
    if (probes >= 1000000) {
      return { ok: false, message: 'Kode akses unik tidak dapat dialokasikan. Hubungi administrator.' };
    }

    const code = String(codeNumber).padStart(6, '0');
    assigned[tokenMaster] = code;
    occupied[String(codeNumber)] = tokenMaster;
    activeCount++;
    if (probes > 0) collisionCount++;
  }

  return {
    ok: true,
    codes: assigned,
    activeCount: activeCount,
    collisionCount: collisionCount
  };
}

function _cbtParseTanggalToken_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  const raw = String(value || '').trim();
  let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  m = raw.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  const parsed = new Date(raw);
  return isNaN(parsed.getTime()) ? '' : Utilities.formatDate(parsed, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function _cbtParseJamToken_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'HH:mm');
  }
  const m = String(value || '').trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? m[1].padStart(2, '0') + ':' + m[2] : '';
}

function _cbtJendelaToken_(row) {
  const startDate = _cbtParseTanggalToken_(row[5]);
  const startClock = _cbtParseJamToken_(row[6]);
  const endDate = _cbtParseTanggalToken_(row[10]) || startDate;
  const endClock = _cbtParseJamToken_(row[7]);
  if (!startDate || !startClock || !endClock) return null;
  const timezone = Session.getScriptTimeZone();
  const start = Utilities.parseDate(startDate + ' ' + startClock, timezone, 'yyyy-MM-dd HH:mm');
  const end = Utilities.parseDate(endDate + ' ' + endClock, timezone, 'yyyy-MM-dd HH:mm');
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return null;
  return { start: start, end: end, startDate: startDate, endDate: endDate, startClock: startClock, endClock: endClock };
}

function _cbtStatusJadwalToken_(window, now) {
  if (now < window.start) return 'AKAN_DATANG';
  if (now <= window.end) return 'BERLANGSUNG';
  return 'SELESAI';
}

function _cbtTargetNisAllows_(rawTargets, nis) {
  const raw = String(rawTargets || '').trim();
  if (!raw) return true;
  let targets;
  try { targets = JSON.parse(raw); } catch (e) { return false; }
  if (!Array.isArray(targets) || !targets.length) return false;
  const key = String(nis || '').trim();
  return !!key && targets.some(function (item) { return String(item || '').trim() === key; });
}

function _cbtTokenTargetAllowsNis_(tokenRow, nis) {
  return _cbtTargetNisAllows_(tokenRow && tokenRow[11], nis);
}

function _cbtSiswaSesuaiToken_(studentRow, tokenRow) {
  const accountClass = String(studentRow[4] || '').trim().toUpperCase();
  const classParts = accountClass.split(/\s+/);
  const studentLevel = classParts[0] || '';
  const studentMajor = classParts[1] || '';
  const tokenLevel = String(tokenRow[2] || '').trim().toUpperCase();
  const tokenMajor = String(tokenRow[3] || '').trim().toUpperCase();
  return (!tokenLevel || tokenLevel === studentLevel) &&
    (!tokenMajor || tokenMajor === 'SEMUA' || tokenMajor === studentMajor) &&
    _cbtTokenTargetAllowsNis_(tokenRow, studentRow[0]);
}

function _cbtInfoKodeToken_(row, now, slot, assignedCode) {
  const window = _cbtJendelaToken_(row);
  if (!window || now < window.start || now > window.end || String(row[4] || '').trim().toUpperCase() !== 'AKTIF') return null;
  const expiry = (slot + 1) * 15 * 60 * 1000;
  return {
    kode: assignedCode !== undefined ? assignedCode : _cbtKodeMasukUntukSlot_(row[0], slot),
    mapel: String(row[1] || '').trim(),
    kelas: String(row[2] || '').trim(),
    jurusan: String(row[3] || '').trim(),
    jenis: String(row[8] || 'SEMUA').trim(),
    mode: String(row[9] || 'NORMAL').trim().toUpperCase(),
    tanggal: _tanggalJadwalString_(row[5]),
    tanggalSelesai: row[10] ? _tanggalJadwalString_(row[10]) : '',
    jamMulai: window.startClock,
    jamSelesai: window.endClock,
    expiresAt: expiry
  };
}

function getKodeMasukBergilir(role, username) {
  try {
    const accessRole = String(role || '').trim().toLowerCase();
    const userKey = String(username || '').trim().toLowerCase();
    if (accessRole !== 'admin' && accessRole !== 'pengawas') return { status: 'error', message: 'Akses tidak diizinkan.' };
    if (accessRole === 'pengawas' && !userKey) return { status: 'error', message: 'Identitas pengawas tidak ditemukan.' };

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const tokenSheet = ss.getSheetByName('Token');
    if (!tokenSheet) return { status: 'error', message: 'Sheet Token tidak ditemukan.' };
    const rows = tokenSheet.getLastRow() > 1 ? tokenSheet.getRange(2, 1, tokenSheet.getLastRow() - 1, 12).getValues() : [];
    const now = new Date();
    const slot = Math.floor(now.getTime() / 900000);
    const codeAssignments = _cbtKodeMasukUnikUntukSlot_(rows, now, slot);
    if (!codeAssignments.ok) return { status: 'error', message: codeAssignments.message };
    const codes = [];

    let studentRows = [];
    let roomByNis = {};
    let allowedRooms = [];
    if (accessRole === 'pengawas') {
      allowedRooms = getRuangPengawasHariIni(userKey).map(_normalisasiNamaRuang_);
      if (!allowedRooms.length) return { status: 'success', kodeList: [], expiresAt: (slot + 1) * 900000 };
      const studentSheet = ss.getSheetByName('Akun_Siswa');
      studentRows = studentSheet && studentSheet.getLastRow() > 1
        ? studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, 11).getValues() : [];
      const roomSheet = ss.getSheetByName('Jadwal_Ujian') || ss.getSheetByName('Sheet1');
      if (roomSheet && roomSheet.getLastRow() > 1) {
        const roomRows = roomSheet.getRange(2, 2, roomSheet.getLastRow() - 1, 7).getValues();
        roomRows.forEach(function (r) {
          const nisKey = String(r[0] || '').replace(/[.\s-]/g, '');
          const room = _normalisasiNamaRuang_(r[6]);
          if (nisKey && room) roomByNis[nisKey] = room;
        });
      }
    }

    rows.forEach(function (row) {
      const tokenMaster = String(row[0] || '').trim();
      const info = _cbtInfoKodeToken_(row, now, slot, codeAssignments.codes[tokenMaster]);
      if (!info) return;
      if (accessRole === 'pengawas') {
        const roomsForToken = [];
        studentRows.forEach(function (student) {
          const status = String(student[3] || '').trim().toUpperCase();
          if (!student[0] || status === 'NON AKTIF' || !_cbtSiswaSesuaiToken_(student, row)) return;
          const nisKey = String(student[0]).replace(/[.\s-]/g, '');
          const room = roomByNis[nisKey] || '';
          if (room && room !== 'REMOTE' && allowedRooms.indexOf(room) !== -1 && roomsForToken.indexOf(room) === -1) roomsForToken.push(room);
        });
        if (!roomsForToken.length) return;
        info.ruang = roomsForToken.join(', ');
      }
      codes.push(info);
    });
    codes.sort(function (a, b) { return (a.kelas + a.mapel).localeCompare(b.kelas + b.mapel); });
    return { status: 'success', kodeList: codes, expiresAt: (slot + 1) * 900000 };
  } catch (e) {
    console.error('getKodeMasukBergilir gagal:', e);
    return { status: 'error', message: 'Kode masuk belum dapat dimuat.' };
  }
}

function getJadwalUjianSiswa(nis) {
  try {
    const cleanNis = String(nis || '').trim();
    if (!cleanNis) return { status: 'error', message: 'NIS tidak valid.', jadwal: [] };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const studentSheet = ss.getSheetByName('Akun_Siswa');
    const tokenSheet = ss.getSheetByName('Token');
    if (!studentSheet || !tokenSheet) return { status: 'error', message: 'Data jadwal belum tersedia.', jadwal: [] };
    const studentRows = studentSheet.getLastRow() > 1 ? studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, 11).getValues() : [];
    const student = studentRows.find(function (r) { return String(r[0] || '').trim() === cleanNis; });
    if (!student) return { status: 'error', message: 'Akun siswa tidak ditemukan.', jadwal: [] };
    const tokenRows = tokenSheet.getLastRow() > 1 ? tokenSheet.getRange(2, 1, tokenSheet.getLastRow() - 1, 12).getValues() : [];
    const roomSheet = ss.getSheetByName('Jadwal_Ujian') || ss.getSheetByName('Sheet1');
    let room = '';
    if (roomSheet && roomSheet.getLastRow() > 1) {
      const roomRows = roomSheet.getRange(2, 2, roomSheet.getLastRow() - 1, 7).getValues();
      const scheduled = roomRows.find(function (r) { return String(r[0] || '').replace(/[.\s-]/g, '') === cleanNis.replace(/[.\s-]/g, ''); });
      if (scheduled) room = _normalisasiNamaRuang_(scheduled[6]);
    }
    const now = new Date();
    const schedule = [];
    tokenRows.forEach(function (row) {
      if (String(row[4] || '').trim().toUpperCase() !== 'AKTIF' || !_cbtSiswaSesuaiToken_(student, row)) return;
      const window = _cbtJendelaToken_(row);
      if (!window) return;
      schedule.push({
        mapel: String(row[1] || '').trim(), kelas: String(row[2] || '').trim(),
        jurusan: String(row[3] || '').trim(), jenis: String(row[8] || 'SEMUA').trim(),
        mode: String(row[9] || 'NORMAL').trim().toUpperCase(),
        tanggal: _tanggalJadwalString_(row[5]),
        tanggalSelesai: row[10] ? _tanggalJadwalString_(row[10]) : '',
        jamMulai: window.startClock, jamSelesai: window.endClock,
        ruang: room || 'Belum ditentukan', status: _cbtStatusJadwalToken_(window, now),
        sortAt: window.start.getTime()
      });
    });
    schedule.sort(function (a, b) { return a.sortAt - b.sortAt; });
    schedule.forEach(function (item) { delete item.sortAt; });
    return { status: 'success', jadwal: schedule };
  } catch (e) {
    console.error('getJadwalUjianSiswa gagal:', e);
    return { status: 'error', message: 'Jadwal ujian belum dapat dimuat.', jadwal: [] };
  }
}

function cekKodeMasuk(nis, kode) {
  const cleanNis = String(nis || '').trim();
  const cleanCode = String(kode || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return { status: 'error', message: 'Masukkan kode ujian 6 digit.' };
  const nisHash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, cleanNis, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 24);
  const cache = CacheService.getScriptCache();
  const failKey = 'cbt_code_fail_' + nisHash;
  const failures = Number(cache.get(failKey) || 0);
  if (failures >= 8) return { status: 'error', message: 'Terlalu banyak percobaan kode. Coba kembali 15 menit lagi.' };

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const studentSheet = ss.getSheetByName('Akun_Siswa');
  const tokenSheet = ss.getSheetByName('Token');
  if (!studentSheet || !tokenSheet) return { status: 'error', message: 'Data ujian belum tersedia.' };
  const studentRows = studentSheet.getLastRow() > 1 ? studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, 11).getValues() : [];
  const student = studentRows.find(function (r) { return String(r[0] || '').trim() === cleanNis; });
  if (!student) return { status: 'error', message: 'Akun siswa tidak ditemukan.' };

  const now = new Date();
  const slot = Math.floor(now.getTime() / 900000);
  const rows = tokenSheet.getLastRow() > 1 ? tokenSheet.getRange(2, 1, tokenSheet.getLastRow() - 1, 12).getValues() : [];
  const codeAssignments = _cbtKodeMasukUnikUntukSlot_(rows, now, slot);
  if (!codeAssignments.ok) return { status: 'error', message: codeAssignments.message };
  const matches = rows.filter(function (row) {
    const tokenMaster = String(row[0] || '').trim();
    return String(row[4] || '').trim().toUpperCase() === 'AKTIF' &&
      _cbtSiswaSesuaiToken_(student, row) &&
      codeAssignments.codes[tokenMaster] === cleanCode;
  });
  if (matches.length !== 1) {
    cache.put(failKey, String(failures + 1), 900);
    return { status: 'error', message: matches.length > 1 ? 'Kode masuk tidak unik. Hubungi administrator.' : 'Kode tidak cocok atau sudah berganti. Minta kode terbaru kepada pengawas.' };
  }

  const masterToken = String(matches[0][0] || '').trim();
  const result = cekToken(cleanNis, masterToken);
  if (!result || result.status !== 'success') {
    cache.put(failKey, String(failures + 1), 900);
    return result || { status: 'error', message: 'Kode belum dapat diverifikasi.' };
  }
  cache.remove(failKey);
  result.tokenUjian = masterToken;
  result.kodeExpiresAt = (slot + 1) * 900000;
  return result;
}

function cekToken(nis, token) {
    try {
        // 🎟️ GERBANG AKSES SEMENTARA (belum bayar)
        const _aks = cekAksesSiswaInternal(nis);
        if (_aks.blokir) return { status: 'error', message: _aks.pesan };

        const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        const sheetToken = ss.getSheetByName('Token');
        const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
        const sheetSiswa = ss.getSheetByName('Akun_Siswa');

        if (!sheetToken) {
            return { status: 'error', message: 'Sheet Token tidak ditemukan' };
        }

        // ==========================================
        // 1. VALIDASI TOKEN DULU
        // ==========================================
        const tokenLastRow = sheetToken.getLastRow();
        const dataToken = tokenLastRow > 0 ? sheetToken.getRange(1, 1, tokenLastRow, 12).getValues() : [];
        let tokenFound = null;

        for (let i = 1; i < dataToken.length; i++) {
            if (String(dataToken[i][0]).trim() === String(token).trim() &&
                String(dataToken[i][4]).trim() === 'AKTIF') {
                tokenFound = {
                    mapel: String(dataToken[i][1]).trim(),
                    kelas: String(dataToken[i][2]).trim(),
                    jurusan: String(dataToken[i][3]).trim(),
                    tanggalUjian: dataToken[i][5],
                    jamMulai: dataToken[i][6],
                    jamSelesai: dataToken[i][7],
                    mode: (String(dataToken[i][9] || 'NORMAL').trim().toUpperCase() || 'NORMAL'),
                    tanggalSelesai: dataToken[i][10] || '',
                    targetNis: dataToken[i][11] || ''
                };
                break;
            }
        }

        // Jika token salah/tidak aktif, langsung stop
        if (!tokenFound) {
            return { status: 'error', message: 'Token tidak valid atau sudah NONAKTIF' };
        }
        if (!_cbtTargetNisAllows_(tokenFound.targetNis, nis)) {
            return { status: 'error', message: 'Token remedial ini tidak ditujukan untuk akun Anda.' };
        }

        // Ambil data Akun_Siswa satu kali saja, setelah token terbukti valid.
        const siswaLastRow = sheetSiswa ? sheetSiswa.getLastRow() : 0;
        const dataSiswaCek = (sheetSiswa && siswaLastRow > 0) ? sheetSiswa.getRange(1, 1, siswaLastRow, 11).getValues() : [];

        // ==========================================
        // 1b. VALIDASI KELAS & JURUSAN SISWA vs TOKEN
        //     (mencegah siswa kelas X mengerjakan token kelas XI, dst.)
        // ==========================================
        if (sheetSiswa) {
          const dKls = dataSiswaCek;
          for (let i = 1; i < dKls.length; i++) {
            if (String(dKls[i][0] || '').trim() === String(nis).trim()) {
              const kelasSiswa = String(dKls[i][4] || '').trim(); // mis. "X RPL"
              if (kelasSiswa) {
                const lvlSiswa = (kelasSiswa.split(' ')[0] || '').toUpperCase();
                const jurSiswa = (kelasSiswa.split(' ')[1] || '').toUpperCase();
                const lvlToken = String(tokenFound.kelas || '').trim().toUpperCase();
                const jurToken = String(tokenFound.jurusan || '').trim().toUpperCase();
                if (lvlToken && lvlSiswa && lvlSiswa !== lvlToken) {
                  return {
                    status: 'error',
                    message: '⚠️ TOKEN SALAH KELAS! Token ini untuk kelas ' + tokenFound.kelas +
                            ', sedangkan akun Anda kelas ' + lvlSiswa +
                            '. Minta token yang benar kepada pengawas.'
                  };
                }
                if (jurToken && jurToken !== 'SEMUA' && jurSiswa && jurSiswa !== jurToken) {
                  return {
                    status: 'error',
                    message: '⚠️ TOKEN SALAH JURUSAN! Token ini untuk jurusan ' + tokenFound.jurusan +
                            ', sedangkan jurusan Anda ' + jurSiswa +
                            '. Minta token yang benar kepada pengawas.'
                  };
                }
              }
              break;
            }
          }
        }

        // ==========================================
        // 2. CEK STATUS AKUN SISWA (AKTIF / NON AKTIF)
        // ==========================================
        if (sheetSiswa) {
            const dataSt = dataSiswaCek;
            for (let i = 1; i < dataSt.length; i++) {
                if (String(dataSt[i][0] || '').trim() === String(nis).trim()) {
                    const stAkun = String(dataSt[i][3] || '').trim().toUpperCase();
                    if (stAkun && stAkun !== 'AKTIF') {
                        return { status: 'error', message: '⛔ Akun Anda NON AKTIF. Hubungi administrator.' };
                    }
                    const lockFlag = dataSt[i][6]; // G: IsLocked
                    const locked = lockFlag === true || String(lockFlag || '').trim().toUpperCase() === 'TRUE';
                    const lockStatus = String(dataSt[i][5] || '').trim().toUpperCase(); // F: Status_Ujian
                    if (locked || lockStatus === 'TERKUNCI') {
                        const alasan = String(dataSt[i][10] || '').trim(); // K: Alasan_Terkunci
                        return {
                            status: 'error',
                            code: 'STUDENT_LOCKED',
                            message: '🔒 Akun ujian Anda masih terkunci.' +
                                (alasan ? ' Alasan: ' + alasan + '.' : ' Belum ada keterangan penguncian.') +
                                ' Hubungi pengawas untuk membuka kunci.'
                        };
                    }
                    break;
                }
            }
        }

        // ==========================================
        // 3. VALIDASI JADWAL UJIAN
        //    ✅ DIPINDAHKAN KE SINI (SEBELUM CATAT PROSES!)
        // ==========================================
        const now = new Date();

        if (!tokenFound.tanggalUjian || !tokenFound.jamMulai || !tokenFound.jamSelesai) {
            return { status: 'error', message: '⚠️ Jadwal ujian belum diatur oleh guru! Hubungi pengawas.' };
        }

        let examDate, startTime, endTime;
        let startParts, endParts;

        try {
            examDate = new Date(tokenFound.tanggalUjian);

            let jamMulaiStr = String(tokenFound.jamMulai);
            if (tokenFound.jamMulai instanceof Date) {
                jamMulaiStr = Utilities.formatDate(tokenFound.jamMulai, Session.getScriptTimeZone(), 'HH:mm');
            }
            startParts = jamMulaiStr.split(':');

            let jamSelesaiStr = String(tokenFound.jamSelesai);
            if (tokenFound.jamSelesai instanceof Date) {
                jamSelesaiStr = Utilities.formatDate(tokenFound.jamSelesai, Session.getScriptTimeZone(), 'HH:mm');
            }
            endParts = jamSelesaiStr.split(':');

            startTime = new Date(examDate);
            startTime.setHours(parseInt(startParts[0], 10), parseInt(startParts[1], 10), 0, 0);

            endTime = new Date(examDate);
            endTime.setHours(parseInt(endParts[0], 10), parseInt(endParts[1], 10), 0, 0);
        } catch (e) {
            console.error('❌ Error parsing jadwal:', e);
            return { status: 'error', message: 'Format jadwal tidak valid. Hubungi admin.' };
        }

        // Jendela REMOTE/rentang
        const isRange = !!tokenFound.tanggalSelesai;
        if (isRange) {
            const ed = new Date(tokenFound.tanggalSelesai);
            endTime = new Date(
                ed.getFullYear(), ed.getMonth(), ed.getDate(),
                parseInt(endParts[0], 10), parseInt(endParts[1], 10), 0, 0
            );

            if (endTime <= startTime) {
                return { status: 'error', message: '⚠️ Jendela REMOTE tidak valid. Hubungi admin.' };
            }
        }

        // Cek: belum waktunya
        if (now < startTime) {
            const diffMinutes = Math.ceil((startTime - now) / 60000);
            const diffHours = Math.floor(diffMinutes / 60);
            const diffMins = diffMinutes % 60;
            const waitTime = diffHours > 0 ? `${diffHours} jam ${diffMins} menit` : `${diffMins} menit`;

            return {
                status: 'error',
                message: isRange
                    ? `⏰ Ujian belum dibuka! Jendela: ${startTime.toLocaleDateString('id-ID')} s/d ${endTime.toLocaleDateString('id-ID')}`
                    : `⏰ Ujian belum dimulai! Tunggu ${waitTime} lagi.`
            };
        }

        // Cek: sudah lewat waktu
        if (now > endTime) {
            return {
                status: 'error',
                message: isRange
                    ? `⛔ Jendela ujian sudah ditutup!`
                    : `⛔ Ujian sudah berakhir!`
            };
        }

        // Cek: beda hari (untuk mode NORMAL)
        const examDay = new Date(examDate.getFullYear(), examDate.getMonth(), examDate.getDate());
        const currentDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (!isRange && examDay.getTime() !== currentDay.getTime()) {
            return {
                status: 'error',
                message: `📅 Ujian dijadwalkan pada tanggal ${examDate.toLocaleDateString('id-ID')}`
            };
        }

        // ==========================================
        // 4. CEK RIWAYAT PENGGUNAAN
        //    ✅ SEKARANG DI SINI (SETELAH JADWAL VALID!)
        // ==========================================
        if (sheetPenggunaan) {
            const usageLastRow = sheetPenggunaan.getLastRow();
            const dataPenggunaan = usageLastRow > 0 ? sheetPenggunaan.getRange(1, 1, usageLastRow, 4).getDisplayValues() : [];
            let foundProses = false;
            let foundSelesai = false;

            for (let i = 1; i < dataPenggunaan.length; i++) {
                const dbNIS = String(dataPenggunaan[i][0] || '').trim();
                const dbToken = String(dataPenggunaan[i][1] || '').trim();
                const dbStatus = String(dataPenggunaan[i][3] || '').trim();

                if (dbNIS === nis && dbToken === token) {
                    if (dbStatus === 'SELESAI') {
                        foundSelesai = true;
                    } else if (dbStatus === 'PROSES') {
                        foundProses = true;
                    }
                }
            }

            if (foundSelesai) {
                return {
                    status: 'error',
                    message: 'Anda sudah menyelesaikan ujian dengan token ini.'
                };
            }

            // ✅ BARU CATAT PROSES SETELAH SEMUA VALIDASI LOLOS
            if (!foundProses) {
                sheetPenggunaan.appendRow([
                    nis,
                    token,
                    new Date(),
                    'PROSES',
                    tokenFound.mapel
                ]);
            }
        }

        // ==========================================
        // 5. UPDATE STATUS SISWA
        // ==========================================
        if (sheetSiswa) {
            const dataSiswa = dataSiswaCek;
            let nisDitemukan = false;

            for (let i = 1; i < dataSiswa.length; i++) {
                if (String(dataSiswa[i][0]).trim() === String(nis).trim()) {
                    sheetSiswa.getRange(i + 1, 6).setValue('SEDANG UJIAN');
                    // IsLocked (kolom G) tidak di-reset di sini. Flag keamanan hanya
                    // boleh diubah oleh proses buka-kunci Admin/Pengawas.
                    sheetSiswa.getRange(i + 1, 8).setValue(tokenFound.mapel);

                    const existingWaktu = dataSiswa[i][8];
                    let shouldUpdateWaktu = false;

                    if (!existingWaktu) {
                        shouldUpdateWaktu = true;
                    } else {
                        try {
                            if ((new Date() - new Date(existingWaktu)) > 3600000) {
                                shouldUpdateWaktu = true;
                            }
                        } catch (e) {
                            shouldUpdateWaktu = true;
                        }
                    }

                    if (shouldUpdateWaktu) {
                        sheetSiswa.getRange(i + 1, 9).setValue(new Date());
                    }

                    SpreadsheetApp.flush();
                    nisDitemukan = true;
                    break;
                }
            }

            if (!nisDitemukan) {
            }
        }

        return {
            status: 'success',
            message: 'Token valid dan sesi siswa diperbarui',
            modeUjian: tokenFound.mode || 'NORMAL'
        };
    } catch (err) {
        console.error('❌ Error cekToken:', err);
        return { status: 'error', message: err.message };
    }
}                         // ← penutup function cekToken
function cekLoginServer(username, password, role) {
  try {
    const normalizedRole = String(role || '').toLowerCase().trim();
    const sheetMap = { siswa: 'Akun_Siswa', guru: 'Akun_Guru', admin: 'Akun_Admin', pengawas: 'Akun_Pengawas' };
    const sheetName = sheetMap[normalizedRole];
    if (!sheetName) return { status: 'error', message: 'Role tidak valid.' };
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName);
    if (!sheet) return { status: 'error', message: 'Database ' + sheetName + ' tidak ditemukan.' };
    const data = sheet.getDataRange().getValues();
    const cleanUser = String(username == null ? '' : username).trim();
    const cleanPassword = String(password == null ? '' : password);
    if (!cleanUser || !cleanPassword) return { status: 'error', message: 'Username dan password wajib diisi.' };
    const passwordColumns = normalizedRole === 'siswa' ? [2] : [1, 2];
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (String(row[0] || '').trim() !== cleanUser) continue;
      let matchedPasswordColumn = -1;
      for (let c = 0; c < passwordColumns.length; c++) {
        const candidateColumn = passwordColumns[c];
        const storedCandidate = String(row[candidateColumn] == null ? '' : row[candidateColumn]).trim();
        if (storedCandidate && _verifyCbtPassword_(cleanPassword, storedCandidate)) {
          matchedPasswordColumn = candidateColumn;
          break;
        }
      }
      if (matchedPasswordColumn < 0) return { status: 'error', message: 'Username atau password salah.' };
      const status = String(row[3] || '').trim().toUpperCase();
      if (status && status !== 'AKTIF') return { status: 'error', message: 'Akun Anda NON AKTIF. Hubungi administrator.' };
      // Pertahankan susunan lama: siswa B=nama/C=password; akun lainnya B=password/C=nama,
      // tetapi dukung pula skema alternatif B=nama/C=password yang dulu dipakai login lama.
      const nameColumn = normalizedRole === 'siswa' ? 1 : (matchedPasswordColumn === 1 ? 2 : 1);
      if (String(row[matchedPasswordColumn] || '').indexOf('hmac256$') !== 0) {
        _storeCbtPassword_(sheet, i + 1, matchedPasswordColumn + 1, cleanPassword);
      }
      const targetPage = { admin: 'Dashboardadmin', guru: 'Dashboardguru', pengawas: 'Dashboardpengawas', siswa: 'DashboardSiswa' }[normalizedRole];
      return {
        status: 'success', username: cleanUser, user: cleanUser,
        nama: String(row[nameColumn] || '').trim(), role: normalizedRole,
        nis: normalizedRole === 'siswa' ? cleanUser : '', targetPage: targetPage
      };
    }
    return { status: 'error', message: 'Username atau password salah.' };
  } catch (err) {
    console.error('Error cekLoginServer:', err && err.message ? err.message : err);
    return { status: 'error', message: 'Terjadi kesalahan sistem saat login.' };
  }
}

// 1. Ambil Daftar Siswa yang Sudah Mengumpulkan
function getDataSiswaEsai() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJwb = ss.getSheetByName('Jawaban');
  const sheetSiswa = ss.getSheetByName('Akun_Siswa');
  
  if (!sheetJwb || !sheetSiswa) return [];
  
  const dataJwb = sheetJwb.getDataRange().getValues();
  const dataSiswa = sheetSiswa.getDataRange().getValues();
  
  const hasil = [];
  const siswaMap = {};
  
  // Mapping Data Siswa
  for (let i = 1; i < dataSiswa.length; i++) {
    const nis = String(dataSiswa[i][0]).trim();
    siswaMap[nis] = {
      nama: String(dataSiswa[i][1]).trim(),
      kelas: String(dataSiswa[i][4]).trim()
    };
  }
  
  // Loop Jawaban (Cari yang punya data JSON di kolom C)
  for (let i = 1; i < dataJwb.length; i++) {
    const nis = String(dataJwb[i][1]).trim();
    const detailRaw = String(dataJwb[i][2]).trim();
    
    // Cek apakah ada jawaban esai (sederhana: cek apakah JSON string ada isinya)
    if (nis && detailRaw !== '' && detailRaw !== '{}') {
      const info = siswaMap[nis] || { nama: 'Unknown', kelas: '-' };
      hasil.push({
        nis: nis,
        nama: info.nama,
        kelas: info.kelas,
        waktu: dataJwb[i][0]
      });
    }
  }
  
  return hasil;
}

// 2. Ambil Detail Soal Esai & Jawaban Siswa
function getDetailJawabanEsai(nis) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJwb = ss.getSheetByName('Jawaban');
  const sheetSoal = ss.getSheetByName('Soal');
  
  if (!sheetJwb || !sheetSoal) return null;
  
  // Cari Data Siswa di Jawaban
  const dataJwb = sheetJwb.getDataRange().getValues();
  let jawabanRaw = '';
  let mapel = '';
  
  for (let i = 1; i < dataJwb.length; i++) {
    if (String(dataJwb[i][1]).trim() === nis) {
      jawabanRaw = dataJwb[i][2]; // Kolom C: JSON Jawaban
      // Mapel bisa diambil dari token usage atau sheet soal, tapi di sini kita ambil soal esai umum
      break;
    }
  }
  
  if (!jawabanRaw) return { nis: nis, soal_esai: [] };
  
  let jawabanMap = {};
  try {
    jawabanMap = JSON.parse(jawabanRaw);
  } catch(e) {
    console.error("Error parse JSON", e);
  }
  
  // Ambil Soal Esai (Asumsi kolom C adalah tipe, kolom A adalah ID)
  const dataSoal = sheetSoal.getDataRange().getValues();
  const soalEsaiList = [];
  
  for (let i = 1; i < dataSoal.length; i++) {
    const tipe = String(dataSoal[i][2]).trim().toLowerCase();
    if (tipe === 'esai' || tipe === 'essay') {
      soalEsaiList.push({
        id: String(dataSoal[i][0]).trim(),
        pertanyaan: dataSoal[i][3] // Asumsi kolom D adalah Pertanyaan
      });
    }
  }
  
  return {
    nis: nis,
    nama: String(dataJwb[0][1]).trim() || nis, // Placeholder nama
    soal_esai: soalEsaiList,
    jawaban_siswa: jawabanMap
  };
}

// 3. Simpan Nilai Esai & Update Total
function simpanNilaiEsaiKeDB(nis, scoresMap) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJwb = ss.getSheetByName('Jawaban');
  const sheetSoal = ss.getSheetByName('Soal');
  
  if (!sheetJwb) return { status: 'error', message: 'Sheet tidak ditemukan' };
  
  // Hitung Total Nilai Esai
  let totalEsai = 0;
  for (let id in scoresMap) {
    totalEsai += parseFloat(scoresMap[id]) || 0;
  }
  
  // Ambil Data PG Siswa untuk hitung nilai akhir
  // Asumsi: Di sheet Jawaban, Kolom D (Index 3) adalah Skor PG yang sudah ada
  const dataJwb = sheetJwb.getDataRange().getValues();
  let rowIndex = -1;
  let skorPG = 0;
  
  for (let i = 1; i < dataJwb.length; i++) {
    if (String(dataJwb[i][1]).trim() === nis) {
      rowIndex = i + 1;
      skorPG = parseFloat(dataJwb[i][3]) || 0; // Ambil Skor PG yang ada
      break;
    }
  }
  
  if (rowIndex === -1) return { status: 'error', message: 'Data siswa tidak ditemukan' };
  
  // Hitung Nilai Akhir (Contoh: 50% PG + 50% Esai atau Penjumlahan Sederhana)
  // Di sini kita asumsikan kolom D (Skor Akhir) = Skor PG + Total Esai
  // ATAU Anda bisa ubah logika ini sesuai kebutuhan rumus sekolah
  const skorAkhirBaru = skorPG + totalEsai; 
  
  // Update Kolom D (Skor Akhir)
  // Catatan: Jika Anda ingin menyimpan nilai esai terpisah, buat sheet baru 'Nilai_Esai'
  // Untuk simplisitas, kita update kolom Skor Akhir
  sheetJwb.getRange(rowIndex, 4).setValue(skorAkhirBaru);
  
  // Opsional: Simpan detail nilai esai di kolom E (jika ada) atau log
  // sheetJwb.getRange(rowIndex, 5).setValue(JSON.stringify(scoresMap));
  
  return {
    status: 'success',
    skor_akhir: skorAkhirBaru,
    pesan: 'Nilai berhasil disimpan'
  };
}


// 2. Simpan Soal
function simpanSoalKeDB(soalData) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    
    if (!sheet) {
      return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    }
    
    const newId = 'SOAL_' + new Date().getTime();
    
    sheet.appendRow([
      newId,                                    // A: ID
      soalData.pertanyaan,                      // B: Pertanyaan (atau sesuaikan)
      soalData.tipe,                            // C: Tipe
      soalData.pertanyaan,                      // D: Pertanyaan
      soalData.opsi.A || '',                    // E: Opsi A
      soalData.opsi.B || '',                    // F: Opsi B
      soalData.opsi.C || '',                    // G: Opsi C
      soalData.opsi.D || '',                    // H: Opsi D
      soalData.opsi.E || '',                    // I: Opsi E
      soalData.kunci || '',                     // J: Kunci
      soalData.mapel,                           // K: Mapel
      soalData.kelas,                           // L: Kelas
      'Semua'                                   // M: Jurusan
    ]);
    
    return { status: 'success', message: 'Soal berhasil disimpan' };
    
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

// 3. Hapus Soal
function hapusSoalDariDB(soalId) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === soalId) {
        sheet.deleteRow(i + 1);
        return { status: 'success', message: 'Soal dihapus' };
      }
    }
    
    return { status: 'error', message: 'Soal tidak ditemukan' };
    
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

// 4. Get Soal By ID (untuk edit)
function getSoalById(id, usernameGuru) {
  const soalList = getBankSoal(usernameGuru);
  return soalList.find(s => s.id === id) || null;
}

function testRekapNilaiManual() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Jawaban');
  
  if (!sheet) {
    Logger.log('❌ Sheet Jawaban tidak ada');
    return [];
  }
  
  const data = sheet.getDataRange().getValues();
  Logger.log('📊 Total baris: ' + data.length);
  
  const hasil = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    hasil.push({
      waktu: row[0],
      username: row[1],
      nama: 'Siswa ' + row[1], // Temporary nama
      kelas: 'X RPL', // Temporary kelas
      nilaiAkhir: row[3]
    });
  }
  
  Logger.log('✅ Data ditemukan: ' + hasil.length);
  Logger.log(JSON.stringify(hasil, null, 2));
  
  return hasil;
}

function simpanSoalDenganGambar(data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    
    if (!sheet) {
      return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    }
    
    const id = 'Q-' + new Date().getTime() + '-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    
    // ✅ SIMPAN KE KOLOM P (Index 15) UNTUK DURASI
    sheet.appendRow([
      id,                     // A: ID Soal
      data.pembuat,           // B: Pembuat
      data.tipe,              // C: Tipe
      data.pertanyaan,        // D: Pertanyaan
      data.opsiA || '',       // E: Opsi A
      data.opsiB || '',       // F: Opsi B
      data.opsiC || '',       // G: Opsi C
      data.opsiD || '',       // H: Opsi D
      data.opsiE || '',       // I: Opsi E
      data.jawabanBenar,      // J: Jawaban Benar
      data.mapel,             // K: Mata Pelajaran
      data.kelas,             // L: Kelas
      data.jurusan,           // M: Jurusan
      data.gambarUrl || '',   // N: gambarUrl
      data.jenisUjian || 'UH',// O: Jenis_Ujian
      data.durasi || 90       // P: Durasi (Menit) - NEW!
    ]);
    
    return { status: 'success', message: 'Soal berhasil disimpan', id: id };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
function simpanSoalDenganGambarDariURL(soalData) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    
    if (!sheet) {
      throw new Error('Sheet Soal tidak ditemukan');
    }
    
    const id = 'Q-' + new Date().getTime() + '-' + Math.random().toString(36).substr(2, 9);
    
    // ✅ TAMBAHKAN KOLOM DURASI (P)
    sheet.appendRow([
      id,                                    // A: ID Soal
      soalData.pembuat || '',                // B: Pembuat
      soalData.tipe || 'pg',                 // C: Tipe
      soalData.pertanyaan || '',             // D: Pertanyaan
      soalData.opsiA || '',                  // E: Opsi A      soalData.opsiB || '',                  // F: Opsi B
      soalData.opsiC || '',                  // G: Opsi C
      soalData.opsiD || '',                  // H: Opsi D
      soalData.opsiE || '',                  // I: Opsi E
      soalData.jawabanBenar || '',           // J: Kunci Jawaban
      soalData.mapel || '',                  // K: Mapel
      soalData.kelas || '',                  // L: Kelas
      soalData.jurusan || 'Semua',           // M: Jurusan
      soalData.gambarSoal || '',             // N: URL Gambar Soal
      soalData.jenisUjian || 'UH',           // O: Jenis Ujian
      soalData.durasi || 90                  // P: Durasi (Menit) - BARU!
    ]);
    
    return {
      status: 'success',
      message: 'Soal berhasil disimpan',
      id: id
    };
    
  } catch (err) {
    console.error('Error simpanSoalDenganGambarDariURL:', err);
    throw err;
  }
}

// ==================== JENIS UJIAN ====================

// Update fungsi simpanSoal untuk include jenis ujian
function simpanSoalDenganJenis(data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    
    const id = 'Q-' + new Date().getTime();
    
    sheet.appendRow([
      id,                                    // A: ID
      data.pembuat || '',                    // B: Pembuat
      data.tipe || 'pg',                     // C: Tipe
      data.pertanyaan || '',                 // D: Pertanyaan
      JSON.stringify({                       // E: Opsi (JSON)
        A: { teks: data.opsiA || '', gambar: '' },
        B: { teks: data.opsiB || '', gambar: '' },
        C: { teks: data.opsiC || '', gambar: '' },
        D: { teks: data.opsiD || '', gambar: '' },
        E: { teks: data.opsiE || '', gambar: '' }
      }),
      '', '', '', '',                        // F-I: Kosong
      data.jawabanBenar || '',               // J: Kunci
      data.mapel || '',                      // K: Mapel
      data.kelas || '',                      // L: Kelas
      data.jurusan || 'Semua',               // M: Jurusan
      data.jenisUjian || 'UH',               // N: Jenis Ujian (BARU)
      data.gambarSoal || ''                  // O: Gambar
    ]);
    
    return { status: 'success', message: 'Soal berhasil disimpan' };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// ==================== PKL FUNCTIONS ====================

/**
 * Cek apakah user adalah penguji PKL
 */
/**
 * Cek apakah user adalah penguji PKL
 */
function checkIsPengujiPkl(username) {
  try {
    // Normalisasi username agar perbedaan huruf besar/kecil dan spasi
    // dari session login tidak menggagalkan pencocokan akun penguji.
    const normalizeUsername = value => String(value == null ? '' : value)
      .trim()
      .toLowerCase();

    const targetUsername = normalizeUsername(username);
    if (!targetUsername) return false;

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Penguji_PKL');

    if (!sheet) {
      console.error('Sheet Akun_Penguji_PKL tidak ditemukan.');
      return false;
    }

    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      const sheetUsername = normalizeUsername(data[i][0]);
      const status = String(data[i][2] || '').trim().toUpperCase();

      if (sheetUsername === targetUsername && status === 'AKTIF') {
        return true;
      }
    }

    return false;
  } catch (e) {
    console.error('Error di checkIsPengujiPkl:', e);
    return false;
  }
}

function getSiswaKelas12(program) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Data_PKL_Siswa');
    
    if (!sheet) return [];
    
    const data = sheet.getDataRange().getValues();
    const siswaList = [];
    
    // Loop dari baris 2 (index 1)
    for (let i = 1; i < data.length; i++) {
      const nis = String(data[i][0] || '').trim();
      const nama = String(data[i][1] || '').trim();
      const kelas = String(data[i][2] || '').trim();
      const jurusan = String(data[i][3] || '').trim(); // Kolom D: Jurusan
      const tempat = String(data[i][4] || '').trim();
      const waktu = String(data[i][5] || '').trim();
      
      // Cek Kelas 12 DAN Jurusan yang cocok
      // Logika: Jika Kelas mulai dengan XII DAN (Jurusan sama ATAU program 'Semua')
      if (kelas.startsWith('XII') && (program === 'Semua' || jurusan === program)) {
        siswaList.push({
          nis: nis,
          nama: nama,
          kelas: kelas,
          jurusan: jurusan,
          tempat_pkl: tempat,
          waktu_pkl: waktu
        });
      }
    }
    return siswaList;
    
  } catch (e) {
    console.error('Error getSiswaKelas12:', e);
    return [];
  }
}

/**
 * Submit Nilai - Simpan ke Sheet NILAI_PKL (Terpisah)
 */
function submitNilaiPkl(form) {
  const batasNilai = { sistematika: 20, isi: 25, pemahaman: 20, presentasi: 15, tanya_jawab: 20 };
  if (!form || typeof form !== 'object') {
    return { status: 'error', message: 'Data penilaian tidak valid.' };
  }

  const nis = String(form.nis || '').trim();
  const namaSiswa = String(form.nama_siswa || '').trim();
  const program = String(form.program || '').trim();
  const kelasSiswa = String(form.kelas || '').trim();
  const tempatPkl = String(form.tempat_pkl || '').trim();
  const waktuPkl = String(form.waktu_pkl || '').trim();
  const tanggal = String(form.tanggal || '').trim();
  const peran = String(form.peran_penguji || '').trim();
  const username = String(form.username_penguji || '').trim();
  const namaPenguji = String(form.nama_penguji || '').trim();
  if (!nis || !namaSiswa || !program || !kelasSiswa || !tanggal || !peran || !username || !namaPenguji) {
    return { status: 'error', message: 'Lengkapi identitas siswa, penguji, peran, dan tanggal sidang.' };
  }
  if (['Penguji 1', 'Penguji 2', 'Penguji 3'].indexOf(peran) === -1) {
    return { status: 'error', message: 'Peran penguji tidak valid.' };
  }
  const dateParts = tanggal.split('-').map(Number);
  const parsedDate = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
      parsedDate.getFullYear() !== dateParts[0] ||
      parsedDate.getMonth() !== dateParts[1] - 1 ||
      parsedDate.getDate() !== dateParts[2]) {
    return { status: 'error', message: 'Tanggal sidang tidak valid.' };
  }
  const nilaiForm = form.nilai && typeof form.nilai === 'object' ? form.nilai : {};
  const skor = {};
  let total = 0;
  const aspek = Object.keys(batasNilai);
  for (let i = 0; i < aspek.length; i++) {
    const key = aspek[i];
    const raw = nilaiForm[key];
    if (raw == null || String(raw).trim() === '') {
      return { status: 'error', message: 'Semua aspek penilaian wajib diisi. Nilai 0 tetap diperbolehkan.' };
    }
    const value = Number(raw);
    if (!Number.isInteger(value) || value < 0 || value > batasNilai[key]) {
      return { status: 'error', message: 'Skor ' + key.replace('_', ' ') + ' harus berupa bilangan bulat 0 sampai ' + batasNilai[key] + '.' };
    }
    skor[key] = value;
    total += value;
  }

  let predikat = 'D';
  if (total >= 86) predikat = 'A (Sangat Baik)';
  else if (total >= 76) predikat = 'B (Baik)';
  else if (total >= 66) predikat = 'C (Cukup)';

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { status: 'error', message: 'Penyimpanan nilai sedang sibuk. Silakan coba lagi.' };
  }

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName('Nilai_PKL');
    if (!sheet) {
      sheet = ss.insertSheet('Nilai_PKL');
      sheet.appendRow([
        'Timestamp', 'NIS', 'Nama Siswa', 'Jurusan', 'Kelas',
        'Tempat PKL', 'Waktu PKL', 'Tanggal Sidang',
        'Peran Penguji', 'Nama Penguji',
        'Sistematika', 'Isi Laporan', 'Pemahaman', 'Presentasi', 'Tanya Jawab',
        'Total Skor', 'Predikat', 'Username_Penguji'
      ]);
    } else if (sheet.getLastColumn() < 18) {
      sheet.getRange(1, 18).setValue('Username_Penguji');
    }

    sheet.appendRow([
      new Date(),
      nis,
      namaSiswa,
      program,
      kelasSiswa,
      tempatPkl,
      waktuPkl,
      tanggal,
      peran,
      namaPenguji,
      skor.sistematika,
      skor.isi,
      skor.pemahaman,
      skor.presentasi,
      skor.tanya_jawab,
      total,
      predikat,
      username
    ]);

    return {
      status: 'success',
      message: 'Nilai ' + peran + ' untuk ' + namaSiswa + ' berhasil disimpan.',
      total: total,
      predikat: predikat
    };
  } catch (e) {
    console.error('Error submitNilaiPkl:', e);
    return { status: 'error', message: 'Gagal menyimpan nilai PKL. Silakan coba lagi.' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Perbarui skor pada baris riwayat PKL yang dimiliki penguji aktif.
 * Kunci pencarian memakai timestamp, NIS, dan peran; identitas penguji berasal dari sesi server.
 */
function _findOwnedNilaiPklRow_(ss, sheet, key) {
  const guruSheet = ss.getSheetByName('Akun_Guru');
  const guruRows = guruSheet ? guruSheet.getDataRange().getValues() : [];
  let legacyOwnerUnique = false;
  let legacyOwnerMatches = 0;
  for (let i = 1; i < guruRows.length; i++) {
    if (String(guruRows[i][2] || '').trim() !== key.namaPenguji) continue;
    legacyOwnerMatches++;
    if (String(guruRows[i][0] || '').trim() === key.username) legacyOwnerUnique = true;
  }
  legacyOwnerUnique = legacyOwnerUnique && legacyOwnerMatches === 1;

  const rows = sheet.getDataRange().getValues();
  const matches = [];
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowTimestamp = row[0] ? new Date(row[0]).getTime() : 0;
    if (rowTimestamp !== key.timestampMs ||
        String(row[1] || '').trim() !== key.nis ||
        String(row[8] || '').trim() !== key.peran) continue;

    const storedUsername = String(row[17] || '').trim();
    const storedName = String(row[9] || '').trim();
    const ownerMatches = storedUsername
      ? storedUsername === key.username
      : legacyOwnerUnique && storedName === key.namaPenguji;
    if (ownerMatches) matches.push(i + 1);
  }
  return matches.length === 1 ? matches[0] : 0;
}

function updateNilaiPkl(form) {
  const batasNilai = { sistematika: 20, isi: 25, pemahaman: 20, presentasi: 15, tanya_jawab: 20 };
  const nilaiForm = form && form.nilai ? form.nilai : {};
  const timestampMs = Number(form && form.timestamp_ms);
  const nis = String(form && form.nis || '').trim();
  const peran = String(form && form.peran_penguji || '').trim();
  const username = String(form && form.username_penguji || '').trim();
  const namaPenguji = String(form && form.nama_penguji || '').trim();

  if (!Number.isSafeInteger(timestampMs) || timestampMs <= 0 || !nis || !peran || !username || !namaPenguji) {
    return { status: 'error', message: 'Identitas riwayat tidak lengkap. Muat ulang riwayat lalu coba lagi.' };
  }

  const skor = {};
  let total = 0;
  const aspek = Object.keys(batasNilai);
  for (let i = 0; i < aspek.length; i++) {
    const key = aspek[i];
    const value = Number(nilaiForm[key] == null || nilaiForm[key] === '' ? 0 : nilaiForm[key]);
    if (!Number.isInteger(value) || value < 0 || value > batasNilai[key]) {
      return { status: 'error', message: 'Skor ' + key.replace('_', ' ') + ' harus 0 sampai ' + batasNilai[key] + '.' };
    }
    skor[key] = value;
    total += value;
  }

  let predikat = 'D';
  if (total >= 86) predikat = 'A (Sangat Baik)';
  else if (total >= 76) predikat = 'B (Baik)';
  else if (total >= 66) predikat = 'C (Cukup)';

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { status: 'error', message: 'Riwayat sedang diperbarui. Silakan coba lagi.' };
  }

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Nilai_PKL');
    if (!sheet || sheet.getLastRow() < 2) {
      return { status: 'error', message: 'Riwayat penilaian tidak ditemukan.' };
    }

    const rowNumber = _findOwnedNilaiPklRow_(ss, sheet, {
      timestampMs: timestampMs,
      nis: nis,
      peran: peran,
      username: username,
      namaPenguji: namaPenguji
    });
    if (!rowNumber) {
      return { status: 'error', message: 'Riwayat ini bukan milik akun penguji Anda atau tidak dapat dipastikan secara unik.' };
    }

    sheet.getRange(rowNumber, 11, 1, 7).setValues([[
      skor.sistematika,
      skor.isi,
      skor.pemahaman,
      skor.presentasi,
      skor.tanya_jawab,
      total,
      predikat
    ]]);

    return {
      status: 'success',
      message: 'Nilai PKL berhasil diperbarui. Riwayat lama telah diperbarui, bukan ditambahkan sebagai baris baru.',
      total: total,
      predikat: predikat
    };
  } catch (e) {
    console.error('Error updateNilaiPkl:', e);
    return { status: 'error', message: 'Gagal memperbarui nilai PKL. Silakan coba lagi.' };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Hapus satu baris riwayat PKL milik penguji aktif setelah konfirmasi pengguna.
 */
function hapusNilaiPkl(form) {
  const timestampMs = Number(form && form.timestamp_ms);
  const nis = String(form && form.nis || '').trim();
  const peran = String(form && form.peran_penguji || '').trim();
  const username = String(form && form.username_penguji || '').trim();
  const namaPenguji = String(form && form.nama_penguji || '').trim();

  if (!Number.isSafeInteger(timestampMs) || timestampMs <= 0 || !nis || !peran || !username || !namaPenguji) {
    return { status: 'error', message: 'Identitas riwayat tidak lengkap. Muat ulang riwayat lalu coba lagi.' };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { status: 'error', message: 'Riwayat sedang digunakan. Silakan coba lagi.' };
  }

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Nilai_PKL');
    if (!sheet || sheet.getLastRow() < 2) {
      return { status: 'error', message: 'Riwayat penilaian tidak ditemukan.' };
    }

    const rowNumber = _findOwnedNilaiPklRow_(ss, sheet, {
      timestampMs: timestampMs,
      nis: nis,
      peran: peran,
      username: username,
      namaPenguji: namaPenguji
    });
    if (!rowNumber) {
      return { status: 'error', message: 'Riwayat ini bukan milik akun penguji Anda atau tidak dapat dipastikan secara unik.' };
    }

    sheet.deleteRow(rowNumber);
    return { status: 'success', message: 'Riwayat penilaian PKL berhasil dihapus.' };
  } catch (e) {
    console.error('Error hapusNilaiPkl:', e);
    return { status: 'error', message: 'Gagal menghapus riwayat PKL. Silakan coba lagi.' };
  } finally {
    lock.releaseLock();
  }
}


/**
 * Validasi cakupan bank soal guru terhadap Akses_Guru.
 * Kolom Akses_Guru: A=username, B=mapel, C=kelas, D=jurusan.
 * Semua target jurusan harus diizinkan; tidak cukup hanya salah satunya.
 */
function _guruCanManageSoalScope_(username, mapel, kelas, jurusan) {
  const user = String(username || '').trim();
  const subject = String(mapel || '').trim().toUpperCase();
  const targetClass = String(kelas || '').trim();
  const rawMajor = String(jurusan || '').trim();
  if (!user || !subject || !targetClass || !rawMajor) return false;

  const targets = rawMajor.split(',').map(function(v) { return v.trim().toUpperCase(); }).filter(Boolean);
  if (!targets.length) return false;

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Akses_Guru');
  if (!sheet || sheet.getLastRow() < 2) return false;
  const rows = sheet.getDataRange().getValues();
  const rules = [];
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() !== user) continue;
    if (String(rows[i][1] || '').trim().toUpperCase() !== subject) continue;
    const allowedClass = String(rows[i][2] || '').trim();
    if (allowedClass && !_cbtClassMatches_(targetClass, allowedClass)) continue;
    rules.push(String(rows[i][3] || '').trim().toUpperCase());
  }
  if (!rules.length) return false;

  return targets.every(function(target) {
    if (target === 'SEMUA') return rules.some(function(rule) { return !rule || rule === 'SEMUA'; });
    return rules.some(function(rule) {
      return !rule || rule === 'SEMUA' || rule.split(',').map(function(v) { return v.trim(); }).indexOf(target) !== -1;
    });
  });
}

function simpanSoalDariExcel(dataArray, pembuat) {
  try {
    pembuat = String(pembuat || '').trim();
    if (!pembuat || !Array.isArray(dataArray)) throw new Error('Identitas guru atau data impor tidak valid.');
    // Validasi seluruh baris terlebih dahulu agar impor tidak menulis sebagian data.
    for (let i = 0; i < dataArray.length; i++) {
      const row = dataArray[i];
      if (!row || !row[1]) continue;
      const mapel = String(row[13] || '').trim();
      const kelas = String(row[14] || '').trim();
      const jurusan = String(row[15] || 'Semua').trim();
      if (!_guruCanManageSoalScope_(pembuat, mapel, kelas, jurusan)) {
        throw new Error('Impor dibatalkan: baris ' + (i + 1) + ' berada di luar akses mapel/kelas/jurusan akun guru.');
      }
    }
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) throw new Error('Sheet "Soal" tidak ditemukan!');
    let rowsToInsert = [];
    let successCount = 0;
    for (let i = 0; i < dataArray.length; i++) {
      const row = dataArray[i];
      if (!row || !row[1]) continue;
      const idSoal = 'Q-' + new Date().getTime() + '-' + Math.random().toString(36).substr(2, 5).toUpperCase();
      const tipe = row[0] || 'pg';
      const pertanyaan = row[1] || '';
      let opsiA = row[2] || '', opsiB = row[3] || '', opsiC = row[4] || '', opsiD = row[5] || '', opsiE = row[6] || '';
      let gambarOpsiA = row[7] || '', gambarOpsiB = row[8] || '', gambarOpsiC = row[9] || '', gambarOpsiD = row[10] || '', gambarOpsiE = row[11] || '';
      let kunci = row[12] || 'A';
      let mapel = row[13] || '';
      let kelas = row[14] || '';
      let jurusan = row[15] || 'Semua';
      let gambarSoal = row[16] || '';
      let jenisUjian = row[17] || 'UH';
      let durasi = parseInt(row[18]) || 90;
      // ✅ BARU: Tahun ajaran opsional dari kolom T Excel (index 19). Kosong = otomatis TA aktif
      let tahunAjaran = String(row[19] || '').trim() || getTahunAjaranAktif();
      const finalRow = [
        idSoal, pembuat, tipe, pertanyaan,
        opsiA, opsiB, opsiC, opsiD, opsiE,
        kunci, mapel, kelas, jurusan,
        gambarSoal,
        gambarOpsiA, gambarOpsiB, gambarOpsiC, gambarOpsiD, gambarOpsiE,
        jenisUjian, durasi,
        tahunAjaran,   // ✅ V: Tahun Ajaran (otomatis)
        'AKTIF'        // ✅ W: Status Arsip (otomatis)
      ];
      rowsToInsert.push(finalRow);
      successCount++;
    }
    if (rowsToInsert.length > 0) {
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rowsToInsert.length, 23).setValues(rowsToInsert); // ✅ 21 → 23
    }
    return { status: 'success', count: successCount };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// ✅ FUNGSI BARU: Baca soal dari kolom terpisah (bukan JSON)
function getBankSoal(pembuat) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return [];

    const data = sheet.getDataRange().getValues();
    const result = [];

    // ✅ Helper: bersihkan nilai yang rusak
    function bersihkan(val) {
      const s = String(val || '').trim();
      // Hapus nilai rusak
      if (s === '[object Object]' || s === 'undefined' || s === 'null') return '';
      // Hapus jika JSON object (format lama yang tidak ter-parse)
      if (s.startsWith('{') && s.includes('"teks"')) {
        try {
          const p = JSON.parse(s);
          return p.teks || '';
        } catch(e) { return ''; }
      }
      return s;
    }

    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      const rowPembuat = String(row[1] || '').trim();
      if (pembuat && rowPembuat !== pembuat) continue;
      // ✅ TAMBAHKAN INI SETELAH: if (pembuat && rowPembuat !== pembuat) continue;
      const statusArsip = String(row[22] || '').trim();
      if (statusArsip === 'ARSIP') continue; // ← SKIP soal arsip

      const colE = String(row[4] || '').trim();
      let opsiArray = [];

      if (colE.startsWith('{') && colE.includes('"teks"')) {
        // Format lama: JSON di kolom E
        try {
          const parsed = JSON.parse(colE);
          opsiArray = [
            { teks: bersihkan(parsed.A?.teks), gambar: convertDriveLink(String(parsed.A?.gambar || '')) },
            { teks: bersihkan(parsed.B?.teks), gambar: convertDriveLink(String(parsed.B?.gambar || '')) },
            { teks: bersihkan(parsed.C?.teks), gambar: convertDriveLink(String(parsed.C?.gambar || '')) },
            { teks: bersihkan(parsed.D?.teks), gambar: convertDriveLink(String(parsed.D?.gambar || '')) },
            { teks: bersihkan(parsed.E?.teks), gambar: convertDriveLink(String(parsed.E?.gambar || '')) }
          ];
        } catch(e) {
          opsiArray = [{ teks: '', gambar: '' }, { teks: '', gambar: '' },
                       { teks: '', gambar: '' }, { teks: '', gambar: '' }, { teks: '', gambar: '' }];
        }
      } else {
        // Format baru: kolom terpisah
        opsiArray = [
          { teks: bersihkan(row[4]), gambar: convertDriveLink(String(row[14] || '')) },
          { teks: bersihkan(row[5]), gambar: convertDriveLink(String(row[15] || '')) },
          { teks: bersihkan(row[6]), gambar: convertDriveLink(String(row[16] || '')) },
          { teks: bersihkan(row[7]), gambar: convertDriveLink(String(row[17] || '')) },
          { teks: bersihkan(row[8]), gambar: convertDriveLink(String(row[18] || '')) }
        ];
      }

      result.push({
        id: row[0],
        tipe: String(row[2] || 'pg').toLowerCase(),
        pertanyaan: row[3],
        opsi: opsiArray,
        jawabanBenar: row[9],
        mapel: String(row[10] || '').trim(),
        kelas: String(row[11] || '').trim(),
        jurusan: String(row[12] || 'Semua').trim(),
        gambarSoal: convertDriveLink(String(row[13] || '')),
        durasi: row[20] || row[15] || 90
      });
    }
    return result.reverse();
  } catch (e) {
    console.error('Error getBankSoal:', e);
    return [];
  }
}
// Pastikan fungsi helper ini ada di Code.gs (biasanya sudah ada di bawah)
function convertDriveLink(url) {
  if (!url || url.trim() === '') return '';

  // Sudah format thumbnail (aman, biarkan)
  if (url.includes('drive.google.com/thumbnail') || url.includes('googleusercontent.com/d/')) return url;

  // Ekstrak File ID dari berbagai format Google Drive
  let fileId = '';

  // Format: /d/FILE_ID/ atau /d/FILE_ID?
  const m1 = url.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (m1) fileId = m1[1];

  // Format: id=FILE_ID (dari uc?id=...)
  if (!fileId) {
    const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m2) fileId = m2[1];
  }

  if (fileId) {
    // Gunakan format thumbnail — lebih stabil untuk embed <img>
    return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800';
  }

  return url; // Kembalikan asli jika tidak dikenali
}

// ✅ FUNGSI BARU: Ambil Mapel sesuai Akses Guru
function getMapelAksesGuru(username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akses_Guru');
    if (!sheet) {
      console.error('❌ Sheet Akses_Guru tidak ditemukan!');
      return [];
    }
    
    const data = sheet.getDataRange().getValues();
    const mapelList = [];
    
    // Loop dari baris 2 (index 1)
    for (let i = 1; i < data.length; i++) {
      const sheetUsername = String(data[i][0] || '').trim();
      const mapel = String(data[i][1] || '').trim();
      
      // Ambil mapel yang sesuai username dan belum ada di list
      if (sheetUsername === username && mapel && !mapelList.includes(mapel)) {
        mapelList.push(mapel);
      }
    }
    
    return mapelList.sort(); // Urutkan A-Z
  } catch (e) {
    console.error('❌ Error getMapelAksesGuru:', e);
    return [];
  }
}

// ✅ FUNGSI UPDATE SOAL - DIPERBAIKI LENGKAP
function updateSoal(id, data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(id).trim()) {
        const rowNum = i + 1;
        
        // Baca data lama untuk mempertahankan gambar
        const oldRow = rows[i];
        
        // Update kolom C-U dengan benar
        sheet.getRange(rowNum, 3).setValue(data.tipe || oldRow[2]);           // C: Tipe
        sheet.getRange(rowNum, 4).setValue(data.pertanyaan || oldRow[3]);     // D: Pertanyaan
        sheet.getRange(rowNum, 5).setValue(data.opsiA || '');                 // E: Opsi A
        sheet.getRange(rowNum, 6).setValue(data.opsiB || '');                 // F: Opsi B
        sheet.getRange(rowNum, 7).setValue(data.opsiC || '');                 // G: Opsi C
        sheet.getRange(rowNum, 8).setValue(data.opsiD || '');                 // H: Opsi D
        sheet.getRange(rowNum, 9).setValue(data.opsiE || '');                 // I: Opsi E
        sheet.getRange(rowNum, 10).setValue(data.kunci || oldRow[9]);         // J: Kunci
        sheet.getRange(rowNum, 11).setValue(oldRow[10] || '');                // K: Mapel (jangan diubah)
        sheet.getRange(rowNum, 12).setValue(oldRow[11] || '');                // L: Kelas (jangan diubah)
        sheet.getRange(rowNum, 13).setValue(oldRow[12] || '');                // M: Jurusan (jangan diubah)
        sheet.getRange(rowNum, 14).setValue(oldRow[13] || '');                // N: Gambar Soal (pertahankan)
        sheet.getRange(rowNum, 15).setValue(oldRow[14] || '');                // O: Gambar Opsi A (pertahankan)
        sheet.getRange(rowNum, 16).setValue(oldRow[15] || '');                // P: Gambar Opsi B (pertahankan)
        sheet.getRange(rowNum, 17).setValue(oldRow[16] || '');                // Q: Gambar Opsi C (pertahankan)
        sheet.getRange(rowNum, 18).setValue(oldRow[17] || '');                // R: Gambar Opsi D (pertahankan)
        sheet.getRange(rowNum, 19).setValue(oldRow[18] || '');                // S: Gambar Opsi E (pertahankan)
        sheet.getRange(rowNum, 20).setValue(oldRow[19] || 'UH');              // T: Jenis Ujian (pertahankan)
        sheet.getRange(rowNum, 21).setValue(data.durasi || oldRow[20] || 90); // U: Durasi
        
        return { status: 'success', message: 'Soal berhasil diperbarui' };
      }
    }
    return { status: 'error', message: 'ID Soal tidak ditemukan' };
  } catch (e) {
    console.error('Error updateSoal:', e);
    return { status: 'error', message: e.message };
  }
}

function hapusSoalById(idSoal, usernameGuru) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === idSoal) {
        if (String(data[i][1] || '').trim() !== String(usernameGuru || '').trim()) return { status: 'error', message: 'Anda hanya dapat menghapus soal yang dibuat oleh akun sendiri.' };
        sheet.deleteRow(i + 1);
        return { status: 'success', message: 'Soal berhasil dihapus.' };
      }
    }
    return { status: 'error', message: 'Soal tidak ditemukan.' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
function checkSiswaSession(nis, token) {
  try {  // ← PASTIKAN ADA TRY DI SINI
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    
    SpreadsheetApp.flush();
    
    // 1. CEK DI SHEET PENGGUNAAN_TOKEN
    const sheetToken = ss.getSheetByName('Penggunaan_Token');
    if (!sheetToken) {
      console.error("❌ Sheet Penggunaan_Token tidak ditemukan!");
      return false;
    }
    
    const dataToken = sheetToken.getDataRange().getValues();
    let statusFound = "";
    let found = false;
    
    for (let i = 1; i < dataToken.length; i++) {
      const rowNis = String(dataToken[i][0] || '').trim();
      const rowToken = String(dataToken[i][1] || '').trim();
      const rowStatus = String(dataToken[i][3] || '').trim();
      
      
      if (rowNis === nis && rowToken === token) {
        found = true;
        statusFound = rowStatus;
        console.log("✅ Ditemukan di Penggunaan_Token - Status:", statusFound);
        break;
      }
    }
    
    // 🔴 JIKA TIDAK DITEMUKAN
    if (!found) {
      
      // Update status siswa di Akun_Siswa jadi TERKUNCI
      const sheetSiswa = ss.getSheetByName('Akun_Siswa');
      if (sheetSiswa) {
        const dataSiswa = sheetSiswa.getDataRange().getValues();
        for (let i = 1; i < dataSiswa.length; i++) {
          if (String(dataSiswa[i][0]).trim() === nis) {
            sheetSiswa.getRange(i + 1, 6).setValue('TERKUNCI');
            sheetSiswa.getRange(i + 1, 7).setValue('TRUE');
            console.log("✅ Status siswa diubah jadi TERKUNCI");
            break;
          }
        }
      }
      
      return false;
    }
    
    // 2. CEK STATUS TOKEN - TOLERANSI STATUS
    if (statusFound !== 'PROSES' && statusFound !== 'SEDANG UJIAN') {
      // Jangan langsung lock, biarkan siswa tetap bisa ujian
      // return false; 
    }
    
    // 3. VALIDASI WAKTU SELESAI (OPTIONAL - bisa dimatikan untuk testing)
      /*
    const now = new Date();
    const sheetMasterToken = ss.getSheetByName('Token');
    if (sheetMasterToken) {
      const masterData = sheetMasterToken.getDataRange().getValues();
      for (let i = 1; i < masterData.length; i++) {
        if (String(masterData[i][0]).trim() === token) {
          let jamSelesaiStr = String(masterData[i][7] || '').trim();
          let tanggalStr = String(masterData[i][5] || '').trim();
          
          if (jamSelesaiStr && tanggalStr) {
            let examDate = new Date(tanggalStr);
            let jamSelesaiDate;
            
            if (masterData[i][7] instanceof Date) {
              jamSelesaiDate = masterData[i][7];
            } else {
              const parts = jamSelesaiStr.split(':');
              jamSelesaiDate = new Date(examDate);
              jamSelesaiDate.setHours(parseInt(parts[0]), parseInt(parts[1]), 0);
            }
          
            if (now > jamSelesaiDate) {
              console.warn("⛔ WAKTU UJIAN SUDAH SELESAI!");
              return false;
            }
        
          }
          break;
        }
      }
    }
    */
    
    console.log("✅ Session VALID - Siswa boleh lanjut ujian");
    return true;
    
  } catch (e) {
    console.error("❌ Error checkSiswaSession:", e);
    return false;
  }
}
// =========================================================
// 🗑️ HAPUS SOAL MASSAL (BULK DELETE)
// =========================================================
function hapusSoalBulk(idList, usernameGuru) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };
    const ids = (idList || []).map(x => String(x).trim());
    if (ids.length === 0) return { status: 'error', message: 'Tidak ada soal yang dipilih' };
    const idSet = {};
    ids.forEach(id => { idSet[id] = true; });
    const data = sheet.getDataRange().getValues();
    const header = data[0];
    const keep = [header];
    let deleted = 0;
    for (let i = 1; i < data.length; i++) {
      const id = String(data[i][0] || '').trim();
      if (idSet[id]) {
        if (String(data[i][1] || '').trim() !== String(usernameGuru || '').trim()) return { status: 'error', message: 'Pilihan berisi soal yang bukan milik akun ini. Tidak ada data yang dihapus.' };
        deleted++; continue;
      }
      keep.push(data[i]);
    }
    if (deleted === 0) return { status: 'error', message: 'Soal tidak ditemukan' };
    // Tulis ulang sekali jalan (jauh lebih cepat daripada deleteRow per baris)
    sheet.clearContents();
    sheet.getRange(1, 1, keep.length, header.length).setValues(keep);
    SpreadsheetApp.flush();
    return { status: 'success', message: deleted + ' soal berhasil dihapus', count: deleted };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

function getRiwayatSiswa(nis) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    // ---------- 1. Data siswa (Akun_Siswa) ----------
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    if (!sheetSiswa) return createEmptyResponse();
    const dataSiswa = sheetSiswa.getDataRange().getValues();
    let siswaData = null;
    let alasanTerkunci = '';
    for (let i = 1; i < dataSiswa.length; i++) {
      if (String(dataSiswa[i][0]).trim() === String(nis).trim()) {
        siswaData = {
          status: String(dataSiswa[i][5] || '').trim(),
          isLocked: String(dataSiswa[i][6] || '').toUpperCase() === 'TRUE',
          mapel: String(dataSiswa[i][7] || '-').trim(),
          kelas: String(dataSiswa[i][4] || '').trim(),   // ✅ dibutuhkan untuk hitung paket
          waktuMulai: dataSiswa[i][8] ? new Date(dataSiswa[i][8]).toISOString() : null
        };
        alasanTerkunci = String(dataSiswa[i][10] || '').trim(); // K
        break;
      }
    }
    if (!siswaData) return createEmptyResponse();

    // ---------- 2. Semua baris Jawaban + baris terakhir ----------
    const sheetJawaban = ss.getSheetByName('Jawaban');
    const dataJawaban = sheetJawaban ? sheetJawaban.getDataRange().getValues() : [];
    const pengerjaan = [];
    let lastJwb = null;
    for (let i = 1; i < dataJawaban.length; i++) {
    if (String(dataJawaban[i][1] || '').trim() !== String(nis).trim()) continue;
    if (String(dataJawaban[i][8] || '').trim().toUpperCase() === 'ARSIP') continue; // ✅ jawaban arsip → tidak dihitung
    const row = dataJawaban[i];
      pengerjaan.push({
        mapel: String(row[4] || '-').trim(),
        tanggal: row[0] ? new Date(row[0]).toLocaleDateString('id-ID') : '-',
        nilai: parseFloat(row[6]) || parseFloat(row[3]) || 0,
        status: 'Selesai'
      });
      lastJwb = row;
    }

    // ---------- 3. Mapel ujian: kolom H → Jawaban terakhir → token terakhir ----------
    let mapelUjian = siswaData.mapel || '';
    if (!mapelUjian && lastJwb) mapelUjian = String(lastJwb[4] || '').trim();
    const sheetPakai = ss.getSheetByName('Penggunaan_Token');
    const dataPakai = sheetPakai ? sheetPakai.getDataRange().getValues() : [];
    if (!mapelUjian) {
      for (let i = dataPakai.length - 1; i >= 1; i--) {
        if (String(dataPakai[i][0] || '').trim() === String(nis).trim()) {
          mapelUjian = String(dataPakai[i][4] || '').trim();
          break;
        }
      }
    }
    const taUjian = lastJwb ? String(lastJwb[7] || '').trim() : '';

    // ---------- 4. Jenis ujian: token → heuristik satu jenis ----------
    let jenisUjian = '';
    const sheetToken = ss.getSheetByName('Token');
    const tokenJenis = {};
    if (sheetToken) {
      const dt = sheetToken.getDataRange().getValues();
      for (let i = 1; i < dt.length; i++) {
        const tk = String(dt[i][0] || '').trim();
        if (tk) tokenJenis[tk] = String(dt[i][8] || '').trim();
      }
    }
    if (mapelUjian) {
      for (let i = dataPakai.length - 1; i >= 1; i--) {
        if (String(dataPakai[i][0] || '').trim() === String(nis).trim() &&
            String(dataPakai[i][4] || '').trim() === mapelUjian) {
          jenisUjian = tokenJenis[String(dataPakai[i][1] || '').trim()] || '';
          break;
        }
      }
    }
    const sheetSoal = ss.getSheetByName('Soal');
    const dataSoal = sheetSoal ? sheetSoal.getDataRange().getValues() : [];
    if ((!jenisUjian || jenisUjian === 'SEMUA') && mapelUjian) {
      const setJ = {};
      const taRef = taUjian || getTahunAjaranAktif();
      for (let i = 1; i < dataSoal.length; i++) {
        const m = String(dataSoal[i][10] || '').trim();
        const t = String(dataSoal[i][21] || '').trim();
        const j = String(dataSoal[i][19] || '').trim();
        if (m === mapelUjian && j && (!t || t === taRef)) setJ[j] = true;
      }
      const listJ = Object.keys(setJ);
      if (listJ.length === 1) jenisUjian = listJ[0];
    }

    // ---------- 5. TOTAL SOAL = paket yang benar-benar disajikan ----------
    const tokenKelas = (siswaData.kelas.split(' ')[0] || '').trim();
    const tokenJurusan = (siswaData.kelas.split(' ')[1] || '').trim().toUpperCase();
    const taRef2 = taUjian || getTahunAjaranAktif();
    let cntStrict = 0, cntMK = 0, cntM = 0;
    for (let i = 1; i < dataSoal.length; i++) {
      const r = dataSoal[i];
      if (String(r[22] || '').trim().toUpperCase() === 'ARSIP') continue;
      const m = String(r[10] || '').trim();
      if (mapelUjian && m !== mapelUjian) continue;
      cntM++;
      const k = String(r[11] || '').trim();
      const jur = String(r[12] || '').trim();
      const kelasMatch = !tokenKelas || !k || k === tokenKelas;
      let jurMatch = true;
      if (tokenJurusan && jur && jur !== 'Semua') {
        const listJur = jur.split(',').map(x => x.trim().toUpperCase());
        jurMatch = listJur.some(j => tokenJurusan.startsWith(j) || j.startsWith(tokenJurusan));
      }
      if (kelasMatch && jurMatch) cntMK++;
      const t = String(r[21] || '').trim();
      const j = String(r[19] || '').trim();
      const taMatch = !t || t === taRef2;
      const jMatch = !jenisUjian || jenisUjian === 'SEMUA' || !j || j === jenisUjian;
      if (kelasMatch && jurMatch && taMatch && jMatch) cntStrict++;
    }
    let totalSoal = 0;
    if (mapelUjian) totalSoal = cntStrict || cntMK || cntM; // ketat → longgar bertahap

    // ---------- 6. Terjawab (key JSON tanpa _file/_filename) ----------
    // ✅ RESET: progress hanya berlaku untuk sesi HARI INI & paket AKTIF
    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    let lastJwbDate = '';
    if (lastJwb && lastJwb[0]) {
    try { lastJwbDate = Utilities.formatDate(new Date(lastJwb[0]), Session.getScriptTimeZone(), 'dd/MM/yyyy'); } catch (e) { lastJwbDate = ''; }
    }
    const sesiHariIni = (lastJwbDate === todayStr);
    let jumlahSoalDijawab = 0;
    if (lastJwb && sesiHariIni) {
    try {
      const parsed = JSON.parse(String(lastJwb[2] || '{}'));
      jumlahSoalDijawab = Object.keys(parsed)
      .filter(k => !k.endsWith('_file') && !k.endsWith('_filename')).length;
      } catch (e) { jumlahSoalDijawab = 0; }
    }
    // ✅ Paket diarsip (total=0) atau sudah beda hari → progress di-reset
    if (totalSoal === 0 || !sesiHariIni) jumlahSoalDijawab = 0;
    if (totalSoal > 0 && jumlahSoalDijawab > totalSoal) jumlahSoalDijawab = totalSoal;

    // ---------- 7. SEMUA pelanggaran dari Log_Pelanggaran ----------
    const pelanggaran = [];
    const sheetLog = ss.getSheetByName('Log_Pelanggaran');
    if (sheetLog && sheetLog.getLastRow() > 1) {
      const dataLog = sheetLog.getDataRange().getValues();
      for (let i = 1; i < dataLog.length; i++) {
        if (String(dataLog[i][1] || '').trim() !== String(nis).trim()) continue;
        pelanggaran.push({
          tanggal: dataLog[i][0] ? new Date(dataLog[i][0]).toLocaleDateString('id-ID') : '-',
          waktu: dataLog[i][0] ? new Date(dataLog[i][0]).toLocaleTimeString('id-ID') : '-',
          mapel: String(dataLog[i][3] || '-').trim(),
          alasan: String(dataLog[i][4] || 'Melanggar peraturan').trim(),
          sumber: String(dataLog[i][5] || 'Sistem').trim()
        });
      }
    }
    // Alasan kunci aktif (kolom K) yang belum sempat ter-log → tampil sebagai pelanggaran terkini
    if (siswaData.isLocked && alasanTerkunci &&
        !pelanggaran.some(p => p.alasan === alasanTerkunci)) {
      pelanggaran.push({
        tanggal: new Date().toLocaleDateString('id-ID'),
        waktu: new Date().toLocaleTimeString('id-ID'),
        mapel: mapelUjian || '-',
        alasan: alasanTerkunci,
        sumber: 'Sesi berjalan'
      });
    }
    pelanggaran.reverse(); // terbaru di atas

    const result = {
      progress: { answered: jumlahSoalDijawab, total: totalSoal },
      pelanggaran: pelanggaran,
      pengerjaan: pengerjaan,
      waktuMulai: siswaData.waktuMulai,
      durasi: 90,
      status: siswaData.status,
      isLocked: siswaData.isLocked,
      mapel: mapelUjian || '-'
    };
    console.log("✅ [getRiwayatSiswa] progress:", result.progress.answered + '/' + result.progress.total,
                "| pelanggaran:", pelanggaran.length, "| pengerjaan:", pengerjaan.length);
    return result;
  } catch (e) {
    console.error("❌ Error getRiwayatSiswa:", e);
    return createEmptyResponse();
  }
}

// Helper function untuk response kosong
function createEmptyResponse() {
  return { 
    progress: { answered: 0, total: 0 }, 
    pelanggaran: [], 
    pengerjaan: [], 
    waktuMulai: null, 
    durasi: 90,
    status: '',
    isLocked: false
  };
}

// Format tanggal ke dd/MM/yyyy tanpa menafsirkan ulang teks tanggal dari Google Sheets.
function fmtTanggalID(v) {
  if (!v) return '-';
  const timezone = Session.getScriptTimeZone();

  if (v instanceof Date) {
    return Utilities.formatDate(v, timezone, 'dd/MM/yyyy');
  }

  const value = String(v).trim();
  const dmy = value.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (dmy) {
    return dmy[1].padStart(2, '0') + '/' +
      dmy[2].padStart(2, '0') + '/' + dmy[3];
  }

  const iso = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return iso[3].padStart(2, '0') + '/' +
      iso[2].padStart(2, '0') + '/' + iso[1];
  }

  const parsed = new Date(value);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, timezone, 'dd/MM/yyyy');
  }
  return value;
}

// ==================== MANAJEMEN TOKEN (ADMIN) ====================

// 1. Ambil Daftar Token Aktif/Nonaktif
    function getDaftarToken() {
  try {
    rekonsiliasiStatusToken(); // ✅ rapikan status PROSES basi
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    if (!sheet) return [];
    
    // ✅ PAKAI getDisplayValues() untuk baca teks persis seperti di sheet
    const data = sheet.getDataRange().getDisplayValues();
    const results = [];
    
    for (let i = 1; i < data.length; i++) {
      results.push({
        token: data[i][0].trim(),
        mapel: data[i][1].trim(),
        kelas: data[i][2].trim(),
        jurusan: data[i][3].trim(),
        status: data[i][4].trim(),
        tanggal: data[i][5] || '-',      // Baca sebagai TEXT murni
        jamMulai: data[i][6] || '-',     // Baca sebagai TEXT murni
        jamSelesai: data[i][7] || '-',   // Baca sebagai TEXT murni
        jenis: data[i][8] ? data[i][8].trim() : 'SEMUA', // ✅ Jenis Ujian
        mode: data[i][9] ? String(data[i][9]).trim().toUpperCase() : 'NORMAL', // ✅ Mode Ujian
        tanggalSelesai: data[i][10] || '',
        // ✅ TAMPILAN: token rentang → kolom Jadwal otomatis menunjukkan jendela tanggal
        tanggal: data[i][10]
          ? (fmtTanggalID(data[i][5]) + ' s/d ' + fmtTanggalID(data[i][10]) + ' 🗓️ Fleksibel 24 jam')
          : fmtTanggalID(data[i][5]),
        jamMulai: data[i][10] ? '00:00' : (data[i][6] || ''),
        jamSelesai: data[i][10] ? '23:59' : (data[i][7] || '')
      });
    }
    return results;
  } catch (e) {
    console.error(e);
    return [];
  }
}


// 2. Simpan Token Baru
function simpanToken(data) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    
    // Cek apakah token sudah ada
    const existingTokens = sheet.getDataRange().getValues();
    for (let i = 1; i < existingTokens.length; i++) {
      if (String(existingTokens[i][0]).trim() === String(data.token).trim()) {
        return { status: 'error', message: 'Token ID sudah terdaftar!' };
      }
    }
    
    // ✅ VALIDASI RENTANG: maksimal 7 hari
    if (data.tanggalSelesai) {
      const s = new Date(data.tanggal + 'T' + (data.jamMulai || '00:00') + ':00');
      const e = new Date(data.tanggalSelesai + 'T' + (data.jamSelesai || '23:59') + ':00');
      if (isNaN(s.getTime()) || isNaN(e.getTime())) return { status: 'error', message: 'Format jadwal jendela tidak valid.' };
      if (e <= s) return { status: 'error', message: 'Tanggal & jam selesai harus SETELAH tanggal & jam mulai!' };
      if ((e - s) / 86400000 > 7) return { status: 'error', message: 'Rentang jadwal lama!' };
    }

    const jamMulaiText = data.jamMulai || '';
    const jamSelesaiText = data.jamSelesai || '';
    const tanggalUjian = data.tanggal ? new Date(data.tanggal) : '';

    sheet.appendRow([
      data.token,
      data.mapel,
      data.kelas,
      data.jurusan,
      'AKTIF',
      tanggalUjian,
      data.jamMulai || '',
      data.jamSelesai || '',
      data.jenis || 'SEMUA',
      data.mode || 'NORMAL',
      data.tanggalSelesai || '',  // ✅ KOLOM K: Tanggal Selesai
    ]);
    
    return { status: 'success', message: 'Token berhasil dibuat!' };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// 5. Hapus Token
function hapusToken(token) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    const dataToken = sheet.getDataRange().getValues();
    
    for (let i = 1; i < dataToken.length; i++) {
      if (String(dataToken[i][0]).trim() === String(token).trim()) {
        sheet.deleteRow(i + 1);
        return { status: 'success', message: 'Token berhasil dihapus' };
      }
    }
    
    return { status: 'error', message: 'Token tidak ditemukan' };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// =========================================================
// UPDATE TOKEN (ADMIN)
// =========================================================
function updateToken(data) {
  try {
    
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    if (!sheet) {
      return { status: 'error', message: 'Sheet Token tidak ditemukan' };
    }
    const allData = sheet.getDataRange().getValues();
    const tokenID = data.oldTokenID;
    
    console.log('Total baris:', allData.length);
    
    let rowIndex = -1;
    
    for (let i = 1; i < allData.length; i++) {
      const currentToken = String(allData[i][0]).trim();
      
      if (currentToken === tokenID) {
        rowIndex = i + 1;
        break;
      }
    }

    if (rowIndex === -1) {
      return { status: 'error', message: 'Token tidak ditemukan!' };
    }

    // Update setiap kolom dengan logging
    console.log('Updating kolom B (Mapel):', data.mapel);
    sheet.getRange(rowIndex, 2).setValue(data.mapel || '');
    
    console.log('Updating kolom C (Kelas):', data.kelas);
    sheet.getRange(rowIndex, 3).setValue(data.kelas || '');
    
    console.log('Updating kolom D (Jurusan):', data.jurusan);
    sheet.getRange(rowIndex, 4).setValue(data.jurusan || '');
    sheet.getRange(rowIndex, 9).setValue(data.jenis || 'SEMUA');  // ✅ I: Jenis Ujian
    sheet.getRange(rowIndex, 10).setValue(data.mode || 'NORMAL'); // ✅ J: Mode Ujian
    if (data.tanggalSelesai !== undefined) {
     sheet.getRange(rowIndex, 11).setValue(data.tanggalSelesai ? new Date(data.tanggalSelesai) : ''); // ✅ K
    }
    
    // Update Tanggal (Kolom F)
    if (data.tanggal) {
      console.log('Updating kolom F (Tanggal):', data.tanggal);
      sheet.getRange(rowIndex, 6).setValue(new Date(data.tanggal));
    }
    
    // Update Jam Mulai (Kolom G) - SIMPAN SEBAGAI TEXT
    if (data.jamMulai) {
      console.log('Updating kolom G (Jam Mulai):', data.jamMulai);
      sheet.getRange(rowIndex, 7).setValue(data.jamMulai); // Text saja, bukan Date
    }
    
    // Update Jam Selesai (Kolom H) - SIMPAN SEBAGAI TEXT
    if (data.jamSelesai) {
      console.log('Updating kolom H (Jam Selesai):', data.jamSelesai);
      sheet.getRange(rowIndex, 8).setValue(data.jamSelesai); // Text saja, bukan Date
    }
    
    // Flush untuk memastikan data tersimpan
    SpreadsheetApp.flush();
    return { status: 'success', message: 'Token ' + tokenID + ' berhasil diperbarui' };
  } catch (e) {
    console.error('❌ Error updateToken:', e);
    return { status: 'error', message: e.message };
  }
}
// ==================== TOGGLE STATUS TOKEN (AKTIF/NONAKTIF) ====================
function toggleStatusToken(tokenId, newStatus) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      // Cek Token ID di kolom A (index 0)
      if (String(data[i][0]).trim() === String(tokenId).trim()) {
        // Update kolom E (index 4) dengan status baru
        sheet.getRange(i + 1, 5).setValue(newStatus);
        return { status: 'success', message: `Token berhasil diubah menjadi ${newStatus}` };
      }
    }
    return { status: 'error', message: 'Token tidak ditemukan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// ==================== ENABLE TOKEN ULANG (RESET RIWAYAT) ====================
function enableTokenUlang(nis, token) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Penggunaan_Token');
    const data = sheet.getDataRange().getValues();
    
    // Cari baris siswa & token tersebut
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(nis).trim() && 
          String(data[i][1]).trim() === String(token).trim()) {
          // ✅ Baris TIDAK dihapus: tandai RESET agar riwayat terjaga
          sheet.getRange(i + 1, 4).setValue('RESET');    // D: Status → RESET
          sheet.getRange(i + 1, 6).setValue(new Date()); // F: Waktu_Selesai
          return { status: 'success', message: 'Riwayat ditandai RESET, siswa bisa mengerjakan ulang.' };
      }
    }
    return { status: 'error', message: 'Data tidak ditemukan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// ==================== HAPUS TOKEN MASTER ====================
function hapusTokenMaster(tokenId) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Token');
    const data = sheet.getDataRange().getValues();
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(tokenId).trim()) {
        sheet.deleteRow(i + 1);
        return { status: 'success', message: 'Token dihapus' };
      }
    }
    return { status: 'error', message: 'Token tidak ditemukan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

  // =========================================================
  // 🔄 AUTO-RESET SESI BEDA HARI (status Selesai/Mengerjakan kemarin → kosong lagi)
  // =========================================================


// =========================================================
// 🔄 AUTO-RESET SESI BEDA HARI + CLEANUP SESI YATIM
// =========================================================
function _jalankanPemeliharaanSesiMonitoring_() {
  // Reset harian cukup sekali per tanggal; rekonsiliasi token cukup sekali per menit.
  // Cache + ScriptLock mencegah setiap polling Admin/Pengawas mengulang full-scan yang sama.
  const cache = CacheService.getScriptCache();
  const now = new Date();
  const tz = Session.getScriptTimeZone();
  const dayKey = 'cbt_monitor_reset_' + Utilities.formatDate(now, tz, 'yyyyMMdd');
  const minuteKey = 'cbt_monitor_reconcile_' + Utilities.formatDate(now, tz, 'yyyyMMdd_HHmm');
  if (cache.get(dayKey) && cache.get(minuteKey)) return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(250)) return; // permintaan lain sedang menjalankan pemeliharaan
  try {
    if (!cache.get(dayKey)) {
      autoResetSesiBedaHari();
      cache.put(dayKey, '1', 21600); // CacheService maksimum 6 jam
    }
    if (!cache.get(minuteKey)) {
      rekonsiliasiStatusToken();
      cache.put(minuteKey, '1', 75);
    }
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function autoResetSesiBedaHari() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet || sheet.getLastRow() < 2) return;
    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    const data = sheet.getDataRange().getValues();
    const clearRows = [];
    for (let i = 1; i < data.length; i++) {
      const f = String(data[i][5] || '').trim().toUpperCase(); // F: Status_Ujian
      const h = String(data[i][7] || '').trim();               // H: Mapel sesi
      const w = data[i][8];                                    // I: Waktu Mulai
      let dStr = '';
      if (w) { try { dStr = Utilities.formatDate(new Date(w), Session.getScriptTimeZone(), 'dd/MM/yyyy'); } catch (e) { dStr = ''; } }
      // 1) Sesi KEMARIN (selesai/mengerjakan/timeout) → reset untuk hari baru
      if ((f === 'SELESAI' || f === 'SEDANG UJIAN' || f === 'PROSES' || f === 'TIMEOUT') && dStr && dStr !== todayStr) {
        clearRows.push(i + 1);
        continue;
      }
      // 2) SESI YATIM: status kosong tapi mapel masih terisi → bersihkan
      if (f === '' && h !== '') {
        clearRows.push(i + 1);
      }
    }
    if (clearRows.length === 0) return;
    for (const r of clearRows) {
      sheet.getRange(r, 6).setValue(''); // F: status
      sheet.getRange(r, 8).setValue(''); // H: mapel sesi
      sheet.getRange(r, 9).setValue(''); // I: waktu mulai
    }
    SpreadsheetApp.flush();
    console.log('🔄 autoResetSesiBedaHari:', clearRows.length, 'baris dibersihkan');
  } catch (e) {
    console.error('Error autoResetSesiBedaHari:', e);
  }
}

// =========================================================
// MONITORING SISWA (ADMIN) - UPDATED WITH RUANG
// =========================================================
  function getDataMonitoring(kelasFilter = 'SEMUA') {
    try {
    console.log("🔍 [getDataMonitoring] Filter:", kelasFilter);
    _jalankanPemeliharaanSesiMonitoring_();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    const sheetAktivitas = ss.getSheetByName('Aktivitas_Siswa');
    
    let sheetDataSiswa = ss.getSheetByName('Jadwal_Ujian');
    if (!sheetDataSiswa) sheetDataSiswa = ss.getSheetByName('Sheet1');
    if (!sheetSiswa) return [];
    
    const dataSiswa = sheetSiswa.getDataRange().getValues();
    const dataPenggunaan = sheetPenggunaan ? sheetPenggunaan.getDataRange().getValues() : [];
    const dataAktivitas = sheetAktivitas ? sheetAktivitas.getDataRange().getValues() : [];
    const dataDataSiswa = sheetDataSiswa ? sheetDataSiswa.getDataRange().getValues() : [];
    const now = new Date();
    const results = [];
    
    const ruangMap = {};
    for (let i = 1; i < dataDataSiswa.length; i++) {
      const nisRaw = String(dataDataSiswa[i][1] || '').trim();
      const ruang = _normalisasiNamaRuang_(dataDataSiswa[i][7]);
      if (nisRaw && ruang) {
        const nisNorm = nisRaw.replace(/[\.\s\-]/g, '');
        ruangMap[nisNorm] = ruang;
      }
    }
    
    const tokenMap = {};
    for (let i = 1; i < dataPenggunaan.length; i++) {
      const nis = String(dataPenggunaan[i][0] || '').trim();
      const token = String(dataPenggunaan[i][1] || '').trim();
      const waktuMulai = dataPenggunaan[i][2];
      const status = String(dataPenggunaan[i][3] || '').trim().toUpperCase();
      const mapel = String(dataPenggunaan[i][4] || '').trim();
      if (!nis) continue;
      if (status === 'KICKED') { tokenMap[nis] = { status: 'KICKED', waktuMulai: dataPenggunaan[i][2], token, mapel }; }
      else if (status === 'PROSES' || status === 'SEDANG UJIAN') {
        tokenMap[nis] = { status: 'PROSES', waktuMulai, token, mapel };
      } else if (status === 'SELESAI' && !tokenMap[nis]) {
        tokenMap[nis] = { status: 'SELESAI', waktuMulai, token, mapel };
      } else if (status === 'TIMEOUT' && !tokenMap[nis]) {
        tokenMap[nis] = { status: 'TIMEOUT', waktuMulai, token, mapel };
      }
    }
    
    const activityMap = {};
    for (let i = 1; i < dataAktivitas.length; i++) {
      const nis = String(dataAktivitas[i][1] || '').trim();
      const timestamp = new Date(dataAktivitas[i][0]);
      const status = String(dataAktivitas[i][3] || '').trim();
      if (!nis || isNaN(timestamp.getTime())) continue;
      if (!activityMap[nis] || timestamp > activityMap[nis].timestamp) {
        activityMap[nis] = { timestamp, status };
      }
    }
    
    // ✅ LANGKAH 5: Loop data siswa dan gabungkan
    for (let i = 1; i < dataSiswa.length; i++) {
      const row = dataSiswa[i];
      const nis = String(row[0] || '').trim();
      if (!nis) continue;
      
      // ✅ FILTER BARU: Skip siswa NON AKTIF
      const statusAkses = String(row[3] || '').trim().toUpperCase();
      if (statusAkses === 'NON AKTIF') {
        continue;
      }
      
      const nama = String(row[1] || '').trim();
      const kelas = String(row[4] || '').trim();
      const isLocked = (row[6] === true || row[6] === 'TRUE' || String(row[6] || '').toUpperCase() === 'TRUE');
      const mapelAkunSiswa = String(row[7] || '-').trim();
      const waktuMulaiAkunSiswa = row[8];
      
      if (kelasFilter !== 'SEMUA' && kelas !== kelasFilter) continue;
      
      const nisNorm = nis.replace(/[\.\s\-]/g, '');
      const ruangSiswa = ruangMap[nisNorm] || '-';
      
      let isOnline = false;
      let lastActivityTime = null;
      if (activityMap[nis]) {
        const activity = activityMap[nis];
        lastActivityTime = activity.timestamp;
        const minutesSinceActivity = (now - activity.timestamp) / (1000 * 60);
        if (minutesSinceActivity < 10 && activity.status === 'ONLINE') {
          isOnline = true;
        }
      }
      
      let finalStatus = 'BELUM';
      let finalWaktuMulai = null;
      let finalMapel = mapelAkunSiswa;
      const statusAkun = String(row[5] || '').trim().toUpperCase(); // ✅ Kolom F
      if (isLocked) {
        finalStatus = 'TERKUNCI';
        finalWaktuMulai = waktuMulaiAkunSiswa;
      } else if (statusAkun === 'SELESAI') {
        // ✅ Sinkron dengan Overview: ikuti Status_Ujian di Akun_Siswa
        finalStatus = 'SELESAI';
        finalWaktuMulai = (tokenMap[nis] && tokenMap[nis].waktuMulai) || waktuMulaiAkunSiswa;
        finalMapel = (tokenMap[nis] && tokenMap[nis].mapel) || mapelAkunSiswa;
        } else if (tokenMap[nis]) {
        const tokenData = tokenMap[nis]; // ✅ FIX: variabel sebelumnya tidak terdefinisi (ReferenceError)
        finalWaktuMulai = tokenData.waktuMulai || waktuMulaiAkunSiswa;
        finalMapel = tokenData.mapel || mapelAkunSiswa;
        if (tokenData.status === 'PROSES') {
          if (isOnline) finalStatus = 'SEDANG UJIAN';
          else {
            const referenceTime = lastActivityTime || (tokenData.waktuMulai ? new Date(tokenData.waktuMulai) : null);
            if (referenceTime) {
              const hoursSince = (now - referenceTime) / (1000 * 60 * 60);
              finalStatus = hoursSince > 24 ? 'TIMEOUT' : 'OFFLINE';
            } else finalStatus = 'OFFLINE';
          }
        } else if (tokenData.status === 'SELESAI') {
          finalStatus = 'SELESAI';
        } else if (tokenData.status === 'TIMEOUT') {
          finalStatus = 'TIMEOUT';
        } else if (tokenData.status === 'KICKED') {
          finalStatus = 'BELUM';
          finalWaktuMulai = null;
          finalMapel = '';
        }
      }
      
      // ✅ Mapel hanya tampil saat sesi berjalan/terkunci; SELESAI/BELUM → kosong
      if (finalStatus === 'SELESAI' || finalStatus === 'BELUM') finalMapel = '';
      // ✅ Mapel hanya tampil saat sesi benar-benar aktif (mengerjakan/terkunci/offline).
      //    Siswa SELESAI atau BELUM mulai → mapel dikosongkan agar tidak nyangkut dari riwayat token.
      if (finalStatus === 'SELESAI' || finalStatus === 'BELUM') finalMapel = '';
      let waktuMulaiISO = null;
      if (finalWaktuMulai) {
        try {
          if (finalWaktuMulai instanceof Date) waktuMulaiISO = finalWaktuMulai.toISOString();
          else if (typeof finalWaktuMulai === 'string' && finalWaktuMulai.length > 5) waktuMulaiISO = new Date(finalWaktuMulai).toISOString();
        } catch(e) {}
      }
      
      results.push({
        nis: nis,
        nama: nama,
        kelas: kelas,
        ruang: ruangSiswa,
        status: finalStatus,
        mapel: finalMapel,
        isLocked: isLocked,
        waktuMulai: waktuMulaiISO,
        isOnline: isOnline,
        token: tokenMap[nis]?.token || '-'
      });
    }
    return results;
  } catch (err) {
    console.error("❌ Error getDataMonitoring:", err);
    return [];
  }
}
    // ✅ FUNGSI BARU: Simpan soal dengan opsi di kolom TERPISAH (bukan JSON)
function simpanSoalDenganGambarBase64(data) {
  try {
    if (!data || typeof data !== 'object') return { status: 'error', message: 'Data tidak diterima' };
    const pembuat = String(data.pembuat || '').trim();
    const mapel = String(data.mapel || '').trim();
    const kelas = String(data.kelas || '').trim();
    const jurusanValidasi = String(data.jurusan || 'Semua').trim();
    if (!_guruCanManageSoalScope_(pembuat, mapel, kelas, jurusanValidasi)) {
      return { status: 'error', message: 'Anda tidak memiliki akses untuk membuat soal pada mapel, kelas, atau jurusan tersebut.' };
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };

    const optImg = data.gambarOpsi || {};
    const timestamp = new Date().getTime();

    // ==========================================
    // 1. UPLOAD GAMBAR (LAKUKAN 1X SAJA DI LUAR LOOP)
    // ==========================================
    // Ini agar tidak meng-upload gambar yang sama berkali-kali ke Drive
    const urlGambarSoal = uploadBase64(data.gambarSoal, 'soal_main_' + timestamp);
    const urlA = uploadBase64(optImg.A, 'opsi_A_' + timestamp);
    const urlB = uploadBase64(optImg.B, 'opsi_B_' + timestamp);
    const urlC = uploadBase64(optImg.C, 'opsi_C_' + timestamp);
    const urlD = uploadBase64(optImg.D, 'opsi_D_' + timestamp);
    const urlE = uploadBase64(optImg.E, 'opsi_E_' + timestamp);

    // ==========================================
    // 2. PARSING JURUSAN (Handle "RPL,TPM" atau "Semua")
    // ==========================================
    let jurusanList = [];
    if (data.jurusan && typeof data.jurusan === 'string') {
      if (data.jurusan.includes(',')) {
        // Pecah berdasarkan koma, hapus spasi, buang yang kosong
        jurusanList = data.jurusan.split(',').map(j => j.trim()).filter(j => j !== '');
      } else {
        jurusanList = [data.jurusan.trim()];
      }
    } else {
      jurusanList = ['Semua']; // Fallback jika kosong
    }

    let count = 0;
    const baseId = 'Q-' + timestamp;

    // ==========================================
    // 3. LOOP & SIMPAN KE SHEET UNTUK SETIAP JURUSAN
    // ==========================================
    jurusanList.forEach((jurusan, index) => {
      // Buat ID unik untuk setiap baris (Penting agar tidak bentrok saat edit/hapus)
      const soalId = jurusanList.length > 1 ? `${baseId}-${index}` : baseId;
      
      // ✅ GANTI sheet.appendRow MENJADI:
      sheet.appendRow([
        soalId,
        data.pembuat,
        data.tipe,
        data.pertanyaan,
        data.opsiA || '',
        data.opsiB || '',
        data.opsiC || '',
        data.opsiD || '',
        data.opsiE || '',
        data.jawabanBenar,
        data.mapel,
        data.kelas,
        jurusan,
        urlGambarSoal,
        urlA, urlB, urlC, urlD, urlE,
        data.jenisUjian || 'UH',
        data.durasi || 90,
        getTahunAjaranAktif(),   // ✅ Kolom V: Tahun Ajaran
        'AKTIF'                  // ✅ Kolom W: Status
      ]);
      
      count++;
    });

    return { 
      status: 'success', 
      message: `Berhasil menyimpan ${count} soal untuk jurusan: ${jurusanList.join(', ')}`,
      count: count
    };

  } catch (e) {
    console.error('Error simpanSoalDenganGambarBase64:', e);
    return { status: 'error', message: e.message };
  }
}

// ✅ FUNGSI BARU: Ambil daftar mapel yang bisa diakses guru
function getAksesMapelGuru(username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akses_Guru');
    if (!sheet) return [];
    
    const data = sheet.getDataRange().getValues();
    const mapelList = [];
    
    for (let i = 1; i < data.length; i++) {
      const rowUsername = String(data[i][0] || '').trim();
      const rowMapel = String(data[i][1] || '').trim();
      
      if (rowUsername === username && rowMapel && !mapelList.includes(rowMapel)) {
        mapelList.push(rowMapel);
      }
    }
    
    return mapelList;
  } catch (e) {
    console.error('Error getAksesMapelGuru:', e);
    return [];
  }
}
function uploadBase64(base64Data, fileName) {
  if (!base64Data || base64Data.length < 50) return '';
  try {
    const match = base64Data.match(/^data:(image\/\w+);base64,/);
    const mime = match ? match[1] : 'image/png';
    const cleanData = base64Data.replace(/^data:image\/\w+;base64,/, '');
    const blob = Utilities.newBlob(Utilities.base64Decode(cleanData), mime, fileName);
    
    // ✅ Gunakan FOLDER_ID_GAMBAR yang sudah terdefinisi
    const folder = DriveApp.getFolderById(FOLDER_ID_GAMBAR);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    
    // ✅ Thumbnail format (lebih stabil)
    return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
    
    } catch (e) {
    console.error('Gagal upload ke Drive: ' + fileName + '| Error: ' + e.message);
    // ✅ JANGAN pernah simpan base64 ke sel (limit 50.000 karakter Sheets)
    return '';
    }
}

// =========================================================
// FUNGSI BARU: Status Upload Soal Per Guru + Detail Kelas
// =========================================================
function getStatusUploadPerGuru() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetGuru = ss.getSheetByName('Akun_Guru');
    const sheetAkses = ss.getSheetByName('Akses_Guru');
    const sheetSoal = ss.getSheetByName('Soal');
    if (!sheetGuru || !sheetAkses || !sheetSoal) return [];
    const dataGuru = sheetGuru.getDataRange().getValues();
    const dataAkses = sheetAkses.getDataRange().getValues();
    const dataSoal = sheetSoal.getDataRange().getValues();

    // ✅ OPTIMASI 1: SATU kali loop sheet Soal → Set "pembuat|mapel"
    // (Dulu: loop bersarang guru × mapel × soal = lambat)
    const HITUNG_SOAL_ARSIP = false; // false = hanya soal AKTIF yang dihitung (periode berjalan)
    const soalKey = {};
    for (let k = 1; k < dataSoal.length; k++) {
      if (!HITUNG_SOAL_ARSIP && String(dataSoal[k][22] || '').trim() === 'ARSIP') continue;
      const p = String(dataSoal[k][1] || '').trim();
      const m = String(dataSoal[k][10] || '').trim();
      if (p && m) soalKey[p + '|' + m] = true;
    }

    // ✅ OPTIMASI 2: SATU kali loop Akses_Guru → map per username
    const aksesMap = {};
    for (let j = 1; j < dataAkses.length; j++) {
      const u = String(dataAkses[j][0] || '').trim();
      const m = String(dataAkses[j][1] || '').trim();
      const kls = String(dataAkses[j][2] || '').trim();
      const jr = String(dataAkses[j][3] || '').trim();
      if (!u || !m) continue;
      if (!aksesMap[u]) aksesMap[u] = [];
      const label = (jr && jr !== 'Semua' && jr !== '') ? (kls + ' ' + jr) : kls;
      const exists = aksesMap[u].find(x => x.mapel === m && x.label === label);
      if (!exists) aksesMap[u].push({ mapel: m, label: label });
    }

    // Loop guru (ringan, tanpa loop soal di dalamnya)
    const result = [];
    for (let i = 1; i < dataGuru.length; i++) {
      const username = String(dataGuru[i][0]).trim();
      const nama = String(dataGuru[i][2]).trim();
      if (!username) continue;
      const list = aksesMap[username] || [];
      const mapelGroup = {};
      for (const mk of list) {
        if (!mapelGroup[mk.mapel]) mapelGroup[mk.mapel] = [];
        mapelGroup[mk.mapel].push(mk.label);
      }
      const mapelStatus = [];
      for (const mapelName in mapelGroup) {
        mapelStatus.push({
          nama: mapelName,
          status: soalKey[username + '|' + mapelName] ? 'Ada Soal' : 'Kosong',
          kelas: mapelGroup[mapelName].sort()
        });
      }
      if (mapelStatus.length > 0) {
        result.push({ nama: nama, username: username, mapel: mapelStatus });
      }
    }
    return result;
  } catch (e) {
    console.error(e);
    return [];
  }
}

// =========================================================
// UPDATE SOAL DENGAN GAMBAR
// =========================================================
function updateSoalDenganGambar(id, data, usernameGuru) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Soal');
    if (!sheet) return { status: 'error', message: 'Sheet Soal tidak ditemukan' };

    const rows = sheet.getDataRange().getValues();
    let rowIndex = -1;

    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(id).trim()) {
        rowIndex = i;
        break;
      }
    }
    if (rowIndex === -1) return { status: 'error', message: 'ID Soal tidak ditemukan' };

    const oldRow = rows[rowIndex];
    const trustedGuru = String(usernameGuru || '').trim();
    if (!trustedGuru || String(oldRow[1] || '').trim() !== trustedGuru) return { status: 'error', message: 'Anda hanya dapat mengubah soal yang dibuat oleh akun sendiri.' };
    // Hak akses dicek ulang saat edit, bukan hanya kepemilikan historis.
    if (!_guruCanManageSoalScope_(trustedGuru, oldRow[10], oldRow[11], oldRow[12])) {
      return { status: 'error', message: 'Akses Anda ke mapel, kelas, atau jurusan soal ini sudah tidak aktif.' };
    }

    // ✅ Ambil gambar lama dari kolom O-S (index 14-18)
    let gambarLama = {
      A: String(oldRow[14] || ''),
      B: String(oldRow[15] || ''),
      C: String(oldRow[16] || ''),
      D: String(oldRow[17] || ''),
      E: String(oldRow[18] || '')
    };
    let gambarSoalLama = String(oldRow[13] || '');

    // ✅ Upload gambar soal utama jika ada yang baru
    if (data.gambarSoal && String(data.gambarSoal).startsWith('data:image')) {
      const url = uploadBase64(data.gambarSoal, 'edit_soal_' + id);
    if (url && url.startsWith('http')) gambarSoalLama = url;
    else return { status: 'error', message: 'Upload gambar SOAL ke Google Drive GAGAL. Jalankan fungsi tesKoneksiDrive() di editor Apps Script untuk memeriksa folder/otorisasi, lalu coba lagi.' };
    } else if (data.gambarSoal === 'HAPUS') {
    gambarSoalLama = '';
    }

    // ✅ Upload gambar opsi jika ada yang baru
    const labels = ['A', 'B', 'C', 'D', 'E'];
    const gambarBaru = { ...gambarLama };

    let uploadGagal = '';
      labels.forEach(label => {
      const gambarInput = data.gambarOpsi ? data.gambarOpsi[label] : null;
      if (gambarInput && String(gambarInput).startsWith('data:image')) {
      const url = uploadBase64(gambarInput, 'edit_opsi_' + label + '_' + id);
      if (url && url.startsWith('http')) gambarBaru[label] = url;
      else uploadGagal = 'Opsi ' + label;
      } else if (gambarInput === 'HAPUS') {
      gambarBaru[label] = '';
      }
    });
    if (uploadGagal) return { status: 'error', message: 'Upload gambar ' + uploadGagal + ' ke Google Drive GAGAL. Jalankan tesKoneksiDrive() di editor, lalu coba lagi.' };
    // ✅ Pengaman terakhir: base64 tidak boleh masuk sel
    if (String(gambarSoalLama).length > 49000 || Object.values(gambarBaru).some(v => String(v).length > 49000)) {
    return { status: 'error', message: 'Terdeteksi data gambar bukan URL Drive (terlalu besar untuk sel). Periksa koneksi Drive.' };
    }

    // ✅ Tulis ke sheet - FORMAT BARU (kolom terpisah)
    const rowNum = rowIndex + 1;
    sheet.getRange(rowNum, 3).setValue(data.tipe || 'pg');         // C: Tipe
    sheet.getRange(rowNum, 4).setValue(data.pertanyaan || '');     // D: Pertanyaan
    sheet.getRange(rowNum, 5).setValue(data.opsiA || '');          // E: Teks Opsi A
    sheet.getRange(rowNum, 6).setValue(data.opsiB || '');          // F: Teks Opsi B
    sheet.getRange(rowNum, 7).setValue(data.opsiC || '');          // G: Teks Opsi C
    sheet.getRange(rowNum, 8).setValue(data.opsiD || '');          // H: Teks Opsi D
    sheet.getRange(rowNum, 9).setValue(data.opsiE || '');          // I: Teks Opsi E
    sheet.getRange(rowNum, 10).setValue(data.kunci || 'A');        // J: Kunci
    sheet.getRange(rowNum, 14).setValue(gambarSoalLama);           // N: Gambar Soal
    sheet.getRange(rowNum, 15).setValue(gambarBaru.A);             // O: Gambar Opsi A
    sheet.getRange(rowNum, 16).setValue(gambarBaru.B);             // P: Gambar Opsi B
    sheet.getRange(rowNum, 17).setValue(gambarBaru.C);             // Q: Gambar Opsi C
    sheet.getRange(rowNum, 18).setValue(gambarBaru.D);             // R: Gambar Opsi D
    sheet.getRange(rowNum, 19).setValue(gambarBaru.E);             // S: Gambar Opsi E
    sheet.getRange(rowNum, 21).setValue(data.durasi || 90);        // U: Durasi ✅ BUKAN kolom 16!

    return { status: 'success', message: 'Soal berhasil diperbarui!' };

  } catch (e) {
    console.error('Error updateSoalDenganGambar:', e);
    return { status: 'error', message: e.message };
  }
}

function bersihkanDurasiSalahKolom() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Soal');
  const data = sheet.getDataRange().getValues();
  let count = 0;

  for (let i = 1; i < data.length; i++) {
    const rowNum = i + 1;
    // Kolom P (index 15, kolom ke-16) = Gambar Opsi B
    // Jika isinya angka (durasi yang salah masuk), bersihkan
    const kolP = data[i][15]; // index 15 = kolom P
    if (typeof kolP === 'number' || /^\d+$/.test(String(kolP || ''))) {
      // Pastikan ini bukan URL gambar
      const val = String(kolP || '');
      if (!val.includes('http') && !val.includes('drive')) {
        Logger.log(`Baris ${rowNum}: Kolom P = "${kolP}" → dihapus`);
        sheet.getRange(rowNum, 16).setValue(''); // Kosongkan kolom P
        count++;
      }
    }
  }

  Logger.log(`✅ Selesai: ${count} baris dibersihkan`);
}

function getDiaksesGuru(usernameGuru) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID); // Gunakan ID Spreadsheet
  const sheet = ss.getSheetByName('Akses_Guru'); // Pastikan nama sheet sesuai (Akses_Guru)
  if (!sheet) return [];
  
  const data = sheet.getDataRange().getValues();
  data.shift(); // Hapus header
  const user = String(usernameGuru || '').trim();
  if (!user) return [];
  return data.filter(row => String(row[0] || '').trim() === user); // hanya data guru yang login
}

// =========================================================
// FUNGSI BARU: DATA OVERVIEW ADMIN
// =========================================================
function getAdminOverviewData() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    let stats = { total: 0, sedangUjian: 0, terkunci: 0, selesai: 0, belum: 0 };
    let liveStudents = [];
    
    for (let i = 1; i < dataSiswa.length; i++) {
      const nis = String(dataSiswa[i][0] || '').trim();
      if (!nis) continue;
      
      // ✅ SKIP NON AKTIF
      const statusAkses = String(dataSiswa[i][3] || '').trim().toUpperCase();
      if (statusAkses === 'NON AKTIF') continue;
      
      stats.total++;
      const status = String(dataSiswa[i][5] || 'BELUM').trim().toUpperCase();
      const isLocked = String(dataSiswa[i][6] || '').toUpperCase() === 'TRUE';
      const mapel = String(dataSiswa[i][7] || '-').trim();
      const nama = String(dataSiswa[i][1] || '').trim();
      let finalStatus = status;
      if (isLocked) finalStatus = 'TERKUNCI';
      if (finalStatus === 'SEDANG UJIAN' || finalStatus === 'PROSES') stats.sedangUjian++;
      else if (finalStatus === 'TERKUNCI') stats.terkunci++;
      else if (finalStatus === 'SELESAI') stats.selesai++;
      else stats.belum++;
      
      if (finalStatus === 'SEDANG UJIAN' || finalStatus === 'TERKUNCI' || finalStatus === 'SELESAI') {
        liveStudents.push({ nis, nama, status: finalStatus, mapel });
      }
    }
    // 2. Ambil Data Mapel & Status Upload Soal
    const sheetSoal = ss.getSheetByName('Soal');
    const sheetMasterMapel = ss.getSheetByName('Master_Mapel');
    let mapelList = [];
    
    if (sheetMasterMapel) {
      const dataMapel = sheetMasterMapel.getDataRange().getValues();
      // Ambil unik mapel dari kolom A (index 0)
      const uniqueMapel = [...new Set(dataMapel.slice(1).map(r => String(r[0]).trim()))].filter(m => m !== '');
      
      const dataSoal = sheetSoal ? sheetSoal.getDataRange().getValues() : [];
      const mapelAdaSoal = new Set();
      for(let j=1; j<dataSoal.length; j++) {
        mapelAdaSoal.add(String(dataSoal[j][10] || '').trim()); // Kolom K adalah Mapel di sheet Soal
      }
      
      uniqueMapel.forEach((m, index) => {
        mapelList.push({
          no: index + 1,
          mapel: m,
          hasSoal: mapelAdaSoal.has(m)
        });
      });
    }
    
    // 3. Ambil Data Pengawas
    const sheetPengawas = ss.getSheetByName('Akun_Pengawas');
    let listPengawas = [];
    if (sheetPengawas) {
      const dataP = sheetPengawas.getDataRange().getValues();
      for(let k=1; k<dataP.length; k++) {
        listPengawas.push({
          nama: String(dataP[k][2] || dataP[k][1] || '').trim(), // Asumsi nama di kolom C atau B
          username: String(dataP[k][0] || '').trim()
        });
      }
    }
    
    return {
      status: 'success',
      timestamp: new Date().toLocaleTimeString(),
      stats: stats,
      liveStudents: liveStudents,
      mapelStatus: mapelList,
      pengawas: listPengawas
    };
    
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// =========================================================
// UPLOAD GAMBAR JAWABAN ESAI (DENGAN KOMPRESI)
// =========================================================
function uploadJawabanGambar(base64Data, fileName, nisSession) {
  try {
    const nis = String(nisSession || '').trim();
    const safeName = String(fileName || '').replace(/[^A-Za-z0-9_.-]/g, '_');
    if (!nis || !safeName.startsWith('jawaban_' + nis + '_')) return { status: 'error', message: 'Nama berkas tidak sesuai dengan sesi siswa.' };
    if (!base64Data || base64Data.length < 50 || base64Data.length > 3650000) return { status: 'error', message: 'Ukuran gambar tidak valid.' };
    
    const match = base64Data.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
    if (!match) return { status: 'error', message: 'Format gambar harus JPG, PNG, atau WEBP.' };
    const mime = match[1].toLowerCase();
    const cleanData = base64Data.replace(/^data:image\/(?:jpeg|png|webp);base64,/i, '');
    const decoded = Utilities.base64Decode(cleanData);
    if (decoded.length > 2700000) return { status: 'error', message: 'Gambar terlalu besar setelah dikompresi.' };
    const blob = Utilities.newBlob(decoded, mime, safeName);
    const folder = DriveApp.getFolderById(FOLDER_ID_GAMBAR);
    const file = folder.createFile(blob);
    
    // Set agar bisa dilihat oleh siapa saja yang punya link (agar muncul di dashboard guru)
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    
    // Kembalikan link thumbnail agar loading cepat
    return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w800';
    
  } catch (e) {
    return 'Error: ' + e.message;
  }
}

function migrasiFormatTeks() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Soal');
  const data = sheet.getDataRange().getValues();
  let count = 0;

  // Pola kimia umum yang perlu dikonversi ke format markup
  function konversiKimia(teks) {
    if (!teks || typeof teks !== 'string') return teks;
    let hasil = teks;
    
    // Konversi subscript angka setelah huruf kimia
    // Contoh: H2O → H~2~O, CO2 → CO~2~, H2SO4 → H~2~SO~4~
    // Pattern: huruf kapital diikuti angka
    hasil = hasil.replace(/([A-Z][a-z]?)(\d+)/g, function(match, huruf, angka) {
      return huruf + '~' + angka + '~';
    });
    
    return hasil;
  }

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    let diubah = false;
    const rowNum = i + 1;
    
    // Cek kolom D (pertanyaan) - index 3
    const pertanyaanLama = String(row[3] || '');
    const pertanyaanBaru = konversiKimia(pertanyaanLama);
    if (pertanyaanBaru !== pertanyaanLama) {
      sheet.getRange(rowNum, 4).setValue(pertanyaanBaru);
      diubah = true;
    }
    
    // Cek kolom E-I (opsi teks) - index 4-8
    // Tapi hanya jika bukan format JSON lama
    const colE = String(row[4] || '');
    if (!colE.startsWith('{')) {
      ['E','F','G','H','I'].forEach((kolom, idx) => {
        const opsiLama = String(row[4 + idx] || '');
        const opsiBaru = konversiKimia(opsiLama);
        if (opsiBaru !== opsiLama) {
          sheet.getRange(rowNum, 5 + idx).setValue(opsiBaru);
          diubah = true;
        }
      });
    }
    
    if (diubah) {
      count++;
      Logger.log('✅ Baris ' + rowNum + ' dikonversi');
    }
  }
  
  Logger.log('🎉 Selesai: ' + count + ' baris dikonversi');
}

function logPengawasActivity(username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName('Aktivitas_Pengawas');
    if (!sheet) {
      sheet = ss.insertSheet('Aktivitas_Pengawas');
      sheet.appendRow(['Timestamp', 'Username', 'Nama', 'Status']);
    }
    const now = new Date();
    const data = sheet.getDataRange().getValues();
    let found = false;
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1] || '').trim() === username) {
        sheet.getRange(i + 1, 1).setValue(now);      // Timestamp
        sheet.getRange(i + 1, 4).setValue('ONLINE');  // Status
        found = true;
        break;
      }
    }
    if (!found) {
      const sheetPengawas = ss.getSheetByName('Akun_Pengawas');
      let nama = username;
      if (sheetPengawas) {
        const dataPengawas = sheetPengawas.getDataRange().getValues();
        for (let i = 1; i < dataPengawas.length; i++) {
          if (String(dataPengawas[i][0] || '').trim() === username) {
            nama = String(dataPengawas[i][2] || username);
            break;
          }
        }
      }
      sheet.appendRow([now, username, nama, 'ONLINE']);
    }
    SpreadsheetApp.flush(); // ✅ paksa tersimpan segera
    return { status: 'success' };
  } catch (e) {
    console.error('Error logPengawasActivity:', e);
    return { status: 'error', message: e.message };
  }
}

// Fungsi untuk mendapatkan status real-time semua pengawas
// Fungsi untuk mendapatkan status real-time semua pengawas
function getStatusPengawasRealtime() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPengawas = ss.getSheetByName('Akun_Pengawas');
    const sheetAktivitas = ss.getSheetByName('Aktivitas_Pengawas');
    if (!sheetPengawas) return [];
    const dataPengawas = sheetPengawas.getDataRange().getValues();
    const dataAktivitas = sheetAktivitas ? sheetAktivitas.getDataRange().getValues() : [];
    const result = [];
    const now = new Date();
    const TIMEOUT_MINUTES = 2; // ✅ offline jika tidak ada aktivitas 2 menit

    // ✅ Map username -> aktivitas TERBARU (sekali loop, lebih cepat)
    const actMap = {};
    for (let j = 1; j < dataAktivitas.length; j++) {
      const u = String(dataAktivitas[j][1] || '').trim();
      if (!u) continue;
      const t = new Date(dataAktivitas[j][0]);
      const st = String(dataAktivitas[j][3] || '').trim().toUpperCase();
      if (!actMap[u] || t > actMap[u].time) {
        actMap[u] = { time: t, status: st };
      }
    }

    for (let i = 1; i < dataPengawas.length; i++) {
      const username = String(dataPengawas[i][0] || '').trim();
      const nama = String(dataPengawas[i][2] || '').trim();
      if (!username) continue;
      const act = actMap[username];
      let status = 'OFFLINE';
      let lastActivity = null;
      if (act) {
        lastActivity = act.time;
        const diffMinutes = (now - act.time) / (1000 * 60);
        // ✅ ONLINE hanya jika heartbeat terakhir berstatus ONLINE & masih segar
        if (act.status === 'ONLINE' && diffMinutes < TIMEOUT_MINUTES) status = 'ONLINE';
      }
      result.push({
        username: username,
        nama: nama,
        status: status,
        lastActivity: lastActivity ? lastActivity.toLocaleString('id-ID') : 'Tidak ada',
        lastActivityTs: lastActivity ? lastActivity.getTime() : 0
      });
    }

    // ✅ SORTIR: yang ONLINE paling atas, lalu aktivitas terbaru, lalu nama
    result.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'ONLINE' ? -1 : 1;
      if (b.lastActivityTs !== a.lastActivityTs) return b.lastActivityTs - a.lastActivityTs;
      return a.nama.localeCompare(b.nama);
    });
    return result;
  } catch (e) {
    console.error('Error getStatusPengawasRealtime:', e);
    return [];
  }
}

// ✅ BARU: tandai pengawas OFFLINE seketika (logout / tutup tab)
function setPengawasOffline(username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Aktivitas_Pengawas');
    if (!sheet || !username) return { status: 'error', message: 'Data tidak lengkap' };
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1] || '').trim() === String(username).trim()) {
        sheet.getRange(i + 1, 4).setValue('OFFLINE');
        SpreadsheetApp.flush();
        return { status: 'success' };
      }
    }
    return { status: 'success', message: 'Baris tidak ditemukan' };
  } catch (e) {
    console.error('Error setPengawasOffline:', e);
    return { status: 'error', message: e.message };
  }
}
// ==================== HEARTBEAT & MONITORING REAL-TIME ====================

// Fungsi update aktivitas siswa (heartbeat client berjalan setiap 60 detik).
function updateStudentActivity(nis, token) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName('Aktivitas_Siswa');

    // Buat sheet jika belum ada.
    if (!sheet) {
      sheet = ss.insertSheet('Aktivitas_Siswa');
      sheet.appendRow(['Timestamp', 'NIS', 'Token', 'Status', 'LastActivity']);
    }

    const nisKey = String(nis || '').trim();
    const tokenKey = String(token || '').trim();
    const now = new Date();
    let targetRow = 0;
    const lastRow = sheet.getLastRow();

    // Cari hanya NIS pada kolom B, lalu periksa token pada baris yang cocok.
    if (lastRow > 1 && nisKey && tokenKey) {
      const matches = sheet.getRange(2, 2, lastRow - 1, 1)
        .createTextFinder(nisKey).matchCase(true).matchEntireCell(true).findAll();
      for (let i = 0; i < matches.length; i++) {
        const row = matches[i].getRow();
        const storedToken = String(sheet.getRange(row, 3).getDisplayValue() || '').trim();
        if (storedToken === tokenKey) {
          targetRow = row;
          break;
        }
      }
    }

    // Satu penulisan rentang menggantikan tiga penulisan sel terpisah.
    if (targetRow) {
      sheet.getRange(targetRow, 1, 1, 5).setValues([[now, nisKey, tokenKey, 'ONLINE', now]]);
    } else {
      sheet.appendRow([now, nisKey, tokenKey, 'ONLINE', now]);
    }

    return { status: 'success', timestamp: now };
  } catch (e) {
    console.error('Error updateStudentActivity:', e);
    return { status: 'error', message: e.message };
  }
}

// Fungsi monitoring real-time dengan deteksi offline
function getRealTimeMonitoring(kelasFilter = 'SEMUA') {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    const sheetAktivitas = ss.getSheetByName('Aktivitas_Siswa');
    
    if (!sheetSiswa) return [];
    
    const dataSiswa = sheetSiswa.getDataRange().getValues();
    const dataAktivitas = sheetAktivitas ? sheetAktivitas.getDataRange().getValues() : [];
    const dataPenggunaan = sheetPenggunaan ? sheetPenggunaan.getDataRange().getValues() : [];
    
    const results = [];
    const now = new Date();
    const OFFLINE_THRESHOLD_MINUTES = 3; // Siswa offline jika tidak ada aktivitas 3 menit
    
    // Build map aktivitas terbaru per NIS
    const activityMap = {};
    for (let i = 1; i < dataAktivitas.length; i++) {
      const nis = String(dataAktivitas[i][1] || '').trim();
      const timestamp = new Date(dataAktivitas[i][0]);
      const status = String(dataAktivitas[i][3] || '').trim();
      
      if (!activityMap[nis] || timestamp > activityMap[nis].timestamp) {
        activityMap[nis] = {
          timestamp: timestamp,
          status: status,
          lastActivity: timestamp
        };
      }
    }
    
    // Build map status dari Penggunaan_Token
    const tokenMap = {};
    for (let i = 1; i < dataPenggunaan.length; i++) {
      const nis = String(dataPenggunaan[i][0] || '').trim();
      const token = String(dataPenggunaan[i][1] || '').trim();
      const waktuMulai = dataPenggunaan[i][2];
      const status = String(dataPenggunaan[i][3] || '').trim();
      const mapel = String(dataPenggunaan[i][4] || '').trim();
      
      if (!tokenMap[nis] || status === 'PROSES') {
        tokenMap[nis] = {
          token: token,
          status: status,
          waktuMulai: waktuMulai,
          mapel: mapel
        };
      }
    }
    
    // Loop data siswa
    for (let i = 1; i < dataSiswa.length; i++) {
      const row = dataSiswa[i];
      const nis = String(row[0] || '').trim();
      
      if (!nis) continue;
      
      const nama = String(row[1] || '').trim();
      const kelas = String(row[4] || '').trim();
      const isLocked = (row[6] === true || row[6] === 'TRUE');
      
      // Filter Kelas
      if (kelasFilter !== 'SEMUA' && kelas !== kelasFilter) continue;
      
      // Tentukan status real-time
      let finalStatus = 'BELUM';
      let finalWaktuMulai = null;
      let finalMapel = '-';
      let lastActivityTime = null;
      let isOnline = false;
      
      // Cek aktivitas terbaru
      if (activityMap[nis]) {
        const activity = activityMap[nis];
        lastActivityTime = activity.timestamp;
        const minutesSinceActivity = (now - activity.timestamp) / (1000 * 60);
        
        // Jika ada aktivitas dalam 3 menit terakhir = ONLINE
        if (minutesSinceActivity < OFFLINE_THRESHOLD_MINUTES && activity.status === 'ONLINE') {
          isOnline = true;
        }
      }
      
      // Cek status dari token
      if (tokenMap[nis]) {
        const tokenData = tokenMap[nis];
        finalWaktuMulai = tokenData.waktuMulai;
        finalMapel = tokenData.mapel;
        
        if (tokenData.status === 'PROSES' || tokenData.status === 'SEDANG UJIAN') {
          // Jika token PROSES tapi tidak ada aktivitas = OFFLINE
          if (isOnline) {
            finalStatus = 'SEDANG UJIAN';
          } else {
            finalStatus = 'OFFLINE'; // Siswa keluar tapi belum submit
          }
          } else if (tokenData.status === 'SELESAI') {
          finalStatus = 'SELESAI';
          } else if (tokenData.status === 'TIMEOUT') {
          finalStatus = 'TIMEOUT';}
      }
      
      // Override jika locked
      if (isLocked) {
        finalStatus = 'TERKUNCI';
      }
      
      // Format waktu aktivitas terakhir
      let lastActivityStr = '-';
      if (lastActivityTime) {
        const minutesAgo = Math.floor((now - lastActivityTime) / (1000 * 60));
        if (minutesAgo < 1) {
          lastActivityStr = 'Baru saja';
        } else if (minutesAgo < 60) {
          lastActivityStr = minutesAgo + ' menit lalu';
        } else {
          const hoursAgo = Math.floor(minutesAgo / 60);
          lastActivityStr = hoursAgo + ' jam ' + (minutesAgo % 60) + ' menit lalu';
        }
      }
      
      results.push({
        nis: nis,
        nama: nama,
        kelas: kelas,
        status: finalStatus,
        mapel: finalMapel,
        isLocked: isLocked,
        waktuMulai: finalWaktuMulai,
        isOnline: isOnline,
        lastActivity: lastActivityStr,
        lastActivityTimestamp: lastActivityTime
      });
    }
    
    // Sortir: Prioritas yang sedang ujian & online
    const priority = {
      'TERKUNCI': 1,
      'SEDANG UJIAN': 2,
      'OFFLINE': 3,
      'SELESAI': 4,
      'BELUM': 5
    };
    
    results.sort((a, b) => {
      const prioA = priority[a.status] || 5;
      const prioB = priority[b.status] || 5;
      if (prioA !== prioB) return prioA - prioB;
      
      // Jika status sama, yang online dulu
      if (a.isOnline && !b.isOnline) return -1;
      if (!a.isOnline && b.isOnline) return 1;
      
      // Jika sama-sama online/offline, yang terakhir aktif lebih baru
      if (a.lastActivityTimestamp && b.lastActivityTimestamp) {
        return b.lastActivityTimestamp - a.lastActivityTimestamp;
      }
      
      return 0;
    });
    
    return results;
    
  } catch (err) {
    console.error('Error getRealTimeMonitoring:', err);
    return [];
  }
}

// Fungsi untuk cleanup siswa yang sudah tidak aktif (bisa dijadwalkan dengan trigger)
function cleanupInactiveStudents() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetAktivitas = ss.getSheetByName('Aktivitas_Siswa');
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    
    if (!sheetAktivitas || !sheetPenggunaan) return;
    
    const dataAktivitas = sheetAktivitas.getDataRange().getValues();
    const dataPenggunaan = sheetPenggunaan.getDataRange().getValues();
    const now = new Date();
    const OFFLINE_THRESHOLD_MS = 10 * 60 * 1000; // 10 menit
    
    // Update status di Penggunaan_Token untuk yang sudah offline > 10 menit
    for (let i = 1; i < dataPenggunaan.length; i++) {
      const nis = String(dataPenggunaan[i][0] || '').trim();
      const status = String(dataPenggunaan[i][3] || '').trim();
      
      if (status === 'PROSES') {
        // Cek apakah masih ada aktivitas
        let hasRecentActivity = false;
        for (let j = 1; j < dataAktivitas.length; j++) {
          const actNis = String(dataAktivitas[j][1] || '').trim();
          const actTimestamp = new Date(dataAktivitas[j][0]);
          
          if (actNis === nis && (now - actTimestamp) < OFFLINE_THRESHOLD_MS) {
            hasRecentActivity = true;
            break;
          }
        }
        
        // Jika tidak ada aktivitas dalam 10 menit, tandai sebagai OFFLINE
        if (!hasRecentActivity) {
          sheetPenggunaan.getRange(i + 1, 3).setValue('OFFLINE'); // Update status
        }
      }
    }
    
  } catch (e) {
    console.error('Error cleanupInactiveStudents:', e);
  }
}
// Fungsi untuk cleanup sesi yang sudah terlalu lama (lebih dari 24 jam)
function cleanupOldSessions() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    
    if (!sheetPenggunaan) return;
    
    const data = sheetPenggunaan.getDataRange().getValues();
    const now = new Date();
    const TIMEOUT_HOURS = 24; // Timeout setelah 24 jam tidak aktif
    
    for (let i = 1; i < data.length; i++) {
      const nis = String(data[i][0] || '').trim();
      const token = String(data[i][1] || '').trim();
      const waktuMulai = data[i][2];
      const status = String(data[i][3] || '').trim();
      
      // Hanya proses yang statusnya masih "PROSES" atau "SEDANG UJIAN"
      if (status === 'PROSES' || status === 'SEDANG UJIAN') {
        const mulaiTime = new Date(waktuMulai);
        const hoursDiff = (now - mulaiTime) / (1000 * 60 * 60);
        
        // Jika sudah lebih dari TIMEOUT_HOURS, tandai sebagai TIMEOUT
        if (hoursDiff > TIMEOUT_HOURS) {
          sheetPenggunaan.getRange(i + 1, 4).setValue('TIMEOUT'); // Update status
          sheetPenggunaan.getRange(i + 1, 6).setValue(now); // Update waktu selesai
          
          // Update juga di sheet Akun_Siswa
          const sheetSiswa = ss.getSheetByName('Akun_Siswa');
          if (sheetSiswa) {
            const dataSiswa = sheetSiswa.getDataRange().getValues();
            for (let j = 1; j < dataSiswa.length; j++) {
              if (String(dataSiswa[j][0]).trim() === nis) {
                sheetSiswa.getRange(j + 1, 6).setValue('TIMEOUT'); // Status_Ujian
                sheetSiswa.getRange(j + 1, 7).setValue('FALSE'); // IsLocked
                break;
              }
            }
          }
          
        }
      }
    }
  } catch (e) {
    console.error('Error cleanupOldSessions:', e);
  }
}
// Buat time-driven trigger (jalankan sekali saja secara manual)
function createCleanupTrigger() {
  ScriptApp.newTrigger('cleanupOldSessions')
    .timeBased()
    .everyHours(1)
    .create();
}

// ==========================================
// FITUR PESAN ADMIN KE PENGAWAS
// ==========================================

// 1. Ambil daftar nama pengawas otomatis dari sheet Akun_Pengawas
function getDaftarPengawas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Akun_Pengawas'); 
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  const list = [];
  // Asumsi kolom: A=Username, B=Password, C=Nama, D=Status. Index 2 adalah Nama.
  for (let i = 1; i < data.length; i++) {
    if (data[i][2]) list.push(data[i][2]); 
  }
  return list;
}

// 2. Admin mengirim pesan
function kirimPesanDariAdmin(penerima, pesan) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Pesan_Pengawas');
  // Buat sheet baru jika belum ada
  if (!sheet) {
    sheet = ss.insertSheet('Pesan_Pengawas');
    sheet.appendRow(['Waktu', 'Pengirim', 'Penerima', 'Pesan', 'Status']);
  }
  const waktu = new Date();
  sheet.appendRow([waktu, 'Admin', penerima, pesan, 'Belum Dibaca']);
  return { status: 'success', message: 'Pesan berhasil dikirim!' };
}

// 3. Pengawas mengambil pesan
function ambilPesanUntukGuru(username) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName('Pesan_Pengawas');
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  const pesanSaya = [];
  // Loop dari bawah agar pesan terbaru muncul di atas
  for (let i = data.length - 1; i >= 1; i--) {
    const penerima = data[i][2];
    // Ambil jika ditujukan untuk username ini ATAU untuk 'Semua'
    if (penerima === username || penerima === 'Semua') {
      pesanSaya.push({
        waktu: Utilities.formatDate(new Date(data[i][0]), Session.getScriptTimeZone(), "dd/MM HH:mm"),
        pengirim: data[i][1],
        pesan: data[i][3]
      });
    }
  }
  return pesanSaya;
}
function getCurrentUserInfo() {
  try {
    var email = Session.getActiveUser().getEmail();
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Akun_Pengawas');
    var data = sheet.getDataRange().getValues();
    
    for (var i = 1; i < data.length; i++) {
      // Cari berdasarkan email atau username
      if (data[i][0] == email || data[i][0].toString().includes(email.split('@')[0])) {
        return {
          username: data[i][0],
          nama: data[i][2],
          status: data[i][3]
        };
      }
    }
    
    return { username: null, nama: null };
  } catch (e) {
    Logger.log('Error getCurrentUserInfo: ' + e);
    return { username: null, nama: null };
  }
}
// ==================== JADWAL PENGAWAS ====================

function _normalisasiNamaRuang_(value) {
  return String(value || '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .replace(/\s*\(\s*/g, ' (')
    .replace(/\s*\)/g, ')')
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

function _normalisasiHeaderJadwal_(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
}

function _tanggalJadwalString_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }
  const raw = String(value || '').trim();
  if (!raw) return '';
  let m = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (m) return m[1].padStart(2, '0') + '/' + m[2].padStart(2, '0') + '/' + m[3];
  m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[3].padStart(2, '0') + '/' + m[2].padStart(2, '0') + '/' + m[1];
  return raw;
}

function getRuangPengawasHariIni(username) {
  try {
    const userKey = String(username || '').trim().toLowerCase();
    if (!userKey || userKey === 'undefined') return [];
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Jadwal_Pengawas');
    if (!sheet) {
      console.error('Sheet Jadwal_Pengawas tidak ditemukan');
      return [];
    }
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return [];

    const headers = data[0].map(_normalisasiHeaderJadwal_);
    const colUsername = headers.findIndex(h => ['username', 'user', 'pengawas', 'namapengawas', 'akunpengawas'].includes(h));
    const colRuang = headers.findIndex(h => ['ruang', 'ruangan', 'namaruang'].includes(h));
    const colTanggal = headers.findIndex(h => ['tanggal', 'tgl', 'tanggaltugas', 'tanggalujian'].includes(h));
    if (colUsername < 0 || colRuang < 0 || colTanggal < 0) {
      console.error('Header Jadwal_Pengawas tidak dikenali:', headers);
      return [];
    }

    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    const ruangList = [];
    for (let i = 1; i < data.length; i++) {
      const rowUser = String(data[i][colUsername] || '').trim().toLowerCase();
      const ruang = _normalisasiNamaRuang_(data[i][colRuang]);
      const tanggal = _tanggalJadwalString_(data[i][colTanggal]);
      if (rowUser === userKey && tanggal === todayStr && ruang && !ruangList.includes(ruang)) {
        ruangList.push(ruang);
      }
    }
    return ruangList;
  } catch (e) {
    console.error('Error getRuangPengawasHariIni:', e);
    return [];
  }
}

// Fungsi untuk mengambil pesan untuk pengawas


  // =========================================================
  // 📅 JADWAL TUGAS PENGAWAS (semua tanggal + ruang, tandai hari ini)
  // =========================================================
  function parseTanggalID(str) {
    const p = String(str || '').trim().split('/');
    if (p.length !== 3) return 0;
    return new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10)).getTime();
  }

  function getJadwalPengawas(username) {
  try {
    const userKey = String(username || '').trim().toLowerCase();
    if (!userKey) return { status: 'success', jadwal: [], hariIni: '' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Jadwal_Pengawas');
    if (!sheet) return { status: 'error', message: 'Sheet Jadwal_Pengawas tidak ditemukan', jadwal: [] };

    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return { status: 'success', jadwal: [], hariIni: '' };
    const headers = data[0].map(_normalisasiHeaderJadwal_);
    const colUsername = headers.findIndex(h => ['username', 'user', 'pengawas', 'namapengawas', 'akunpengawas'].includes(h));
    const colRuang = headers.findIndex(h => ['ruang', 'ruangan', 'namaruang'].includes(h));
    const colHari = headers.findIndex(h => h === 'hari' || h === 'haritugas');
    const colTanggal = headers.findIndex(h => ['tanggal', 'tgl', 'tanggaltugas', 'tanggalujian'].includes(h));
    if (colUsername < 0 || colRuang < 0 || colTanggal < 0) {
      return { status: 'error', message: 'Header Jadwal_Pengawas tidak sesuai. Periksa kolom Username/Pengawas, Ruang, dan Tanggal.', jadwal: [] };
    }

    const today = new Date();
    const hariList = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const hariIni = hariList[today.getDay()];
    const tanggalHariIni = Utilities.formatDate(today, Session.getScriptTimeZone(), 'dd/MM/yyyy');
    const jadwal = [];

    for (let i = 1; i < data.length; i++) {
      if (String(data[i][colUsername] || '').trim().toLowerCase() !== userKey) continue;
      const ruang = _normalisasiNamaRuang_(data[i][colRuang]);
      if (!ruang) continue;
      const hari = colHari >= 0 ? String(data[i][colHari] || '').trim() : '';
      const tanggal = _tanggalJadwalString_(data[i][colTanggal]);
      jadwal.push({
        hari: hari,
        tanggal: tanggal,
        ruang: ruang,
        isHariIni: tanggal === tanggalHariIni
      });
    }

    jadwal.sort((a, b) => {
      const pa = a.tanggal.split('/');
      const pb = b.tanggal.split('/');
      const da = pa.length === 3 ? new Date(+pa[2], +pa[1] - 1, +pa[0]).getTime() : 0;
      const db = pb.length === 3 ? new Date(+pb[2], +pb[1] - 1, +pb[0]).getTime() : 0;
      return da - db;
    });
    return { status: 'success', jadwal: jadwal, hariIni: hariIni + ', ' + tanggalHariIni };
  } catch (e) {
    console.error('Error getJadwalPengawas:', e);
    return { status: 'error', message: e.message, jadwal: [] };
  }
}

function getDataMonitoringPengawas(username, kelasFilter = 'SEMUA', bypassRoomScope = false) {
  try {
    _jalankanPemeliharaanSesiMonitoring_();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetPenggunaan = ss.getSheetByName('Penggunaan_Token');
    const sheetAktivitas = ss.getSheetByName('Aktivitas_Siswa');
    
    // Ambil data ruangan dari Jadwal_Ujian atau Sheet1
    let sheetDataSiswa = ss.getSheetByName('Jadwal_Ujian');
    if (!sheetDataSiswa) {
      sheetDataSiswa = ss.getSheetByName('Sheet1');
    }
    
    if (!sheetSiswa) return [];
    
    const ruangPengawas = bypassRoomScope ? [] : getRuangPengawasHariIni(username);
    if (!bypassRoomScope && ruangPengawas.length === 0) {
      return [];
    }
    
    const dataSiswa = sheetSiswa.getDataRange().getValues();
    const dataPenggunaan = sheetPenggunaan ? sheetPenggunaan.getDataRange().getValues() : [];
    const dataAktivitas = sheetAktivitas ? sheetAktivitas.getDataRange().getValues() : [];
    const dataDataSiswa = sheetDataSiswa ? sheetDataSiswa.getDataRange().getValues() : [];
    
    const now = new Date();
    const results = [];
    
    // Build map ruang dari sheet Jadwal_Ujian/Sheet1
    // Kolom B (index 1) = NIS, Kolom H (index 7) = RUANG
    const ruangMap = {};
    for (let i = 1; i < dataDataSiswa.length; i++) {
      const nisRaw = String(dataDataSiswa[i][1] || '').trim();
      const ruang = _normalisasiNamaRuang_(dataDataSiswa[i][7]);
      if (nisRaw && ruang) {
        const nisNorm = nisRaw.replace(/[\.\s\-]/g, '');
        ruangMap[nisNorm] = ruang;
      }
    }
    
    // Build map aktivitas
    const activityMap = {};
    for (let i = 1; i < dataAktivitas.length; i++) {
      const nis = String(dataAktivitas[i][1] || '').trim();
      const timestamp = new Date(dataAktivitas[i][0]);
      if (!activityMap[nis] || timestamp > activityMap[nis].timestamp) {
        activityMap[nis] = { timestamp, status: String(dataAktivitas[i][3] || '').trim() };
      }
    }
    
    // Build map token
    const tokenMap = {};
    for (let i = 1; i < dataPenggunaan.length; i++) {
      const nis = String(dataPenggunaan[i][0] || '').trim();
      const status = String(dataPenggunaan[i][3] || '').trim().toUpperCase();
      const mapel = String(dataPenggunaan[i][4] || '').trim();
      const waktuMulai = dataPenggunaan[i][2];
      tokenMap[nis] = { status, waktuMulai, mapel, token: String(dataPenggunaan[i][1] || '').trim() };
    }
    
    // Filter siswa berdasarkan ruang pengawas
    for (let i = 1; i < dataSiswa.length; i++) {
      const row = dataSiswa[i];
      const nisRaw = String(row[0] || '').trim();
      if (!nisRaw) continue;
      
      // ✅ FILTER BARU: Skip siswa NON AKTIF
      const statusAkses = String(row[3] || '').trim().toUpperCase();
      if (statusAkses === 'NON AKTIF') continue;
      
      const nisNorm = nisRaw.replace(/[\.\s\-]/g, '');
      const ruangSiswa = ruangMap[nisNorm] || '';
      
      // ✅ FILTER: Hanya tampilkan siswa di ruang yang diawasi
      if (!bypassRoomScope && !ruangPengawas.includes(ruangSiswa)) continue;
      // Ruang REMOTE hanya dapat dilihat admin, bukan pengawas ruangan.
      if (!bypassRoomScope && String(ruangSiswa || '').toUpperCase() === 'REMOTE') continue;
      const nama = String(row[1] || '').trim();
      const kelas = String(row[4] || '').trim();
      const isLocked = (row[6] === true || row[6] === 'TRUE');
      const mapelAkun = String(row[7] || '-').trim();
      const waktuMulaiAkun = row[8];
      
      if (kelasFilter !== 'SEMUA' && kelas !== kelasFilter) continue;
      
      let finalStatus = 'BELUM';
      let finalWaktuMulai = null;
      let finalMapel = mapelAkun;
      let isOnline = false;
      if (activityMap[nisRaw]) {
        const activity = activityMap[nisRaw];
        const minutesSince = (now - activity.timestamp) / (1000 * 60);
        if (minutesSince < 10 && activity.status === 'ONLINE') {
          isOnline = true;
        }
      }
    // ✅ Kolom F Akun_Siswa = sumber kebenaran utama (sama dengan Overview)
    const statusAkun = String(row[5] || '').trim().toUpperCase();

    if (isLocked) {
      // 1) Terkunci (kolom G TRUE)
      finalStatus = 'TERKUNCI';
      finalWaktuMulai = waktuMulaiAkun || (tokenMap[nisRaw] && tokenMap[nisRaw].waktuMulai) || null;
      finalMapel = (mapelAkun && mapelAkun !== '-') ? mapelAkun : ((tokenMap[nisRaw] && tokenMap[nisRaw].mapel) || '-');
    } else if (statusAkun === 'SELESAI') {
      // 2) Sudah selesai menurut Akun_Siswa (walau token masih PROSES)
      finalStatus = 'SELESAI';
      finalWaktuMulai = (tokenMap[nisRaw] && tokenMap[nisRaw].waktuMulai) || waktuMulaiAkun;
      finalMapel = (tokenMap[nisRaw] && tokenMap[nisRaw].mapel) || mapelAkun;
    } else if (tokenMap[nisRaw]) {
      // 3) Sesi berjalan dari Penggunaan_Token
      const t = tokenMap[nisRaw];
      finalWaktuMulai = t.waktuMulai || waktuMulaiAkun;
      finalMapel = t.mapel || mapelAkun;
      if (t.status === 'PROSES') {
        finalStatus = isOnline ? 'SEDANG UJIAN' : 'OFFLINE';
      } else if (t.status === 'SELESAI') {
        finalStatus = 'SELESAI';
      } else if (t.status === 'TIMEOUT') {
        finalStatus = 'TIMEOUT';
      } else if (t.status === 'KICKED') {
        finalStatus = 'BELUM';
        finalWaktuMulai = null;
        finalMapel = '';
      }
    } else if (statusAkun === 'SEDANG UJIAN' || statusAkun === 'PROSES') {
      // 4) Fallback: baris token hilang tapi kolom F masih SEDANG UJIAN
      finalStatus = isOnline ? 'SEDANG UJIAN' : 'OFFLINE';
      finalWaktuMulai = waktuMulaiAkun;
      finalMapel = mapelAkun;
    }
      
    // ✅ Mapel hanya tampil saat sesi berjalan/terkunci; SELESAI/BELUM → kosong
    if (finalStatus === 'SELESAI' || finalStatus === 'BELUM') finalMapel = '';
    // ✅ Mapel hanya tampil saat sesi benar-benar aktif (mengerjakan/terkunci/offline).
    //    Siswa SELESAI atau BELUM mulai → mapel dikosongkan agar tidak nyangkut dari riwayat token.
    if (finalStatus === 'SELESAI' || finalStatus === 'BELUM') finalMapel = '';
    let waktuMulaiISO = null;
    if (finalWaktuMulai) {
        try {
          if (finalWaktuMulai instanceof Date) {
            waktuMulaiISO = finalWaktuMulai.toISOString();
          } else if (typeof finalWaktuMulai === 'string' && finalWaktuMulai.length > 5) {
            waktuMulaiISO = new Date(finalWaktuMulai).toISOString();
          }
        } catch(e) {}
      }
      
      results.push({
        nis: nisRaw,
        nama: nama,
        kelas: kelas,
        ruang: ruangSiswa,
        status: finalStatus,
        mapel: finalMapel,
        isLocked: isLocked,
        waktuMulai: waktuMulaiISO,
        isOnline: isOnline,
        token: tokenMap[nisRaw] ? tokenMap[nisRaw].token || '-' : '-'
      });
    }
    
    console.log('✅ Hasil monitoring pengawas:', results.length, 'siswa');
    return results;
  } catch (err) {
    console.error('Error getDataMonitoringPengawas:', err);
    return [];
  }
}
function tandaiPesanSudahDibaca(username) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sheet = ss.getSheetByName('Pesan_Pengawas');
    if (!sheet) return { status: 'error', message: 'Sheet tidak ditemukan' };
    
    const data = sheet.getDataRange().getValues();
    // Tambah kolom "Status" jika belum ada
    if (data[0][4] !== 'Status') {
      sheet.getRange(1, 5).setValue('Status');
    }
    
    // Update status pesan untuk username ini
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][1]).trim() === username && String(data[i][4]).trim() !== 'Sudah Dibaca') {
        sheet.getRange(i + 1, 5).setValue('Sudah Dibaca');
      }
    }
    return { status: 'success' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
function resetSiswaTotal(nis) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetSiswa = ss.getSheetByName('Akun_Siswa');
  const data = sheetSiswa.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(nis).trim()) {
      // Reset semua kolom
      sheetSiswa.getRange(i + 1, 6).setValue('');  // Status_Ujian
      sheetSiswa.getRange(i + 1, 7).setValue('FALSE');  // IsLocked
      sheetSiswa.getRange(i + 1, 8).setValue('');  // Mapel
      sheetSiswa.getRange(i + 1, 9).setValue('');  // Waktu Mulai
      sheetSiswa.getRange(i + 1, 10).setValue(''); // Waktu Selesai
      return { status: 'success', message: 'Siswa berhasil direset total' };
    }
  }
  return { status: 'error', message: 'Siswa tidak ditemukan' };
}
// =========================================================
// 🎓 MANAJEMEN AKUN SISWA (STATUS AKTIF / NON AKTIF)
// =========================================================
// Struktur Akun_Siswa: A=NIS, B=Nama, C=Password, D=Status Akses, E=Kelas
function getAkunSiswa() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return [];
    const data = sheet.getDataRange().getDisplayValues();
    const results = [];
    for (let i = 1; i < data.length; i++) {
      const nis = String(data[i][0] || '').trim();
      if (!nis) continue;
      results.push({
        nis: nis,
        nama: String(data[i][1] || '').trim(),
        password: '', // password tidak pernah dikirim ke browser
        status: String(data[i][3] || '').trim() || 'AKTIF', // Kolom D (kosong = AKTIF)
        kelas: String(data[i][4] || '').trim(),             // Kolom E
        baris: i + 1
      });
    }
    return results;
  } catch (e) {
    console.error('Error getAkunSiswa:', e);
    return [];
  }
}

// Toggle status + efek samping ke sesi ujian
function setStatusSiswa(nis, statusBaru) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', message: 'Sheet Akun_Siswa tidak ditemukan' };
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim() === String(nis).trim()) {
        sheet.getRange(i + 1, 4).setValue(statusBaru); // D: Status Akses
        if (statusBaru === 'NON AKTIF') {
          // ✅ Matikan sesi berjalan: kunci siswa & bersihkan mapel
          sheet.getRange(i + 1, 6).setValue('TERKUNCI'); // F: Status_Ujian
          sheet.getRange(i + 1, 7).setValue('TRUE');     // G: IsLocked
          sheet.getRange(i + 1, 8).setValue('');         // H: Mapel
          sheet.getRange(i + 1, 11).setValue('Akun dinonaktifkan oleh administrator'); // ✅ K: alasan
        } else {
          // ✅ Aktifkan kembali: buka kunci
          sheet.getRange(i + 1, 6).setValue('');         // F
          sheet.getRange(i + 1, 7).setValue('FALSE');    // G
          sheet.getRange(i + 1, 8).setValue('');         // H
        }
        SpreadsheetApp.flush();
        return { status: 'success', message: 'Akun ' + nis + ' sekarang ' + statusBaru };
      }
    }
    return { status: 'error', message: 'Siswa tidak ditemukan: ' + nis };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// Edit akun siswa (nama / password / status)
function updateAkunSiswa(nis, nama, password, status) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', message: 'Sheet Akun_Siswa tidak ditemukan' };
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim() === String(nis).trim()) {
        sheet.getRange(i + 1, 2).setValue(nama);   // B: Nama
        if (password) _storeCbtPassword_(sheet, i + 1, 3, password); // C: Password (hash)
        sheet.getRange(i + 1, 4).setValue(status); // D: Status
        return { status: 'success', message: 'Akun siswa diperbarui' };
      }
    }
    return { status: 'error', message: 'NIS tidak ditemukan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// Tambah akun siswa baru
function simpanAkunBaruSiswa(nis, nama, password, kelas, status) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return { status: 'error', message: 'Sheet Akun_Siswa tidak ditemukan' };
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim() === String(nis).trim()) {
        return { status: 'error', message: 'NIS sudah terdaftar!' };
      }
    }
    sheet.appendRow([nis, nama, _hashCbtPassword_(password), status || 'AKTIF', kelas || '']);
    return { status: 'success', message: 'Akun siswa berhasil ditambahkan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// =========================================================
// 👁️ MONITORING: DAFTAR SISWA NON AKTIF
// =========================================================
function getSiswaNonAktif() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Akun_Siswa');
    if (!sheet) return [];
    const data = sheet.getDataRange().getValues();
    const results = [];
    for (let i = 1; i < data.length; i++) {
      const nis = String(data[i][0] || '').trim();
      if (!nis) continue;
      const statusAkses = String(data[i][3] || '').trim().toUpperCase();
      // ✅ Hanya ambil yang NON AKTIF
      if (statusAkses !== 'NON AKTIF') continue;
      results.push({
        nis: nis,
        nama: String(data[i][1] || '').trim(),
        kelas: String(data[i][4] || '').trim(),
        status: 'NON AKTIF',
        baris: i + 1
      });
    }
    return results;
  } catch (e) {
    console.error('Error getSiswaNonAktif:', e);
    return [];
  }
}

// =========================================================
// ⚡ OVERVIEW REALTIME (RINGAN) — HANYA BACA Akun_Siswa
// =========================================================
    function getOverviewRealtime() {
    try {
    _jalankanPemeliharaanSesiMonitoring_();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const stats = { total: 0, sedangUjian: 0, terkunci: 0, selesai: 0, belum: 0, nonAktif: 0 };
    const liveStudents = [];
    for (let i = 1; i < dataSiswa.length; i++) {
      const nis = String(dataSiswa[i][0] || '').trim();
      if (!nis) continue;
      // ✅ Siswa NON AKTIF tidak dihitung di statistik & live room
      const statusAkses = String(dataSiswa[i][3] || '').trim().toUpperCase();
      if (statusAkses === 'NON AKTIF') { stats.nonAktif++; continue; }
      stats.total++;
      const status = String(dataSiswa[i][5] || 'BELUM').trim().toUpperCase();
      const isLocked = String(dataSiswa[i][6] || '').toUpperCase() === 'TRUE';
      const mapel = String(dataSiswa[i][7] || '-').trim();
      const nama = String(dataSiswa[i][1] || '').trim();
      let finalStatus = status;
      if (isLocked) finalStatus = 'TERKUNCI';
      if (finalStatus === 'SEDANG UJIAN' || finalStatus === 'PROSES') stats.sedangUjian++;
      else if (finalStatus === 'TERKUNCI') stats.terkunci++;
      else if (finalStatus === 'SELESAI') stats.selesai++;
      else stats.belum++;
      if (finalStatus === 'SEDANG UJIAN' || finalStatus === 'TERKUNCI' || finalStatus === 'SELESAI') {
        liveStudents.push({ nis: nis, nama: nama, status: finalStatus, mapel: mapel });
      }
    }
    return { status: 'success', timestamp: new Date().toLocaleTimeString(), stats: stats, liveStudents: liveStudents };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}
// =========================================================
// 🗄️ ARSIP ADMIN: SATU PANGGILAN UNTUK SEMUA DATA TAB ARSIP
// =========================================================
function getArsipAdminPage() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    // 1) Daftar tahun ajaran
    const tahunSet = new Set();
    const sheetSoal = ss.getSheetByName('Soal');
    if (sheetSoal && sheetSoal.getLastRow() > 1) {
      const taSoal = sheetSoal.getRange(2, 22, sheetSoal.getLastRow() - 1, 1).getValues();
      taSoal.forEach(r => { const t = String(r[0] || '').trim(); if (t) tahunSet.add(t); });
    }
    const sheetJwb = ss.getSheetByName('Jawaban');
    if (sheetJwb && sheetJwb.getLastRow() > 1) {
      const taJwb = sheetJwb.getRange(2, 8, sheetJwb.getLastRow() - 1, 1).getValues();
      taJwb.forEach(r => { const t = String(r[0] || '').trim(); if (t) tahunSet.add(t); });
    }
    const taAktif = getTahunAjaranAktif();
    tahunSet.add(taAktif);
    // 2) Daftar mapel + 3) data arsip (pakai fungsi yang sudah ada)
    return {
      status: 'success',
      tahunList: Array.from(tahunSet).sort().reverse(),
      mapelList: getMapelList(),
      taAktif: taAktif,
      arsip: getDataArsipAdmin()
    };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// =========================================================
// 📊 ANALISIS BUTIR SOAL v2 (TK, DP, r-pbis, KR-20, Pengecoh)
// =========================================================
function getAnalisisButirSoal(usernameGuru, filter) {
  try {
    filter = (filter && typeof filter === 'object') ? filter : {};
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetSoal  = ss.getSheetByName('Soal');
    const sheetJwb   = ss.getSheetByName('Jawaban');
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetEsai  = ss.getSheetByName('Nilai_Esai');
    const sheetAkses = ss.getSheetByName('Akses_Guru');
    if (!sheetSoal || !sheetJwb) {
      return { status: 'error', message: 'Sheet Soal/Jawaban tidak ditemukan' };
    }

    // ---------- 1. VALIDASI AKSES GURU ----------
    const aksesRules = [];
    if (sheetAkses) {
      const dataAkses = sheetAkses.getDataRange().getValues();
      for (let i = 1; i < dataAkses.length; i++) {
        if (String(dataAkses[i][0] || '').trim() === String(usernameGuru || '').trim()) {
          aksesRules.push({
            mapel: String(dataAkses[i][1] || '').trim(),
            kelas: String(dataAkses[i][2] || '').trim(),
            jurusan: String(dataAkses[i][3] || 'Semua').trim()
          });
        }
      }
    }
    if (!aksesRules.length || !aksesRules.some(r => r.mapel === String(filter.mapel || '').trim())) {
      return { status: 'error', message: 'Anda tidak memiliki akses ke mapel ini' };
    }

    // ---------- 2. AMBIL SOAL SESUAI FILTER ----------
    const dataSoal = sheetSoal.getDataRange().getValues();
    const soalPG   = [];
    const soalEsai = [];
    let durasiUjian = 90;

    for (let i = 1; i < dataSoal.length; i++) {
      const row   = dataSoal[i];
      const mapel = String(row[10] || '').trim();
      const kelas = String(row[11] || '').trim();
      const jur   = String(row[12] || 'Semua').trim();
      const tipe  = String(row[2] || 'pg').toLowerCase();
      const jenis = String(row[19] || '').trim();
      const ta    = String(row[21] || '').trim();

      if (mapel !== filter.mapel) continue;
      const punyaAksesKeSoal = aksesRules.some(rule => {
        if (rule.mapel !== mapel) return false;
        if (rule.kelas && kelas && !_cbtClassMatches_(kelas, rule.kelas)) return false;
        if (rule.jurusan && rule.jurusan.toLowerCase() !== 'semua') {
          const allowedMajors = jur.split(',').map(v => v.trim());
          if (jur !== 'Semua' && allowedMajors.indexOf(rule.jurusan) === -1) return false;
        }
        return true;
      });
      if (!punyaAksesKeSoal) continue;
      if (filter.kelas && kelas !== filter.kelas && !_cbtClassMatches_(kelas, String(filter.kelas))) continue;      if (filter.jenis && _cbtNormalisasiJenisUjianArsip_(jenis) !== _cbtNormalisasiJenisUjianArsip_(filter.jenis)) continue;
      if (filter.tahunAjaran && ta !== filter.tahunAjaran) continue;
      if (filter.jurusan && filter.jurusan !== 'Semua') {
        const listJur = jur.split(',').map(s => s.trim());
        if (jur !== 'Semua' && !listJur.includes(filter.jurusan)) continue;
      }

      const item = {
        id: String(row[0]),
        pertanyaan: String(row[3] || ''),
        kunci: String(row[9] || '').trim().toUpperCase(),
        durasi: parseInt(row[20]) || 90
      };
      durasiUjian = item.durasi;
      if (tipe === 'pg') soalPG.push(item);
      else if (tipe === 'esai') soalEsai.push(item);
    }

    if (soalPG.length === 0 && soalEsai.length === 0) {
      return { status: 'error', message: 'Tidak ada soal untuk filter ini (soal belum diujikan/belum diinput)' };
    }

    // ---------- 3. AMBIL PESERTA ----------
    const dataSiswa  = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const kelasSiswa = {};
    for (let i = 1; i < dataSiswa.length; i++) {
      kelasSiswa[String(dataSiswa[i][0] || '').trim()] = String(dataSiswa[i][4] || '').trim();
    }

    const dataJwb    = sheetJwb.getDataRange().getValues();
    const pesertaMap = {};
    for (let i = 1; i < dataJwb.length; i++) {
      const nis   = String(dataJwb[i][1] || '').trim();
      const mapel = String(dataJwb[i][4] || '').trim();
      const ta    = String(dataJwb[i][7] || '').trim();
      if (!nis || mapel !== filter.mapel) continue;
      if (filter.tahunAjaran && ta !== filter.tahunAjaran) continue;
      const kelasPeserta = String(kelasSiswa[nis] || '').trim();
      const pesertaPunyaAkses = aksesRules.some(rule => {
        if (rule.mapel !== mapel) return false;
        if (rule.kelas && kelasPeserta && !_cbtClassMatches_(kelasPeserta, rule.kelas)) return false;
        if (rule.kelas && !kelasPeserta) return false;
        if (rule.jurusan && rule.jurusan.toLowerCase() !== 'semua' && kelasPeserta && !kelasPeserta.toUpperCase().includes(rule.jurusan.toUpperCase())) return false;
        if (filter.kelas) {
          const tokenKelas = kelasPeserta.split(' ')[0];
          if (tokenKelas && tokenKelas !== filter.kelas) return false;
        }
        return true;
      });
      if (!pesertaPunyaAkses) continue;
      if (filter.kelas) {
        const tokenKelas = kelasPeserta.split(' ')[0];
        if (tokenKelas && tokenKelas !== filter.kelas) continue;
      }
      if (filter.jurusan && filter.jurusan !== 'Semua') {
        const kSiswa = kelasSiswa[nis] || '';
        if (kSiswa && !kSiswa.toUpperCase().includes(filter.jurusan.toUpperCase())) continue;
      }
      if (pesertaMap[nis]) continue;
      let jawaban = {};
      try { jawaban = JSON.parse(String(dataJwb[i][2] || '{}')); } catch (e) { jawaban = {}; }
      pesertaMap[nis] = { nis: nis, jawaban: jawaban };
    }
    let pesertaList = Object.values(pesertaMap);

    // ---------- 4. SKOR TOTAL PER SISWA ----------
    pesertaList.forEach(p => {
      let benar = 0;
      soalPG.forEach(q => {
        const jw = String(p.jawaban[q.id] || '').trim().toUpperCase();
        if (jw && jw === q.kunci) benar++;
      });
      p.skor = benar;
    });

    // ---------- 4b. OPSI: BUANG PESERTA ANOMALI ----------
    if (filter.excludeOutlier && soalPG.length > 0) {
      pesertaList = pesertaList.filter(p => p.skor > 0 && p.skor < soalPG.length);
    }
    const n = pesertaList.length;

    // ---------- 5. STATISTIK SKOR TOTAL ----------
    let statsScore = null;
    let histogram = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    let sdTotal = 0;
    if (n > 0) {
      const scores = pesertaList.map(p => p.skor);
      const mean   = scores.reduce((a, b) => a + b, 0) / n;
      const sorted = [...scores].sort((a, b) => a - b);
      const median = n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
      const variance = n > 1 ? scores.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n : 0;
      sdTotal = Math.sqrt(variance);
      pesertaList.forEach(p => {
        const pct = soalPG.length ? Math.round((p.skor / soalPG.length) * 100) : 0;
        let bin = Math.floor(pct / 10);
        if (bin > 9) bin = 9;
        histogram[bin]++;
      });
      statsScore = {
        mean: Math.round(mean * 100) / 100,
        median: median,
        sd: Math.round(sdTotal * 100) / 100,
        min: sorted[0],
        max: sorted[n - 1]
      };
    }

    // ---------- 6. KELOMPOK ATAS & BAWAH (27%) ----------
    pesertaList.sort((a, b) => b.skor - a.skor);
    const k = Math.max(1, Math.round(0.27 * n));
    const grupAtas  = pesertaList.slice(0, k);
    const grupBawah = pesertaList.slice(Math.max(0, n - k));
    const setAtas   = new Set(grupAtas.map(p => p.nis));
    const setBawah  = new Set(grupBawah.map(p => p.nis));

    // ---------- 7. STATISTIK PER BUTIR ----------
    const butir = soalPG.map((q, idx) => {
      let benar = 0, salah = 0, kosong = 0, benarAtas = 0, benarBawah = 0;
      let sumBenar = 0, sumSalah = 0;
      const distribusi = { A: 0, B: 0, C: 0, D: 0, E: 0, KOSONG: 0 };
      const detail = {};
      ['A', 'B', 'C', 'D', 'E'].forEach(l => { detail[l] = { atas: 0, bawah: 0, total: 0 }; });
      detail.KOSONG = { atas: 0, bawah: 0, total: 0 };

      pesertaList.forEach(p => {
        const jw = String(p.jawaban[q.id] || '').trim().toUpperCase();
        const isAtas  = setAtas.has(p.nis);
        const isBawah = setBawah.has(p.nis);
        const tambahDetail = (key) => {
          detail[key].total++;
          if (isAtas) detail[key].atas++;
          if (isBawah) detail[key].bawah++;
        };
        if (!jw) {
          kosong++; distribusi.KOSONG++; tambahDetail('KOSONG');
          sumSalah += p.skor;
          return;
        }
        if (distribusi[jw] !== undefined) distribusi[jw]++;
        if (detail[jw]) tambahDetail(jw);
        if (jw === q.kunci) {
          benar++; sumBenar += p.skor;
          if (isAtas) benarAtas++;
          if (isBawah) benarBawah++;
        } else {
          salah++; sumSalah += p.skor;
        }
      });

      const TK = n > 0 ? benar / n : 0;
      const DP = k > 0 ? (benarAtas - benarBawah) / k : 0;

      // r-pbis (point-biserial)
      let rpbis = null;
      if (n > 1 && sdTotal > 0 && benar > 0 && benar < n) {
        const m1 = sumBenar / benar;
        const m0 = sumSalah / (n - benar);
        const p  = benar / n;
        rpbis = Math.round(((m1 - m0) / sdTotal * Math.sqrt(p * (1 - p))) * 100) / 100;
      }

      let kategori = 'SEDANG';
      if (TK <= 0.30) kategori = 'SUKAR';
      else if (TK > 0.70) kategori = 'MUDAH';

      // Analisis pengecoh
      const ambang = Math.max(1, Math.ceil(0.05 * n));
      const masalahOpsi = [];
      ['A', 'B', 'C', 'D', 'E'].forEach(l => {
        const d = detail[l];
        if (l === q.kunci) {
          d.status = 'KUNCI';
          if (n > 0 && d.atas < d.bawah) {
            d.status = 'KUNCI ANEH';
            masalahOpsi.push(`Kunci ${l} lebih banyak dipilih kelompok bawah`);
          }
          return;
        }
        if (d.total === 0)          { d.status = 'MATI';     masalahOpsi.push(`Opsi ${l} tidak pernah dipilih (pengecoh mati)`); }
        else if (d.total < ambang)  { d.status = 'JARANG'; }
        else if (d.atas > d.bawah)  { d.status = 'MENJEBAK'; masalahOpsi.push(`Opsi ${l} menjebak kelompok atas`); }
        else                        { d.status = 'BERFUNGSI'; }
      });

      // Rekomendasi 3 status
      const alasan = [];
      let rekomendasi;
      const degenerate = (n === 0) || TK <= 0 || TK >= 1;
      if (degenerate) {
        rekomendasi = 'TIDAK DIANALISIS';
        alasan.push(n === 0 ? 'Tidak ada peserta' : (TK <= 0 ? 'Semua peserta salah (TK = 0)' : 'Semua peserta benar (TK = 1)'));
      } else {
        if (DP < 0.20) alasan.push(`DP ${DP.toFixed(2)} < 0.20 (daya pembeda jelek)`);
        if (rpbis !== null && rpbis < 0.20) alasan.push(`r-pbis ${rpbis.toFixed(2)} < 0.20 (validitas rendah)`);
        if (TK <= 0.10) alasan.push('TK ≤ 0.10 (terlalu sukar)');
        if (TK >= 0.95) alasan.push('TK ≥ 0.95 (terlalu mudah)');
        masalahOpsi.forEach(m => alasan.push(m));
        const buang = DP < 0.20 || (rpbis !== null && rpbis < 0.20) || TK <= 0.10 || TK >= 0.95;
        if (buang) rekomendasi = 'DIBUANG';
        else if (DP < 0.40 || (rpbis !== null && rpbis < 0.30) || TK <= 0.30 || TK > 0.70 || masalahOpsi.length > 0) rekomendasi = 'REVISI';
        else rekomendasi = 'DITERIMA';
      }

      return {
        no: idx + 1, id: q.id, pertanyaan: q.pertanyaan, kunci: q.kunci,
        benar, salah, kosong, benarAtas, benarBawah,
        tk: Math.round(TK * 100) / 100,
        dp: Math.round(DP * 100) / 100,
        rpbis, kategori, rekomendasi,
        buang: rekomendasi === 'DIBUANG',
        alasan, distribusi, detail
      };
    });

    // ---------- 8. RELIABILITAS KR-20 ----------
    let kr20 = null;
    if (soalPG.length > 1 && n > 1 && sdTotal > 0) {
      let sumPQ = 0;
      butir.forEach(b => { sumPQ += b.tk * (1 - b.tk); });
      const varTotal = sdTotal * sdTotal;
      if (varTotal > 0 && sumPQ > 0) {
        kr20 = Math.round(((soalPG.length / (soalPG.length - 1)) * (1 - sumPQ / varTotal)) * 100) / 100;
      }
    }
    let kr20Kategori = '-';
    if (kr20 !== null) {
      if (kr20 >= 0.80) kr20Kategori = 'Sangat Tinggi';
      else if (kr20 >= 0.60) kr20Kategori = 'Tinggi';
      else if (kr20 >= 0.40) kr20Kategori = 'Sedang';
      else kr20Kategori = 'Rendah';
    }

    // ---------- 9. STATISTIK ESAI ----------
    const nilaiEsaiMap = {};
    if (sheetEsai) {
      const dataEsai = sheetEsai.getDataRange().getValues();
      for (let i = 1; i < dataEsai.length; i++) {
        nilaiEsaiMap[String(dataEsai[i][0] || '').trim() + '_' + String(dataEsai[i][1] || '').trim()] = parseFloat(dataEsai[i][2]) || 0;
      }
    }
    const esai = soalEsai.map((q, idx) => {
      let dijawab = 0, kosongEsai = 0, totalNilai = 0, countNilai = 0;
      pesertaList.forEach(p => {
        const teks = String(p.jawaban[q.id] || '').trim();
        const file = String(p.jawaban[q.id + '_file'] || '').trim();
        if (teks || file) {
          dijawab++;
          if (nilaiEsaiMap[p.nis + '_' + q.id] !== undefined) { totalNilai += nilaiEsaiMap[p.nis + '_' + q.id]; countNilai++; }
        } else kosongEsai++;
      });
      return {
        no: idx + 1, id: q.id, pertanyaan: q.pertanyaan,
        dijawab, kosong: kosongEsai, sudahDinilai: countNilai,
        rataNilai: countNilai > 0 ? Math.round((totalNilai / countNilai) * 100) / 100 : null
      };
    });

    // ---------- 10. HEADER ----------
    const rataTK = butir.length ? butir.reduce((s, b) => s + b.tk, 0) / butir.length : 0;
    const rataDP = butir.length ? butir.reduce((s, b) => s + b.dp, 0) / butir.length : 0;
    return {
      status: 'success',
      header: {
        mapel: filter.mapel,
        kelas: filter.kelas || '-',
        jurusan: filter.jurusan || 'Semua',
        jenis: filter.jenis || 'SEMUA',
        tahunAjaran: filter.tahunAjaran || '-',
        durasi: durasiUjian,
        jumlahSoalPG: soalPG.length,
        jumlahSoalEsai: soalEsai.length,
        jumlahPeserta: n,
        jumlahGrup: k,
        rataTK: Math.round(rataTK * 100) / 100,
        rataDP: Math.round(rataDP * 100) / 100,
        jumlahDiterima: butir.filter(b => b.rekomendasi === 'DITERIMA').length,
        jumlahRevisi: butir.filter(b => b.rekomendasi === 'REVISI').length,
        jumlahBuang: butir.filter(b => b.rekomendasi === 'DIBUANG').length,
        kr20: kr20,
        kr20Kategori: kr20Kategori,
        statsScore: statsScore,
        histogram: histogram
      },
      butir: butir,
      esai: esai
    };
  } catch (e) {
    console.error('Error getAnalisisButirSoal:', e);
    return { status: 'error', message: e.message };
  }
}

// =========================================================
// 🗂️ RIWAYAT ANALISIS
// =========================================================
function getSheetRiwayatAnalisis() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName('Analisis_Riwayat');
  if (!sheet) {
    sheet = ss.insertSheet('Analisis_Riwayat');
    sheet.appendRow([
      'ID', 'Waktu', 'Guru', 'Mapel', 'Kelas', 'Jenis', 'Tahun Ajaran',
      'Peserta', 'Rata TK', 'Rata DP', 'Jumlah Buang', 'Snapshot JSON'
    ]);
  }
  return sheet;
}

function simpanRiwayatAnalisis(usernameGuru, payload) {
  try {
    const sheet = getSheetRiwayatAnalisis();
    const id = 'ANA-' + new Date().getTime();
    sheet.appendRow([
      id,
      new Date(),
      usernameGuru,
      payload.header.mapel,
      payload.header.kelas,
      payload.header.jenis,
      payload.header.tahunAjaran,
      payload.header.jumlahPeserta,
      payload.header.rataTK,
      payload.header.rataDP,
      payload.header.jumlahBuang,
      JSON.stringify(payload)
    ]);
    return { status: 'success', message: 'Analisis tersimpan di riwayat', id: id };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

function getRiwayatAnalisis(usernameGuru) {
  try {
    const sheet = getSheetRiwayatAnalisis();
    if (sheet.getLastRow() < 2) return [];
    const data  = sheet.getDataRange().getValues();
    const hasil = [];
    for (let i = data.length - 1; i >= 1; i--) {
      const row = data[i];
      if (String(row[2] || '').trim() !== usernameGuru) continue;
      hasil.push({
        id: String(row[0]),
        waktu: row[1] ? Utilities.formatDate(new Date(row[1]), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') : '-',
        mapel: String(row[3] || ''),
        kelas: String(row[4] || ''),
        jenis: String(row[5] || ''),
        tahunAjaran: String(row[6] || ''),
        peserta: row[7] || 0,
        rataTK: row[8] || 0,
        rataDP: row[9] || 0,
        jumlahBuang: row[10] || 0,
        snapshot: String(row[11] || '')
      });
    }
    return hasil;
  } catch (e) {
    console.error('Error getRiwayatAnalisis:', e);
    return [];
  }
}

function hapusRiwayatAnalisis(id, usernameGuru) {
  try {
    const sheet = getSheetRiwayatAnalisis();
    const data  = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0] || '').trim() === id) {
        if (String(data[i][2] || '').trim() !== String(usernameGuru || '').trim()) return { status: 'error', message: 'Riwayat bukan milik akun ini.' };
        sheet.deleteRow(i + 1);
        return { status: 'success', message: 'Riwayat dihapus' };
      }
    }
    return { status: 'error', message: 'Data tidak ditemukan' };
  } catch (e) {
    return { status: 'error', message: e.message };
  }
}

// =========================================================
// 🔧 INISIALISASI KOLOM ALASAN TERKUNCI (JALANKAN SEKALI)
// =========================================================
function initKolomAlasanTerkunci() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Akun_Siswa');
  if (!sheet) {
    Logger.log('❌ Sheet Akun_Siswa tidak ditemukan');
    return;
  }
  // Cek apakah kolom K sudah ada (index 10)
  const lastCol = sheet.getLastColumn();
  if (lastCol < 11) {
    sheet.getRange(1, 11).setValue('Alasan_Terkunci');
    Logger.log('✅ Kolom Alasan_Terkunci ditambahkan di kolom K');
  } else {
    Logger.log('ℹ️ Kolom K sudah ada, skip');
  }
}

// =========================================================
// 🧹 CLEANUP: Status_Ujian masih 'TERKUNCI' padahal tidak terkunci
// =========================================================
function perbaikiStatusTerkunciStuck() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Akun_Siswa');
  const data = sheet.getDataRange().getValues();
  let count = 0;
  for (let i = 1; i < data.length; i++) {
    const f = String(data[i][5] || '').trim().toUpperCase(); // F: Status_Ujian
    const g = String(data[i][6] || '').trim().toUpperCase(); // G: IsLocked
    if (f === 'TERKUNCI' && g !== 'TRUE') {
      sheet.getRange(i + 1, 6).setValue(''); // kembalikan ke Belum
      count++;
    }
  }
  SpreadsheetApp.flush();
  Logger.log('✅ Baris diperbaiki: ' + count);
  return { status: 'success', message: count + ' baris diperbaiki' };
}

// =========================================================
// 🔄 REKONSILIASI STATUS PENGGUNAAN_TOKEN (lazy, tanpa trigger)
// Dipanggil tiap dashboard dimuat → status basi langsung dirapikan
// =========================================================
function rekonsiliasiStatusToken() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPakai = ss.getSheetByName('Penggunaan_Token');
    if (!sheetPakai || sheetPakai.getLastRow() < 2) return;
    const sheetSiswa = ss.getSheetByName('Akun_Siswa');
    const sheetToken = ss.getSheetByName('Token');
    const dataPakai = sheetPakai.getDataRange().getValues();
    const dataSiswa = sheetSiswa ? sheetSiswa.getDataRange().getValues() : [];
    const dataToken = sheetToken ? sheetToken.getDataRange().getValues() : [];
    const now = new Date();

    // Map NIS -> status & waktu selesai di Akun_Siswa
    const statusSiswa = {};
    const selesaiSiswa = {};
    for (let i = 1; i < dataSiswa.length; i++) {
      const nis = String(dataSiswa[i][0] || '').trim();
      statusSiswa[nis] = String(dataSiswa[i][5] || '').trim().toUpperCase();
      selesaiSiswa[nis] = dataSiswa[i][9] || null; // Kolom J: Waktu_Selesai
    }

    // Map Token -> deadline (tanggal + jam selesai + toleransi 30 menit)
    const tokenDeadline = {};
    for (let i = 1; i < dataToken.length; i++) {
      const tk = String(dataToken[i][0] || '').trim();
      if (!tk) continue;
      let baseDate = null;
      const tanggal = dataToken[i][5];
      if (tanggal instanceof Date) baseDate = tanggal;
      else {
        const p = String(tanggal || '').trim().split('/');
        if (p.length === 3) baseDate = new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
      }
      const jamSelesai = String(dataToken[i][7] || '').trim();
      const tglSelesai = dataToken[i][10]; // ✅ K: Tanggal Selesai (rentang)
      let baseEnd = null;
      if (tglSelesai) {
        baseEnd = (tglSelesai instanceof Date) ? tglSelesai : null;
        if (!baseEnd) {
          const p2 = String(tglSelesai).trim().split('/');
          if (p2.length === 3) baseEnd = new Date(parseInt(p2[2], 10), parseInt(p2[1], 10) - 1, parseInt(p2[0], 10));
        }
      }
      if (baseEnd) {
        // ✅ Rentang: deadline = akhir hari terakhir + toleransi 30 menit
        tokenDeadline[tk] = new Date(baseEnd.getFullYear(), baseEnd.getMonth(), baseEnd.getDate(), 23, 59, 59).getTime() + 30 * 60 * 1000;
      } else if (baseDate && jamSelesai.indexOf(':') > -1) {
        const hp = jamSelesai.split(':');
        const dl = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), parseInt(hp[0], 10), parseInt(hp[1], 10));
        tokenDeadline[tk] = new Date(dl.getTime() + 30 * 60 * 1000);
      }
    }

    let changed = 0;
    for (let i = 1; i < dataPakai.length; i++) {
      const status = String(dataPakai[i][3] || '').trim().toUpperCase();
      if (status !== 'PROSES') continue; // hanya sesi menggantung yang dirapikan
      const nis = String(dataPakai[i][0] || '').trim();
      const tk  = String(dataPakai[i][1] || '').trim();
      const mulai = dataPakai[i][2] ? new Date(dataPakai[i][2]) : null;
      let newStatus = null;
      let waktuSelesai = null;

      // ATURAN 1: siswa sudah SELESAI di Akun_Siswa
      // ✅ HANYA tutup jika baris PROSES ini sudah BERJALAN > 30 MENIT
      // (mencegah baris baru dicatat saat siswa coba token sebelum waktunya)
      if (statusSiswa[nis] === 'SELESAI') {
      const usiaBaris = mulai ? (now - mulai.getTime()) : Infinity;
      if (usiaBaris > 30 * 60 * 1000) { // hanya jika > 30 menit
      newStatus = 'SELESAI';
      waktuSelesai = selesaiSiswa[nis] ? new Date(selesaiSiswa[nis]) : now;
      }
      } else {
        // ATURAN 2: lewat jendela token + toleransi (atau fallback 24 jam) → TIMEOUT
        const dl = tokenDeadline[tk] || (mulai ? new Date(mulai.getTime() + 24 * 60 * 60 * 1000) : null);
        if (dl && now > dl) {
          newStatus = 'TIMEOUT';
          waktuSelesai = dl;
        }
      }

      if (newStatus) {
        sheetPakai.getRange(i + 1, 4).setValue(newStatus);   // D: Status
        sheetPakai.getRange(i + 1, 6).setValue(waktuSelesai); // F: Waktu_Selesai
        changed++;
      }
    }
    if (changed > 0) {
      SpreadsheetApp.flush();
      console.log('🔄 rekonsiliasiStatusToken:', changed, 'baris diperbarui');
    }
  } catch (e) {
    console.error('Error rekonsiliasiStatusToken:', e);
  }
}

// =========================================================
// 🏠 MODE UJIAN (NORMAL / REMOTE) — GERBANG ANTI-CHEAT
// =========================================================
// Jalankan SEKALI SAJA dari editor untuk menambah kolom J di sheet Token
function initKolomModeToken() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('Token');
  if (sheet.getLastColumn() < 10) {
    sheet.getRange(1, 10).setValue('Mode'); // Kolom J: NORMAL / REMOTE
  }
  const last = sheet.getLastRow();
  if (last > 1) {
    const vals = sheet.getRange(2, 10, last - 1, 1).getValues();
    let changed = false;
    for (let i = 0; i < vals.length; i++) {
      if (!String(vals[i][0] || '').trim()) { vals[i][0] = 'NORMAL'; changed = true; }
    }
    if (changed) sheet.getRange(2, 10, last - 1, 1).setValues(vals);
  }
}

// Ambil mode ujian dari sesi token PROSES terakhir milik siswa
function getModeUjianSiswa(nis) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheetPakai = ss.getSheetByName('Penggunaan_Token');
    const sheetToken = ss.getSheetByName('Token');
    if (!sheetPakai || !sheetToken) return 'NORMAL';
    const dataToken = sheetToken.getDataRange().getValues();
    const modeToken = {};
    for (let i = 1; i < dataToken.length; i++) {
      const tk = String(dataToken[i][0] || '').trim();
      if (tk) modeToken[tk] = (String(dataToken[i][9] || 'NORMAL').trim().toUpperCase() || 'NORMAL');
    }
    const dataPakai = sheetPakai.getDataRange().getValues();
    for (let i = dataPakai.length - 1; i >= 1; i--) {
      const nisP = String(dataPakai[i][0] || '').trim();
      const st = String(dataPakai[i][3] || '').trim().toUpperCase();
      if (nisP === String(nis).trim() && (st === 'PROSES' || st === 'SEDANG UJIAN')) {
        return modeToken[String(dataPakai[i][1] || '').trim()] || 'NORMAL';
      }
    }
    return 'NORMAL';
  } catch (e) { return 'NORMAL'; }
}

// Catat peringatan (tanpa kunci) untuk mode REMOTE
function catatPeringatanRemote(nis, alasan) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetSiswa = ss.getSheetByName('Akun_Siswa');
  let namaSiswa = '-', mapelSiswa = '-';
  if (sheetSiswa) {
    const ds = sheetSiswa.getDataRange().getValues();
    for (let i = 1; i < ds.length; i++) {
      if (String(ds[i][0]).trim() === String(nis).trim()) {
        namaSiswa = String(ds[i][1] || '-').trim();
        mapelSiswa = String(ds[i][7] || '-').trim();
        break;
      }
    }
  }
  let sheetLog = ss.getSheetByName('Log_Pelanggaran');
  if (!sheetLog) {
    sheetLog = ss.insertSheet('Log_Pelanggaran');
    sheetLog.appendRow(['Timestamp', 'NIS', 'Nama', 'Mapel', 'Alasan', 'Sumber']);
  }
  sheetLog.appendRow([new Date(), nis, namaSiswa, mapelSiswa, alasan || 'Pelanggaran anti-cheat', 'Sistem (Peringatan Remote)']);
  const dataLog = sheetLog.getDataRange().getValues();
  let count = 0;
  for (let i = 1; i < dataLog.length; i++) {
    if (String(dataLog[i][1] || '').trim() === String(nis).trim()) count++;
  }
  SpreadsheetApp.flush();
  return {
    status: 'warning',
    mode: 'REMOTE',
    jumlahPeringatan: count,
    message: '⚠️ Peringatan ke-' + count + ': aktivitas mencurigakan tercatat. Ujian TIDAK dikunci (Mode Remote).'
  };
}

// Pintu masuk anti-cheat siswa (dipanggil dashboard siswa)
function laporAntiCheat(nis, alasan) {
  return lockSiswa(nis, alasan, 'Sistem'); // gate mode ada di dalam lockSiswa
}

// =========================================================
// 🔧 SINKRONKAN NIS di Jadwal_Ujian mengikuti Akun_Siswa (cocok via NAMA)
// =========================================================
function sinkronkanNisJadwalUjian() {
  try{
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJadwal = ss.getSheetByName('Jadwal_Ujian');
  const sheetSiswa = ss.getSheetByName('Akun_Siswa');
  if (!sheetJadwal || !sheetSiswa) { Logger.log('❌ Sheet tidak ditemukan'); return; }

  // Peta NAMA -> NIS dari Akun_Siswa
  const dataSiswa = sheetSiswa.getDataRange().getValues();
  const namaToNis = {};
  for (let i = 1; i < dataSiswa.length; i++) {
    const nis = String(dataSiswa[i][0] || '').trim();
    const nama = String(dataSiswa[i][1] || '').trim().toUpperCase();
    if (nis && nama) namaToNis[nama] = nis;
  }

  // Lokasi kolom NIS & NAMA di Jadwal_Ujian (berdasarkan header)
  const dataJadwal = sheetJadwal.getDataRange().getValues();
  const header = dataJadwal[0];
  let colNis = -1, colNama = -1;
  for (let c = 0; c < header.length; c++) {
    const h = String(header[c] || '').trim().toUpperCase();
    if (h === 'NIS') colNis = c;
    if (h === 'NAMA') colNama = c;
  }

  let updated = 0;
  const unmatched = [];
  for (let i = 1; i < dataJadwal.length; i++) {
    const nama = String(dataJadwal[i][colNama] || '').trim().toUpperCase();
    if (!nama) continue;
    const nisBenar = namaToNis[nama];
    if (!nisBenar) { unmatched.push(nama); continue; }
    const nisLama = String(dataJadwal[i][colNis] || '').trim();
    if (nisLama !== nisBenar) {
      sheetJadwal.getRange(i + 1, colNis + 1).setValue(nisBenar);
      updated++;
    }
  }
SpreadsheetApp.flush();
} catch (e) {
Logger.log(' Error sinkronkanNisJadwalUjian: ' + e.message);
}
}

function debugJawabanEsai() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheetJawaban = ss.getSheetByName('Jawaban');
  const sheetSoal = ss.getSheetByName('Soal');
  
  if (!sheetJawaban || !sheetSoal) {
    Logger.log('❌ Sheet tidak ditemukan');
    return;
  }
  
  const dataJawaban = sheetJawaban.getDataRange().getValues();
  const dataSoal = sheetSoal.getDataRange().getValues();
  
  // Ambil 1 baris jawaban pertama yang punya data
  let sampleRow = null;
  for (let i = 1; i < dataJawaban.length; i++) {
    const detail = String(dataJawaban[i][2] || '').trim();
    if (detail && detail !== '{}') {
      sampleRow = {
        nis: dataJawaban[i][1],
        mapel: dataJawaban[i][4],
        detail: detail.substring(0, 500) // ambil 500 karakter pertama
      };
      break;
    }
  }
  
  // Ambil 1 soal esai pertama
  let sampleSoal = null;
  for (let i = 1; i < dataSoal.length; i++) {
    if (String(dataSoal[i][2]).toLowerCase().trim() === 'esai') {
      sampleSoal = {
        id: dataSoal[i][0],
        mapel: dataSoal[i][10],
        pertanyaan: String(dataSoal[i][3]).substring(0, 100)
      };
      break;
    }
  }
  
  Logger.log('=== SAMPLE JAWABAN ===');
  Logger.log(sampleRow);
  Logger.log('');
  Logger.log('=== SAMPLE SOAL ESAI ===');
  Logger.log(sampleSoal);
  Logger.log('');
  
  // Coba parse JSON
  if (sampleRow) {
    try {
      const parsed = JSON.parse(sampleRow.detail);
      Logger.log('=== JSON PARSED ===');
      Logger.log('Keys:', Object.keys(parsed));
      Logger.log('Sample value:', Object.values(parsed)[0]);
    } catch (e) {
      Logger.log('❌ Gagal parse JSON:', e.message);
    }
  }
}

function auditJumlahSoal() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = ss.getSheetByName('Soal');
  if (!sh) { Logger.log('❌ Sheet Soal tidak ada'); return; }
  const data = sh.getDataRange().getValues();

  const perMK = {};   // "Mapel||Kelas" -> {baris, idUnik:{}, dup:[]}
  const perMapel = {}; // "Mapel" -> {X:.., XI:.., XII:..}

  for (let i = 1; i < data.length; i++) {
    const id     = String(data[i][0]  || '').trim();
    const mapel  = String(data[i][10] || '').trim();
    const kelas  = String(data[i][11] || '').trim().toUpperCase();
    const arsip  = String(data[i][22] || '').trim().toUpperCase();
    if (!id || !mapel || arsip === 'ARSIP') continue;

    const mk = mapel + '||' + kelas;
    if (!perMK[mk]) perMK[mk] = { baris: 0, idUnik: {}, dup: [] };
    perMK[mk].baris++;
    if (perMK[mk].idUnik[id]) perMK[mk].dup.push(id); else perMK[mk].idUnik[id] = 1;

    if (!perMapel[mapel]) perMapel[mapel] = {};
    perMapel[mapel][kelas] = (perMapel[mapel][kelas] || 0) + 1;
  }

  Logger.log('========== 1) BARIS vs ID UNIK (deteksi DUPLIKAT) ==========');
  Object.keys(perMK).sort().forEach(function (k) {
    const v = perMK[k], uniq = Object.keys(v.idUnik).length;
    Logger.log(k + '  →  baris=' + v.baris + ', id_unik=' + uniq +
      (v.dup.length ? '   ⚠️ DUPLIKAT: ' + v.dup.join(', ') : '   ✅ bersih'));
  });

  Logger.log('');
  Logger.log('========== 2) BREAKDOWN PER MAPEL (deteksi CAMPUR-KELAS) ==========');
  Object.keys(perMapel).sort().forEach(function (m) {
    const o = perMapel[m];
    const X = o['X'] || 0, XI = o['XI'] || 0, XII = o['XII'] || 0;
    Logger.log(m + '  →  X=' + X + ', XI=' + XI + ', XII=' + XII +
      '   |  jika match pakai includes("X") = ' + (X + XI + XII));
  });
}
// ===== kelas & jurusan siswa dari Akun_Siswa =====
function getKelasJurusanSiswa(ss, nis) {
  const sh = ss.getSheetByName('Akun_Siswa');
  if (!sh) return { kelas: '', jurusan: '' };
  const d = sh.getDataRange().getValues();
  for (let i = 1; i < d.length; i++) {
    if (String(d[i][0]).trim() === String(nis).trim()) {
      const kf = String(d[i][4] || '').trim();      // mis. "X TPM"
      const p = kf.split(' ');
      return { kelas: p[0] || '', jurusan: (p[1] || '').trim().toUpperCase() };
    }
  }
  return { kelas: '', jurusan: '' };
}

// ===== hitung PG & Esai HANYA utk paket siswa tsb (kelas KETAT + dedup id) =====
function hitungPaketSoalReal(ss, nis, mapel, ta) {
  const shSoal = ss.getSheetByName('Soal');
  if (!shSoal) return { pg: 0, esai: 0 };
  const kj = getKelasJurusanSiswa(ss, nis);
  const d = shSoal.getDataRange().getValues();
  const idSeen = {};
  let pg = 0, esai = 0;
  for (let i = 1; i < d.length; i++) {
    const row = d[i];
    const id = String(row[0] || '').trim();
    if (!id || idSeen[id]) continue;                                       // buang duplikat
    if (String(row[10] || '').trim() !== String(mapel).trim()) continue;   // mapel
    if (String(row[22] || '').trim().toUpperCase() === 'ARSIP') continue;  // bukan arsip
    const kelasSoal  = String(row[11] || '').trim().toUpperCase();
    const kelasSiswa = (kj.kelas || '').toUpperCase();
    if (kelasSiswa && kelasSoal && kelasSoal !== kelasSiswa) continue;     // ✅ KELAS KETAT (===, bukan includes)
    const jurSoal = String(row[12] || 'Semua').trim().toUpperCase();
    if (jurSoal !== 'SEMUA' && kj.jurusan && jurSoal !== kj.jurusan) continue; // ✅ jurusan
    if (ta) { const taSoal = String(row[21] || '').trim(); if (taSoal && taSoal !== ta) continue; }
    idSeen[id] = 1;
    const tipe = String(row[2] || '').toLowerCase().trim();
    if (tipe === 'pg') pg++;
    else if (tipe === 'esai') esai++;
  }
  return { pg: pg, esai: esai };
}

/// =========================================================
// 📊 REKAP NILAI PKL — jumlah penguji = jumlah ORANG, bukan peran
// Peran kembar / nama kosong tidak lagi menghilangkan penguji.
// =========================================================
function getRekapNilaiPkl(usernameGuru) {
    return _getRekapNilaiPkl_(usernameGuru, false);
}

function getRekapNilaiPklAdmin() {
    return _getRekapNilaiPkl_('', true);
}

function getRekapNilaiPklKeseluruhan() {
    return _getRekapNilaiPkl_('', true);
}

function _getRekapNilaiPkl_(usernameGuru, includeAll) {
    try {
        const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        const sh = ss.getSheetByName('Nilai_PKL');
        if (!sh || sh.getLastRow() < 2) return { perPenguji: [], rekap: [] };

        const d = sh.getDataRange().getValues();
        const guruAktif = String(usernameGuru || '').trim();
        if (!includeAll && !guruAktif) return { perPenguji: [], rekap: [] };
        const akunGuru = ss.getSheetByName('Akun_Guru');
        const dataAkunGuru = akunGuru ? akunGuru.getDataRange().getValues() : [];
        let namaGuruAktif = guruAktif;
        for (let i = 1; i < dataAkunGuru.length; i++) {
            if (String(dataAkunGuru[i][0] || '').trim() === guruAktif) {
                namaGuruAktif = String(dataAkunGuru[i][2] || guruAktif).trim();
                break;
            }
        }
        const perPenguji = [];
        const siswaMap = {};
        const toMs = function (v) { return v instanceof Date ? v.getTime() : (new Date(v).getTime() || 0); };
        const norm = function (s) { return String(s || '').toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim(); };

        for (let i = 1; i < d.length; i++) {
            const row = {
                timestamp: d[i][0] ? new Date(d[i][0]).toLocaleString('id-ID') : '-',
                ms: toMs(d[i][0]),
                nis: String(d[i][1] || '').trim(),
                nama: String(d[i][2] || '').trim(),
                jurusan: String(d[i][3] || '').trim(),
                kelas: String(d[i][4] || '').trim(),
                tempat: String(d[i][5] || '').trim(),
                waktu: String(d[i][6] || '').trim(),
                tanggal: d[i][7] ? new Date(d[i][7]).toLocaleDateString('id-ID') : '-',
                tanggalISO: d[i][7] ? Utilities.formatDate(new Date(d[i][7]), Session.getScriptTimeZone(), 'yyyy-MM-dd') : '',
                peran: String(d[i][8] || '').trim(),
                penguji: String(d[i][9] || '').trim(),
                usernamePenguji: String(d[i][17] || '').trim(),
                sistematika: Number(d[i][10]) || 0,
                isi: Number(d[i][11]) || 0,
                pemahaman: Number(d[i][12]) || 0,
                presentasi: Number(d[i][13]) || 0,
                tanyaJawab: Number(d[i][14]) || 0,
                total: Number(d[i][15]) || 0,
                predikat: String(d[i][16] || '').trim()
            };
            // Pemisahan hasil PKL: data baru pakai username internal, data lama dicocokkan dengan nama akun.
            if (!includeAll && (row.usernamePenguji ? row.usernamePenguji !== guruAktif : (row.penguji !== namaGuruAktif && row.penguji !== guruAktif))) continue;
            perPenguji.push(row);
            if (!row.nis) continue;

            if (!siswaMap[row.nis]) {
                siswaMap[row.nis] = {
                    nis: row.nis, nama: row.nama, kelas: row.kelas, jurusan: row.jurusan,
                    tempat: row.tempat, waktu: row.waktu, orang: {}
                };
            }
            const s = siswaMap[row.nis];

            // ✅ kunci = ORANG (nama penguji). Nama kosong → tetap dihitung, tidak dibuang.
            const keyOrang = norm(row.penguji) || ('peran:' + norm(row.peran) + ':baris' + i);
            const prev = s.orang[keyOrang];
            if (!prev || row.ms >= prev.ms) {
                s.orang[keyOrang] = {
                    ms: row.ms,
                    nama: row.penguji || (row.peran ? row.peran + ' (tanpa nama)' : 'Penguji (tanpa nama)'),
                    peranAsli: row.peran,
                    sistematika: row.sistematika, isi: row.isi, pemahaman: row.pemahaman,
                    presentasi: row.presentasi, tanyaJawab: row.tanyaJawab,
                    total: row.total, predikat: row.predikat
                };
            }
            if (row.nama) s.nama = row.nama;
            if (row.kelas) s.kelas = row.kelas;
            if (row.jurusan) s.jurusan = row.jurusan;
            if (row.tempat) s.tempat = row.tempat;
            if (row.waktu) s.waktu = row.waktu;
        }

        const rekap = Object.values(siswaMap).map(function (s) {
            const orang = Object.values(s.orang);
            orang.sort(function (a, b) {
                const na = parseInt(String(a.peranAsli).replace(/\D/g, ''), 10) || 99;
                const nb = parseInt(String(b.peranAsli).replace(/\D/g, ''), 10) || 99;
                if (na !== nb) return na - nb;
                return String(a.nama).localeCompare(String(b.nama));
            });

            // ✅ slot tampilan: hormati peran asli; bila kembar, geser ke slot kosong
            const detail = {};
            const dipakai = {};
            orang.forEach(function (o) {
                let slot = o.peranAsli;
                if (!slot || dipakai[slot]) {
                    const m = String(slot).match(/(\d+)/);
                    let k = m ? parseInt(m[1], 10) : 1;
                    while (dipakai['Penguji ' + k]) k++;
                    slot = 'Penguji ' + k;
                }
                dipakai[slot] = true;
                detail[slot] = {
                    nama: o.nama, peranAsli: o.peranAsli,
                    sistematika: o.sistematika, isi: o.isi, pemahaman: o.pemahaman,
                    presentasi: o.presentasi, tanyaJawab: o.tanyaJawab,
                    total: o.total, predikat: o.predikat
                };
            });

            const daftar = Object.values(detail);
            const n = daftar.length || 1;
            const avg = function (key) { return Math.round(daftar.reduce(function (a, b) { return a + (b[key] || 0); }, 0) / n); };
            const totalAvg = avg('total');
            let predikat = 'D';
            if (totalAvg >= 86) predikat = 'A (Sangat Baik)';
            else if (totalAvg >= 76) predikat = 'B (Baik)';
            else if (totalAvg >= 66) predikat = 'C (Cukup)';

            return {
                nis: s.nis, nama: s.nama, kelas: s.kelas, jurusan: s.jurusan,
                tempat: s.tempat, waktu: s.waktu,
                jumlahPenguji: daftar.length,
                sistematika: avg('sistematika'), isi: avg('isi'), pemahaman: avg('pemahaman'),
                presentasi: avg('presentasi'), tanyaJawab: avg('tanyaJawab'),
                total: totalAvg, predikat: predikat,
                detailPenguji: detail
            };
        });

        return { perPenguji: perPenguji, rekap: rekap };
    } catch (e) {
        Logger.log('Error getRekapNilaiPkl: ' + e.message);
        return { perPenguji: [], rekap: [] };
    }
}

// Tebak mapel dari JSON jawaban bila kolom E kosong (dipakai getListKoreksi)
let _ID_MAPEL_CACHE = null;
function idToMapelCache() {
    if (_ID_MAPEL_CACHE) return _ID_MAPEL_CACHE;
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('Soal');
    const d = sh ? sh.getDataRange().getValues() : [];
    _ID_MAPEL_CACHE = {};
    for (let i = 1; i < d.length; i++) {
        const id = String(d[i][0] || '').trim();
        if (id) _ID_MAPEL_CACHE[id] = String(d[i][10] || '').trim();
    }
    return _ID_MAPEL_CACHE;
}
function inferMapelDariJson(detailRaw) {
    try {
        const jm = JSON.parse(detailRaw);
        const vote = {};
        Object.keys(jm).forEach(function (k) {
            if (k.endsWith('_file')) return;
            const b = k.startsWith('soal_') ? k.slice(5) : k;
            const m = idToMapelCache()[b];
            if (m) vote[m] = (vote[m] || 0) + 1;
        });
        return topVote(vote);
    } catch (e) { return ''; }
}

// =========================================================
// 🔗 RE-LINK JAWABAN YATIM AKIBAT GANTI ID SOAL
// Key JSON lama dipetakan ke ID baru per paket (mapel|kelas|jenis)
// berdasarkan urutan + tipe (PG vs esai). WAJIB baca pratinjau
// 🔍 di Log sebelum menerapkan.
// =========================================================
function relinkJawabanYatim_DryRun()   { return relinkJawabanYatim(true);  }
function relinkJawabanYatim_Terapkan() { return relinkJawabanYatim(false); }

function relinkJawabanYatim(dryRun) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shJ = ss.getSheetByName('Jawaban');
    const shS = ss.getSheetByName('Soal');
    const shSw = ss.getSheetByName('Akun_Siswa');
    const shE = ss.getSheetByName('Nilai_Esai');
    if (!shJ || !shS) { Logger.log('❌ Sheet Jawaban/Soal tidak ditemukan'); return; }

    // ---- 1) Soal AKTIF per paket, urut baris sheet ----
    const dS = shS.getDataRange().getValues();
    const idSet = {};
    const triples = {};
    for (let i = 1; i < dS.length; i++) {
        const id = String(dS[i][0] || '').trim();
        const mapel = String(dS[i][10] || '').trim();
        const kelas = String(dS[i][11] || '').trim();
        const jenis = String(dS[i][19] || '').trim();
        const status = String(dS[i][22] || '').trim().toUpperCase();
        if (!id) continue;
        idSet[id] = true;
        if (!mapel || status === 'ARSIP') continue;
        const tk = mapel + '||' + kelas + '||' + jenis;
        (triples[tk] = triples[tk] || []).push({
            id: id,
            tipe: String(dS[i][2] || '').toLowerCase().trim(),
            tanya: String(dS[i][3] || '').trim()
        });
    }
    // ---- 2) Level & jurusan siswa ----
    const siswa = {};
    if (shSw) {
        const dSw = shSw.getDataRange().getValues();
        for (let i = 1; i < dSw.length; i++) {
            const p = String(dSw[i][4] || '').trim().split(/\s+/);
            siswa[String(dSw[i][0] || '').trim()] = { level: p[0] || '', jur: (p[1] || '').toUpperCase() };
        }
    }

    // ---- 2b) Jenis sesi siswa via Penggunaan_Token + Token ----
    const tokenJenis = {};
    const shT = ss.getSheetByName('Token');
    if (shT) {
        const dT = shT.getDataRange().getValues();
        for (let i = 1; i < dT.length; i++) {
            const tk = String(dT[i][0] || '').trim();
            if (tk) tokenJenis[tk] = String(dT[i][8] || '').trim();
        }
    }
    const pakaiBy = {};
    const shP = ss.getSheetByName('Penggunaan_Token');
    if (shP) {
        const dP = shP.getDataRange().getValues();
        for (let i = 1; i < dP.length; i++) {
            const key = String(dP[i][0] || '').trim() + '|' + String(dP[i][4] || '').trim();
            (pakaiBy[key] = pakaiBy[key] || []).push({
                ms: new Date(dP[i][2]).getTime() || 0,
                jenis: tokenJenis[String(dP[i][1] || '').trim()] || ''
            });
        }
        Object.keys(pakaiBy).forEach(k => pakaiBy[k].sort((a, b) => a.ms - b.ms));
    }
    const jenisSesi = function (nis, mapel, ms) {
        const arr = pakaiBy[nis + '|' + mapel];
        if (!arr || !arr.length) return '';
        let pick = arr[0];
        for (let x = 0; x < arr.length; x++) if (arr[x].ms <= ms) pick = arr[x];
        return pick.jenis || '';
    };

    // ---- 3) Scan Jawaban & susun rencana relink ----
    const dJ = shJ.getDataRange().getValues();
    const edits = [];
    const oldToNew = {};
    let sehat = 0, ambigu = 0, takCocok = 0;

    for (let i = 1; i < dJ.length; i++) {
        const raw = String(dJ[i][2] || '').trim();
        if (!raw || raw === '{}') continue;
        let jm; try { jm = JSON.parse(raw); } catch (e) { continue; }
        const allKeys = Object.keys(jm);
        const baseOf = function (k) {
            if (k.endsWith('_file')) return k.slice(0, -5);
            return k.startsWith('soal_') ? k.slice(5) : k;
        };
        const validKeys = allKeys.filter(k => idSet[baseOf(k)]);
        const orphanKeys = allKeys.filter(k => !k.endsWith('_file') && !idSet[baseOf(k)]);
        if (!orphanKeys.length) { sehat++; continue; }

        const mapelCol = String(dJ[i][4] || '').trim();
        const nis = String(dJ[i][1] || '').trim();
        const sw = siswa[nis] || { level: '', jur: '' };
        const orphanPg = orphanKeys.filter(k => /^[A-E]$/i.test(String(jm[k] || '').trim()));
        const orphanEsai = orphanKeys.filter(k => !/^[A-E]$/i.test(String(jm[k] || '').trim()));
        const usedIds = {};
        validKeys.forEach(k => { usedIds[baseOf(k)] = true; });
        const js = mapelCol ? jenisSesi(nis, mapelCol, new Date(dJ[i][0]).getTime() || 0) : '';

        const cari = function (pakaiJenis) {
            const out = [];
            Object.keys(triples).forEach(tk => {
                const parts = tk.split('||');
                if (mapelCol && parts[0] !== mapelCol) return;
                if (pakaiJenis && js && parts[2] !== js) return;
                if (sw.level && parts[1] && parts[1].split(/\s+/)[0] !== sw.level) return;
                const list = triples[tk];
                const freePg = list.filter(s => s.tipe === 'pg' && !usedIds[s.id]);
                const freeEsai = list.filter(s => s.tipe === 'esai' && !usedIds[s.id]);
                if (freePg.length === orphanPg.length && freeEsai.length === orphanEsai.length) {
                    out.push({ pg: freePg, esai: freeEsai, mapel: parts[0] });
                }
            });
            return out;
        };
        let cocok = cari(true);
        if (cocok.length !== 1) cocok = cari(false);
        if (cocok.length !== 1) {
            if (cocok.length > 1) { ambigu++; Logger.log('⚠️ Baris ' + (i + 1) + ': ' + cocok.length + ' paket cocok (ambigu) → dilewati'); }
            else { takCocok++; Logger.log('⚠️ Baris ' + (i + 1) + ': tak ada paket dengan jumlah PG ' + orphanPg.length + ' & esai ' + orphanEsai.length + ' → dilewati'); }
            continue;
        }

        const c = cocok[0];
        const map = {};
        orphanPg.forEach((k, x) => { map[baseOf(k)] = c.pg[x].id; });
        orphanEsai.forEach((k, x) => { map[baseOf(k)] = c.esai[x].id; });

        // 🔍 PRATINJAU: jawaban esai lama vs teks soal baru — CEK INI DI LOG
        orphanEsai.forEach((k, x) => {
            Logger.log('   🔍 baris ' + (i + 1) + ' | jawaban: "' + String(jm[k] || '').slice(0, 50) +
                       '" → soal baru: "' + c.esai[x].tanya.slice(0, 60) + '"');
        });

        const newObj = {};
        allKeys.forEach(k => {
            const b = baseOf(k);
            const nb = map[b] || (idSet[b] ? b : null);
            if (!nb) return;
            if (k.endsWith('_file')) newObj[nb + '_file'] = jm[k];
            else { newObj[nb] = jm[k]; oldToNew[b] = nb; }
        });
        edits.push({ row: i + 1, json: JSON.stringify(newObj), mapel: mapelCol || c.mapel });
    }

    Logger.log('=== RINGKASAN ===');
    Logger.log('✅ Baris sehat (key sudah cocok) : ' + sehat);
    Logger.log('🔧 Baris akan di-relink          : ' + edits.length);
    Logger.log('⚠️ Dilewati ambigu               : ' + ambigu);
    Logger.log('⚠️ Dilewati jumlah tak cocok     : ' + takCocok);
    if (dryRun) {
        Logger.log('🧪 DRY RUN — belum diubah. Baca pasangan 🔍 di atas: jika jawaban NYAMBUNG dengan soal barunya, jalankan relinkJawabanYatim_Terapkan().');
        return;
    }

    edits.forEach(function (e) {
        shJ.getRange(e.row, 3).setValue(e.json);
        if (!String(shJ.getRange(e.row, 5).getValue() || '').trim()) shJ.getRange(e.row, 5).setValue(e.mapel);
    });
    if (shE) {
        const dE = shE.getDataRange().getValues();
        for (let i = 1; i < dE.length; i++) {
            const b = String(dE[i][1] || '').trim();
            if (oldToNew[b]) shE.getRange(i + 1, 2).setValue(oldToNew[b]);
        }
    }
    SpreadsheetApp.flush();
    Logger.log('✅ SELESAI — ' + edits.length + ' baris Jawaban di-relink + Nilai_Esai disesuaikan. Refresh Dashboard Guru (Ctrl+F5).');
}

// =========================================================
// ⏪ ARAH B: KEMBALIKAN ID SOAL KE ID LAMA
// ID lama dipulihkan dari key JSON yatim di sheet Jawaban.
// Paket yang sudah punya data ber-ID baru OTOMATIS dilewati.
// Data Jawaban & Nilai_Esai TIDAK disentuh sama sekali.
// =========================================================
function balikIdSoalKeLama_DryRun()   { return balikIdSoalKeLama(true);  }
function balikIdSoalKeLama_Terapkan() { return balikIdSoalKeLama(false); }

function balikIdSoalKeLama(dryRun) {
    const ss  = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shJ = ss.getSheetByName('Jawaban');
    const shS = ss.getSheetByName('Soal');
    const shE = ss.getSheetByName('Nilai_Esai');
    if (!shJ || !shS) { Logger.log('❌ Sheet Jawaban/Soal tidak ditemukan'); return; }

    // 1) Soal saat ini: id -> baris, dan paket (mapel|kelas|jenis) urut baris
    const dS = shS.getDataRange().getValues();
    const rowOfId = {};
    const triples = {};
    for (let i = 1; i < dS.length; i++) {
        const id    = String(dS[i][0]  || '').trim();
        const mapel = String(dS[i][10] || '').trim();
        const kelas = String(dS[i][11] || '').trim();
        const jenis = String(dS[i][19] || '').trim();
        const st    = String(dS[i][22] || '').trim().toUpperCase();
        if (!id) continue;
        rowOfId[id] = i + 1;
        if (!mapel || st === 'ARSIP') continue;
        const tk = mapel + '||' + kelas + '||' + jenis;
        (triples[tk] = triples[tk] || []).push({
            id: id,
            tipe: String(dS[i][2] || '').toLowerCase().trim(),
            tanya: String(dS[i][3] || '').trim()
        });
    }

    // 2) ID baru yang SUDAH dipakai Jawaban/Nilai_Esai → haram disentuh
    const dipakai = {};
    const dJ = shJ.getDataRange().getValues();
    for (let i = 1; i < dJ.length; i++) {
        const raw = String(dJ[i][2] || '').trim();
        if (!raw || raw === '{}') continue;
        let jm; try { jm = JSON.parse(raw); } catch (e) { continue; }
        Object.keys(jm).forEach(function (k) {
            const b = k.endsWith('_file') ? k.slice(0, -5) : (k.startsWith('soal_') ? k.slice(5) : k);
            if (rowOfId[b] && !dipakai[b]) dipakai[b] = 'Jawaban baris ' + (i + 1);
        });
    }
    if (shE) {
        const dE = shE.getDataRange().getValues();
        for (let i = 1; i < dE.length; i++) {
            const b = String(dE[i][1] || '').trim();
            if (rowOfId[b] && !dipakai[b]) dipakai[b] = 'Nilai_Esai baris ' + (i + 1);
        }
    }

    // 3) Pasangkan ID lama (yatim) ↔ ID baru per paket, berdasar urutan & tipe
    const pairOf = {};
    const conflict = {};
    const paketSkip = {};
    for (let i = 1; i < dJ.length; i++) {
        const raw = String(dJ[i][2] || '').trim();
        if (!raw || raw === '{}') continue;
        let jm; try { jm = JSON.parse(raw); } catch (e) { continue; }
        const oPg = [], oEs = [];
        Object.keys(jm).forEach(function (k) {
            if (k.endsWith('_file')) return;
            const b = k.startsWith('soal_') ? k.slice(5) : k;
            if (rowOfId[b]) return;
            if (/^[A-E]$/i.test(String(jm[k] || '').trim())) oPg.push({ k: b, v: jm[k] });
            else oEs.push({ k: b, v: jm[k] });
        });
        if (!oPg.length && !oEs.length) continue;
        const mapelCol = String(dJ[i][4] || '').trim();

        Object.keys(triples).forEach(function (tk) {
            if (paketSkip[tk]) return;
            if (mapelCol && tk.split('||')[0] !== mapelCol) return;
            const list = triples[tk];
            if (list.some(function (s) { return dipakai[s.id]; })) { paketSkip[tk] = true; return; }
            const pg = list.filter(function (s) { return s.tipe === 'pg'; });
            const es = list.filter(function (s) { return s.tipe === 'esai'; });
            if (pg.length !== oPg.length || es.length !== oEs.length) return;
            pg.forEach(function (s, x) {
                if (pairOf[s.id] && pairOf[s.id] !== oPg[x].k) conflict[s.id] = true;
                else pairOf[s.id] = oPg[x].k;
            });
            es.forEach(function (s, x) {
                if (pairOf[s.id] && pairOf[s.id] !== oEs[x].k) conflict[s.id] = true;
                else pairOf[s.id] = oEs[x].k;
                Logger.log('   🔍 ID baru ' + s.id + ' ← ID lama ' + oEs[x].k +
                           ' | soal: "' + s.tanya.slice(0, 50) + '"' +
                           ' | jawaban lama: "' + String(oEs[x].v || '').slice(0, 40) + '"');
            });
        });
    }

    const ids = Object.keys(pairOf).filter(function (id) { return !conflict[id]; });
    Logger.log('=== RENCANA ARAH B ===');
    Logger.log('✅ Pasangan ID akan dikembalikan : ' + ids.length);
    Logger.log('⛔ Paket dilewati (sudah ada data ber-ID baru): ' + (Object.keys(paketSkip).join(' | ') || '-'));
    Logger.log('⚠️ Pasangan konflik (dibuang): ' + Object.keys(conflict).length);
    if (dryRun) { Logger.log('🧪 DRY RUN — belum ada yang diubah.'); return; }

    ids.forEach(function (idBaru) {
        const r = rowOfId[idBaru];
        if (r) shS.getRange(r, 1).setValue(pairOf[idBaru]);
    });
    SpreadsheetApp.flush();
    Logger.log('✅ SELESAI — ' + ids.length + ' ID soal dipulihkan ke ID lama. Jawaban & Nilai_Esai tidak disentuh.');
}

// =========================================================
// 🩺 CEK: lihat baris Nilai_Esai milik satu siswa
// Contoh: cekNilaiEsaiSiswa('1025.1.3350')
// =========================================================
function cekNilaiEsaiSiswa(nis) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shE = ss.getSheetByName('Nilai_Esai');
    if (!shE) { Logger.log('Sheet Nilai_Esai tidak ada'); return; }
    const d = shE.getDataRange().getValues();
    let n = 0;
    for (let i = 1; i < d.length; i++) {
        if (String(d[i][0] || '').trim() === String(nis).trim()) {
            n++;
            Logger.log('   baris ' + (i + 1) + ' | soal ' + d[i][1] + ' | nilai ' + d[i][2] +
                       ' | mapel "' + d[i][3] + '" | jenis "' + (d[i][5] || '') + '"');
        }
    }
    if (!n) Logger.log('   ❌ TIDAK ADA BARIS → nilai memang belum pernah tersimpan ke server');
}

// =========================================================
// 🔧 PERBAIKI: isi kolom Mapel (D) yang kosong di Nilai_Esai
// dengan mapel asli milik ID soal tersebut dari sheet Soal.
// =========================================================
function perbaikiMapelNilaiEsai_DryRun()   { return perbaikiMapelNilaiEsai(true);  }
function perbaikiMapelNilaiEsai_Terapkan() { return perbaikiMapelNilaiEsai(false); }

function perbaikiMapelNilaiEsai(dryRun) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shE = ss.getSheetByName('Nilai_Esai');
    const shS = ss.getSheetByName('Soal');
    if (!shE || !shS) { Logger.log('❌ Sheet tidak ditemukan'); return; }

    const dS = shS.getDataRange().getValues();
    const idToMapel = {};
    for (let i = 1; i < dS.length; i++) {
        const id = String(dS[i][0] || '').trim();
        if (id) idToMapel[id] = String(dS[i][10] || '').trim();
    }

    const dE = shE.getDataRange().getValues();
    let sudah = 0, isi = 0, gagal = 0;
    const sampel = [];
    for (let i = 1; i < dE.length; i++) {
        const nis = String(dE[i][0] || '').trim();
        const idSoal = String(dE[i][1] || '').trim();
        const mapelNow = String(dE[i][3] || '').trim();
        if (mapelNow) { sudah++; continue; }
        const m = idToMapel[idSoal];
        if (!m) {
            gagal++;
            if (sampel.length < 10) sampel.push('⚠️ baris ' + (i + 1) + ' NIS ' + nis + ' → ID soal ' + idSoal + ' tidak ada di sheet Soal');
            continue;
        }
        isi++;
        if (sampel.length < 10) sampel.push('✅ baris ' + (i + 1) + ' NIS ' + nis + ' → diisi "' + m + '"');
        if (!dryRun) shE.getRange(i + 1, 4).setValue(m);
    }

    Logger.log('=== RINGKASAN Nilai_Esai ===');
    Logger.log('Mapel sudah terisi : ' + sudah);
    Logger.log('Mapel akan diisi   : ' + isi);
    Logger.log('ID soal tak ketemu : ' + gagal);
    sampel.forEach(function (s) { Logger.log('   ' + s); });
    if (dryRun) { Logger.log('🧪 DRY RUN — belum ada yang diubah.'); return; }
    SpreadsheetApp.flush();
    Logger.log('✅ SELESAI — buka tab Nilai Akhir → Refresh, NILAI ESAI langsung muncul.');
}

function diagRekapEsai(nis) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const target = String(nis).trim();

    Logger.log('========== DIAGNOSA ' + target + ' ==========');
    Logger.log('--- 1) Baris Nilai_Esai milik siswa ini ---');
    const shE = ss.getSheetByName('Nilai_Esai');
    let n = 0;
    if (shE) {
        const dE = shE.getDataRange().getValues();
        for (let i = 1; i < dE.length; i++) {
            if (String(dE[i][0] || '').trim() !== target) continue;
            n++;
            Logger.log('   soal=' + dE[i][1] + ' | nilai=' + dE[i][2] +
                       ' | mapel(D)="' + dE[i][3] + '"' +
                       ' | jenis(F)="' + (dE[i][5] || '') + '"');
        }
        if (!n) Logger.log('   (TIDAK ADA BARIS → nilai belum pernah tersimpan)');
    }

    Logger.log('--- 2) Baris Jawaban milik siswa ini ---');
    const shJ = ss.getSheetByName('Jawaban');
    if (shJ) {
        const dJ = shJ.getDataRange().getValues();
        for (let i = 1; i < dJ.length; i++) {
            if (String(dJ[i][1] || '').trim() !== target) continue;
            Logger.log('   baris ' + (i + 1) + ' | ' + dJ[i][0] +
                       ' | mapel(E)="' + dJ[i][4] + '"' +
                       ' | PG=' + dJ[i][3] + ' | status="' + dJ[i][8] + '"');
        }
    }

    Logger.log('--- 3) Baris rekap yang diterima dashboard ---');
    try {
        const rek = getRekapNilai('');
        let ketemu = 0;
        (rek || []).forEach(function (r) {
            if (String(r.nis).trim() !== target) return;
            ketemu++;
            Logger.log('   mapel="' + r.mapel + '" | PG=' + r.nilaiPG +
                       ' | ESAI=' + r.nilaiEsai + ' | AKHIR=' + r.nilaiAkhir);
        });
        if (!ketemu) Logger.log('   (siswa tidak muncul di rekap sama sekali)');
    } catch (e) { Logger.log('   error getRekapNilai: ' + e.message); }
}

function migrasiNilaiEsaiLama() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const shE = ss.getSheetByName('Nilai_Esai');
  const shS = ss.getSheetByName('Soal');
  if (!shE || !shS || shE.getLastRow() < 2) { Logger.log('Tidak ada data'); return; }

  shE.getRange(1, 6, 1, 2).setValues([['Tahun_Ajaran', 'Status_Arsip']]);

  const idMapel = {}, idTA = {}, idSt = {};
  const ds = shS.getDataRange().getValues();
  for (let i = 1; i < ds.length; i++) {
    const id = String(ds[i][0] || '').trim();
    if (!id) continue;
    idMapel[id] = String(ds[i][10] || '').trim();
    idTA[id]    = String(ds[i][21] || '').trim();
    idSt[id]    = String(ds[i][22] || '').trim().toUpperCase();
  }

  const taAktif = getTahunAjaranAktif();
  const d = shE.getDataRange().getValues();
  const out = [];
  let diisi = 0;
  for (let i = 1; i < d.length; i++) {
    const sid = String(d[i][1] || '').trim();
    const mp = String(d[i][3] || '').trim() || idMapel[sid] || '';
    const ta = String(d[i][5] || '').trim() || idTA[sid] || taAktif;
    const st = String(d[i][6] || '').trim() || (idSt[sid] === 'ARSIP' ? 'ARSIP' : 'AKTIF');
    if (!String(d[i][3] || '').trim() || !String(d[i][5] || '').trim() || !String(d[i][6] || '').trim()) diisi++;
    out.push([mp, d[i][4] || '', ta, st]);   // kolom D, E, F, G
  }
  shE.getRange(2, 4, out.length, 4).setValues(out);
  SpreadsheetApp.flush();
  Logger.log('Selesai. Baris dilengkapi: ' + diisi + ' dari ' + out.length);
}

// =========================================================
// 🏫 IDENTITAS SEKOLAH, KOP SURAT, KEPALA SEKOLAH & PENGUJI
// =========================================================
function _shSettings() {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sh = ss.getSheetByName('Settings');
    if (!sh) { sh = ss.insertSheet('Settings'); sh.appendRow(['Key', 'Value']); }
    return sh;
}

function simpanIdentitasSekolah(o) {
    try {
        o = o || {};
        const sh = _shSettings();
        const d = sh.getDataRange().getValues();
        const idx = {};
        for (let i = 0; i < d.length; i++) {
            const k = String(d[i][0] || '').trim();
            if (k) idx[k] = i + 1;
        }
        const put = function (k, v) {
            const s = String(v == null ? '' : v);
            if (s.length > 49000) throw new Error('Data ' + k + ' terlalu besar. Gunakan gambar yang lebih kecil.');
            if (idx[k]) sh.getRange(idx[k], 2).setValue(s);
            else { sh.appendRow([k, s]); idx[k] = sh.getLastRow(); }
        };
        const appName = String(o.app_name || '').trim();
        const schoolName = String(o.sekolah || '').trim();
        if (!appName) throw new Error('Nama web wajib diisi.');
        if (!schoolName) throw new Error('Nama sekolah wajib diisi.');
        put('app_name', appName);
        put('school_name', schoolName);
        // Nama sekolah lama tetap disinkronkan agar halaman lama tetap kompatibel.
        put('sekolah', schoolName);
        ['contact_phone', 'contact_whatsapp', 'contact_email', 'contact_address'].forEach(function (k) {
            if (o[k] !== undefined) {
                const value = String(o[k] || '').trim();
                if (k === 'contact_email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new Error('Format email kontak tidak valid.');
                if (value.length > 1000) throw new Error('Informasi kontak terlalu panjang.');
                put(k, value);
            }
        });
        ['school_logo', 'pkl_kop'].forEach(function (k) {
            if (o[k] !== undefined) {
                const value = String(o[k] || '');
                const allowedFormat = k === 'school_logo'
                    ? /^data:image\/(?:jpeg|png|webp);base64,/i
                    : /^data:image\/(?:jpeg|png);base64,/i;
                if (value && !allowedFormat.test(value)) {
                    throw new Error(k === 'school_logo'
                        ? 'Logo website harus JPG, PNG, atau WEBP.'
                        : 'Kop surat PKL harus JPG atau PNG.');
                }
                put(k, value);
            }
        });
        put('identitas_updated', new Date().toISOString());
        SpreadsheetApp.flush();
        return { status: 'success', message: 'Pengaturan website dan kop surat PKL berhasil disimpan.' };
    } catch (e) {
        return { status: 'error', message: e.message };
    }
}

function getPublicIdentitasSekolah() {
  const identitas = getIdentitasSekolah() || {};
  return {
    app_name: String(identitas.app_name || 'Ujian Online SMK Turiday'),
    school_name: String(identitas.school_name || identitas.sekolah || 'SMK Turiday'),
    school_logo: String(identitas.school_logo || ''),
    contact_phone: String(identitas.contact_phone || ''),
    contact_whatsapp: String(identitas.contact_whatsapp || ''),
    contact_email: String(identitas.contact_email || ''),
    contact_address: String(identitas.contact_address || '')
  };
}

function getIdentitasSekolah() {
    const sh = _shSettings();
    const d = sh.getDataRange().getValues();
    const m = {};
    for (let i = 1; i < d.length; i++) {
        const k = String(d[i][0] || '').trim();
        if (k) m[k] = String(d[i][1] == null ? '' : d[i][1]);
    }
    let ids = [];
    try { ids = JSON.parse(m.penguji_ids || '[]') || []; } catch (e) { ids = []; }
    return {
        app_name: m.app_name || 'Ujian Online SMK Turiday',
        sekolah: m.sekolah || m.school_name || '',
        school_name: m.school_name || m.sekolah || '',
        school_logo: m.school_logo || '',
        pkl_kop: m.pkl_kop || '',
        contact_phone: m.contact_phone || '',
        contact_whatsapp: m.contact_whatsapp || '',
        contact_email: m.contact_email || '',
        contact_address: m.contact_address || '',
        // Data lama tetap dikembalikan untuk tanda tangan/penguji pada dokumen PKL.
        yayasan: m.yayasan || '', akreditasi: m.akreditasi || '', npsn: m.npsn || '', nss: m.nss || '', nds: m.nds || '',
        rumpun_teknik: m.rumpun_teknik || '', rumpun_info: m.rumpun_info || '',
        izin: m.izin || '', email: m.email || '', alamat: m.alamat || '', telp: m.telp || '', kota: m.kota || '', kodepos: m.kodepos || '',
        kepsek_nama: m.kepsek_nama || '', kepsek_label: m.kepsek_label || 'NUPTK', kepsek_nomor: m.kepsek_nomor || '',
        logo_yayasan: m.logo_yayasan || '', logo_sekolah: m.logo_sekolah || '',
        ttd_kepsek: m.ttd_kepsek || '', stempel: m.stempel || '',
        kop_logo_size: m.kop_logo_size || '78', kop_show_yayasan: m.kop_show_yayasan || '1',
        kop_show_akred: m.kop_show_akred || '1', kop_rule: m.kop_rule || 'tebal-ganda', kop_font: m.kop_font || 'serif',
        kop_use_ttd: m.kop_use_ttd || '1', kop_use_stempel: m.kop_use_stempel || '1',
        penguji_ids: ids, updated: m.identitas_updated || ''
    };
}

// Contoh: auditPengujiPkl('1024.1.3298')
function auditPengujiPkl(nis) {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('Nilai_PKL');
    if (!sh) { Logger.log('Sheet Nilai_PKL tidak ditemukan'); return; }
    const d = sh.getDataRange().getValues();
    const target = String(nis || '').trim();
    const orang = {};
    let n = 0;
    Logger.log('=== Baris Nilai_PKL untuk ' + (target || 'SEMUA SISWA') + ' ===');
    for (let i = 1; i < d.length; i++) {
        const rnis = String(d[i][1] || '').trim();
        if (target && rnis !== target) continue;
        n++;
        const peran = String(d[i][8] || '').trim();
        const nama = String(d[i][9] || '').trim();
        const k = nama || '(NAMA KOSONG)';
        orang[k] = (orang[k] || 0) + 1;
    }
    Logger.log('Total baris: ' + n + ' | Jumlah penguji berbeda: ' + Object.keys(orang).length);
    Object.keys(orang).forEach(function (k) { Logger.log('   "' + k + '" → ' + orang[k] + ' baris'); });
}

// =========================================================
// 🎟️ AKSES SEMENTARA (SISWA BELUM BAYAR) — GERBANG PER SISWA
// Default: tidak terdaftar / LUNAS = bebas. Token tetap sama.
// =========================================================
function _shAkses() {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sh = ss.getSheetByName('Akses_Sementara');
    if (!sh) { sh = ss.insertSheet('Akses_Sementara'); sh.appendRow(['NIS', 'Status', 'Berlaku_Sampai', 'Terakhir_Approve', 'Admin', 'Catatan']); }
    return sh;
}
function _shLogAkses() {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let sh = ss.getSheetByName('Log_Approve_Akses');
    if (!sh) { sh = ss.insertSheet('Log_Approve_Akses'); sh.appendRow(['Waktu', 'Admin', 'NIS', 'Aksi', 'Berlaku_Sampai', 'Catatan']); }
    return sh;
}
function _tglStr(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function _parseTgl(s) {
    const p = String(s || '').trim().split('-');
    if (p.length !== 3) return null;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
}
function _aksesRow(nis) {
    const d = _shAkses().getDataRange().getValues();
    for (let i = 1; i < d.length; i++) {
        if (String(d[i][0] || '').trim() === String(nis).trim()) {
            return { row: i + 1, status: String(d[i][1] || '').trim().toUpperCase(), berlaku: String(d[i][2] || '').trim(), catatan: String(d[i][5] || '').trim() };
        }
    }
    return null;
}
function cekAksesSiswaInternal(nis) {
    const r = _aksesRow(nis);
    if (!r || r.status !== 'SEMENTARA') return { blokir: false, status: 'LUNAS', berlaku: '', sisaHari: null, pesan: '' };
    const batas = _parseTgl(r.berlaku);
    const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
    if (!batas) return { blokir: true, status: 'SEMENTARA', berlaku: r.berlaku, sisaHari: 0, pesan: '⛔ Masa akses sementara belum diatur. Hubungi admin.' };
    batas.setHours(0, 0, 0, 0);
    const sisa = Math.round((batas - hariIni) / 86400000);
    if (sisa < 0) return { blokir: true, status: 'SEMENTARA', berlaku: r.berlaku, sisaHari: 0, pesan: '⛔ Masa akses sementara berakhir pada ' + r.berlaku + '. Hubungi admin untuk perpanjangan sebelum masuk ujian.' };
    return { blokir: false, status: 'SEMENTARA', berlaku: r.berlaku, sisaHari: sisa, pesan: '' };
}
function getAksesSiswa(nis) {
    try { return cekAksesSiswaInternal(nis); }
    catch (e) { return { blokir: false, status: 'LUNAS', berlaku: '', sisaHari: null, pesan: '' }; }
}
function getListAksesSementara() {
    try {
        const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        const d = _shAkses().getDataRange().getValues();
        const info = {};
        const shSw = ss.getSheetByName('Akun_Siswa');
        if (shSw) {
            const ds = shSw.getDataRange().getValues();
            for (let i = 1; i < ds.length; i++) info[String(ds[i][0] || '').trim()] = { nama: String(ds[i][1] || '').trim(), kelas: String(ds[i][4] || '').trim() };
        }
        const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
        const out = [];
        for (let i = 1; i < d.length; i++) {
            const nis = String(d[i][0] || '').trim();
            if (!nis) continue;
            const st = String(d[i][1] || '').trim().toUpperCase() || 'SEMENTARA';
            const berlaku = String(d[i][2] || '').trim();
            const batas = _parseTgl(berlaku);
            let sisa = null, expired = false;
            if (st === 'SEMENTARA' && batas) { batas.setHours(0, 0, 0, 0); sisa = Math.round((batas - hariIni) / 86400000); expired = sisa < 0; }
            out.push({
                nis: nis, nama: (info[nis] || {}).nama || '-', kelas: (info[nis] || {}).kelas || '-',
                status: st, berlaku: berlaku, sisaHari: sisa, expired: expired,
                terakhir: d[i][3] ? new Date(d[i][3]).toLocaleString('id-ID') : '-',
                admin: String(d[i][4] || '').trim(), catatan: String(d[i][5] || '').trim()
            });
        }
        out.sort(function (a, b) { return (a.expired === b.expired) ? String(a.nama).localeCompare(String(b.nama)) : (a.expired ? -1 : 1); });
        return out;
    } catch (e) { Logger.log('getListAksesSementara: ' + e.message); return []; }
}
function aturAksesSiswa(o) {
    try {
        o = o || {};
        const nisList = (o.nisList || []).map(function (x) { return String(x).trim(); }).filter(Boolean);
        if (!nisList.length) return { status: 'error', message: 'Tidak ada NIS.' };
        const mode = String(o.mode || 'SEMENTARA').toUpperCase();
        const admin = String(o.admin || 'admin').trim();
        const catatan = String(o.catatan || '').trim();
        const sh = _shAkses(), log = _shLogAkses();
        const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
        const now = new Date();
        let berubah = 0;
        nisList.forEach(function (nis) {
            const r = _aksesRow(nis);
            let status, berlaku;
            if (mode === 'LUNAS') { status = 'LUNAS'; berlaku = ''; }
            else if (mode === 'PERPANJANG') {
                status = 'SEMENTARA';
                if (o.tanggal) { const t = _parseTgl(o.tanggal); if (!t) return; berlaku = _tglStr(t); }
                else {
                    let base = new Date(hariIni.getTime());
                    if (r && r.berlaku) { const b = _parseTgl(r.berlaku); if (b && b > base) base = b; }
                    const add = Math.max(1, parseInt(o.hari, 10) || 1);
                    berlaku = _tglStr(new Date(base.getTime() + add * 86400000));
                }
            } else {
                status = 'SEMENTARA';
                if (o.tanggal) { const t = _parseTgl(o.tanggal); if (!t) return; berlaku = _tglStr(t); }
                else berlaku = _tglStr(hariIni);
            }
            if (r) {
                sh.getRange(r.row, 2).setValue(status); sh.getRange(r.row, 3).setValue(berlaku);
                sh.getRange(r.row, 4).setValue(now); sh.getRange(r.row, 5).setValue(admin); sh.getRange(r.row, 6).setValue(catatan);
            } else sh.appendRow([nis, status, berlaku, now, admin, catatan]);
            log.appendRow([now, admin, nis, mode, berlaku, catatan]);
            berubah++;
        });
        SpreadsheetApp.flush();
        return { status: 'success', message: berubah + ' siswa diperbarui (' + mode + ').' };
    } catch (e) { return { status: 'error', message: e.message }; }
}


// =========================================================
// 🔐 PASSWORD HASHING & VERCEL API BRIDGE
// Password lama di-upgrade ke HMAC-SHA256 bersalt + pepper ketika login berhasil.
// =========================================================
function _getCbtPasswordPepper_() {
  const props = PropertiesService.getScriptProperties();
  let pepper = props.getProperty('CBT_PASSWORD_PEPPER');
  if (!pepper) {
    pepper = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('CBT_PASSWORD_PEPPER', pepper);
  }
  return pepper;
}

function _hashCbtPassword_(password, salt) {
  const saltValue = String(salt || (Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '')));
  const signature = Utilities.computeHmacSha256Signature(
    saltValue + ':' + String(password == null ? '' : password),
    _getCbtPasswordPepper_(),
    Utilities.Charset.UTF_8
  );
  const hex = signature.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
  return 'hmac256$' + saltValue + '$' + hex;
}

function _constantTimeCbtEquals_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function _verifyCbtPassword_(inputPassword, storedPassword) {
  const stored = String(storedPassword == null ? '' : storedPassword);
  const input = String(inputPassword == null ? '' : inputPassword);
  if (stored.indexOf('hmac256$') === 0) {
    const parts = stored.split('$');
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    const calculated = _hashCbtPassword_(input, parts[1]);
    return _constantTimeCbtEquals_(calculated, stored);
  }
  // Format SHA-256 lama dan plaintext tetap diterima satu kali, lalu di-upgrade saat login.
  if (stored.indexOf('sha256$') === 0) return _constantTimeCbtEquals_(_legacyHashCbtPassword_(input), stored);
  return _constantTimeCbtEquals_(input, stored);
}

function _legacyHashCbtPassword_(password) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password == null ? '' : password), Utilities.Charset.UTF_8);
  const hex = bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
  return 'sha256$' + hex;
}

function _storeCbtPassword_(sheet, rowNumber, columnNumber, password) {
  if (password !== null && password !== undefined && String(password) !== '') {
    sheet.getRange(rowNumber, columnNumber).setValue(_hashCbtPassword_(password));
  }
}

function generateVercelApiSecret() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('VERCEL_API_SECRET');
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('VERCEL_API_SECRET', secret);
  }
  // Jangan menulis secret ke log. Salin dari Script Properties secara manual.
  Logger.log('VERCEL_API_SECRET siap. Buka Project Settings → Script Properties untuk menyalinnya.');
  return 'VERCEL_API_SECRET tersimpan di Script Properties.';
}

function _jsonApiResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

// Otorisasi server-ke-server untuk mengirim sinyal realtime perubahan status ujian.
// Hanya admin dan pengawas yang masuk allowlist doPost untuk fungsi ini.
function authorizeExamRealtimeAdmin() {
  return { status: 'success' };
}

function _vercelRpcAllowlist_() {
  return {
    admin: [
      'authorizeExamRealtimeAdmin','aktifkanUlangArsip','arsipkanPeriode','auditPemisahanArsipJenisUjian','aturAksesSiswa','bersihkanUjianSalahKelas',
      'bukaKunciServer','bukaKunciSemuaSiswaAdmin','enableTokenUlang','getAkunData','getAkunSiswa','getArsipAdminPage',
      'getDaftarTahunAjaran','getArsipSoal','getArsipKoreksi','getRekapArsipNilai','getRekapNilaiPklAdmin',
      'getDaftarToken','getKodeMasukBergilir','getDataMonitoring','getIdentitasSekolah','getListAksesSementara',
      'getMapelList','getMasterMapel','getOverviewRealtime','getRiwayatPenggunaanToken',
      'getRiwayatSiswa','getSiswaNonAktif','getStatusPengawasRealtime','getStatusUploadPerGuru',
      'hapusAkun','hapusToken','hapusTokenMaster','hapusTokenRiwayat','lockSiswa',
      'resetTokenSiswa','setStatusSiswa','setTahunAjaranAktif','simpanAkunBaru',
      'simpanAkunBaruSiswa','simpanIdentitasSekolah','simpanPengaturan','simpanToken',
      'toggleStatusToken','updateAkun','updateAkunSiswa','updateToken',
      'getDataMonitoringPengawas','getJadwalPengawas','getRuangPengawasHariIni','kickSesiUjian','buatBackupDataManual','aktifkanBackupOtomatis','getStatusBackupOtomatis','nonaktifkanBackupOtomatis','getDaftarBackupData','pulihkanBackupData','buatNotifikasiAdmin','getNotifikasiAdmin','getInsidenAdmin','tandaiInsidenDitangani','getNotifikasiSaya','tandaiNotifikasiDibaca','getStatusKesehatanServer','aktifkanNotifikasiJadwal','getStatusNotifikasiJadwal',
      'getDataSusulanRemedial',
      'simpanSusulanRemedial',
      'updateSusulanRemedial'
    ],
    guru: [
      'checkIsPengujiPkl','getAnalisisButirSoal','getArsipKoreksi','getArsipSoal',
      'getDaftarTahunAjaran','getDiaksesGuru','getIdentitasSekolah','getListKoreksi',
      'getMapelAksesGuru','getMasterMapel','getRekapArsipNilai','getRekapNilai',
      'getRekapNilaiPkl','getRekapNilaiPklKeseluruhan','getRiwayatAnalisis','getSiswaKelas12','getSoalById',
      'getBankSoal','hapusRiwayatAnalisis','hapusSoalBulk','hapusSoalById',
      'simpanRiwayatAnalisis','simpanSoalDariExcel','simpanSoalDenganGambarBase64',
      'submitNilaiPkl','updateNilaiPkl','hapusNilaiPkl','updateAkun','updateNilaiEsai','updateSoalDenganGambar','getNotifikasiSaya','tandaiNotifikasiDibaca',
      'getDataSusulanRemedial','getSiswaRemedialGuru','simpanSusulanRemedial',
      'updateSusulanRemedial'
    ],
    pengawas: [
      'authorizeExamRealtimeAdmin','getIdentitasSekolah','bukaKunciServer','getDataMonitoringPengawas','getJadwalPengawas','getRiwayatSiswa',
      'getRuangPengawasHariIni','getKodeMasukBergilir','kickSesiUjian','lockSiswa','logPengawasActivity','setPengawasOffline','getNotifikasiSaya','tandaiNotifikasiDibaca'
    ],
    siswa: [
      'getIdentitasSekolah','cekToken','cekKodeMasuk','getJadwalUjianSiswa','checkSiswaLocked','getAksesSiswa','getUjianSekaligus','getDraftJawabanUjian','saveDraftJawabanUjian','lockSiswa','getNotifikasiSaya','tandaiNotifikasiDibaca',
      'submitUjian','updateStudentActivity','uploadJawabanGambar'
    ]
  };
}


function _vercelSessionKey_(token) { return 'vercel_session_' + String(token || ''); }


function _cbtClassMatches_(actualClass, allowedClass) {
  const actual = String(actualClass || '').trim().toUpperCase();
  const allowed = String(allowedClass || '').trim().toUpperCase();
  if (!actual || !allowed) return !allowed;
  return actual === allowed || actual.startsWith(allowed + ' ') || actual.startsWith(allowed + '-') || actual.startsWith(allowed + '/');
}

function _cbtGuruPunyaAksesArsip_(rules, mapel, kelas, jurusan) {
  const normalize = value => String(value == null ? '' : value)
    .replace(/\u00a0/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
  const tokens = value => normalize(value).split(/[;,]/).map(v => v.trim()).filter(Boolean);
  const mapelKey = normalize(mapel);
  const kelasKey = normalize(kelas);
  const jurusanKeys = tokens(jurusan);
  if (!mapelKey) return false;

  return (Array.isArray(rules) ? rules : []).some(rule => {
    if (normalize(rule.mapel) !== mapelKey) return false;

    const ruleKelas = normalize(rule.kelas);
    if (ruleKelas && !['SEMUA', 'ALL', '*'].includes(ruleKelas) &&
        (!kelasKey || !_cbtClassMatches_(kelas, rule.kelas))) return false;

    const allowedJurusan = tokens(rule.jurusan);
    if (!allowedJurusan.length || allowedJurusan.some(v => ['SEMUA', 'ALL', '*'].includes(v))) return true;
    if (jurusanKeys.some(v => ['SEMUA', 'ALL', '*'].includes(v))) return true;

    return allowedJurusan.some(jurusanAllowed =>
      jurusanKeys.includes(jurusanAllowed) ||
      kelasKey.includes(jurusanAllowed)
    );
  });
}

function _getCbtDisplayName_(username, sheetName) {
  const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(sheetName);
  if (!sheet) return String(username || '');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim() === String(username || '').trim()) {
      return String(data[i][2] || username || '').trim();
    }
  }
  return String(username || '');
}

function _pengawasCanAccessSiswa_(usernamePengawas, nis) {
  const startedAt = Date.now();
  try {
    const userKey = String(usernamePengawas || '').trim().toLowerCase();
    const studentKey = String(nis || '').replace(/[.\\s-]/g, '');
    if (!userKey || userKey === 'undefined' || !studentKey) return false;

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const assignmentSheet = ss.getSheetByName('Jadwal_Pengawas');
    if (!assignmentSheet) return false;
    const assignments = assignmentSheet.getDataRange().getValues();
    if (assignments.length < 2) return false;

    // Baca jadwal tugas sekali dan bentuk himpunan ruang milik Pengawas hari ini.
    const headers = assignments[0].map(_normalisasiHeaderJadwal_);
    const colUsername = headers.findIndex(h => ['username', 'user', 'pengawas', 'namapengawas', 'akunpengawas'].includes(h));
    const colRuang = headers.findIndex(h => ['ruang', 'ruangan', 'namaruang'].includes(h));
    const colTanggal = headers.findIndex(h => ['tanggal', 'tgl', 'tanggaltugas', 'tanggalujian'].includes(h));
    if (colUsername < 0 || colRuang < 0 || colTanggal < 0) return false;

    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    const allowedRooms = new Set();
    for (let i = 1; i < assignments.length; i++) {
      const row = assignments[i];
      if (String(row[colUsername] || '').trim().toLowerCase() !== userKey) continue;
      if (_tanggalJadwalString_(row[colTanggal]) !== todayStr) continue;
      const room = _normalisasiNamaRuang_(row[colRuang]);
      if (room && room.toUpperCase() !== 'REMOTE') allowedRooms.add(room);
    }
    if (!allowedRooms.size) return false;

    // Ambil kolom NIS saja dari jadwal siswa, bukan seluruh tabel.
    const studentSchedule = ss.getSheetByName('Jadwal_Ujian') || ss.getSheetByName('Sheet1');
    if (!studentSchedule) return false;
    const lastRow = studentSchedule.getLastRow();
    if (lastRow < 2) return false;
    const nisValues = studentSchedule.getRange(2, 2, lastRow - 1, 1).getValues();

    for (let i = 0; i < nisValues.length; i++) {
      const scheduledNis = String(nisValues[i][0] || '').replace(/[.\\s-]/g, '');
      if (scheduledNis !== studentKey) continue;
      const room = _normalisasiNamaRuang_(studentSchedule.getRange(i + 2, 8).getDisplayValue());
      const allowed = allowedRooms.has(room) && room.toUpperCase() !== 'REMOTE';
      console.log('Pemeriksaan ruang Pengawas selesai dalam ' + (Date.now() - startedAt) + ' ms.');
      return allowed;
    }
    return false;
  } catch (e) {
    console.error('Error _pengawasCanAccessSiswa_:', e);
    return false;
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const expectedSecret = PropertiesService.getScriptProperties().getProperty('VERCEL_API_SECRET');
    if (!expectedSecret || !body.secret || String(body.secret) !== String(expectedSecret)) {
      return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'API key tidak valid.' });
    }

    const action = String(body.action || '');
    const functionName = String(body.functionName || '');
    const args = Array.isArray(body.args) ? body.args : [];

    // Login satu-satunya RPC publik. Session baru dibuat setelah kredensial tervalidasi.
    if (action === 'logout') {
      if (functionName !== 'logoutCbtSession') return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Permintaan logout tidak valid.' });
      const tokenLogout = String(body.sessionToken || '');
      if (tokenLogout) CacheService.getScriptCache().remove(_vercelSessionKey_(tokenLogout));
      return _jsonApiResponse_({ ok: true, result: { status: 'success' } });
    }

    if (action === 'login') {
      if (functionName !== 'cekLoginServer' || args.length !== 3) {
        return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Permintaan login tidak valid.' });
      }
      const loginUser = String(args[0] || '').trim().toLowerCase();
      const loginRole = String(args[2] || '').trim().toLowerCase();
      const loginKeyBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, loginRole + ':' + loginUser, Utilities.Charset.UTF_8);
      const loginKeyHex = loginKeyBytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
      const attemptKey = 'cbt_login_fail_' + loginKeyHex.slice(0, 40);
      const loginCache = CacheService.getScriptCache();
      const failedAttempts = Number(loginCache.get(attemptKey) || 0);
      if (failedAttempts >= 8) return _jsonApiResponse_({ ok: false, code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan login. Silakan coba lagi setelah 15 menit.' });
      const result = cekLoginServer(args[0], args[1], args[2]);
      if (!result || result.status !== 'success') {
        loginCache.put(attemptKey, String(failedAttempts + 1), 900);
        return _jsonApiResponse_({ ok: true, result: result });
      }
      loginCache.remove(attemptKey);
      const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      const session = {
        username: String(result.username || result.nis || args[0]).trim(),
        role: String(result.role || args[2]).toLowerCase(),
        issuedAt: Date.now()
      };
      CacheService.getScriptCache().put(_vercelSessionKey_(token), JSON.stringify(session), 21600);
      result.apiSessionToken = token;
      return _jsonApiResponse_({ ok: true, result: result, sessionToken: token });
    }

    // Informasi branding publik: hanya nama aplikasi, nama sekolah, dan logo.
    // Tidak memerlukan sesi login karena dipakai Portal dan halaman login.
    if (action === 'public_identity') {
      if (functionName !== 'getPublicIdentitasSekolah' || args.length !== 0) {
        return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Permintaan identitas publik tidak valid.' });
      }
      return _jsonApiResponse_({ ok: true, result: getPublicIdentitasSekolah() });
    }

    if (action !== 'rpc') return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Jenis permintaan tidak dikenal.' });
    if (!/^[A-Za-z_$][\w$]{0,99}$/.test(functionName)) {
      return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Nama fungsi tidak valid.' });
    }

    const sessionToken = String(body.sessionToken || '');
    if (!sessionToken) return _jsonApiResponse_({ ok: false, code: 'AUTH_EXPIRED', message: 'Sesi tidak ditemukan. Silakan login kembali.' });
    const cache = CacheService.getScriptCache();
    const sessionRaw = cache.get(_vercelSessionKey_(sessionToken));
    if (!sessionRaw) return _jsonApiResponse_({ ok: false, code: 'AUTH_EXPIRED', message: 'Sesi berakhir. Silakan login kembali.' });
    const session = JSON.parse(sessionRaw);
    const role = String(session.role || '').toLowerCase();
    const username = String(session.username || '').trim();
    const allowlist = _vercelRpcAllowlist_();
    const allowed = allowlist[role] || [];
    if (allowed.indexOf(functionName) === -1) {
      return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Akun tidak memiliki izin menjalankan fungsi ini.' });
    }

    if (functionName === 'getKodeMasukBergilir') args.splice(0, args.length, role, username);
    if (functionName === 'getNotifikasiSaya') args.splice(0, args.length, role, username);
    if (functionName === 'tandaiNotifikasiDibaca') { args[1] = role; args[2] = username; }

    // Ikat semua permintaan yang mengandung identitas ke identitas dalam sesi server.
    const studentFirstArg = ['cekToken','cekKodeMasuk','getJadwalUjianSiswa','checkSiswaLocked','getAksesSiswa','submitUjian','updateStudentActivity','getDraftJawabanUjian','saveDraftJawabanUjian','lockSiswa'];
    if (role === 'siswa' && studentFirstArg.indexOf(functionName) !== -1 && String(args[0] || '').trim() !== username) {
      return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Siswa hanya dapat mengakses datanya sendiri.' });
    }
    if (role === 'siswa' && functionName === 'getUjianSekaligus' && String(args[1] || '').trim() !== username) {
      return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Sesi ujian tidak cocok dengan akun.' });
    }
    if (role === 'siswa' && functionName === 'uploadJawabanGambar') {
      const imageName = String(args[1] || '');
      if (!imageName.startsWith('jawaban_' + username + '_')) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Berkas jawaban bukan milik sesi siswa ini.' });
      }
      args[2] = username;
    }
    if (functionName === 'lockSiswa' || functionName === 'kickSesiUjian') {
      if (functionName === 'lockSiswa' && role === 'siswa') args[2] = 'Sistem';
      else if (role === 'admin') args[2] = 'Admin';
      else if (role === 'pengawas') args[2] = 'Pengawas';
    }
    if (role === 'guru') {
      // Identitas pemilik bank soal selalu berasal dari sesi server, bukan parameter browser.
      if (functionName === 'getSoalById' || functionName === 'hapusSoalById' || functionName === 'hapusSoalBulk') {
        args[1] = username;
      }
      if (functionName === 'updateSoalDenganGambar') {
        args[2] = username;
      }
      if (functionName === 'checkIsPengujiPkl') args[0] = username;
      if (functionName === 'getRekapNilaiPklKeseluruhan') args.splice(0, args.length);
      const ownerArg0 = ['getMapelAksesGuru','getListKoreksi','getRekapNilai','getArsipSoal','getRekapArsipNilai','getArsipKoreksi','getAnalisisButirSoal','getRiwayatAnalisis','getBankSoal','getRekapNilaiPkl','simpanRiwayatAnalisis'];
      if (ownerArg0.indexOf(functionName) !== -1 && String(args[0] || '').trim() !== username) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Permintaan guru tidak sesuai dengan akun login.' });
      }
      if (functionName === 'updateAkun' && (String(args[0] || '') !== 'guru' || String(args[1] || '').trim() !== username)) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Guru hanya dapat mengubah profilnya sendiri.' });
      }
      if (functionName === 'getDiaksesGuru' && args.length && String(args[0] || '').trim() !== username) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Data akses tidak sesuai dengan akun login.' });
      }
      if (functionName === 'hapusRiwayatAnalisis' && String(args[1] || '').trim() !== username) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Riwayat tersebut bukan milik akun ini.' });
      }
      if (functionName === 'updateNilaiEsai' && String(args[4] || '').trim() !== username) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Guru hanya dapat memberi nilai pada akun sendiri.' });
      }
    }
    if (role === 'pengawas') {
      const ownerArg0 = ['getDataMonitoringPengawas','getJadwalPengawas','getRuangPengawasHariIni','logPengawasActivity','setPengawasOffline'];
      if (ownerArg0.indexOf(functionName) !== -1 && String(args[0] || '').trim() !== username) {
        return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Identitas pengawas tidak sesuai dengan sesi login.' });
      }
      if (functionName === 'getDataMonitoringPengawas') args[2] = false;
      if (['getRiwayatSiswa','lockSiswa','bukaKunciServer','kickSesiUjian'].indexOf(functionName) !== -1) {
        if (!_pengawasCanAccessSiswa_(username, args[0])) {
          return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Siswa tersebut tidak berada di ruang pengawasan Anda hari ini.' });
        }
        if (functionName === 'lockSiswa') args[2] = 'Pengawas';
      }
    }
    if (role === 'admin' && functionName === 'getDataMonitoringPengawas') args[2] = true;

    // Server authoritative identity: do not trust usernames embedded in teacher form payloads.
    if (role === 'guru' && functionName === 'simpanSoalDariExcel') args[1] = username;
    if (role === 'guru' && functionName === 'simpanSoalDenganGambarBase64' && args[0] && typeof args[0] === 'object') {
      args[0].pembuat = username;
    }
    if (role === 'guru' && ['getSiswaKelas12', 'submitNilaiPkl', 'updateNilaiPkl', 'hapusNilaiPkl', 'getRekapNilaiPkl', 'getRekapNilaiPklKeseluruhan'].indexOf(functionName) !== -1 && !checkIsPengujiPkl(username)) {
      return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Akun ini tidak terdaftar sebagai penguji PKL.' });
    }
    if (role === 'guru' && functionName === 'getSiswaKelas12') args[0] = String(args[0] || '');
    if (role === 'guru' && functionName === 'submitNilaiPkl' && args[0] && typeof args[0] === 'object') {      const form = args[0];
      const nisPkl = String(form.nis || '').trim();
      const listSiswa = getSiswaKelas12(String(form.program || ''));
      const siswaValid = listSiswa.find(function (s) {
        return String(s.nis || '').trim() === nisPkl &&
          String(s.kelas || '').trim() === String(form.kelas || '').trim() &&
          String(s.nama || '').trim() === String(form.nama_siswa || '').trim();
      });
      if (!siswaValid) return _jsonApiResponse_({ ok: false, code: 'FORBIDDEN', message: 'Siswa PKL tidak sesuai dengan daftar siswa yang sah.' });
      form.nis = String(siswaValid.nis || '').trim();
      form.nama_siswa = String(siswaValid.nama || '').trim();
      form.program = String(siswaValid.jurusan || '').trim();
      form.kelas = String(siswaValid.kelas || '').trim();
      form.tempat_pkl = String(siswaValid.tempat_pkl || '').trim();
      form.waktu_pkl = String(siswaValid.waktu_pkl || '').trim();
      const nilai = form.nilai || {};
      const batasNilai = { sistematika: 20, isi: 25, pemahaman: 20, presentasi: 15, tanya_jawab: 20 };
      const nilaiAngka = Object.keys(batasNilai);
      for (let i = 0; i < nilaiAngka.length; i++) {
        const aspek = nilaiAngka[i];
        const n = Number(nilai[aspek] || 0);
        if (!Number.isFinite(n) || n < 0 || n > batasNilai[aspek]) {
          return _jsonApiResponse_({ ok: false, code: 'BAD_REQUEST', message: 'Skor ' + aspek.replace('_', ' ') + ' maksimal ' + batasNilai[aspek] + '.' });
        }
      }
      form.username_penguji = username;
      form.nama_penguji = _getCbtDisplayName_(username, 'Akun_Guru');
    }
    if (role === 'guru' && ['updateNilaiPkl', 'hapusNilaiPkl'].indexOf(functionName) !== -1 && args[0] && typeof args[0] === 'object') {
      args[0].username_penguji = username;
      args[0].nama_penguji = _getCbtDisplayName_(username, 'Akun_Guru');
    }

    if(functionName==='getDataSusulanRemedial')args.splice(0,args.length,role,username);
    if(functionName==='getSiswaRemedialGuru'){const requestedMapel=String(args[0]||'').trim();args.splice(0,args.length,username,requestedMapel);}
    if(functionName==='simpanSusulanRemedial')args.splice(1,args.length,role,username);
    if(functionName==='updateSusulanRemedial')args.splice(2,args.length,role,username);
    // Sliding expiration: sesi aktif diperpanjang, maksimum 6 jam dari aktivitas terakhir.
    cache.put(_vercelSessionKey_(sessionToken), JSON.stringify(session), 21600);
    const fn = globalThis[functionName];
    if (typeof fn !== 'function') return _jsonApiResponse_({ ok: false, code: 'NOT_FOUND', message: 'Fungsi server tidak ditemukan.' });
    const result = fn.apply(null, args);
    return _jsonApiResponse_({ ok: true, result: result });
  } catch (err) {
    console.error('Vercel API bridge error:', err);
    return _jsonApiResponse_({ ok: false, code: 'SERVER_ERROR', message: 'Terjadi kesalahan pada server.' });
  }
}



/**
 * Ringkasan pelanggaran hari ini untuk dashboard pengawas.
 * Cakupan siswa mengikuti ruang tugas pengawas yang sama dengan monitoring.
 */
function getRingkasanPelanggaranPengawas(username) {
  try {
    const monitored = getDataMonitoringPengawas(username, 'SEMUA');
    const siswaMap = {};
    (monitored || []).forEach(function(s) {
      const nis = String(s.nis || '').trim();
      if (nis) siswaMap[nis] = s;
    });
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('Log_Pelanggaran');
    const now = new Date();
    const todayKey = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyyMMdd');
    const items = [];
    if (sheet && sheet.getLastRow() > 1) {
      const rows = sheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const nis = String(rows[i][1] || '').trim();
        const siswa = siswaMap[nis];
        if (!siswa || !rows[i][0]) continue;
        const timestamp = new Date(rows[i][0]);
        if (isNaN(timestamp.getTime())) continue;
        if (Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'yyyyMMdd') !== todayKey) continue;
        items.push({
          nis: nis,
          nama: siswa.nama || nis,
          kelas: siswa.kelas || '-',
          ruang: siswa.ruang || '-',
          tanggal: Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'dd/MM/yyyy'),
          waktu: Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'HH:mm:ss'),
          mapel: String(rows[i][3] || '-').trim(),
          alasan: String(rows[i][4] || 'Melanggar peraturan').trim(),
          sumber: String(rows[i][5] || 'Sistem').trim(),
          timestamp: timestamp.getTime()
        });
      }
    }
    // Alasan kunci aktif dari kolom K Akun_Siswa, bila belum masuk Log_Pelanggaran.
    const akun = ss.getSheetByName('Akun_Siswa');
    if (akun && akun.getLastRow() > 1) {
      const data = akun.getDataRange().getValues();
      Object.keys(siswaMap).forEach(function(nis) {
        const siswa = siswaMap[nis];
        if (!siswa.isLocked) return;
        for (let i = 1; i < data.length; i++) {
          if (String(data[i][0] || '').trim() !== nis) continue;
          const alasan = String(data[i][10] || '').trim();
          if (alasan && !items.some(function(x) { return x.nis === nis && x.alasan === alasan; })) {
            items.push({
              nis: nis,
              nama: siswa.nama || nis,
              kelas: siswa.kelas || '-',
              ruang: siswa.ruang || '-',
              tanggal: Utilities.formatDate(now, Session.getScriptTimeZone(), 'dd/MM/yyyy'),
              waktu: Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss'),
              mapel: siswa.mapel || '-',
              alasan: alasan,
              sumber: 'Sesi berjalan',
              timestamp: now.getTime()
            });
          }
          break;
        }
      });
    }
    items.sort(function(a,b) { return b.timestamp - a.timestamp; });
    return { total: items.length, items: items.slice(0,30) };
  } catch (err) {
    console.error('getRingkasanPelanggaranPengawas:', err);
    return { total: 0, items: [], error: err.message };
  }
}

// =========================================================
// SUSULAN & REMEDIAL — data dan otorisasi berbasis sesi
// =========================================================
const SR_SHEET_NAME_ = 'Susulan_Remedial';
const SR_HEADERS_ = ['ID','Jenis','NIS','Nama','Kelas','Mata Pelajaran','Jenis Ujian','Tahun Ajaran','Tanggal','Jam Mulai','Jam Selesai','Status','Nilai Awal','Nilai Akhir','Catatan','Dibuat Pada','Dibuat Oleh','Diperbarui Pada','Diperbarui Oleh','Token_Ujian'];

function _srGetSheet_(createIfMissing) {
  const ss=SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh=ss.getSheetByName(SR_SHEET_NAME_);
  if(!sh&&createIfMissing){
    sh=ss.insertSheet(SR_SHEET_NAME_);
    sh.getRange(1,1,1,SR_HEADERS_.length).setValues([SR_HEADERS_]);
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,SR_HEADERS_.length).setFontWeight('bold').setBackground('#eaf1ff').setFontColor('#20365b');
  }
  if(!sh)return null;
  if(sh.getMaxColumns()<SR_HEADERS_.length)sh.insertColumnsAfter(sh.getMaxColumns(),SR_HEADERS_.length-sh.getMaxColumns());
  if(sh.getLastRow()===0){
    if(!createIfMissing)return sh;
    sh.getRange(1,1,1,SR_HEADERS_.length).setValues([SR_HEADERS_]);
    sh.setFrozenRows(1);
  }else{
    const h=sh.getRange(1,1,1,SR_HEADERS_.length).getDisplayValues()[0];
    if(h[0]!=='ID'||h[1]!=='Jenis'||h[2]!=='NIS'||h[5]!=='Mata Pelajaran'||h[11]!=='Status'||h[18]!=='Diperbarui Oleh')
      throw new Error('Header sheet Susulan_Remedial tidak sesuai. Data tidak diubah.');
    if(!h[19])sh.getRange(1,20).setValue('Token_Ujian');
    else if(h[19]!=='Token_Ujian')throw new Error('Kolom Token_Ujian pada sheet Susulan_Remedial sudah digunakan.');
  }
  return sh;
}

function _srStudent_(nis) {
  const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Akun_Siswa');
  if(!sh||sh.getLastRow()<2)return null;
  const rows=sh.getRange(2,1,sh.getLastRow()-1,5).getDisplayValues();
  const key=String(nis||'').trim();
  for(let i=0;i<rows.length;i++){
    if(String(rows[i][0]||'').trim()!==key)continue;
    const status=String(rows[i][3]||'').trim().toUpperCase();
    if(status&&status!=='AKTIF')return null;
    return {nis:key,nama:String(rows[i][1]||'').trim(),kelas:String(rows[i][4]||'').trim()};
  }
  return null;
}

function _srAllTeacherRules_() {
  const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Akses_Guru');
  if(!sh||sh.getLastRow()<2)return [];
  return sh.getRange(2,1,sh.getLastRow()-1,4).getDisplayValues().map(function(r){
    return {username:String(r[0]||'').trim(),mapel:String(r[1]||'').trim(),kelas:String(r[2]||'').trim(),jurusan:String(r[3]||'').trim()};
  }).filter(function(r){return r.username&&r.mapel;});
}

function _srTeacherRules_(username) {
  return _srAllTeacherRules_().filter(function(r){return r.username===String(username||'').trim();});
}

function _srRulesAllow_(rules,mapel,kelas) {
  return (rules||[]).some(function(r){
    if(r.mapel!==String(mapel||'').trim())return false;
    if(r.kelas&&!_cbtClassMatches_(kelas,r.kelas))return false;
    if(r.jurusan&&r.jurusan.toLowerCase()!=='semua'&&!String(kelas||'').toUpperCase().includes(r.jurusan.toUpperCase()))return false;
    return true;
  });
}

function _srInitialScore_(student,mapel,jenisUjian,tahunAjaran) {
  try{
    const owners=[];
    _srAllTeacherRules_().forEach(function(r){
      if(r.mapel!==mapel||(r.kelas&&!_cbtClassMatches_(student.kelas,r.kelas)))return;
      if(r.jurusan&&r.jurusan.toLowerCase()!=='semua'&&!student.kelas.toUpperCase().includes(r.jurusan.toUpperCase()))return;
      if(owners.indexOf(r.username)<0)owners.push(r.username);
    });
    for(let i=0;i<owners.length;i++){
      const data=_cbtBangunRekapNilaiGuru_(owners[i],false,tahunAjaran||'SEMUA',jenisUjian||'SEMUA');
      const found=(data||[]).find(function(x){
        return String(x.nis||'').trim()===student.nis&&String(x.mapel||'').trim()===mapel&&String(x.tahunAjaran||'').trim()===tahunAjaran;
      });
      if(found&&found.nilaiAkhir!==''&&Number.isFinite(Number(found.nilaiAkhir)))return Number(found.nilaiAkhir);
    }
  }catch(e){console.error('Nilai awal Susulan/Remedial:',e);}
  return '';
}


function _srScoreKey_(nis,mapel,jenisUjian,tahunAjaran) {
  return [String(nis||'').trim(),String(mapel||'').trim(),String(jenisUjian||'').trim().toUpperCase(),String(tahunAjaran||'').trim()].join('|');
}

function _srBuildScoreIndex_(role,username) {
  const owners=[];
  if(String(role||'').toLowerCase()==='guru') {
    if(String(username||'').trim())owners.push(String(username).trim());
  } else {
    _srAllTeacherRules_().forEach(function(rule) {
      if(owners.indexOf(rule.username)<0)owners.push(rule.username);
    });
  }
  const index=Object.create(null);
  owners.forEach(function(owner) {
    const records=_cbtBangunRekapNilaiGuru_(owner,false,'SEMUA','SEMUA');
    (records||[]).forEach(function(record) {
      const key=_srScoreKey_(record.nis,record.mapel,record.jenisUjian,record.tahunAjaran);
      if(!index[key])index[key]={
        nilaiAkhirPG:record.nilaiPG===''?'':Number(record.nilaiPG),
        nilaiAkhirEsai:record.nilaiEsai===''?'':Number(record.nilaiEsai),
        nilaiAkhirUjian:record.nilaiAkhir===''?'':Number(record.nilaiAkhir)
      };
    });
  });
  return index;
}

function getSiswaRemedialGuru(username,mapel) {
  const owner=String(username||'').trim(),subject=String(mapel||'').trim();
  if(!owner)return {status:'error',message:'Identitas Guru tidak ditemukan.',mapelList:[],students:[]};
  const rules=_srTeacherRules_(owner);
  const mapelList=Array.from(new Set(rules.map(function(rule){return rule.mapel;}))).sort();
  if(subject&&!mapelList.includes(subject))return {status:'error',message:'Mata pelajaran tidak termasuk akses mengajar Anda.',mapelList:mapelList,students:[]};
  if(!subject)return {status:'success',mapelList:mapelList,students:[]};
  const sh=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Akun_Siswa');
  if(!sh||sh.getLastRow()<2)return {status:'success',mapelList:mapelList,students:[]};
  const rows=sh.getRange(2,1,sh.getLastRow()-1,5).getDisplayValues();
  const students=rows.filter(function(row){
    const status=String(row[3]||'AKTIF').trim().toUpperCase();
    return String(row[0]||'').trim()&&(!status||status==='AKTIF')&&_srRulesAllow_(rules,subject,String(row[4]||''));
  }).map(function(row){return {nis:String(row[0]||'').trim(),nama:String(row[1]||'').trim(),kelas:String(row[4]||'').trim()};});
  students.sort(function(a,b){return (a.kelas+a.nama).localeCompare(b.kelas+b.nama,'id');});
  return {status:'success',mapelList:mapelList,students:students};
}

function getDataSusulanRemedial(role,username) {
  try{
    const r=String(role||'').toLowerCase();
    if(r!=='admin'&&r!=='guru')return {status:'error',message:'Akses tidak diizinkan.'};
    const sh=_srGetSheet_(false),rules=r==='guru'?_srTeacherRules_(username):[],items=[],scoreIndex=_srBuildScoreIndex_(r,username);
    if(sh&&sh.getLastRow()>1){
      sh.getRange(2,1,sh.getLastRow()-1,SR_HEADERS_.length).getValues().forEach(function(row){
        const item={
          id:String(row[0]||''),jenis:String(row[1]||''),nis:String(row[2]||''),nama:String(row[3]||''),kelas:String(row[4]||''),
          mapel:String(row[5]||''),jenisUjian:String(row[6]||''),tahunAjaran:String(row[7]||''),
          tanggal:row[8] instanceof Date?Utilities.formatDate(row[8],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(row[8]||''),
          jamMulai:String(row[9]||''),jamSelesai:String(row[10]||''),status:String(row[11]||'TERJADWAL').toUpperCase(),
          nilaiAwal:row[12]===''?'':Number(row[12]),nilaiAkhir:row[13]===''?'':Number(row[13]),catatan:String(row[14]||'')
        };
        if(!item.id)return;
        if(r==='guru'&&!_srRulesAllow_(rules,item.mapel,item.kelas))return;
        const score=scoreIndex[_srScoreKey_(item.nis,item.mapel,item.jenisUjian,item.tahunAjaran)];
        item.nilaiAkhirPG=score?score.nilaiAkhirPG:'';
        item.nilaiAkhirEsai=score?score.nilaiAkhirEsai:'';
        item.nilaiAkhirUjian=score?score.nilaiAkhirUjian:'';
        items.push(item);
      });
    }
    items.sort(function(a,b){return (String(b.tanggal)+String(b.jamMulai)).localeCompare(String(a.tanggal)+String(a.jamMulai));});
    return {status:'success',items:items,tahunAjaranAktif:getTahunAjaranAktif()};
  }catch(e){console.error('getDataSusulanRemedial:',e);return {status:'error',message:'Gagal memuat data Susulan & Remedial.'};}
}

function simpanSusulanRemedial(data,role,username) {
  const roleName=String(role||'').toLowerCase(),owner=String(username||'').trim();
  if(roleName!=='admin'&&roleName!=='guru')return {status:'error',message:'Akses tidak diizinkan.'};
  if(!data||typeof data!=='object'||Array.isArray(data))return {status:'error',message:'Data jadwal tidak valid.'};
  const jenis=String(data.jenis||'REMEDIAL').trim().toUpperCase(),mapel=String(data.mapel||'').trim();
  if(jenis!=='REMEDIAL')return {status:'error',message:'Fitur ini khusus untuk remedial.'};
  const nisList=Array.from(new Set((Array.isArray(data.nisList)?data.nisList:(data.nis?[data.nis]:[])).map(function(n){return String(n||'').trim();}).filter(Boolean)));
  const jenisUjian=String(data.jenisUjian||'UMUM').trim().toUpperCase(),ta=String(data.tahunAjaran||getTahunAjaranAktif()).trim();
  const tanggal=String(data.tanggal||'').trim(),start=String(data.jamMulai||'').trim(),end=String(data.jamSelesai||'').trim();
  const note=String(data.catatan||'').trim().slice(0,500);
  if(!nisList.length||nisList.length>150||!mapel||!ta||!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||end<=start)
    return {status:'error',message:'Pilih siswa, mata pelajaran, tanggal, dan rentang jam yang valid.'};
  const parts=tanggal.split('-').map(Number),date=new Date(parts[0],parts[1]-1,parts[2]);
  if(date.getFullYear()!==parts[0]||date.getMonth()!==parts[1]-1||date.getDate()!==parts[2])return {status:'error',message:'Tanggal jadwal tidak valid.'};
  if(getMapelList().map(function(x){return String(x||'').trim();}).indexOf(mapel)<0)return {status:'error',message:'Mapel tidak ditemukan pada Master_Mapel.'};
  const rules=roleName==='guru'?_srTeacherRules_(owner):[];
  const students=[];
  for(let i=0;i<nisList.length;i++){
    const student=_srStudent_(nisList[i]);
    if(!student)return {status:'error',message:'Siswa '+nisList[i]+' tidak ditemukan atau berstatus nonaktif.'};
    if(roleName==='guru'&&!_srRulesAllow_(rules,mapel,student.kelas))return {status:'error',message:'Akses Guru tidak mencakup '+student.nama+' ('+student.kelas+') untuk mata pelajaran ini.'};
    students.push(student);
  }
  const groups=Object.create(null);
  students.forEach(function(student){(groups[student.kelas]||(groups[student.kelas]=[])).push(student);});
  const lock=LockService.getScriptLock();
  let tokenRowsAdded=0,scheduleRowsAdded=0,tokenSheet=null,scheduleSheet=null;
  try{
    lock.waitLock(10000);
    scheduleSheet=_srGetSheet_(true);
    const existing=scheduleSheet.getLastRow()>1?scheduleSheet.getRange(2,1,scheduleSheet.getLastRow()-1,SR_HEADERS_.length).getValues():[];
    const duplicate=students.find(function(student){
      return existing.some(function(row){
        const storedDate=row[8] instanceof Date?Utilities.formatDate(row[8],Session.getScriptTimeZone(),'yyyy-MM-dd'):String(row[8]||'').trim();
        return String(row[1]).toUpperCase()==='REMEDIAL'&&String(row[2]).trim()===student.nis&&String(row[5]).trim()===mapel&&storedDate===tanggal&&String(row[9]).trim()===start&&String(row[10]).trim()===end&&String(row[11]).toUpperCase()!=='DIBATALKAN';
      });
    });
    if(duplicate)return {status:'error',message:'Jadwal remedial untuk '+duplicate.nama+' pada waktu tersebut sudah tercatat.'};
    tokenSheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Token');
    if(!tokenSheet)return {status:'error',message:'Sheet Token tidak ditemukan.'};
    const targetHeader=String(tokenSheet.getRange(1,12).getDisplayValue()||'').trim();
    if(!targetHeader)tokenSheet.getRange(1,12).setValue('Target_NIS_JSON');
    else if(targetHeader!=='Target_NIS_JSON')return {status:'error',message:'Kolom L pada sheet Token sudah digunakan. Periksa header sebelum membuat token remedial.'};
    const createdAt=new Date(),tokenIds=[];
    Object.keys(groups).forEach(function(className){
      const members=groups[className],classParts=String(className||'').trim().split(/\s+/);
      const tokenId='RM-'+Utilities.getUuid().replace(/-/g,'').slice(0,18).toUpperCase();
      const targetNis=members.map(function(student){return student.nis;});
      tokenSheet.appendRow([tokenId,mapel,classParts[0]||'',classParts[1]||'SEMUA','AKTIF',date,start,end,jenisUjian,'NORMAL','',JSON.stringify(targetNis)]);
      tokenRowsAdded++;
      tokenIds.push(tokenId);
      members.forEach(function(student){
        const score=_srInitialScore_(student,mapel,jenisUjian,ta),id='SR-'+Utilities.getUuid().replace(/-/g,'').slice(0,16).toUpperCase();
        scheduleSheet.appendRow([id,'REMEDIAL',student.nis,student.nama,student.kelas,mapel,jenisUjian,ta,date,start,end,'TERJADWAL',score,'',note,createdAt,owner,createdAt,owner,tokenId]);
        scheduleRowsAdded++;
      });
    });
    return {status:'success',jumlahSiswa:students.length,jumlahToken:tokenIds.length,tokenIds:tokenIds,message:'Jadwal remedial dan token bergilir berhasil dibuat.'};
  }catch(e){
    console.error('simpanSusulanRemedial:',e);
    try{if(scheduleRowsAdded&&scheduleSheet)scheduleSheet.deleteRows(scheduleSheet.getLastRow()-scheduleRowsAdded+1,scheduleRowsAdded);}catch(cleanupError){console.error('Rollback jadwal remedial gagal:',cleanupError);}
    try{if(tokenRowsAdded&&tokenSheet)tokenSheet.deleteRows(tokenSheet.getLastRow()-tokenRowsAdded+1,tokenRowsAdded);}catch(cleanupError){console.error('Rollback token remedial gagal:',cleanupError);}
    return {status:'error',message:e.message||'Gagal menyimpan jadwal remedial.'};
  }finally{try{lock.releaseLock();}catch(e){}}
}
function updateSusulanRemedial(id,changes,role,username) {
  const roleName=String(role||'').toLowerCase();
  if(roleName!=='admin'&&roleName!=='guru')return {status:'error',message:'Akses tidak diizinkan.'};
  if(!id||!changes||typeof changes!=='object'||Array.isArray(changes))return {status:'error',message:'Perubahan data tidak valid.'};
  const nextStatus=String(changes.status||'').trim().toUpperCase(),teacherStatus=['TERJADWAL','PROSES','SELESAI'];
  const allowed=roleName==='admin'?teacherStatus.concat(['DIBATALKAN']):teacherStatus;
  if(nextStatus&&allowed.indexOf(nextStatus)<0)return {status:'error',message:'Status tidak diizinkan.'};
  let score=null;
  if(Object.prototype.hasOwnProperty.call(changes,'nilaiAkhir')){
    if(changes.nilaiAkhir===''||changes.nilaiAkhir===null)score='';
    else{score=Number(changes.nilaiAkhir);if(!Number.isFinite(score)||score<0||score>100)return {status:'error',message:'Nilai harus 0 sampai 100.'};}
  }
  const note=Object.prototype.hasOwnProperty.call(changes,'catatan')?String(changes.catatan||'').trim().slice(0,500):null;
  const lock=LockService.getScriptLock();
  try{
    lock.waitLock(10000);
    const sh=_srGetSheet_(false);
    if(!sh||sh.getLastRow()<2)return {status:'error',message:'Jadwal tidak ditemukan.'};
    const ids=sh.getRange(2,1,sh.getLastRow()-1,1).getDisplayValues();let rowNo=0;
    for(let i=0;i<ids.length;i++)if(String(ids[i][0]||'').trim()===String(id).trim()){rowNo=i+2;break;}
    if(!rowNo)return {status:'error',message:'Jadwal tidak ditemukan.'};
    const row=sh.getRange(rowNo,1,1,SR_HEADERS_.length).getValues()[0];
    if(roleName==='guru'&&!_srRulesAllow_(_srTeacherRules_(username),String(row[5]||''),String(row[4]||'')))return {status:'error',message:'Anda tidak memiliki akses ke peserta atau mapel ini.'};
    const finalStatus=nextStatus||String(row[11]||'TERJADWAL'),finalScore=score===null?row[13]:score;
    if(finalStatus==='SELESAI'&&(finalScore===''||finalScore===null||!Number.isFinite(Number(finalScore))))return {status:'error',message:'Isi nilai akhir sebelum menandai kegiatan selesai.'};
    if(nextStatus)sh.getRange(rowNo,12).setValue(nextStatus);
    if(score!==null)sh.getRange(rowNo,14).setValue(score);
    if(note!==null)sh.getRange(rowNo,15).setValue(note);
    sh.getRange(rowNo,18).setValue(new Date());sh.getRange(rowNo,19).setValue(String(username||''));
    const tokenId=String(row[19]||'').trim();
    if(finalStatus==='DIBATALKAN'&&tokenId){
      const allRows=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,SR_HEADERS_.length).getValues():[];
      const stillActive=allRows.some(function(entry){return String(entry[19]||'').trim()===tokenId&&String(entry[11]||'').toUpperCase()!=='DIBATALKAN';});
      if(!stillActive){
        const tokenSheet=SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Token');
        if(tokenSheet&&tokenSheet.getLastRow()>1){
          const tokenIds=tokenSheet.getRange(2,1,tokenSheet.getLastRow()-1,1).getDisplayValues();
          for(let i=0;i<tokenIds.length;i++)if(String(tokenIds[i][0]||'').trim()===tokenId){tokenSheet.getRange(i+2,5).setValue('DIBATALKAN');break;}
        }
      }
    }
    return {status:'success',message:'Data Susulan & Remedial berhasil diperbarui.'};
  }catch(e){console.error('updateSusulanRemedial:',e);return {status:'error',message:'Gagal memperbarui jadwal.'};}
  finally{try{lock.releaseLock();}catch(e){}}
}
