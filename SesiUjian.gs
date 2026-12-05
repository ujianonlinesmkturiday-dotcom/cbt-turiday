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
  Percobaan_Ujian: ['ID_Percobaan','ID_Sesi','NIS','Nomor_Percobaan','Token_Sesi','Status','Mulai_Pada','Selesai_Pada','Nilai_PG','Nilai_Esai','Nilai_Akhir','Baris_Jawaban'],
  Nilai_Esai_Percobaan: ['ID_Percobaan','NIS','ID_Soal','Nilai','Mapel','Waktu_Update','Dinilai_Oleh']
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
      return {
        token: token, mapel: String(rows[i][1] || '').trim(), kelas: String(rows[i][2] || '').trim(),
        jurusan: String(rows[i][3] || '').trim(), jenis: String(rows[i][8] || 'SEMUA').trim(),
        mode: String(rows[i][9] || 'NORMAL').trim().toUpperCase(), tanggal: rows[i][5],
        jamMulai: rows[i][6], jamSelesai: rows[i][7], tanggalSelesai: rows[i][10] || '',
        status: String(rows[i][4] || '').trim().toUpperCase(), rowNumber: i + 2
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

function _cbtSrUsageIndex_(ss, token) {
  const sh = ss.getSheetByName('Penggunaan_Token');
  const index = Object.create(null);
  if (!sh || sh.getLastRow() < 2) return index;
  const tokenKey = String(token || '').trim().toUpperCase();
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const nis = String(rows[i][0] || '').trim();
    if (!nis || String(rows[i][1] || '').trim().toUpperCase() !== tokenKey) continue;
    const current = String(rows[i][3] || '').trim().toUpperCase();
    if (current === 'SELESAI') index[nis] = 'SELESAI';
    else if (current === 'PROSES' && index[nis] !== 'SELESAI') index[nis] = 'SEDANG_MENGERJAKAN';
  }
  return index;
}

function _cbtSrSubmittedAnswerIndex_(ss, token) {
  const sheet = ss.getSheetByName('Jawaban');
  const index = Object.create(null);
  if (!sheet || sheet.getLastRow() < 2) return index;
  const tokenColumn = _cbtCariKolomTokenJawaban_(sheet);
  if (tokenColumn < 1) return index;

  const count = sheet.getLastRow() - 1;
  const nisRows = sheet.getRange(2, 2, count, 1).getDisplayValues();
  const statusRows = sheet.getRange(2, 9, count, 1).getDisplayValues();
  const tokenRows = sheet.getRange(2, tokenColumn, count, 1).getDisplayValues();
  const tokenKey = String(token || '').trim().toUpperCase();
  const submittedStatuses = ['TERKIRIM', 'AKTIF', 'ARSIP'];

  for (let i = 0; i < count; i++) {
    const nis = String(nisRows[i][0] || '').trim();
    const rowToken = String(tokenRows[i][0] || '').trim().toUpperCase();
    const status = String(statusRows[i][0] || '').trim().toUpperCase();
    if (nis && rowToken === tokenKey && submittedStatuses.indexOf(status) !== -1) index[nis] = true;
  }
  return index;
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

function _cbtSrScoreIndex_(ss, tokenInfo, token, nisList) {
  const scores = Object.create(null);
  if (!Array.isArray(nisList) || !nisList.length) return scores;

  const wanted = Object.create(null);
  nisList.forEach(function (nis) { wanted[String(nis || '').trim()] = true; });
  const essayIds = _cbtSrQuestions_(ss, tokenInfo)
    .filter(function (r) { return String(r[2] || '').trim().toLowerCase() === 'esai'; })
    .map(function (r) { return String(r[0] || '').trim(); });

  const answerSheet = ss.getSheetByName('Jawaban');
  const answerTokenColumn = _cbtCariKolomTokenJawaban_(answerSheet);
  if (!answerSheet || answerTokenColumn < 1 || answerSheet.getLastRow() < 2) return scores;

  const answerLastRow = answerSheet.getLastRow();
  if (answerLastRow < 2) return scores;
  const answerCount = answerLastRow - 1;
  const answerRows = answerSheet.getRange(2, 1, answerCount, Math.max(9, answerTokenColumn)).getValues();
  const answerNisRows = answerSheet.getRange(2, 2, answerCount, 1).getDisplayValues();
  const answerByNis = Object.create(null);
  const tokenKey = String(token || '').trim().toUpperCase();
  for (let i = 0; i < answerRows.length; i++) {
    const row = answerRows[i];
    const nis = String(answerNisRows[i][0] || '').trim();
    if (!wanted[nis] || answerByNis[nis] ||
        String(row[answerTokenColumn - 1] || '').trim().toUpperCase() !== tokenKey ||
        !['TERKIRIM', 'AKTIF', 'ARSIP'].includes(String(row[8] || '').trim().toUpperCase())) continue;
    answerByNis[nis] = row;
  }

  if (!essayIds.length) {
    Object.keys(answerByNis).forEach(function (nis) {
      const nilaiPG = Number(answerByNis[nis][3]) || 0;
      scores[nis] = { status: 'DINILAI', nilaiPG: nilaiPG, nilaiEsai: null, nilaiAkhir: nilaiPG };
    });
    return scores;
  }

  const essaySheet = ss.getSheetByName('Nilai_Esai');
  const gradesByNis = Object.create(null);
  if (essaySheet && essaySheet.getLastRow() > 1) {
    const essayCount = essaySheet.getLastRow() - 1;
    const essayRows = essaySheet.getRange(2, 1, essayCount, 4).getValues();
    const essayNisRows = essaySheet.getRange(2, 1, essayCount, 1).getDisplayValues();
    const essayIdSet = Object.create(null);
    essayIds.forEach(function (id) { essayIdSet[id] = true; });
    for (let i = 0; i < essayRows.length; i++) {
      const row = essayRows[i];
      const nis = String(essayNisRows[i][0] || '').trim();
      if (!wanted[nis] || String(row[3] || '').trim() !== tokenInfo.mapel) continue;
      const id = String(row[1] || '').trim();
      const grade = Number(row[2]);
      if (!essayIdSet[id] || !Number.isFinite(grade)) continue;
      if (!gradesByNis[nis]) gradesByNis[nis] = Object.create(null);
      gradesByNis[nis][id] = grade;
    }
  }

  Object.keys(answerByNis).forEach(function (nis) {
    const answerRow = answerByNis[nis];
    const grades = gradesByNis[nis] || Object.create(null);
    const complete = essayIds.every(function (id) {
      return Object.prototype.hasOwnProperty.call(grades, id);
    });
    const nilaiPG = Number(answerRow[3]) || 0;
    if (!complete) {
      scores[nis] = { status: 'MENUNGGU_KOREKSI', nilaiPG: nilaiPG, nilaiEsai: null, nilaiAkhir: null };
      return;
    }
    const nilaiEsai = essayIds.reduce(function (sum, id) { return sum + grades[id]; }, 0) / essayIds.length;
    const roundedEssay = Math.round(nilaiEsai * 100) / 100;
    scores[nis] = {
      status: 'DINILAI',
      nilaiPG: nilaiPG,
      nilaiEsai: roundedEssay,
      nilaiAkhir: Math.round((nilaiPG * 0.5 + nilaiEsai * 0.5) * 100) / 100
    };
  });
  return scores;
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
    const items = rows.filter(function (r) { return String(r[0] || '').trim() !== ''; }).map(function (r) {
      const token = String(r[0] || '').trim();
      const config = configByToken[token.toUpperCase()] || [];
      return {
        token: token, mapel: String(r[1] || '').trim(), kelas: String(r[2] || '').trim(),
        jurusan: String(r[3] || '').trim(), jenisUjian: String(r[8] || 'SEMUA').trim(),
        tanggal: r[5] ? _tanggalJadwalString_(r[5]) : '',
        statusToken: String(r[4] || '').trim().toUpperCase(),
        kkm: Number(config[6]) || 0, durasiMenit: Number(config[7]) || 90,
        statusKonfigurasi: config.length ? 'TERKONFIGURASI' : 'BELUM_DIKONFIGURASI'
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

function _cbtSrHasPriorSusulan_(ss, tokenInduk, nis) {
  const sessions = ss.getSheetByName('Sesi_Ujian');
  const participants = ss.getSheetByName('Peserta_Sesi_Ujian');
  if (!sessions || !participants || sessions.getLastRow() < 2 || participants.getLastRow() < 2) return false;
  const sessionRows = sessions.getRange(2, 1, sessions.getLastRow() - 1, 16).getValues();
  const priorIds = Object.create(null);
  sessionRows.forEach(function (r) {
    if (String(r[1] || '').trim().toUpperCase() === String(tokenInduk).trim().toUpperCase() &&
        String(r[3] || '').trim().toUpperCase() === 'SUSULAN' &&
        !['DIBATALKAN','ARSIP'].includes(String(r[12] || '').trim().toUpperCase())) priorIds[String(r[0] || '').trim()] = true;
  });
  if (!Object.keys(priorIds).length) return false;
  const participantRows = participants.getRange(2, 1, participants.getLastRow() - 1, 11).getValues();
  return participantRows.some(function (r) {
    return priorIds[String(r[0] || '').trim()] &&
      String(r[1] || '').trim() === String(nis).trim() &&
      !['DIBATALKAN','DITOLAK'].includes(String(r[4] || '').trim().toUpperCase());
  });
}

function _cbtSrPriorSusulanIndex_(ss, tokenInduk) {
  const sessions = ss.getSheetByName('Sesi_Ujian');
  const participants = ss.getSheetByName('Peserta_Sesi_Ujian');
  const assigned = Object.create(null);
  if (!sessions || !participants || sessions.getLastRow() < 2 || participants.getLastRow() < 2) return assigned;

  const sessionRows = sessions.getRange(2, 1, sessions.getLastRow() - 1, 13).getValues();
  const priorIds = Object.create(null);
  const tokenKey = String(tokenInduk || '').trim().toUpperCase();
  for (let i = 0; i < sessionRows.length; i++) {
    const row = sessionRows[i];
    const id = String(row[0] || '').trim();
    if (id && String(row[1] || '').trim().toUpperCase() === tokenKey &&
        String(row[3] || '').trim().toUpperCase() === 'SUSULAN' &&
        !['DIBATALKAN', 'ARSIP'].includes(String(row[12] || '').trim().toUpperCase())) {
      priorIds[id] = true;
    }
  }
  if (!Object.keys(priorIds).length) return assigned;

  const participantRows = participants.getRange(2, 1, participants.getLastRow() - 1, 5).getValues();
  for (let i = 0; i < participantRows.length; i++) {
    const row = participantRows[i];
    const nis = String(row[1] || '').trim();
    if (priorIds[String(row[0] || '').trim()] && nis &&
        !['DIBATALKAN', 'DITOLAK'].includes(String(row[4] || '').trim().toUpperCase())) {
      assigned[nis] = true;
    }
  }
  return assigned;
}

function getKandidatSusulanAdmin(username, tokenInduk) {
  try {
    _cbtSrAdmin_(username);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const token = _cbtSrToken_(ss, tokenInduk);
    const sh = ss.getSheetByName('Akun_Siswa');
    if (!sh || sh.getLastRow() < 2) return { status: 'success', items: [] };

    const students = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getDisplayValues();
    const usageByNis = _cbtSrUsageIndex_(ss, token.token);
    const submittedByNis = _cbtSrSubmittedAnswerIndex_(ss, token.token);
    const assignedByNis = _cbtSrPriorSusulanIndex_(ss, token.token);
    const tokenFilter = ['', token.mapel, token.kelas, token.jurusan, 'AKTIF', '', '', '', '', token.mode, ''];
    const items = [];
    students.forEach(function (row) {
      const nis = String(row[0] || '').trim();
      if (!nis || String(row[3] || '').trim().toUpperCase() !== 'AKTIF' ||
          !_cbtSiswaSesuaiToken_(row, tokenFilter)) return;
      const status = submittedByNis[nis] ? 'SELESAI' : (usageByNis[nis] || 'BELUM_MENGIKUTI');
      const alreadyAssigned = !!assignedByNis[nis];
      items.push({
        nis: nis, nama: String(row[1] || '').trim(), kelas: String(row[4] || '').trim(),
        status: alreadyAssigned ? 'SUDAH_DITUGASKAN' : status,
        eligible: status === 'BELUM_MENGIKUTI' && !alreadyAssigned
      });
    });
    items.sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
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

    const students = studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, 11).getDisplayValues();
    const usageByNis = _cbtSrUsageIndex_(store.ss, token.token);
    const tokenFilter = ['', token.mapel, token.kelas, token.jurusan, 'AKTIF', '', '', '', '', token.mode, ''];
    const completedStudents = students.filter(function (row) {
      const nis = String(row[0] || '').trim();
      return nis && String(row[3] || '').trim().toUpperCase() === 'AKTIF' &&
        _cbtSiswaSesuaiToken_(row, tokenFilter) && usageByNis[nis] === 'SELESAI';
    });
    if (!completedStudents.length) return { status: 'success', kkm: kkm, items: [] };

    const nisList = completedStudents.map(function (row) { return String(row[0] || '').trim(); });
    const scoresByNis = _cbtSrScoreIndex_(store.ss, token, token.token, nisList);
    const items = [];
    completedStudents.forEach(function (row) {
      const nis = String(row[0] || '').trim();
      const score = scoresByNis[nis];
      if (!score) return;
      if (score.status !== 'DINILAI') {
        items.push({
          nis: nis, nama: String(row[1] || '').trim(), kelas: String(row[4] || '').trim(),
          status: 'MENUNGGU_KOREKSI', eligible: false
        });
        return;
      }
      items.push({
        nis: nis, nama: String(row[1] || '').trim(), kelas: String(row[4] || '').trim(),
        nilai: score.nilaiAkhir, nilaiPG: score.nilaiPG, nilaiEsai: score.nilaiEsai,
        kkm: kkm, status: score.nilaiAkhir < kkm ? 'BELUM_TUNTAS' : 'TUNTAS',
        eligible: score.nilaiAkhir < kkm
      });
    });
    items.sort(function (a, b) {
      return a.eligible === b.eligible ? a.nama.localeCompare(b.nama, 'id') : (a.eligible ? -1 : 1);
    });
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
    if (!/^SR-[A-Z0-9_-]{5,29}$/.test(tokenSession)) return { status: 'error', message: 'Token sesi wajib diawali SR- dan berisi minimal 5 karakter tambahan.' };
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
        if (_cbtSrHasPriorSusulan_(store.ss, token.token, nis)) throw new Error('Siswa ' + nis + ' sudah pernah ditugaskan untuk sesi susulan ujian ini.');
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


function _cbtSrFindSession_(ss, idOrToken, byToken) {
  const sh = ss.getSheetByName('Sesi_Ujian');
  if (!sh || sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 16).getValues();
  const needle = String(idOrToken || '').trim().toUpperCase();
  for (let i = 0; i < rows.length; i++) {
    const actual = String(rows[i][byToken ? 2 : 0] || '').trim().toUpperCase();
    if (actual === needle) return { row: i + 2, values: rows[i], sheet: sh };
  }
  return null;
}

function _cbtSrModeForAttempt_(ss, nis, attemptId) {
  if (!/^ATT-[A-Z0-9]{24}$/i.test(String(attemptId || '').trim())) return null;
  const attempt = _cbtSrFindAttempt_(ss, attemptId);
  if (!attempt || String(attempt.values[2] || '').trim() !== String(nis || '').trim()) return null;
  if (String(attempt.values[5] || '').trim().toUpperCase() !== 'PROSES') return null;
  const session = _cbtSrFindSession_(ss, attempt.values[1], false);
  if (!session) return null;
  return _cbtSrToken_(ss, session.values[1]).mode || 'NORMAL';
}

function _cbtSrFindAttempt_(ss, attemptId) {
  const sh = ss.getSheetByName('Percobaan_Ujian');
  if (!sh || sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues();
  const needle = String(attemptId || '').trim().toUpperCase();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim().toUpperCase() === needle) {
      return { row: i + 2, values: rows[i], sheet: sh };
    }
  }
  return null;
}

function _cbtSrFindParticipant_(ss, sessionId, nis) {
  const sh = ss.getSheetByName('Peserta_Sesi_Ujian');
  if (!sh || sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === String(sessionId).trim() &&
        String(rows[i][1] || '').trim() === String(nis).trim()) {
      return { row: i + 2, values: rows[i], sheet: sh };
    }
  }
  return null;
}

function _cbtSrFindStudent_(ss, nis) {
  const sh = ss.getSheetByName('Akun_Siswa');
  if (!sh || sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '').trim() === String(nis).trim()) {
      return { row: i + 2, values: rows[i], sheet: sh };
    }
  }
  return null;
}

function _cbtSrClock_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'HH:mm');
  return String(value || '').trim();
}

function _cbtSrWindow_(sessionValues) {
  const dateValue = sessionValues[4];
  const startClock = _cbtSrClock_(sessionValues[5]);
  const endClock = _cbtSrClock_(sessionValues[6]);
  const date = dateValue instanceof Date ? new Date(dateValue) : new Date(dateValue);
  if (isNaN(date.getTime())) throw new Error('Tanggal sesi tidak valid.');
  const startParts = startClock.split(':').map(Number);
  const endParts = endClock.split(':').map(Number);
  if (startParts.length !== 2 || endParts.length !== 2 ||
      !Number.isInteger(startParts[0]) || !Number.isInteger(startParts[1]) ||
      !Number.isInteger(endParts[0]) || !Number.isInteger(endParts[1])) {
    throw new Error('Jam sesi tidak valid.');
  }
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), startParts[0], startParts[1]);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), endParts[0], endParts[1]);
  if (end <= start) throw new Error('Jadwal sesi tidak valid.');
  return { start: start, end: end, startClock: startClock, endClock: endClock, date: date };
}

function _cbtSrPackageQuestions_(ss, packageId) {
  const sh = ss.getSheetByName('Paket_Ujian_Detail');
  if (!sh || sh.getLastRow() < 2) return [];
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  return rows.filter(function (r) { return String(r[0] || '').trim() === String(packageId).trim(); })
    .sort(function (a, b) { return Number(a[1]) - Number(b[1]); })
    .map(function (r) {
      let snapshot;
      try { snapshot = JSON.parse(String(r[3] || '{}')); } catch (e) { throw new Error('Snapshot paket soal rusak.'); }
      if (!snapshot || !snapshot.id) throw new Error('Snapshot paket soal tidak lengkap.');
      return snapshot;
    });
}

function _cbtSrCheckStudent_(ss, nis, token) {
  const student = _cbtSrFindStudent_(ss, nis);
  if (!student) throw new Error('Akun siswa tidak ditemukan.');
  const row = student.values;
  if (String(row[3] || '').trim().toUpperCase() !== 'AKTIF') throw new Error('Akun siswa tidak aktif.');
  const locked = row[6] === true || String(row[6] || '').trim().toUpperCase() === 'TRUE' ||
    String(row[5] || '').trim().toUpperCase() === 'TERKUNCI';
  if (locked) throw new Error('Akun ujian Anda masih terkunci. Hubungi pengawas.');
  if (!_cbtSiswaSesuaiToken_(row, ['', token.mapel, token.kelas, token.jurusan, 'AKTIF', '', '', '', '', token.mode, ''])) {
    throw new Error('Siswa tidak sesuai kelas atau jurusan sesi.');
  }
  return student;
}

function _cbtSrValidateSessionEligibility_(ss, sessionValues, nis) {
  const token = _cbtSrToken_(ss, sessionValues[1]);
  const type = String(sessionValues[3] || '').trim().toUpperCase();
  const usage = _cbtSrUsageStatus_(ss, nis, token.token);
  if (type === 'SUSULAN') {
    if (usage !== 'BELUM_MENGIKUTI') throw new Error('Susulan tidak dapat dimulai karena ujian utama sudah pernah diikuti.');
    return token;
  }
  if (usage !== 'SELESAI') throw new Error('Remedial hanya dapat diikuti setelah ujian utama selesai.');
  const config = ss.getSheetByName('Ujian_Induk');
  const configRow = _cbtSrConfigRow_(config, token.token);
  if (!configRow) throw new Error('Konfigurasi KKM ujian utama belum tersedia.');
  const kkm = Number(config.getRange(configRow, 7).getValue());
  const original = _cbtSrScore_(ss, nis, token, token.token);
  if (!original || original.status !== 'DINILAI') throw new Error('Nilai ujian utama belum lengkap atau masih menunggu koreksi esai.');
  if (original.nilaiAkhir >= kkm) throw new Error('Nilai ujian utama sudah mencapai KKM. Remedial tidak tersedia.');
  return token;
}

function _cbtSrExistingActiveAttempt_(ss, sessionId, nis) {
  const sh = ss.getSheetByName('Percobaan_Ujian');
  if (!sh || sh.getLastRow() < 2) return null;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][1] || '').trim() === sessionId &&
        String(rows[i][2] || '').trim() === nis &&
        String(rows[i][5] || '').trim().toUpperCase() === 'PROSES') {
      const record = { row: i + 2, values: rows[i], sheet: sh };
      const session = _cbtSrFindSession_(ss, sessionId, false);
      if (_cbtSrExpireAttempt_(ss, record, session)) continue;
      return record;
    }
  }
  return null;
}

function _cbtSrExpireAttempt_(ss, attempt, session) {
  if (!session || String(attempt.values[5] || '').trim().toUpperCase() !== 'PROSES') return false;
  const startedAt = new Date(attempt.values[6]).getTime();
  const durationMs = Math.max(1, Number(session.values[7]) || 90) * 60000;
  if (!Number.isFinite(startedAt) || Date.now() <= startedAt + durationMs + 120000) return false;
  attempt.sheet.getRange(attempt.row, 6).setValue('KEDALUWARSA');
  _cbtSrSetUsageStatus_(ss, attempt.values[2], attempt.values[0], 'TIMEOUT');
  return true;
}

function _cbtSrAttemptResult_(attempt, session, token) {
  const row = attempt.values;
  return {
    status: 'success', tokenUjian: String(row[0]), attemptId: String(row[0]),
    idSesi: String(row[1]), tokenSesi: String(row[4]), nomorPercobaan: Number(row[3]) || 1,
    mapel: token.mapel, modeUjian: token.mode || 'NORMAL',
    jenisSesi: String(session.values[3]), durasi: Number(session.values[7]) || 90
  };
}

function _cbtSrStartAttempt_(nis, tokenValue) {
  const cleanNis = String(nis || '').trim();
  const tokenSession = String(tokenValue || '').trim().toUpperCase();
  if (!cleanNis || !/^SR-[A-Z0-9_-]{5,29}$/.test(tokenSession)) return null;
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const session = _cbtSrFindSession_(ss, tokenSession, true);
  if (!session) return null;
  try {
    const values = session.values;
    if (String(values[12] || '').trim().toUpperCase() !== 'TERBIT') throw new Error('Sesi belum diterbitkan atau sudah ditutup.');
    const token = _cbtSrToken_(ss, values[1]);
    _cbtSrCheckStudent_(ss, cleanNis, token);
    _cbtSrValidateSessionEligibility_(ss, values, cleanNis);
    const participant = _cbtSrFindParticipant_(ss, values[0], cleanNis);
    if (!participant || !['DISETUJUI','BERJALAN'].includes(String(participant.values[4] || '').trim().toUpperCase())) {
      throw new Error('Anda tidak terdaftar sebagai peserta sesi ini.');
    }
    const active = _cbtSrExistingActiveAttempt_(ss, String(values[0]), cleanNis);
    if (active) return _cbtSrAttemptResult_(active, session, token);
    const window = _cbtSrWindow_(values);
    const now = new Date();
    if (now < window.start) throw new Error('Sesi belum dibuka. Jadwal mulai ' + window.start.toLocaleString('id-ID') + '.');
    if (now > window.end) throw new Error('Waktu masuk sesi sudah ditutup.');
    const attempts = _cbtSrAttemptsForStudent_(ss, String(values[0]), cleanNis);
    const maximum = Math.max(1, Number(values[8]) || 1);
    if (attempts.length >= maximum) throw new Error('Kesempatan mengerjakan sesi ini sudah habis.');
    if (String(values[3]).toUpperCase() === 'SUSULAN' && attempts.length > 0) throw new Error('Kesempatan susulan hanya satu kali.');
    const questions = _cbtSrPackageQuestions_(ss, values[10]);
    if (!questions.length) throw new Error('Paket soal sesi belum tersedia.');
    const attemptId = 'ATT-' + Utilities.getUuid().replace(/-/g, '').slice(0, 24).toUpperCase();
    const attemptNumber = attempts.length + 1;
    const attemptSheet = ss.getSheetByName('Percobaan_Ujian');
    attemptSheet.appendRow([attemptId, String(values[0]), cleanNis, attemptNumber, tokenSession, 'PROSES', now, '', '', '', '', '']);
    participant.sheet.getRange(participant.row, 5).setValue('BERJALAN');
    participant.sheet.getRange(participant.row, 11).setValue(attemptNumber);
    const usage = ss.getSheetByName('Penggunaan_Token');
    if (usage) usage.appendRow([cleanNis, attemptId, now, 'PROSES', token.mapel, '']);
    SpreadsheetApp.flush();
    return _cbtSrAttemptResult_({ values: [attemptId, String(values[0]), cleanNis, attemptNumber, tokenSession] }, session, token);
  } catch (e) {
    return { status: 'error', message: e.message || 'Sesi lanjutan tidak dapat dimulai.' };
  }
}

function _cbtSrAttemptsForStudent_(ss, sessionId, nis) {
  const sh = ss.getSheetByName('Percobaan_Ujian');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().filter(function (r) {
    return String(r[1] || '').trim() === sessionId && String(r[2] || '').trim() === nis &&
      ['SELESAI','MENUNGGU_KOREKSI','PROSES','KEDALUWARSA','KICKED'].includes(String(r[5] || '').trim().toUpperCase());
  });
}

function _cbtSrGetExamByAttempt_(attemptId, nis) {
  if (!/^ATT-[A-Z0-9]{24}$/i.test(String(attemptId || '').trim())) return null;
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const attempt = _cbtSrFindAttempt_(ss, attemptId);
  if (!attempt) return null;
  if (String(attempt.values[2] || '').trim() !== String(nis || '').trim()) {
    return { status: 'error', message: 'Percobaan ujian tidak sesuai dengan akun siswa.' };
  }
  const session = _cbtSrFindSession_(ss, attempt.values[1], false);
  if (_cbtSrExpireAttempt_(ss, attempt, session)) return { status: 'error', message: 'Waktu pengerjaan percobaan ini sudah habis.' };
  if (String(attempt.values[5] || '').trim().toUpperCase() !== 'PROSES') {
    return { status: 'error', message: 'Percobaan ujian tidak lagi aktif.' };
  }
  if (!session) return { status: 'error', message: 'Sesi ujian tidak ditemukan.' };
  const token = _cbtSrToken_(ss, session.values[1]);
  const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
  const examQuestions = questions.map(function (q) {
    return {
      id: String(q.id), tipe: String(q.tipe || 'pg').toLowerCase(),
      tanya: String(q.pertanyaan || ''), opsi: (q.opsi || []).map(function (o) {
        return { teks: String(o.text || ''), gambar: String(o.image || '') };
      }), gambarSoal: String(q.gambarSoal || '')
    };
  });
  if (!examQuestions.length) return { status: 'error', message: 'Paket sesi tidak memiliki soal.' };
  const student = _cbtSrFindStudent_(ss, nis);
  if (!student) return { status: 'error', message: 'Akun siswa tidak ditemukan.' };
  const locked = student.values[6] === true || String(student.values[6] || '').trim().toUpperCase() === 'TRUE';
  student.sheet.getRange(student.row, 6).setValue('SEDANG UJIAN');
  student.sheet.getRange(student.row, 8).setValue(token.mapel);
  student.sheet.getRange(student.row, 9).setValue(new Date());
  return {
    status: 'success', mapel: token.mapel, soal: examQuestions, jawaban: {},
    isLocked: locked, durasi: Math.max(0, (Number(session.values[7]) || 90) - (Date.now() - new Date(attempt.values[6]).getTime()) / 60000),
    modeUjian: token.mode || 'NORMAL', idSesi: String(session.values[0]),
    attemptId: String(attempt.values[0]), jenisSesi: String(session.values[3])
  };
}

function _cbtSrDraftContext_(nis, attemptId) {
  if (!/^ATT-[A-Z0-9]{24}$/i.test(String(attemptId || '').trim())) return null;
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const attempt = _cbtSrFindAttempt_(ss, attemptId);
  if (!attempt) return null;
  if (String(attempt.values[2] || '').trim() !== String(nis || '').trim()) throw new Error('Percobaan tidak sesuai dengan akun siswa.');
  if (String(attempt.values[5] || '').trim().toUpperCase() !== 'PROSES') throw new Error('Percobaan ujian tidak aktif.');
  const session = _cbtSrFindSession_(ss, attempt.values[1], false);
  if (!session) throw new Error('Sesi ujian tidak ditemukan.');
  const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
  const allowed = Object.create(null);
  questions.forEach(function (q) { allowed[String(q.id)] = String(q.tipe || 'pg').toLowerCase(); });
  return { ss: ss, nis: String(nis).trim(), token: String(attemptId).trim().toUpperCase(), allowed: allowed };
}

function _cbtSrEnsureAnswerTokenColumn_(sheet) {
  const width = Math.max(sheet.getLastColumn(), 9);
  const headers = sheet.getRange(1, 1, 1, width).getDisplayValues()[0];
  let column = headers.findIndex(function (h) { return String(h || '').trim().toLowerCase() === 'token_ujian'; }) + 1;
  if (!column) {
    column = Math.max(width + 1, 10);
    sheet.getRange(1, column).setValue('Token_Ujian');
  }
  return column;
}

function _cbtSrCleanAnswers_(questions, answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers) || Object.keys(answers).length > 600) {
    throw new Error('Format jawaban tidak valid.');
  }
  const byId = Object.create(null);
  questions.forEach(function (q) { byId[String(q.id)] = String(q.tipe || 'pg').toLowerCase(); });
  const clean = Object.create(null);
  Object.keys(answers).forEach(function (key) {
    if (key.endsWith('_filename')) return;
    const file = key.endsWith('_file');
    const id = file ? key.slice(0, -5) : key;
    const type = byId[id];
    if (!type || typeof answers[key] !== 'string') return;
    if (file) {
      if (type === 'esai' && /^https:\/\/drive\.google\.com\/thumbnail\?id=[A-Za-z0-9_-]+(?:&sz=w\d{1,4})?$/.test(answers[key])) clean[key] = answers[key];
    } else if (type === 'pg') {
      const choice = answers[key].trim().toUpperCase();
      if (/^[A-E]$/.test(choice)) clean[key] = choice;
    } else if (type === 'esai') clean[key] = answers[key].slice(0, 10000);
  });
  return clean;
}

function _cbtSrScoreAttempt_(questions, answers) {
  let right = 0, total = 0, hasEssay = false;
  questions.forEach(function (q) {
    if (String(q.tipe || '').toLowerCase() === 'esai') { hasEssay = true; return; }
    if (String(q.tipe || '').toLowerCase() !== 'pg') return;
    total++;
    const key = String(q.jawabanBenar || '').trim().toUpperCase();
    if (key && String(answers[String(q.id)] || '').trim().toUpperCase() === key) right++;
  });
  return { right: right, total: total, score: total ? Math.round(right / total * 100) : 0, hasEssay: hasEssay };
}

function _cbtSrSubmitAttempt_(nis, attemptId, answers) {
  if (!/^ATT-[A-Z0-9]{24}$/i.test(String(attemptId || '').trim())) return null;
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const attempt = _cbtSrFindAttempt_(ss, attemptId);
  if (!attempt) return null;
  if (String(attempt.values[2] || '').trim() !== String(nis || '').trim()) return { status: 'error', message: 'Percobaan tidak sesuai dengan akun siswa.' };
  const answerSheet = ss.getSheetByName('Jawaban');
  if (!answerSheet) return { status: 'error', message: 'Sheet Jawaban tidak ditemukan.' };
  const tokenColumn = _cbtSrEnsureAnswerTokenColumn_(answerSheet);
  if (['SELESAI','MENUNGGU_KOREKSI'].includes(String(attempt.values[5] || '').trim().toUpperCase())) {
    const saved = _cbtSrExistingAnswer_(ss, answerSheet, tokenColumn, nis, attemptId);
    return saved || { status: 'error', message: 'Percobaan sudah dikumpulkan.' };
  }
  const session = _cbtSrFindSession_(ss, attempt.values[1], false);
  if (_cbtSrExpireAttempt_(ss, attempt, session)) return { status: 'error', message: 'Waktu pengerjaan percobaan ini sudah habis.' };
  if (String(attempt.values[5] || '').trim().toUpperCase() !== 'PROSES') return { status: 'error', message: 'Percobaan tidak aktif.' };
  if (!session) return { status: 'error', message: 'Sesi ujian tidak ditemukan.' };
  const token = _cbtSrToken_(ss, session.values[1]);
  const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
  const clean = _cbtSrCleanAnswers_(questions, answers);
  const score = _cbtSrScoreAttempt_(questions, clean);
  const essayGradeSheet = score.hasEssay ? _cbtSrEssayGradeSheet_(ss) : null;
  const config = ss.getSheetByName('Ujian_Induk');
  const configRow = _cbtSrConfigRow_(config, token.token);
  const ta = configRow ? String(config.getRange(configRow, 6).getDisplayValue() || '') : String(getTahunAjaranAktif() || '');
  const row = [new Date(), String(nis).trim(), JSON.stringify(clean), score.score, token.mapel, '', '', ta, 'TERKIRIM'];
  while (row.length < tokenColumn - 1) row.push('');
  row[tokenColumn - 1] = String(attemptId).trim().toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const duplicate = _cbtSrExistingAnswer_(ss, answerSheet, tokenColumn, nis, attemptId);
    if (duplicate) return duplicate;
    const latest = _cbtSrFindAttempt_(ss, attemptId);
    if (!latest || String(latest.values[5]).toUpperCase() !== 'PROSES') return { status: 'error', message: 'Percobaan sudah tidak aktif.' };
    const answerRow = answerSheet.getLastRow() + 1;
    answerSheet.getRange(answerRow, 1, 1, row.length).setValues([row]);
    let essayPending = false;
    let finalScore = score.score;
    let essayScore = 0;
    if (score.hasEssay) {
      const essayQuestions = questions.filter(function (q) { return String(q.tipe || '').toLowerCase() === 'esai'; });
      const gradeSheet = essayGradeSheet;
      const gradeRows = gradeSheet.getLastRow() > 1
        ? gradeSheet.getRange(2, 1, gradeSheet.getLastRow() - 1, 7).getValues() : [];
      let answeredEssayCount = 0;
      essayQuestions.forEach(function (q) {
        const id = String(q.id || '').trim();
        const text = String(clean[id] || clean['soal_' + id] || '').trim();
        const file = String(clean[id + '_file'] || clean['soal_' + id + '_file'] || '').trim();
        if (text || file) {
          answeredEssayCount++;
          return;
        }
        const exists = gradeRows.some(function (r) {
          return String(r[0] || '').trim().toUpperCase() === String(attemptId).trim().toUpperCase() &&
            String(r[1] || '').trim() === String(nis).trim() && String(r[2] || '').trim() === id;
        });
        if (!exists) gradeSheet.appendRow([String(attemptId).trim().toUpperCase(), String(nis).trim(), id, 0, token.mapel, new Date(), 'SISTEM_TIDAK_DIJAWAB']);
      });
      essayPending = answeredEssayCount > 0;
      if (!essayPending) finalScore = Math.round(score.score * 0.5 * 100) / 100;
    }
    const attemptStatus = essayPending ? 'MENUNGGU_KOREKSI' : 'SELESAI';
    latest.sheet.getRange(latest.row, 6, 1, 7).setValues([[
      attemptStatus, latest.values[6], new Date(), score.score,
      essayPending ? '' : essayScore, essayPending ? '' : finalScore, answerRow
    ]]);
    _cbtSrUpdateParticipantBest_(ss, latest.values[1], nis, {
      hasEssay: essayPending, score: finalScore
    });
    const participantAfterSubmit = _cbtSrFindParticipant_(ss, latest.values[1], nis);
    if (participantAfterSubmit) {
      const maximumAttempts = Math.max(1, Number(session.values[8]) || 1);
      const isFinalAttempt = String(session.values[3]).toUpperCase() === 'SUSULAN' || Number(latest.values[3]) >= maximumAttempts;
      const participantStatus = isFinalAttempt
        ? (essayPending ? 'MENUNGGU_KOREKSI' : 'SELESAI')
        : 'DISETUJUI';
      participantAfterSubmit.sheet.getRange(participantAfterSubmit.row, 5).setValue(participantStatus);
    }
    _cbtSrCompleteUsage_(ss, nis, attemptId);
    const student = _cbtSrFindStudent_(ss, nis);
    if (student) {
      student.sheet.getRange(student.row, 6).setValue('SELESAI');
      student.sheet.getRange(student.row, 10).setValue(new Date());
    }
    SpreadsheetApp.flush();
    _deleteDraftJawabanUjian_(nis, attemptId);
    const participant = _cbtSrFindParticipant_(ss, latest.values[1], nis);
    const best = participant ? Number(participant.sheet.getRange(participant.row, 10).getValue()) || 0 : finalScore;
    return {
      status: 'success', skorAkhir: finalScore, pgBenar: score.right, totalPG: score.total,
      nilaiTerbaik: best, statusNilai: essayPending ? 'MENUNGGU_KOREKSI' : 'DINILAI',
      message: 'Jawaban sesi lanjutan berhasil dikumpulkan.'
    };
  } finally {
    lock.releaseLock();
  }
}

function _cbtSrExistingAnswer_(ss, answerSheet, tokenColumn, nis, attemptId) {
  if (answerSheet.getLastRow() < 2) return null;
  const rows = answerSheet.getRange(2, 1, answerSheet.getLastRow() - 1, Math.max(tokenColumn, 9)).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][1] || '').trim() === String(nis).trim() &&
        String(rows[i][tokenColumn - 1] || '').trim().toUpperCase() === String(attemptId).trim().toUpperCase()) {
      const score = Number(rows[i][3]) || 0;
      const attempt = _cbtSrFindAttempt_(ss, attemptId);
      const participant = attempt ? _cbtSrFindParticipant_(ss, attempt.values[1], nis) : null;
      const best = participant ? (Number(participant.values[9]) || 0) : score;
      return { status: 'success', skorAkhir: score, nilaiTerbaik: best, message: 'Jawaban sudah tersimpan sebelumnya.' };
    }
  }
  return null;
}

function _cbtSrSetUsageStatus_(ss, nis, attemptId, status) {
  const sh = ss.getSheetByName('Penggunaan_Token');
  if (!sh || sh.getLastRow() < 2) return;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0] || '').trim() === String(nis).trim() &&
        String(rows[i][1] || '').trim().toUpperCase() === String(attemptId).trim().toUpperCase()) {
      sh.getRange(i + 2, 4).setValue(status);
      if (sh.getLastColumn() >= 6) sh.getRange(i + 2, 6).setValue(new Date());
      return;
    }
  }
}

function _cbtSrCompleteUsage_(ss, nis, attemptId) {
  _cbtSrSetUsageStatus_(ss, nis, attemptId, 'SELESAI');
}

function _cbtSrUpdateParticipantBest_(ss, sessionId, nis, score) {
  const participant = _cbtSrFindParticipant_(ss, sessionId, nis);
  if (!participant) throw new Error('Data peserta sesi tidak ditemukan.');
  const row = participant.values;
  if (!score.hasEssay) {
    const previous = Number(row[9]) || 0;
    if (score.score > previous) participant.sheet.getRange(participant.row, 10).setValue(score.score);
  }
}

function _cbtSrEssayGradeSheet_(ss) {
  const headers = CBT_SR_SHEETS.Nilai_Esai_Percobaan;
  let sh = ss.getSheetByName('Nilai_Esai_Percobaan');
  if (!sh) {
    sh = ss.insertSheet('Nilai_Esai_Percobaan');
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
  } else {
    if (sh.getLastColumn() < headers.length) throw new Error('Struktur sheet Nilai_Esai_Percobaan tidak lengkap.');
    const actual = sh.getRange(1, 1, 1, headers.length).getDisplayValues()[0].map(function (v) { return String(v || '').trim(); });
    if (actual.join('|') !== headers.join('|')) throw new Error('Header sheet Nilai_Esai_Percobaan tidak sesuai.');
  }
  return sh;
}

function _cbtSrTeacherCanGrade_(ss, username, token) {
  const teacher = String(username || '').trim();
  if (!teacher) return false;
  const sh = ss.getSheetByName('Akses_Guru');
  if (!sh || sh.getLastRow() < 2) return false;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(4, sh.getLastColumn())).getDisplayValues();
  return rows.some(function (r) {
    if (String(r[0] || '').trim() !== teacher || String(r[1] || '').trim() !== token.mapel) return false;
    const classRule = String(r[2] || '').trim();
    if (classRule && (!token.kelas || !_cbtClassMatches_(token.kelas, classRule))) return false;
    const majorRule = String(r[3] || '').trim();
    if (majorRule && majorRule.toLowerCase() !== 'semua') {
      const majors = String(token.jurusan || '').split(',').map(function (v) { return v.trim().toUpperCase(); });
      if (!majors.includes(majorRule.toUpperCase())) return false;
    }
    return true;
  });
}

function _cbtSrGetEssayCorrectionItems_(ss, usernameGuru) {
  const attemptsSheet = ss.getSheetByName('Percobaan_Ujian');
  const answerSheet = ss.getSheetByName('Jawaban');
  const studentSheet = ss.getSheetByName('Akun_Siswa');
  if (!attemptsSheet || attemptsSheet.getLastRow() < 2 || !answerSheet || !studentSheet) return [];
  const gradeSheet = _cbtSrEssayGradeSheet_(ss);
  const gradeRows = gradeSheet.getLastRow() > 1
    ? gradeSheet.getRange(2, 1, gradeSheet.getLastRow() - 1, 7).getValues() : [];
  const grades = Object.create(null);
  gradeRows.forEach(function (r) {
    const key = [String(r[0] || '').trim().toUpperCase(), String(r[1] || '').trim(), String(r[2] || '').trim()].join('|');
    if (Number.isFinite(Number(r[3]))) grades[key] = Number(r[3]);
  });
  const students = studentSheet.getLastRow() > 1
    ? studentSheet.getRange(2, 1, studentSheet.getLastRow() - 1, Math.max(5, studentSheet.getLastColumn())).getValues() : [];
  const studentMap = Object.create(null);
  students.forEach(function (r) {
    studentMap[String(r[0] || '').trim()] = { nama: String(r[1] || '').trim(), kelas: String(r[4] || '').trim() };
  });
  const tokenColumn = _cbtSrEnsureAnswerTokenColumn_(answerSheet);
  const attempts = attemptsSheet.getRange(2, 1, attemptsSheet.getLastRow() - 1, 12).getValues();
  const result = [];
  attempts.forEach(function (row) {
    const attemptId = String(row[0] || '').trim().toUpperCase();
    const status = String(row[5] || '').trim().toUpperCase();
    const nis = String(row[2] || '').trim();
    if (!/^ATT-[A-Z0-9]{24}$/.test(attemptId) || !nis || !['MENUNGGU_KOREKSI','SELESAI'].includes(status)) return;
    const session = _cbtSrFindSession_(ss, row[1], false);
    if (!session) return;
    let token;
    try { token = _cbtSrToken_(ss, session.values[1]); } catch (e) { return; }
    if (!_cbtSrTeacherCanGrade_(ss, usernameGuru, token)) return;
    const info = studentMap[nis];
    if (!info) return;
    const answerRowNumber = Number(row[11]) || 0;
    if (answerRowNumber < 2 || answerRowNumber > answerSheet.getLastRow()) return;
    const answerRow = answerSheet.getRange(answerRowNumber, 1, 1, Math.max(tokenColumn, 9)).getValues()[0];
    if (String(answerRow[1] || '').trim() !== nis ||
        String(answerRow[tokenColumn - 1] || '').trim().toUpperCase() !== attemptId) return;
    let answers = {};
    try { answers = JSON.parse(String(answerRow[2] || '{}')); } catch (e) { return; }
    const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
    const config = ss.getSheetByName('Ujian_Induk');
    const configRow = _cbtSrConfigRow_(config, token.token);
    const tahunAjaran = configRow ? String(config.getRange(configRow, 6).getDisplayValue() || '').trim() : '';
    questions.forEach(function (q) {
      if (String(q.tipe || '').toLowerCase() !== 'esai') return;
      const id = String(q.id || '').trim();
      if (!id) return;
      const answerText = String(answers[id] || answers['soal_' + id] || '').trim();
      const answerFile = String(answers[id + '_file'] || answers['soal_' + id + '_file'] || '').trim();
      if (!answerText && !answerFile) return;
      const gradeKey = [attemptId, nis, id].join('|');
      result.push({
        username: nis, nama: info.nama, kelas: info.kelas, mapel: token.mapel,
        jenisUjian: _cbtNormalisasiJenisUjianArsip_(q.jenisUjian || token.jenis || session.values[3]),
        tahunAjaran: String(q.tahunAjaran || tahunAjaran || getTahunAjaranAktif() || '-'),
        id: id, pertanyaan: String(q.pertanyaan || ''), gambarSoal: String(q.gambarSoal || ''),
        jawabanTeks: answerText, jawabanFile: answerFile,
        nilai: Object.prototype.hasOwnProperty.call(grades, gradeKey) ? grades[gradeKey] : '',
        attemptId: attemptId, idSesi: String(session.values[0] || ''),
        sessionLabel: String(session.values[3] || '').toUpperCase() + ' · Percobaan ' + (Number(row[3]) || 1)
      });
    });
  });
  return result;
}

function _cbtSrUpdateEssayGrade_(nis, questionId, scoreValue, mapel, usernameGuru, attemptId) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const cleanAttempt = String(attemptId || '').trim().toUpperCase();
    const cleanNis = String(nis || '').trim();
    const cleanQuestion = String(questionId || '').trim();
    if (!/^ATT-[A-Z0-9]{24}$/.test(cleanAttempt) || !cleanNis || !cleanQuestion) {
      return { status: 'error', message: 'Identitas percobaan atau soal tidak valid.' };
    }
    const nilai = Number(scoreValue);
    if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) return { status: 'error', message: 'Nilai esai harus berada pada rentang 0 sampai 100.' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const attempt = _cbtSrFindAttempt_(ss, cleanAttempt);
    if (!attempt || String(attempt.values[2] || '').trim() !== cleanNis) return { status: 'error', message: 'Percobaan siswa tidak ditemukan.' };
    if (!['MENUNGGU_KOREKSI','SELESAI'].includes(String(attempt.values[5] || '').trim().toUpperCase())) {
      return { status: 'error', message: 'Percobaan belum dikumpulkan atau tidak dapat dikoreksi.' };
    }
    const session = _cbtSrFindSession_(ss, attempt.values[1], false);
    if (!session) return { status: 'error', message: 'Sesi ujian tidak ditemukan.' };
    const token = _cbtSrToken_(ss, session.values[1]);
    if (String(mapel || '').trim() !== token.mapel || !_cbtSrTeacherCanGrade_(ss, usernameGuru, token)) {
      return { status: 'error', message: 'Anda tidak memiliki akses untuk mengoreksi percobaan ini.' };
    }
    const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
    const question = questions.find(function (q) { return String(q.id || '').trim() === cleanQuestion && String(q.tipe || '').toLowerCase() === 'esai'; });
    if (!question) return { status: 'error', message: 'Soal esai tidak termasuk dalam paket percobaan ini.' };
    const answerSheet = ss.getSheetByName('Jawaban');
    const answerRowNumber = Number(attempt.values[11]) || 0;
    if (!answerSheet || answerRowNumber < 2 || answerRowNumber > answerSheet.getLastRow()) return { status: 'error', message: 'Data jawaban percobaan tidak ditemukan.' };
    const tokenColumn = _cbtSrEnsureAnswerTokenColumn_(answerSheet);
    const answerRow = answerSheet.getRange(answerRowNumber, 1, 1, Math.max(tokenColumn, 9)).getValues()[0];
    if (String(answerRow[1] || '').trim() !== cleanNis ||
        String(answerRow[tokenColumn - 1] || '').trim().toUpperCase() !== cleanAttempt) {
      return { status: 'error', message: 'Data jawaban tidak cocok dengan percobaan siswa.' };
    }
    let answers = {};
    try { answers = JSON.parse(String(answerRow[2] || '{}')); } catch (e) { return { status: 'error', message: 'Format jawaban esai tidak dapat dibaca.' }; }
    const hasText = String(answers[cleanQuestion] || answers['soal_' + cleanQuestion] || '').trim();
    const hasFile = String(answers[cleanQuestion + '_file'] || answers['soal_' + cleanQuestion + '_file'] || '').trim();
    if (!hasText && !hasFile) return { status: 'error', message: 'Jawaban esai siswa tidak ditemukan.' };

    const gradeSheet = _cbtSrEssayGradeSheet_(ss);
    const gradeRows = gradeSheet.getLastRow() > 1 ? gradeSheet.getRange(2, 1, gradeSheet.getLastRow() - 1, 7).getValues() : [];
    let gradeRow = 0;
    for (let i = 0; i < gradeRows.length; i++) {
      if (String(gradeRows[i][0] || '').trim().toUpperCase() === cleanAttempt &&
          String(gradeRows[i][1] || '').trim() === cleanNis &&
          String(gradeRows[i][2] || '').trim() === cleanQuestion) { gradeRow = i + 2; break; }
    }
    const now = new Date();
    if (gradeRow) gradeSheet.getRange(gradeRow, 4, 1, 4).setValues([[nilai, token.mapel, now, String(usernameGuru || '').trim()]]);
    else gradeSheet.appendRow([cleanAttempt, cleanNis, cleanQuestion, nilai, token.mapel, now, String(usernameGuru || '').trim()]);

    const essayIds = questions.filter(function (q) { return String(q.tipe || '').toLowerCase() === 'esai'; })
      .map(function (q) { return String(q.id || '').trim(); }).filter(Boolean);
    const unanswered = essayIds.filter(function (id) {
      const text = String(answers[id] || answers['soal_' + id] || '').trim();
      const file = String(answers[id + '_file'] || answers['soal_' + id + '_file'] || '').trim();
      return !text && !file;
    });
    const existingGradeRows = gradeSheet.getLastRow() > 1
      ? gradeSheet.getRange(2, 1, gradeSheet.getLastRow() - 1, 7).getValues() : [];
    unanswered.forEach(function (id) {
      const alreadyRecorded = existingGradeRows.some(function (r) {
        return String(r[0] || '').trim().toUpperCase() === cleanAttempt &&
          String(r[1] || '').trim() === cleanNis && String(r[2] || '').trim() === id;
      });
      if (!alreadyRecorded) gradeSheet.appendRow([cleanAttempt, cleanNis, id, 0, token.mapel, new Date(), 'SISTEM_TIDAK_DIJAWAB']);
    });
    const latestGrades = gradeSheet.getLastRow() > 1 ? gradeSheet.getRange(2, 1, gradeSheet.getLastRow() - 1, 7).getValues() : [];
    const gradeByQuestion = Object.create(null);
    latestGrades.forEach(function (r) {
      if (String(r[0] || '').trim().toUpperCase() === cleanAttempt && String(r[1] || '').trim() === cleanNis) {
        const qid = String(r[2] || '').trim();
        const n = Number(r[3]);
        if (essayIds.includes(qid) && Number.isFinite(n)) gradeByQuestion[qid] = n;
      }
    });
    const gradedCount = essayIds.filter(function (id) { return Object.prototype.hasOwnProperty.call(gradeByQuestion, id); }).length;
    if (gradedCount !== essayIds.length) {
      SpreadsheetApp.flush();
      return { status: 'success', statusNilai: 'MENUNGGU_KOREKSI', dinilai: gradedCount, totalEsai: essayIds.length };
    }

    const nilaiEsai = essayIds.reduce(function (sum, id) { return sum + gradeByQuestion[id]; }, 0) / essayIds.length;
    const nilaiPG = Number(attempt.values[8]) || 0;
    const nilaiAkhir = Math.round((nilaiPG * 0.5 + nilaiEsai * 0.5) * 100) / 100;
    attempt.sheet.getRange(attempt.row, 6).setValue('SELESAI');
    attempt.sheet.getRange(attempt.row, 10, 1, 2).setValues([[Math.round(nilaiEsai * 100) / 100, nilaiAkhir]]);

    const participant = _cbtSrFindParticipant_(ss, session.values[0], cleanNis);
    const allAttempts = _cbtSrAttemptsForStudent_(ss, session.values[0], cleanNis);
    let nilaiTerbaik = participant ? (Number(participant.values[8]) || 0) : 0;
    allAttempts.forEach(function (r) {
      if (String(r[5] || '').trim().toUpperCase() !== 'SELESAI') return;
      const grade = Number(r[10]);
      if (Number.isFinite(grade) && grade > nilaiTerbaik) nilaiTerbaik = grade;
    });
    if (participant) participant.sheet.getRange(participant.row, 10).setValue(nilaiTerbaik);
    const hasActive = allAttempts.some(function (r) { return String(r[5] || '').trim().toUpperCase() === 'PROSES'; });
    const hasPending = allAttempts.some(function (r) { return String(r[5] || '').trim().toUpperCase() === 'MENUNGGU_KOREKSI'; });
    const maxAttempts = Math.max(1, Number(session.values[8]) || 1);
    const isFinal = String(session.values[3] || '').trim().toUpperCase() === 'SUSULAN' || allAttempts.length >= maxAttempts;
    if (participant && !hasActive) {
      const nextStatus = isFinal ? (hasPending ? 'MENUNGGU_KOREKSI' : 'SELESAI') : 'DISETUJUI';
      participant.sheet.getRange(participant.row, 5).setValue(nextStatus);
    }
    SpreadsheetApp.flush();
    return {
      status: 'success', statusNilai: 'DINILAI', nilaiPG: nilaiPG,
      nilaiEsai: Math.round(nilaiEsai * 100) / 100, nilaiAkhir: nilaiAkhir,
      nilaiTerbaik: nilaiTerbaik
    };
  } catch (e) { return { status: 'error', message: e.message || 'Nilai esai gagal disimpan.' }; }
  finally { try { lock.releaseLock(); } catch (e) {} }
}

function terbitkanSesiLanjutanAdmin(username, idSesi) {
  let lock;
  try {
    _cbtSrAdmin_(username);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const store = _cbtSrStore_();
    const session = _cbtSrFindSession_(ss, idSesi, false);
    if (!session) return { status: 'error', message: 'Sesi tidak ditemukan.' };
    if (String(session.values[12] || '').trim().toUpperCase() !== 'DRAFT') return { status: 'error', message: 'Hanya draft yang dapat diterbitkan.' };
    const window = _cbtSrWindow_(session.values);
    if (window.end <= new Date()) return { status: 'error', message: 'Jadwal sesi sudah berlalu.' };
    const questions = _cbtSrPackageQuestions_(ss, session.values[10]);
    if (!questions.length) return { status: 'error', message: 'Paket soal belum tersedia.' };
    const participants = _cbtSrFindSessionParticipants_(ss, idSesi);
    if (!participants.length) return { status: 'error', message: 'Sesi belum memiliki peserta.' };
    const token = String(session.values[2] || '').trim().toUpperCase();
    const tokenSheet = ss.getSheetByName('Token');
    if (tokenSheet && tokenSheet.getLastRow() > 0) {
      const tokens = tokenSheet.getRange(1, 1, tokenSheet.getLastRow(), 1).getDisplayValues();
      if (tokens.some(function (r) { return String(r[0] || '').trim().toUpperCase() === token; })) {
        return { status: 'error', message: 'Token sesi sudah digunakan oleh token ujian lain.' };
      }
    }
    lock = LockService.getScriptLock();
    lock.waitLock(10000);
    const fresh = _cbtSrFindSession_(ss, idSesi, false);
    if (!fresh || String(fresh.values[12]).toUpperCase() !== 'DRAFT') return { status: 'error', message: 'Status draft berubah. Muat ulang daftar sesi.' };
    fresh.sheet.getRange(fresh.row, 13).setValue('TERBIT');
    fresh.sheet.getRange(fresh.row, 16).setValue(new Date());
    SpreadsheetApp.flush();
    return { status: 'success', message: 'Sesi berhasil diterbitkan dan tersedia untuk siswa terpilih.' };
  } catch (e) { return { status: 'error', message: e.message }; }
  finally { if (lock) { try { lock.releaseLock(); } catch (e) {} } }
}

function _cbtSrFindSessionParticipants_(ss, sessionId) {
  const sh = ss.getSheetByName('Peserta_Sesi_Ujian');
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().filter(function (r) {
    return String(r[0] || '').trim() === String(sessionId).trim() &&
      String(r[4] || '').trim().toUpperCase() === 'DISETUJUI';
  });
}

function _cbtSrStudentSchedules_(nis) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sessionSheet = ss.getSheetByName('Sesi_Ujian');
  const participantSheet = ss.getSheetByName('Peserta_Sesi_Ujian');
  if (!sessionSheet || !participantSheet || sessionSheet.getLastRow() < 2 || participantSheet.getLastRow() < 2) return [];
  const sessions = sessionSheet.getRange(2, 1, sessionSheet.getLastRow() - 1, 16).getValues();
  const participants = participantSheet.getRange(2, 1, participantSheet.getLastRow() - 1, 11).getValues();
  const now = new Date();
  const result = [];
  sessions.forEach(function (r) {
    if (String(r[12] || '').trim().toUpperCase() !== 'TERBIT') return;
    const participant = participants.find(function (p) {
      return String(p[0] || '').trim() === String(r[0] || '').trim() &&
        String(p[1] || '').trim() === String(nis || '').trim() &&
        ['DISETUJUI','BERJALAN','SELESAI','MENUNGGU_KOREKSI'].includes(String(p[4] || '').trim().toUpperCase());
    });
    if (!participant) return;
    let window;
    try { window = _cbtSrWindow_(r); } catch (e) { return; }
    const activeAttempt = _cbtSrExistingActiveAttempt_(ss, String(r[0]), String(nis || '').trim());
    const attempts = _cbtSrAttemptsForStudent_(ss, String(r[0]), String(nis || '').trim());
    const maximum = Math.max(1, Number(r[8]) || 1);
    let status = String(participant[4] || '').trim().toUpperCase();
    if (['SELESAI','MENUNGGU_KOREKSI'].includes(status)) {
      // status akhir peserta tetap ditampilkan sebagai riwayat sesi
    } else {
      try { _cbtSrValidateSessionEligibility_(ss, r, String(nis || '').trim()); }
      catch (eligibilityError) { return; }
      status = 'AKAN_DATANG';
      if (activeAttempt || (now >= window.start && now <= window.end && attempts.length < maximum)) status = 'DIBUKA';
      else if (attempts.length >= maximum) status = 'KESEMPATAN_HABIS';
      else if (now > window.end) status = 'WAKTU_HABIS';
    }
    result.push({
      idSesi: String(r[0]), token: String(r[2]), tokenInduk: String(r[1]),
      mapel: String(_cbtSrToken_(ss, r[1]).mapel), jenis: String(r[3]),
      tanggal: _tanggalJadwalString_(r[4]), jamMulai: window.startClock,
      jamSelesai: window.endClock, durasi: Number(r[7]) || 90,
      status: status, jumlahPercobaan: Number(participant[10]) || 0,
      batasPercobaan: Number(r[8]) || 1,
      nilaiTerbaik: participant[9] === '' ? null : Number(participant[9]),
      sortAt: window.start.getTime()
    });
  });
  result.sort(function (a, b) { return a.sortAt - b.sortAt; });
  result.forEach(function (item) { delete item.sortAt; });
  return result;
}


function _cbtSrKickAttempt_(nis, attemptId, actor) {
  if (!/^ATT-[A-Z0-9]{24}$/i.test(String(attemptId || '').trim())) return null;
  const cleanNis = String(nis || '').trim();
  const source = String(actor || '').trim();
  if (source !== 'Admin' && source !== 'Pengawas') return { status: 'error', message: 'Sumber tindakan tidak diizinkan.' };
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const attempt = _cbtSrFindAttempt_(ss, attemptId);
    if (!attempt || String(attempt.values[2] || '').trim() !== cleanNis) {
      return { status: 'error', message: 'Percobaan siswa tidak ditemukan.' };
    }
    const status = String(attempt.values[5] || '').trim().toUpperCase();
    if (status === 'KICKED') return { status: 'success', message: 'Sesi siswa sudah diakhiri sebelumnya.' };
    if (status !== 'PROSES') return { status: 'error', message: 'Percobaan ini sudah tidak aktif.' };
    const session = _cbtSrFindSession_(ss, attempt.values[1], false);
    if (!session) return { status: 'error', message: 'Sesi ujian tidak ditemukan.' };
    const window = _cbtSrWindow_(session.values);
    if (Date.now() <= window.end.getTime()) return { status: 'error', message: 'Sesi hanya dapat diakhiri setelah waktu masuk yang dijadwalkan berakhir.' };
    attempt.sheet.getRange(attempt.row, 6).setValue('KICKED');
    _cbtSrSetUsageStatus_(ss, cleanNis, attemptId, 'KICKED');
    const participant = _cbtSrFindParticipant_(ss, attempt.values[1], cleanNis);
    if (participant) participant.sheet.getRange(participant.row, 5).setValue('DIBATALKAN');
    const student = _cbtSrFindStudent_(ss, cleanNis);
    if (student) {
      student.sheet.getRange(student.row, 6, 1, 5).setValues([['', false, '', '', '']]);
      student.sheet.getRange(student.row, 11).setValue('');
    }
    const draft = ss.getSheetByName('Draft_Jawaban');
    if (draft && draft.getLastRow() > 1) {
      const rows = draft.getRange(2, 1, draft.getLastRow() - 1, 2).getDisplayValues();
      for (let i = rows.length - 1; i >= 0; i--) {
        if (String(rows[i][0] || '').trim() === cleanNis &&
            String(rows[i][1] || '').trim().toUpperCase() === String(attemptId).trim().toUpperCase()) {
          draft.getRange(i + 2, 6).setValue(new Date(Date.now() + 7 * 86400000));
        }
      }
    }
    SpreadsheetApp.flush();
    return { status: 'success', message: 'Sesi lanjutan diakhiri. Draft jawaban dipertahankan selama 7 hari.' };
  } catch (e) { return { status: 'error', message: e.message || 'Gagal mengakhiri sesi.' }; }
  finally { try { lock.releaseLock(); } catch (e) {} }
}

// =========================================================
// AKSES GURU: MONITORING & KOREKSI SESI SUSULAN / REMEDIAL
// =========================================================
function _cbtSrTeacherSessionAccess_(ss, usernameGuru, idSesi) {
  const session = _cbtSrFindSession_(ss, idSesi, false);
  if (!session) throw new Error('Sesi lanjutan tidak ditemukan.');
  const status = String(session.values[12] || '').trim().toUpperCase();
  if (['DRAFT', 'DIBATALKAN', 'ARSIP'].includes(status)) {
    throw new Error('Sesi ini belum tersedia untuk Guru.');
  }
  const token = _cbtSrToken_(ss, session.values[1]);
  if (!_cbtSrTeacherCanGrade_(ss, usernameGuru, token)) {
    throw new Error('Sesi ini berada di luar akses mata pelajaran, kelas, atau jurusan Anda.');
  }
  return { session: session, token: token };
}

function getSesiLanjutanGuru(usernameGuru) {
  try {
    const username = String(usernameGuru || '').trim();
    if (!username) return { status: 'error', message: 'Sesi Guru tidak valid.', items: [] };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sessionsSheet = ss.getSheetByName('Sesi_Ujian');
    const participantsSheet = ss.getSheetByName('Peserta_Sesi_Ujian');
    if (!sessionsSheet || !participantsSheet || sessionsSheet.getLastRow() < 2) {
      return { status: 'success', items: [] };
    }
    const sessions = sessionsSheet.getRange(2, 1, sessionsSheet.getLastRow() - 1, 16).getValues();
    const participants = participantsSheet.getLastRow() > 1
      ? participantsSheet.getRange(2, 1, participantsSheet.getLastRow() - 1, 11).getValues() : [];
    const items = [];
    sessions.forEach(function (row) {
      const status = String(row[12] || '').trim().toUpperCase();
      if (!row[0] || ['DRAFT', 'DIBATALKAN', 'ARSIP'].includes(status)) return;
      let token;
      try { token = _cbtSrToken_(ss, row[1]); } catch (e) { return; }
      if (!_cbtSrTeacherCanGrade_(ss, username, token)) return;
      const sessionId = String(row[0] || '').trim();
      const assigned = participants.filter(function (p) {
        return String(p[0] || '').trim() === sessionId &&
          !['DIBATALKAN', 'DITOLAK'].includes(String(p[4] || '').trim().toUpperCase());
      });
      const counts = { peserta: assigned.length, berjalan: 0, menungguKoreksi: 0, selesai: 0 };
      assigned.forEach(function (p) {
        const participantStatus = String(p[4] || '').trim().toUpperCase();
        if (participantStatus === 'BERJALAN') counts.berjalan++;
        else if (participantStatus === 'MENUNGGU_KOREKSI') counts.menungguKoreksi++;
        else if (participantStatus === 'SELESAI') counts.selesai++;
      });
      items.push({
        idSesi: sessionId, tokenInduk: String(row[1] || '').trim(),
        mapel: token.mapel, kelas: token.kelas, jurusan: token.jurusan,
        jenisSesi: String(row[3] || '').trim().toUpperCase(),
        tanggal: row[4] ? _tanggalJadwalString_(row[4]) : '',
        jamMulai: _cbtSrClock_(row[5]), jamSelesai: _cbtSrClock_(row[6]),
        durasiMenit: Number(row[7]) || 0, kkm: Number(row[11]) || 0,
        status: status, jumlahPeserta: counts.peserta,
        berjalan: counts.berjalan, menungguKoreksi: counts.menungguKoreksi,
        selesai: counts.selesai
      });
    });
    items.sort(function (a, b) {
      return String(b.tanggal).localeCompare(String(a.tanggal)) ||
        String(a.jamMulai).localeCompare(String(b.jamMulai));
    });
    return { status: 'success', items: items };
  } catch (e) {
    console.error('getSesiLanjutanGuru:', e);
    return { status: 'error', message: e.message || 'Gagal memuat sesi lanjutan.', items: [] };
  }
}

function getPesertaSesiLanjutanGuru(usernameGuru, idSesi) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const access = _cbtSrTeacherSessionAccess_(ss, usernameGuru, idSesi);
    const sessionId = String(access.session.values[0] || '').trim();
    const participantSheet = ss.getSheetByName('Peserta_Sesi_Ujian');
    const attemptSheet = ss.getSheetByName('Percobaan_Ujian');
    if (!participantSheet || participantSheet.getLastRow() < 2) return { status: 'success', items: [] };
    const participantRows = participantSheet.getRange(2, 1, participantSheet.getLastRow() - 1, 11).getValues();
    const attemptRows = attemptSheet && attemptSheet.getLastRow() > 1
      ? attemptSheet.getRange(2, 1, attemptSheet.getLastRow() - 1, 12).getValues() : [];
    const items = [];
    participantRows.forEach(function (p) {
      if (String(p[0] || '').trim() !== sessionId ||
          ['DIBATALKAN', 'DITOLAK'].includes(String(p[4] || '').trim().toUpperCase())) return;
      const nis = String(p[1] || '').trim();
      const attempts = attemptRows.filter(function (a) {
        return String(a[1] || '').trim() === sessionId && String(a[2] || '').trim() === nis;
      }).sort(function (a, b) { return (Number(a[3]) || 0) - (Number(b[3]) || 0); });
      const latest = attempts.length ? attempts[attempts.length - 1] : null;
      const attemptStatus = latest ? String(latest[5] || '').trim().toUpperCase() : '';
      const participantStatus = String(p[4] || '').trim().toUpperCase();
      let status = participantStatus || 'DISETUJUI';
      if (attemptStatus === 'MENUNGGU_KOREKSI') status = 'MENUNGGU_KOREKSI';
      else if (attemptStatus === 'PROSES') status = 'BERJALAN';
      else if (attemptStatus === 'SELESAI') status = 'SELESAI';
      else if (attemptStatus === 'KEDALUWARSA' || attemptStatus === 'KICKED') status = attemptStatus;
      items.push({
        nis: nis, nama: String(p[2] || nis), kelas: String(p[3] || '-'),
        status: status, alasanKetidakhadiran: String(p[5] || ''),
        jumlahPercobaan: attempts.length,
        nilaiInduk: p[8] === '' ? null : Number(p[8]),
        nilaiTerbaik: p[9] === '' ? null : Number(p[9]),
        attemptId: latest ? String(latest[0] || '') : '',
        statusPercobaan: attemptStatus,
        nilaiPG: latest && latest[8] !== '' ? Number(latest[8]) : null,
        nilaiEsai: latest && latest[9] !== '' ? Number(latest[9]) : null,
        nilaiAkhir: latest && latest[10] !== '' ? Number(latest[10]) : null
      });
    });
    items.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama), 'id'); });
    return { status: 'success', items: items };
  } catch (e) {
    console.error('getPesertaSesiLanjutanGuru:', e);
    return { status: 'error', message: e.message || 'Gagal memuat peserta sesi.', items: [] };
  }
}

function getKoreksiEsaiSesiLanjutanGuru(usernameGuru, idSesi) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    _cbtSrTeacherSessionAccess_(ss, usernameGuru, idSesi);
    const items = _cbtSrGetEssayCorrectionItems_(ss, usernameGuru).filter(function (item) {
      return String(item.idSesi || '').trim() === String(idSesi || '').trim();
    });
    return { status: 'success', items: items };
  } catch (e) {
    console.error('getKoreksiEsaiSesiLanjutanGuru:', e);
    return { status: 'error', message: e.message || 'Gagal memuat koreksi esai.', items: [] };
  }
}

function simpanNilaiEsaiSesiLanjutanGuru(usernameGuru, data) {
  try {
    data = data || {};
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const access = _cbtSrTeacherSessionAccess_(ss, usernameGuru, data.idSesi);
    const attempt = _cbtSrFindAttempt_(ss, data.attemptId);
    if (!attempt || String(attempt.values[1] || '').trim() !== String(access.session.values[0] || '').trim()) {
      return { status: 'error', message: 'Percobaan tidak termasuk dalam sesi yang dipilih.' };
    }
    return _cbtSrUpdateEssayGrade_(
      data.nis, data.idSoal, data.nilai, access.token.mapel, usernameGuru, data.attemptId
    );
  } catch (e) {
    console.error('simpanNilaiEsaiSesiLanjutanGuru:', e);
    return { status: 'error', message: e.message || 'Nilai esai gagal disimpan.' };
  }
}
