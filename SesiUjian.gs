// =========================================================
// SUSULAN & REMEDIAL — fondasi data dan operasi Admin (fase 1)
// Seluruh sesi dibuat sebagai DRAFT sampai alur peserta/token/attempt
// pada halaman ujian terintegrasi dan diuji end-to-end.
// =========================================================

const CBT_SR_SHEETS = {
  Ujian_Induk: ['Token_Induk','Mapel','Kelas','Jurusan','Jenis_Ujian','Tahun_Ajaran','KKM','Durasi_Menit','Status','Dibuat_Pada','Dibuat_Oleh','Diubah_Pada'],
  Sesi_Ujian: ['ID_Sesi','Token_Induk','Token_Sesi','Jenis_Sesi','Tanggal','Jam_Mulai','Jam_Selesai','Durasi_Menit','Maks_Percobaan','Sumber_Soal','ID_Paket','KKM','Status','Dibuat_Pada','Dibuat_Oleh','Diubah_Pada'],
  Peserta_Sesi_Ujian: ['ID_Sesi','NIS','Nama','Kelas','Status_Peserta','Alasan_Ketidakhadiran','Disetujui_Oleh','Disetujui_Pada','Nilai_Ujian_Induk','Nilai_Terbaik','Percobaan_Terpakai'],
  Paket_Ujian: ['ID_Paket','Token_Induk','Nama_Paket','Sumber','Jumlah_Soal','Durasi_Menit','Status','Dibuat_Pada','Dibuat_Oleh'],
  Paket_Ujian_Detail: ['ID_Paket','Urutan','ID_Soal','Snapshot_JSON'],
  Percobaan_Ujian: ['ID_Percobaan','ID_Sesi','NIS','Nomor_Percobaan','Token_Sesi','Status','Mulai_Pada','Selesai_Pada','Nilai_PG','Nilai_Esai','Nilai_Akhir','Baris_Jawaban']
};

function _cbtSrAdmin_(username) {
  const clean = String(username || '').trim();
  if (!clean) throw new Error('Sesi Admin tidak valid.');
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName('Akun_Admin');
  if (!sh || sh.getLastRow() < 2) throw new Error('Data akun Admin tidak tersedia.');
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(4, sh.getLastColumn())).getDisplayValues();
  const account = rows.find(function (r) { return String(r[0] || '').trim() === clean; });
  if (!account || String(account[3] || '').trim().toUpperCase() !== 'AKTIF') {
    throw new Error('Hanya Admin aktif yang dapat mengelola susulan dan remedial.');
  }
  return clean;
}

function _cbtSrStore_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const store = {};
  Object.keys(CBT_SR_SHEETS).forEach(function (name) {
    const headers = CBT_SR_SHEETS[name];
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
    } else {
      if (sh.getLastColumn() < headers.length) throw new Error('Struktur sheet ' + name + ' tidak lengkap. Tidak ada perubahan yang dilakukan.');
      const actual = sh.getRange(1, 1, 1, headers.length).getDisplayValues()[0].map(function (v) { return String(v || '').trim(); });
      if (actual.join('|') !== headers.join('|')) throw new Error('Header sheet ' + name + ' berbeda dari struktur yang diharapkan. Periksa sheet sebelum melanjutkan.');
    }
    store[name] = sh;
  });
  return { ss: ss, sheets: store };
}

function _cbtSrToken_(ss, tokenValue) {
  const token = String(tokenValue || '').trim().toUpperCase();
  if (!token) throw new Error('Token ujian utama wajib dipilih.');
  const sh = ss.getSheetByName('Token');
  if (!sh || sh.getLastRow() < 2) throw new Error('Data token ujian tidak tersedia.');
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(11, sh.getLastColumn())).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim().toUpperCase() === token) {
      if (String(rows[i][4] || '').trim().toUpperCase() !== 'AKTIF') throw new Error('Token ujian utama tidak aktif.');
      return {
        token: token, mapel: String(rows[i][1] || '').trim(), kelas: String(rows[i][2] || '').trim(),
        jurusan: String(rows[i][3] || '').trim(), jenis: String(rows[i][8] || 'SEMUA').trim(),
        mode: String(rows[i][9] || 'NORMAL').trim().toUpperCase(), tanggal: rows[i][5],
        jamMulai: rows[i][6], jamSelesai: rows[i][7], tanggalSelesai: rows[i][10] || '',
        rowNumber: i + 2
      };
    }
  }
  throw new Error('Token ujian utama tidak ditemukan.');
}

function _cbtSrConfigRow_(sheet, token) {
  if (!sheet || sheet.getLastRow() < 2) return 0;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  for (let i = 0; i < values.length; i++) if (String(values[i][0] || '').trim().toUpperCase() === String(token).trim().toUpperCase()) return i + 2;
  return 0;
}

function _cbtSrQuestions_(ss, tokenInfo) {
  const sh = ss.getSheetByName('Soal');
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(23, sh.getLastColumn())).getValues();
  let ta = String(getTahunAjaranAktif() || '').trim();
  const configSheet = ss.getSheetByName('Ujian_Induk');
  if (configSheet && configSheet.getLastRow() > 1) {
    const configs = configSheet.getRange(2, 1, configSheet.getLastRow() - 1, 6).getDisplayValues();
    const config = configs.find(function (r) { return String(r[0] || '').trim().toUpperCase() === tokenInfo.token.toUpperCase(); });
    if (config && String(config[5] || '').trim()) ta = String(config[5]).trim();
  }
  const seen = Object.create(null);
  return rows.filter(function (r) {
    const id = String(r[0] || '').trim();
    const status = String(r[22] || '').trim().toUpperCase();
    const jenis = String(r[19] || '').trim();
    if (!id || seen[id] || status === 'ARSIP') return false;
    if (String(r[10] || '').trim() !== tokenInfo.mapel || String(r[11] || '').trim() !== tokenInfo.kelas) return false;
    const jurusan = String(r[12] || '').trim();
    if (!(jurusan === tokenInfo.jurusan || jurusan.toUpperCase() === 'SEMUA' || !jurusan)) return false;
    if (r[21] && String(r[21]).trim() !== ta) return false;
    if (tokenInfo.jenis && _cbtNormalisasiJenisUjianArsip_(tokenInfo.jenis) !== 'SEMUA' &&
        jenis && _cbtNormalisasiJenisUjianArsip_(jenis) !== _cbtNormalisasiJenisUjianArsip_(tokenInfo.jenis)) return false;
    seen[id] = true;
    return true;
  });
}

function _cbtSrQuestionPreview_(row) {
  let options = [];
  const raw = String(row[4] || '').trim();
  if (raw.indexOf('{') === 0 && raw.indexOf('"teks"') !== -1) {
    try {
      const p = JSON.parse(raw);
      options = ['A','B','C','D','E'].map(function (k) {
        return { label: k, text: String((p[k] && p[k].teks) || ''), image: convertDriveLink(String((p[k] && p[k].gambar) || '')) };
      });
    } catch (e) { options = []; }
  }
  if (!options.length) {
    options = ['A','B','C','D','E'].map(function (k, i) {
      return { label: k, text: String(row[4 + i] || ''), image: convertDriveLink(String(row[14 + i] || '')) };
    });
  }
  return {
    id: String(row[0] || '').trim(), tipe: String(row[2] || 'pg').toLowerCase(),
    pertanyaan: String(row[3] || ''), opsi: options,
    gambarSoal: convertDriveLink(String(row[13] || '')),
    mapel: String(row[10] || '').trim(), kelas: String(row[11] || '').trim(),
    jurusan: String(row[12] || '').trim(), jenisUjian: String(row[19] || '').trim(),
    tahunAjaran: String(row[21] || '').trim(), durasi: Number(row[20]) || 90
  };
}

function _cbtSrUsageStatus_(ss, nis, token) {
  const sh = ss.getSheetByName('Penggunaan_Token');
  if (!sh || sh.getLastRow() < 2) return 'BELUM_MENGIKUTI';
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(4, sh.getLastColumn())).getDisplayValues();
  let status = 'BELUM_MENGIKUTI';
  rows.forEach(function (r) {
    if (String(r[0] || '').trim() !== String(nis).trim() ||
        String(r[1] || '').trim().toUpperCase() !== String(token).trim().toUpperCase()) return;
    const current = String(r[3] || '').trim().toUpperCase();
    if (current === 'SELESAI') status = 'SELESAI';
    else if (current === 'PROSES' && status !== 'SELESAI') status = 'SEDANG_MENGERJAKAN';
  });
  return status;
}

function _cbtSrScore_(ss, nis, tokenInfo, token) {
  const answerSheet = ss.getSheetByName('Jawaban');
  const essaySheet = ss.getSheetByName('Nilai_Esai');
  const questionRows = _cbtSrQuestions_(ss, tokenInfo);
  const answerTokenColumn = _cbtCariKolomTokenJawaban_(answerSheet);
  if (!answerSheet || answerTokenColumn < 1 || answerSheet.getLastRow() < 2) return null;
  const answerRows = answerSheet.getDataRange().getValues();
  let answerRow = null;
  for (let i = 1; i < answerRows.length; i++) {
    const r = answerRows[i];
    if (String(r[1] || '').trim() !== String(nis).trim() ||
        String(r[answerTokenColumn - 1] || '').trim().toUpperCase() !== token.toUpperCase()) continue;
    if (!['TERKIRIM','AKTIF','ARSIP'].includes(String(r[8] || '').trim().toUpperCase())) continue;
    answerRow = r;
    break;
  }
  if (!answerRow) return null;

  const essayIds = questionRows.filter(function (r) { return String(r[2] || '').trim().toLowerCase() === 'esai'; })
    .map(function (r) { return String(r[0] || '').trim(); });
  let essayScore = 0;
  if (essayIds.length) {
    if (!essaySheet || essaySheet.getLastRow() < 2) return { status: 'MENUNGGU_KOREKSI', nilaiPG: Number(answerRow[3]) || 0, nilaiEsai: null, nilaiAkhir: null };
    const idSet = Object.create(null);
    essayIds.forEach(function (id) { idSet[id] = true; });
    const grades = Object.create(null);
    const essayRows = essaySheet.getDataRange().getValues();
    for (let i = 1; i < essayRows.length; i++) {
      const r = essayRows[i];
      if (String(r[0] || '').trim() !== String(nis).trim() ||
          String(r[3] || '').trim() !== tokenInfo.mapel) continue;
      const id = String(r[1] || '').trim();
      const grade = Number(r[2]);
      if (idSet[id] && Number.isFinite(grade)) grades[id] = grade;
    }
    const graded = essayIds.filter(function (id) { return Object.prototype.hasOwnProperty.call(grades, id); });
    if (graded.length !== essayIds.length) return { status: 'MENUNGGU_KOREKSI', nilaiPG: Number(answerRow[3]) || 0, nilaiEsai: null, nilaiAkhir: null };
    essayScore = graded.reduce(function (sum, id) { return sum + grades[id]; }, 0) / graded.length;
  }
  const pgScore = Number(answerRow[3]) || 0;
  const finalScore = essayIds.length ? Math.round((pgScore * 0.5 + essayScore * 0.5) * 100) / 100 : pgScore;
  return { status: 'DINILAI', nilaiPG: pgScore, nilaiEsai: essayIds.length ? Math.round(essayScore * 100) / 100 : null, nilaiAkhir: finalScore };
}

function _cbtSrDateTime_(dateValue, startValue, endValue) {
  const date = String(dateValue || '').trim();
  const start = String(startValue || '').trim();
  const end = String(endValue || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) {
    throw new Error('Tanggal dan jam ujian tidak valid.');
  }
  const parts = date.split('-').map(Number);
  const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
  if (parsed.getFullYear() !== parts[0] || parsed.getMonth() !== parts[1] - 1 || parsed.getDate() !== parts[2]) {
    throw new Error('Tanggal ujian tidak valid.');
  }
  if (end <= start) throw new Error('Jam selesai harus setelah jam mulai pada tanggal yang sama.');
  return { date: parsed, start: start, end: end };
}

function initModulSusulanRemedialAdmin(username) {
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    return { status: 'success', sheets: Object.keys(store.sheets), message: 'Struktur data Susulan & Remedial siap.' };
  } catch (e) { return { status: 'error', message: e.message }; }
}

function getUjianIndukSusulanRemedialAdmin(username) {
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    const sh = store.ss.getSheetByName('Token');
    if (!sh || sh.getLastRow() < 2) return { status: 'success', items: [] };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(11, sh.getLastColumn())).getValues();
    const configs = store.sheets.Ujian_Induk.getLastRow() > 1
      ? store.sheets.Ujian_Induk.getRange(2, 1, store.sheets.Ujian_Induk.getLastRow() - 1, 12).getValues() : [];
    const configByToken = Object.create(null);
    configs.forEach(function (r) { configByToken[String(r[0] || '').trim().toUpperCase()] = r; });
    const items = rows.filter(function (r) { return String(r[4] || '').trim().toUpperCase() === 'AKTIF'; }).map(function (r) {
      const token = String(r[0] || '').trim();
      const config = configByToken[token.toUpperCase()] || [];
      return {
        token: token, mapel: String(r[1] || '').trim(), kelas: String(r[2] || '').trim(),
        jurusan: String(r[3] || '').trim(), jenisUjian: String(r[8] || 'SEMUA').trim(),
        tanggal: r[5] ? _tanggalJadwalString_(r[5]) : '',
        kkm: Number(config[6]) || 0, statusKonfigurasi: config.length ? 'TERKONFIGURASI' : 'BELUM_DIKONFIGURASI'
      };
    });
    return { status: 'success', items: items };
  } catch (e) { return { status: 'error', message: e.message, items: [] }; }
}

function simpanKonfigurasiUjianIndukAdmin(username, data) {
  try {
    const admin = _cbtSrAdmin_(username);
    data = data || {};
    const store = _cbtSrStore_();
    const token = _cbtSrToken_(store.ss, data.tokenInduk);
    const kkm = Number(data.kkm);
    if (!Number.isFinite(kkm) || kkm < 0 || kkm > 100) return { status: 'error', message: 'KKM harus berupa angka 0 sampai 100.' };
    const duration = Math.max(1, Number(data.durasiMenit) || 90);
    const sh = store.sheets.Ujian_Induk;
    const row = _cbtSrConfigRow_(sh, token.token);
    const values = [
      token.token, token.mapel, token.kelas, token.jurusan, token.jenis, String(getTahunAjaranAktif() || ''),
      kkm, duration, 'AKTIF', row ? sh.getRange(row, 10).getValue() : new Date(),
      row ? sh.getRange(row, 11).getValue() : admin, new Date()
    ];
    if (row) sh.getRange(row, 1, 1, values.length).setValues([values]);
    else sh.appendRow(values);
    return { status: 'success', message: 'KKM dan konfigurasi ujian induk tersimpan.', kkm: kkm };
  } catch (e) { return { status: 'error', message: e.message }; }
}

function getKandidatSusulanAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const token = _cbtSrToken_(ss, tokenInduk);
    const sh = ss.getSheetByName('Akun_Siswa');
    if (!sh || sh.getLastRow() < 2) return { status: 'success', items: [] };
    const students = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
    const items = [];
    students.forEach(function (r) {
      const nis = String(r[0] || '').trim();
      if (!nis || String(r[3] || '').trim().toUpperCase() !== 'AKTIF' || !_cbtSiswaSesuaiToken_(r, [
        '',token.mapel,token.kelas,token.jurusan,'AKTIF','','','','',token.mode,''
      ])) return;
      const status = _cbtSrUsageStatus_(ss, nis, token.token);
      items.push({ nis: nis, nama: String(r[1] || '').trim(), kelas: String(r[4] || '').trim(), status: status, eligible: status === 'BELUM_MENGIKUTI' });
    });
    items.sort(function (a,b) { return a.nama.localeCompare(b.nama, 'id'); });
    return { status: 'success', items: items };
  } catch (e) { return { status: 'error', message: e.message, items: [] }; }
}

function getKandidatRemedialAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    const token = _cbtSrToken_(store.ss, tokenInduk);
    const configRow = _cbtSrConfigRow_(store.sheets.Ujian_Induk, token.token);
    if (!configRow) return { status: 'error', message: 'Atur KKM ujian induk terlebih dahulu.', items: [] };
    const kkm = Number(store.sheets.Ujian_Induk.getRange(configRow, 7).getValue());
    const studentSheet = store.ss.getSheetByName('Akun_Siswa');
    if (!studentSheet || studentSheet.getLastRow() < 2) return { status: 'success', items: [] };
    const students = studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, 11).getValues();
    const items = [];
    students.forEach(function (r) {
      const nis = String(r[0] || '').trim();
      if (!nis || String(r[3] || '').trim().toUpperCase() !== 'AKTIF') return;
      if (!_cbtSiswaSesuaiToken_(r, ['',token.mapel,token.kelas,token.jurusan,'AKTIF','','','','',token.mode,''])) return;
      if (_cbtSrUsageStatus_(store.ss, nis, token.token) !== 'SELESAI') return;
      const score = _cbtSrScore_(store.ss, nis, token, token.token);
      if (!score || score.status !== 'DINILAI') {
        items.push({ nis: nis, nama: String(r[1] || '').trim(), kelas: String(r[4] || '').trim(), status: 'MENUNGGU_KOREKSI', eligible: false });
        return;
      }
      items.push({
        nis: nis, nama: String(r[1] || '').trim(), kelas: String(r[4] || '').trim(),
        nilai: score.nilaiAkhir, nilaiPG: score.nilaiPG, nilaiEsai: score.nilaiEsai,
        kkm: kkm, status: score.nilaiAkhir < kkm ? 'BELUM_TUNTAS' : 'TUNTAS',
        eligible: score.nilaiAkhir < kkm
      });
    });
    items.sort(function (a,b) { return (a.eligible === b.eligible ? a.nama.localeCompare(b.nama, 'id') : (a.eligible ? -1 : 1)); });
    return { status: 'success', kkm: kkm, items: items };
  } catch (e) { return { status: 'error', message: e.message, items: [] }; }
}

function getSoalUjianIndukAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const token = _cbtSrToken_(ss, tokenInduk);
    const items = _cbtSrQuestions_(ss, token).map(_cbtSrQuestionPreview_);
    return { status: 'success', items: items, jumlah: items.length };
  } catch (e) { return { status: 'error', message: e.message, items: [], jumlah: 0 }; }
}

function getPaketUjianAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    const token = _cbtSrToken_(store.ss, tokenInduk);
    const sh = store.sheets.Paket_Ujian;
    if (sh.getLastRow() < 2) return { status: 'success', items: [] };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues();
    const items = rows.filter(function (r) {
      return String(r[1] || '').trim().toUpperCase() === token.token.toUpperCase() && String(r[6] || '').trim().toUpperCase() === 'AKTIF';
    }).map(function (r) {
      return { idPaket: String(r[0]), nama: String(r[2]), sumber: String(r[3]), jumlahSoal: Number(r[4]) || 0, durasiMenit: Number(r[5]) || 90 };
    });
    return { status: 'success', items: items };
  } catch (e) { return { status: 'error', message: e.message, items: [] }; }
}

function buatPaketUjianAdmin(username, data) {
  let lock;
  try {
    const admin = _cbtSrAdmin_(username);
    data = data || {};
    const store = _cbtSrStore_();
    const token = _cbtSrToken_(store.ss, data.tokenInduk);
    const source = String(data.sumber || '').trim().toUpperCase();
    if (!['SAMA','PAKET','BANK'].includes(source)) return { status: 'error', message: 'Sumber soal tidak dikenal.' };
    const available = _cbtSrQuestions_(store.ss, token);
    const byId = Object.create(null);
    available.forEach(function (r) { byId[String(r[0]).trim()] = r; });
    const questionIds = source === 'SAMA'
      ? available.map(function (r) { return String(r[0]).trim(); })
      : (Array.isArray(data.questionIds) ? data.questionIds.map(function (v) { return String(v || '').trim(); }) : []);
    if (!questionIds.length || questionIds.length > 300) return { status: 'error', message: 'Paket harus berisi 1 sampai 300 soal.' };
    if (new Set(questionIds).size !== questionIds.length) return { status: 'error', message: 'Paket berisi ID soal duplikat.' };
    const selected = questionIds.map(function (id) {
      const row = byId[id];
      if (!row) throw new Error('Soal ' + id + ' tidak termasuk ruang lingkup ujian induk atau sudah diarsipkan.');
      return row;
    });
    const name = String(data.nama || (source === 'SAMA' ? 'Salinan soal ujian utama' : 'Paket lanjutan')).trim().slice(0, 100);
    if (!name) return { status: 'error', message: 'Nama paket wajib diisi.' };
    const duration = Math.max(1, Math.min(360, Number(data.durasiMenit) || Number(selected[0][20]) || 90));
    const packageId = 'PKT-' + Utilities.getUuid().replace(/-/g, '').slice(0, 16).toUpperCase();
    const snapshotRows = selected.map(function (r, index) {
      const snapshot = {
        id: String(r[0] || '').trim(), tipe: String(r[2] || 'pg').toLowerCase(),
        pertanyaan: String(r[3] || ''), opsi: _cbtSrQuestionPreview_(r).opsi,
        jawabanBenar: String(r[9] || '').trim(), mapel: String(r[10] || '').trim(),
        kelas: String(r[11] || '').trim(), jurusan: String(r[12] || '').trim(),
        jenisUjian: String(r[19] || '').trim(), tahunAjaran: String(r[21] || '').trim(),
        gambarSoal: convertDriveLink(String(r[13] || '')), durasi: Number(r[20]) || duration
      };
      return [packageId, index + 1, snapshot.id, JSON.stringify(snapshot)];
    });
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    store.sheets.Paket_Ujian.appendRow([packageId, token.token, name, source, snapshotRows.length, duration, 'AKTIF', new Date(), admin]);
    store.sheets.Paket_Ujian_Detail.getRange(store.sheets.Paket_Ujian_Detail.getLastRow() + 1, 1, snapshotRows.length, 4).setValues(snapshotRows);
    SpreadsheetApp.flush();
    return { status: 'success', idPaket: packageId, jumlahSoal: snapshotRows.length, message: 'Snapshot paket soal berhasil dibuat.' };
  } catch (e) { return { status: 'error', message: e.message }; }
  finally { if (lock) { try { lock.releaseLock(); } catch (e) {} } }
}

function getSesiUjianAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    const tokenFilter = String(tokenInduk || '').trim().toUpperCase();
    const sh = store.sheets.Sesi_Ujian;
    if (sh.getLastRow() < 2) return { status: 'success', items: [] };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 16).getValues();
    const counts = Object.create(null);
    if (store.sheets.Peserta_Sesi_Ujian.getLastRow() > 1) {
      store.sheets.Peserta_Sesi_Ujian.getRange(2, 1, store.sheets.Peserta_Sesi_Ujian.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
        counts[r[0]] = (counts[r[0]] || 0) + 1;
      });
    }
    const items = rows.filter(function (r) { return !tokenFilter || String(r[1] || '').trim().toUpperCase() === tokenFilter; }).map(function (r) {
      return {
        idSesi: String(r[0]), tokenInduk: String(r[1]), tokenSesi: String(r[2]), jenisSesi: String(r[3]),
        tanggal: r[4] ? _tanggalJadwalString_(r[4]) : '', jamMulai: String(r[5] || ''),
        jamSelesai: String(r[6] || ''), durasiMenit: Number(r[7]) || 0, maksPercobaan: Number(r[8]) || 1,
        sumberSoal: String(r[9]), idPaket: String(r[10]), kkm: Number(r[11]) || 0,
        status: String(r[12]), jumlahPeserta: counts[String(r[0])] || 0
      };
    });
    items.sort(function (a,b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });
    return { status: 'success', items: items };
  } catch (e) { return { status: 'error', message: e.message, items: [] }; }
}

function buatDraftSesiLanjutanAdmin(username, data) {
  let lock;
  try {
    const admin = _cbtSrAdmin_(username);
    data = data || {};
    const store = _cbtSrStore_();
    const token = _cbtSrToken_(store.ss, data.tokenInduk);
    const type = String(data.jenisSesi || '').trim().toUpperCase();
    if (!['SUSULAN','REMEDIAL'].includes(type)) return { status: 'error', message: 'Jenis sesi harus SUSULAN atau REMEDIAL.' };
    const schedule = _cbtSrDateTime_(data.tanggal, data.jamMulai, data.jamSelesai);
    const duration = Number(data.durasiMenit);
    if (!Number.isInteger(duration) || duration < 15 || duration > 360) return { status: 'error', message: 'Durasi harus 15 sampai 360 menit.' };
    const maxAttempts = type === 'SUSULAN' ? 1 : Number(data.maksPercobaan);
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) return { status: 'error', message: 'Kesempatan remedial harus 1 sampai 10 kali.' };
    const tokenSession = String(data.tokenSesi || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,32}$/.test(tokenSession)) return { status: 'error', message: 'Token manual sesi harus 6 sampai 32 karakter A-Z, angka, garis bawah, atau tanda hubung.' };
    const packageId = String(data.idPaket || '').trim();
    const packageRow = store.sheets.Paket_Ujian.getLastRow() > 1
      ? store.sheets.Paket_Ujian.getDataRange().getValues().slice(1).find(function (r) { return String(r[0]) === packageId && String(r[1]).trim().toUpperCase() === token.token.toUpperCase() && String(r[6]).toUpperCase() === 'AKTIF'; }) : null;
    if (!packageRow) return { status: 'error', message: 'Paket soal belum tersedia atau bukan milik ujian induk ini.' };
    const configRow = _cbtSrConfigRow_(store.sheets.Ujian_Induk, token.token);
    if (!configRow) return { status: 'error', message: 'Simpan KKM ujian induk terlebih dahulu.' };
    const kkm = Number(store.sheets.Ujian_Induk.getRange(configRow, 7).getValue());
    const selectedNis = Array.isArray(data.peserta) ? data.peserta.map(function (p) { return String((p && p.nis) || '').trim(); }).filter(Boolean) : [];
    if (!selectedNis.length || selectedNis.length > 500 || new Set(selectedNis).size !== selectedNis.length) return { status: 'error', message: 'Pilih 1 sampai 500 siswa tanpa data ganda.' };
    const students = store.ss.getSheetByName('Akun_Siswa');
    const studentRows = students && students.getLastRow() > 1 ? students.getRange(2, 1, students.getLastRow() - 1, 11).getValues() : [];
    const sessionId = 'SES-' + Utilities.getUuid().replace(/-/g, '').slice(0, 16).toUpperCase();
    const participantRows = [];
    selectedNis.forEach(function (nis) {
      const student = studentRows.find(function (r) { return String(r[0] || '').trim() === nis; });
      if (!student || String(student[3] || '').trim().toUpperCase() !== 'AKTIF' ||
          !_cbtSiswaSesuaiToken_(student, ['',token.mapel,token.kelas,token.jurusan,'AKTIF','','','','',token.mode,''])) {
        throw new Error('Siswa ' + nis + ' tidak aktif atau tidak sesuai kelas/jurusan ujian induk.');
      }
      let initialScore = '';
      let reason = '';
      if (type === 'SUSULAN') {
        const usageStatus = _cbtSrUsageStatus_(store.ss, nis, token.token);
        if (usageStatus !== 'BELUM_MENGIKUTI') throw new Error('Siswa ' + nis + ' sudah memulai atau menyelesaikan ujian utama; tidak dapat ditugaskan sebagai susulan.');
        reason = String((data.peserta.find(function (p) { return String((p && p.nis) || '').trim() === nis; }) || {}).alasan || '').trim();
        if (reason.length < 3) throw new Error('Alasan ketidakhadiran wajib diisi untuk siswa ' + nis + '.');
      } else {
        if (_cbtSrUsageStatus_(store.ss, nis, token.token) !== 'SELESAI') throw new Error('Siswa ' + nis + ' belum menyelesaikan ujian utama.');
        const score = _cbtSrScore_(store.ss, nis, token, token.token);
        if (!score || score.status !== 'DINILAI') throw new Error('Nilai siswa ' + nis + ' belum lengkap; periksa koreksi esai.');
        if (score.nilaiAkhir >= kkm) throw new Error('Nilai siswa ' + nis + ' sudah mencapai KKM.');
        initialScore = score.nilaiAkhir;
      }
      participantRows.push([sessionId, nis, String(student[1] || '').trim(), String(student[4] || '').trim(), 'DISETUJUI', reason, admin, new Date(), initialScore, initialScore, 0]);
    });
    const sessionRow = [
      sessionId, token.token, tokenSession, type, schedule.date, schedule.start, schedule.end,
      duration, maxAttempts, String(packageRow[3]), packageId, kkm, 'DRAFT', new Date(), admin, new Date()
    ];
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    const duplicateToken = store.ss.getSheetByName('Token').getDataRange().getDisplayValues().some(function (r) {
      return String(r[0] || '').trim().toUpperCase() === tokenSession;
    }) || (store.sheets.Sesi_Ujian.getLastRow() > 1 && store.sheets.Sesi_Ujian.getRange(2, 3, store.sheets.Sesi_Ujian.getLastRow() - 1, 1).getDisplayValues().some(function (r) { return String(r[0] || '').trim().toUpperCase() === tokenSession; }));
    if (duplicateToken) return { status: 'error', message: 'Token sesi sudah digunakan. Pilih token manual lain.' };
    const participantSheet = store.sheets.Peserta_Sesi_Ujian;
    const startRow = participantSheet.getLastRow() + 1;
    participantSheet.getRange(startRow, 1, participantRows.length, participantRows[0].length).setValues(participantRows);
    try {
      store.sheets.Sesi_Ujian.appendRow(sessionRow);
    } catch (writeError) {
      participantSheet.deleteRows(startRow, participantRows.length);
      throw writeError;
    }
    SpreadsheetApp.flush();
    return { status: 'success', idSesi: sessionId, jumlahPeserta: participantRows.length, statusSesi: 'DRAFT', message: 'Sesi lanjutan disimpan sebagai draft. Belum tersedia untuk siswa.' };
  } catch (e) { return { status: 'error', message: e.message }; }
  finally { if (lock) { try { lock.releaseLock(); } catch (e) {} } }
}

function batalkanDraftSesiLanjutanAdmin(username, idSesi) {
  let lock;
  try {
    _cbtSrAdmin_(username);
    const store = _cbtSrStore_();
    const id = String(idSesi || '').trim();
    const sh = store.sheets.Sesi_Ujian;
    if (!id || sh.getLastRow() < 2) return { status: 'error', message: 'Sesi tidak ditemukan.' };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 16).getDisplayValues();
    let rowNumber = 0;
    for (let i = 0; i < rows.length; i++) if (String(rows[i][0]) === id) { rowNumber = i + 2; break; }
    if (!rowNumber) return { status: 'error', message: 'Sesi tidak ditemukan.' };
    if (String(sh.getRange(rowNumber, 13).getDisplayValue()).toUpperCase() !== 'DRAFT') return { status: 'error', message: 'Hanya sesi DRAFT yang dapat dibatalkan.' };
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    const participants = store.sheets.Peserta_Sesi_Ujian;
    if (participants.getLastRow() > 1) {
      const p = participants.getRange(2, 1, participants.getLastRow() - 1, 1).getDisplayValues();
      for (let i = p.length - 1; i >= 0; i--) if (String(p[i][0]) === id) participants.deleteRow(i + 2);
    }
    sh.deleteRow(rowNumber);
    SpreadsheetApp.flush();
    return { status: 'success', message: 'Draft sesi dan penugasannya dibatalkan.' };
  } catch (e) { return { status: 'error', message: e.message }; }
  finally { if (lock) { try { lock.releaseLock(); } catch (e) {} } }
}
