# Ujian Online SMK Turiday — paket migrasi Vercel

Paket ini memindahkan tampilan login dan enam dashboard dari Google Apps Script ke Vercel. Google Sheets dan Google Drive tetap menjadi penyimpanan melalui API server-side Apps Script sampai migrasi database tersendiri dilakukan.

## Struktur
- `index.html`, `login.html`, `student.html`, `admin.html`, `teacher.html`, `invigilator.html`, `portal.html`: halaman portal dan dashboard.
- `api/gas.js`: fungsi server Vercel yang meneruskan permintaan ke Web App Apps Script; hanya fungsi yang diizinkan yang dapat diteruskan.
- `assets/gas-bridge.js`, `assets/auth-guard.js`: bridge kompatibilitas halaman lama dan pemeriksaan role di sisi antarmuka. Otorisasi sebenarnya tetap dilakukan ulang di Apps Script.
- `Code.gs`: backend Apps Script hasil patch. File ini **tidak** dimasukkan ke deployment publik Vercel.
- `INSTALLASI-GAS.md`: langkah pemasangan backend dan pengaturan secret.

## Status
Vercel Production sudah dibangun dengan halaman login/dashboard dan endpoint API. API akan mengembalikan `503 BACKEND_NOT_CONFIGURED` sampai `GAS_WEBAPP_URL` dan `GAS_API_SECRET` ditambahkan ke Environment Variables Vercel. Oleh karena itu aplikasi belum siap dipakai untuk ujian langsung.

## Uji cabang Susulan & Remedial — wajib memakai sandbox

**Jangan memasang cabang fitur ini pada Apps Script atau spreadsheet yang dipakai website Production.** File `Code.gs` masih memiliki ID spreadsheet dan folder gambar dari konfigurasi sumber. Pengujian harus menggunakan salinan yang terpisah.

1. Buat salinan spreadsheet CBT Turiday di Google Drive, termasuk semua tab dan struktur datanya. Buat juga salinan folder gambar yang digunakan soal.
2. Buat project Apps Script terpisah untuk sandbox. Salin kode backend yang diperlukan dari project asal, lalu pada `Code.gs` sandbox ganti `SPREADSHEET_ID` dan `FOLDER_ID_GAMBAR` agar menunjuk ke dua salinan tersebut. Jangan mengirim ID atau secret ke chat.
3. Buat Script Property `VERCEL_API_SECRET` khusus sandbox, lalu deploy sebagai Web App terpisah. Jangan mengubah deployment Web App produksi.
4. Arahkan konfigurasi lokal (`.env.local`) atau Environment Vercel **Development/Preview** ke URL Web App dan secret sandbox. Jangan mengubah Environment **Production**.
5. Buka dashboard Admin sandbox lalu tab **Susulan & Remedial**. Pemanggilan inisialisasi akan membuat tujuh sheet modul secara otomatis, termasuk `Nilai_Esai_Percobaan`. Jangan membuat atau mengubah header sheet ini secara manual.
6. Uji alur Admin dengan akun tiruan: pilih token ujian induk, simpan KKM/durasi, buat snapshot paket, pilih kandidat, buat draft, lalu terbitkan sesi.
7. Uji alur Guru dengan akun tiruan yang memiliki baris sesuai di `Akses_Guru`. Pastikan Guru hanya melihat sesi `TERBIT` yang cocok dengan mapel/kelas/jurusannya, dapat melihat progres peserta, dan dapat mengoreksi esai.
8. Periksa sinkronisasi setelah koreksi: nilai akhir, nilai terbaik, jumlah percobaan, dan status peserta harus berubah di data sesi yang sama. Jalankan juga `node test-api.cjs` untuk memeriksa allowlist RPC Admin, Siswa, dan Guru.

Jika salinan spreadsheet atau folder gambar belum tersedia, hentikan pengujian backend. Jangan menekan inisialisasi modul saat konfigurasi masih menunjuk ke data produksi.

## Persiapan backend wajib
1. Backup project Apps Script dan spreadsheet sebelum mengganti backend.
2. Ganti isi `Code.gs` utama di Apps Script dengan file `Code.gs` di paket ini. Tambahkan file script baru bernama `SesiUjian.gs` dan salin isi file `SesiUjian.gs` dari paket ini. Jangan menghapus file `.gs` tambahan lain yang memang diperlukan project asal.
3. Jalankan `generateVercelApiSecret()` sekali dari editor Apps Script. Secret disimpan sebagai Script Property bernama `VERCEL_API_SECRET`; salin dari Project Settings → Script Properties, jangan masukkan ke kode frontend atau chat.
4. Deploy sebagai Web App dengan Execute as `Me` dan akses `Anyone`. Salin URL `/exec`.
5. Atur dua environment variables pada project Vercel untuk Production dan Preview:
   - `GAS_WEBAPP_URL` = URL Web App `/exec`.
   - `GAS_API_SECRET` = nilai `VERCEL_API_SECRET`.
6. Redeploy Vercel lalu uji setiap role menggunakan akun uji: login/logout, token, pengambilan soal, heartbeat, submit/idempotensi, upload esai, koreksi, monitoring, dan akses ruang pengawas.

## Perbaikan utama pada patch
- Mengganti pemanggilan langsung browser-ke-GAS dengan API server-side Vercel.
- Session token disimpan di server Apps Script Cache; sesi role diverifikasi untuk setiap RPC.
- Allowlist fungsi per role (admin, guru, pengawas, siswa) dan ikatan identitas siswa/guru/pengawas pada sesi.
- Password baru disimpan sebagai HMAC-SHA256 dengan salt acak dan pepper Script Properties; password lama diterima untuk login pertama lalu di-upgrade. Backup data sebelum migrasi password.
- Password tidak lagi dikirim ke dashboard atau dicatat ke log.
- Pembatasan akses guru untuk koreksi, rekap dan pengelolaan soal; pengawas dibatasi ke ruang bertugas.
- Submit ujian dilindungi lock, pemeriksaan status token, dan marker idempotensi agar retry tidak membuat jawaban ganda.

## Catatan
- Penyimpanan masih memakai kuota dan izin Apps Script/Sheets/Drive.
- Fitur upload gambar dari sistem asal masih membuat tautan Drive yang dapat diakses siapa pun yang memiliki tautannya; tinjau kebijakan data sebelum ujian berjalan.
- Belum dilakukan uji end-to-end terhadap spreadsheet dan akun sebenarnya karena URL Web App dan secret belum tersedia di project Vercel.
- Jangan gunakan deployment ini untuk ujian aktif sebelum seluruh tes di atas lulus.
