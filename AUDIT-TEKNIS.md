# Audit Teknis — Ujian Online SMK Turiday

Tanggal: 28 November 2026

## Deployment
- Project Vercel: `ujian-online-smk-turiday`
- Production deployment: `dpl_Ay4tqFidTJB94QnzRH44Nc6mFUrf`
- Status build: `READY`
- URL: https://ujian-online-smk-turiday.vercel.app
- Isi deployment: `index.html`, enam halaman dashboard, `api/gas.js`, dan `vercel.json`.
- `Code.gs` dan dump sumber asli tidak dipublikasikan pada deployment.

## Temuan dan perbaikan yang diterapkan pada kode
1. Semua halaman dialihkan dari pemanggilan browser langsung ke Apps Script ke `POST /api/gas` di Vercel.
2. Fungsi API Vercel memakai allowlist, memvalidasi action login/logout/RPC, memvalidasi URL upstream Apps Script, menolak RPC tanpa session token, dan tidak membuka CORS.
3. Backend Apps Script `Code.gs` ditambah `doPost` dengan shared secret server-to-server, sesi di Script Cache, serta allowlist fungsi berbeda untuk siswa, guru, admin, dan pengawas.
4. Identitas siswa/guru/pengawas diikat ulang ke identitas sesi; pengawas dibatasi ke ruang tugas; penilaian esai memeriksa akses mapel/kelas guru.
5. Password baru memakai HMAC-SHA256 dengan salt acak dan pepper yang disimpan di Script Properties. Password lama/plaintext atau SHA-256 lama diterima untuk login pertama lalu di-upgrade.
6. Password tidak lagi dikirim pada data akun yang dikembalikan ke browser. Fungsi listing mengembalikan string kosong untuk field password.
7. Submit ujian memakai Script Lock, memvalidasi token penggunaan berstatus `PROSES`, memeriksa kelas/jurusan, menghitung ulang skor PG di server, memfilter jawaban, serta memasang marker token untuk menghindari duplikasi saat retry.
8. Definisi global ganda yang teridentifikasi dihapus pada salinan patch.

## Hasil pengujian lokal
- `node --check` untuk `api/gas.js`, test suite, dan salinan `Code.gs`: lulus.
- JavaScript inline pada seluruh halaman HTML: lulus pemeriksaan sintaks.
- API smoke tests: 14 lulus (konfigurasi, method, URL, action, allowlist, session, login, RPC, logout, respons upstream, timeout).
- Semua pemanggilan `google.script.run` yang terdeteksi pada halaman role cocok dengan allowlist Apps Script role masing-masing.

## Aktivasi yang masih wajib
Environment Variables project Vercel saat ini belum berisi `GAS_WEBAPP_URL` dan `GAS_API_SECRET`. API sengaja gagal tertutup dengan status `503 BACKEND_NOT_CONFIGURED` sampai kedua nilai diisi.

1. Backup project Apps Script dan spreadsheet.
2. Pasang `Code.gs` dari paket ini pada project Apps Script yang sebenarnya, tanpa menghapus file `.gs` lain yang berisi library/fungsi lain yang diperlukan.
3. Jalankan `generateVercelApiSecret()` satu kali dari editor Apps Script. Ambil nilai `VERCEL_API_SECRET` dari Script Properties.
4. Deploy Web App Apps Script dengan Execute as `Me`, access `Anyone`, lalu salin URL `/exec`.
5. Tambahkan `GAS_WEBAPP_URL` dan `GAS_API_SECRET` pada Production dan Preview Environment Variables Vercel.
6. Redeploy dan lakukan uji end-to-end dengan akun uji pada semua role. Jangan gunakan untuk ujian langsung sebelum simpan jawaban, timer, token, upload, koreksi, monitoring, dan alur logout diuji berhasil.

## Batasan yang belum bisa diverifikasi dari luar project pemilik
- Belum ada akses eksekusi ke Apps Script milik pemilik, jadi patch `Code.gs` belum dipasang atau dideploy ke Google.
- Belum ada URL `/exec` dan secret yang dapat dipasang di Vercel.
- Belum dilakukan pengujian terhadap spreadsheet/Drive nyata atau akun pengguna sebenarnya.
- Upload gambar dari sistem asal masih menggunakan link Drive `ANYONE_WITH_LINK`; tinjau apakah gambar jawaban boleh diakses oleh siapa pun yang memiliki link.
