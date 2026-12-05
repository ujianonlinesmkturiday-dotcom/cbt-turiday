const ALLOWED_FUNCTIONS = new Set([
  'cekLoginServer', 'logoutCbtSession', 'cekToken', 'checkSiswaLocked', 'getAksesSiswa', 'getUjianSekaligus', 'getDraftJawabanUjian', 'saveDraftJawabanUjian', 'lockSiswa',
  'submitUjian', 'updateStudentActivity', 'uploadJawabanGambar',
  'checkIsPengujiPkl', 'getAnalisisButirSoal', 'getArsipKoreksi', 'getArsipSoal', 'getDaftarTahunAjaran',
  'getDiaksesGuru', 'getIdentitasSekolah', 'getListKoreksi', 'getMapelAksesGuru', 'getMasterMapel',
  'getRekapArsipNilai', 'getRekapNilai', 'getRekapNilaiPkl', 'getRiwayatAnalisis', 'getSiswaKelas12',
  'getSoalById', 'getBankSoal', 'hapusRiwayatAnalisis', 'hapusSoalBulk', 'hapusSoalById',
  'simpanRiwayatAnalisis', 'simpanSoalDariExcel', 'simpanSoalDenganGambarBase64', 'submitNilaiPkl',
  'updateAkun', 'updateNilaiEsai', 'updateSoalDenganGambar',
  'getSesiLanjutanGuru', 'getPesertaSesiLanjutanGuru', 'getKoreksiEsaiSesiLanjutanGuru', 'simpanNilaiEsaiSesiLanjutanGuru',
  'aktifkanUlangArsip', 'arsipkanPeriode', 'aturAksesSiswa', 'bersihkanUjianSalahKelas', 'bukaKunciSemuaSiswaAdmin', 'bukaKunciServer',
  'enableTokenUlang', 'getAkunData', 'getAkunSiswa', 'getArsipAdminPage', 'getDaftarToken', 'initModulSusulanRemedialAdmin', 'getUjianIndukSusulanRemedialAdmin', 'simpanKonfigurasiUjianIndukAdmin', 'getKandidatSusulanAdmin', 'getKandidatRemedialAdmin', 'getSoalUjianIndukAdmin', 'getPaketUjianAdmin', 'buatPaketUjianAdmin', 'getSesiUjianAdmin', 'buatDraftSesiLanjutanAdmin', 'batalkanDraftSesiLanjutanAdmin', 'terbitkanSesiLanjutanAdmin', 'getJadwalUjianSiswa', 'getDataMonitoring',
  'getListAksesSementara', 'getMapelList', 'getOverviewRealtime', 'getRiwayatPenggunaanToken',
  'getRiwayatSiswa', 'getSiswaNonAktif', 'getStatusPengawasRealtime', 'getStatusUploadPerGuru', 'hapusAkun',
  'hapusToken', 'hapusTokenMaster', 'hapusTokenRiwayat', 'resetTokenSiswa', 'setStatusSiswa',
  'setTahunAjaranAktif', 'simpanAkunBaru', 'simpanAkunBaruSiswa', 'simpanIdentitasSekolah',
  'simpanPengaturan', 'simpanToken', 'toggleStatusToken', 'updateAkunSiswa', 'updateToken',
  'getDataMonitoringPengawas', 'getJadwalPengawas', 'getRuangPengawasHariIni', 'kickSesiUjian', 'buatBackupDataManual', 'aktifkanBackupOtomatis', 'getDaftarBackupData', 'pulihkanBackupData', 'buatNotifikasiAdmin', 'getNotifikasiAdmin', 'getInsidenAdmin', 'tandaiInsidenDitangani', 'getNotifikasiSaya', 'tandaiNotifikasiDibaca', 'getStatusKesehatanServer', 'aktifkanNotifikasiJadwal', 'getStatusNotifikasiJadwal', 'logPengawasActivity', 'setPengawasOffline'
]);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, message: 'Method not allowed.' });
  }

  const gasUrl = process.env.GAS_WEBAPP_URL;
  const secret = process.env.GAS_API_SECRET;
  if (!gasUrl || !secret) {
    return res.status(503).json({
      ok: false,
      code: 'BACKEND_NOT_CONFIGURED',
      message: 'Backend Apps Script belum dikonfigurasi. Atur GAS_WEBAPP_URL dan GAS_API_SECRET di Vercel Environment Variables.'
    });
  }

  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(gasUrl)) {
    return res.status(500).json({
      ok: false,
      code: 'BAD_BACKEND_URL',
      message: 'GAS_WEBAPP_URL harus berupa URL Web App Apps Script yang berakhiran /exec.'
    });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (_err) {
    return res.status(400).json({ ok: false, code: 'BAD_JSON', message: 'Format JSON tidak valid.' });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ ok: false, code: 'BAD_REQUEST', message: 'Format permintaan tidak valid.' });
  }

  const action = String(body.action || 'rpc');
  const functionName = String(body.functionName || '');
  const args = Array.isArray(body.args) ? body.args : [];

  if (!['login', 'logout', 'rpc', 'public_identity'].includes(action)) {
    return res.status(400).json({ ok: false, code: 'BAD_ACTION', message: 'Jenis permintaan tidak dikenal.' });
  }
  if (action === 'public_identity' && (functionName !== 'getPublicIdentitasSekolah' || args.length !== 0)) {
    return res.status(400).json({ ok: false, code: 'BAD_PUBLIC_IDENTITY_REQUEST', message: 'Permintaan identitas publik tidak valid.' });
  }
  if (action !== 'public_identity' && !ALLOWED_FUNCTIONS.has(functionName)) {
    return res.status(400).json({ ok: false, code: 'FUNCTION_NOT_ALLOWED', message: 'Fungsi tidak tersedia melalui API.' });
  }
  if (action === 'login' && (functionName !== 'cekLoginServer' || args.length !== 3)) {
    return res.status(400).json({ ok: false, code: 'BAD_LOGIN_REQUEST', message: 'Permintaan login tidak valid.' });
  }
  if (action === 'logout' && (functionName !== 'logoutCbtSession' || !body.sessionToken)) {
    return res.status(400).json({ ok: false, code: 'BAD_LOGOUT_REQUEST', message: 'Permintaan logout tidak valid.' });
  }
  if (action === 'rpc' && !body.sessionToken) {
    return res.status(401).json({ ok: false, code: 'AUTH_EXPIRED', message: 'Silakan login kembali.' });
  }

  const requestStartedAt = Date.now();
  try {
    const payload = {
      action,
      functionName,
      args,
      sessionToken: String(body.sessionToken || ''),
      secret
    };
    // Apps Script ContentService mengirim respons melalui redirect ke
    // script.googleusercontent.com. Ikuti redirect itu sebagai GET eksplisit
    // agar body POST tidak dikirim ulang ke URL hasil redirect.
    let upstream = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      redirect: 'manual',
      signal: AbortSignal.timeout(28000)
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      const redirectLocation = upstream.headers.get('location');
      if (!redirectLocation) {
        return res.status(502).json({ ok: false, code: 'GAS_REDIRECT_NO_LOCATION', message: 'Apps Script mengalihkan respons tanpa alamat tujuan. Periksa publikasi Web App.' });
      }
      const redirectUrl = new URL(redirectLocation, gasUrl);
      if (!/(^|\.)googleusercontent\.com$/i.test(redirectUrl.hostname)) {
        return res.status(502).json({ ok: false, code: 'GAS_REDIRECT_UNTRUSTED', message: 'Alamat pengalihan Apps Script tidak dikenali.' });
      }
      upstream = await fetch(redirectUrl.toString(), {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        redirect: 'follow',
        signal: AbortSignal.timeout(28000)
      });
    }
    const raw = await upstream.text();
    let data;
    try {
      data = JSON.parse(raw);
    } catch (_err) {
      const contentType = upstream.headers.get('content-type') || 'tidak diketahui';
      let responseHost = '';
      try { responseHost = new URL(upstream.url).hostname; } catch (_ignored) {}
      const htmlLower = raw.toLowerCase();
      // Klasifikasi respons Google tanpa menyimpan isi HTML, URL bertoken, atau data pengguna.
      const pageType =
        /script function not found|doPost/i.test(htmlLower) ? 'missing_webapp_handler' :
        /accounts\\.google\\.com|servicelogin|sign in to continue/i.test(htmlLower) ? 'google_signin' :
        /too many|quota|rate limit|invoked too many/i.test(htmlLower) ? 'quota_or_rate_limit' :
        /authorization required|you do not have permission|access denied/i.test(htmlLower) ? 'access_denied' :
        /temporarily unavailable|try again later|internal error/i.test(htmlLower) ? 'temporary_google_error' :
        /exception|script error/i.test(htmlLower) ? 'apps_script_exception_page' :
        'unclassified_html';
      // Catat metadata saja; jangan log body, URL tokenized Google, kredensial, atau data siswa.
      console.error('[GAS_PROXY_BAD_RESPONSE]', JSON.stringify({
        action,
        functionName,
        upstreamStatus: upstream.status,
        contentType,
        responseHost,
        responseChars: raw.length,
        pageType
      }));
      return res.status(502).json({
        ok: false,
        code: 'BAD_GAS_RESPONSE',
        message: 'Apps Script tidak mengirim JSON (HTTP ' + upstream.status + ', ' + contentType + '). Pastikan Web App menjalankan versi terbaru, aksesnya disetel ke siapa saja, dan fungsi doPost tersedia.'
      });
    }
    const elapsedMs = Date.now() - requestStartedAt;
    if (elapsedMs >= 2500) {
      console.warn('[GAS_PROXY_SLOW]', JSON.stringify({
        action,
        functionName,
        elapsedMs,
        upstreamStatus: upstream.status,
        resultStatus: data && data.result && data.result.status ? data.result.status : ''
      }));
    }
    if (!upstream.ok && data.ok !== false) {
      return res.status(502).json({ ok: false, code: 'GAS_UPSTREAM_ERROR', message: 'Apps Script mengembalikan HTTP ' + upstream.status });
    }
    return res.status(200).json(data);
  } catch (err) {
    const timeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    console.error('[GAS_PROXY_FAILURE]', JSON.stringify({
      action,
      functionName,
      elapsedMs: Date.now() - requestStartedAt,
      code: timeout ? 'GAS_TIMEOUT' : 'GAS_CONNECTION_ERROR',
      errorName: (err && err.name) || 'Error'
    }));
    return res.status(timeout ? 504 : 502).json({
      ok: false,
      code: timeout ? 'GAS_TIMEOUT' : 'GAS_CONNECTION_ERROR',
      message: timeout ? 'Apps Script tidak merespons dalam batas waktu.' : 'Tidak dapat menghubungi backend Apps Script.'
    });
  }
};

module.exports.config = { api: { bodyParser: { sizeLimit: '4mb' } } };
