# Standar UX State — CBT Turiday

Seluruh teks antarmuka untuk status di bawah menggunakan Bahasa Indonesia. Aset bersama:
- `/assets/cbt-ux-states.css`
- `/assets/cbt-ux-states.js`

Keduanya dimuat pada Portal, Login, Siswa, Guru, Admin, Pengawas, dan halaman awal.

## API bersama

- `CBTUX.loading('Sedang memuat data...')` mengembalikan objek dengan `done()` untuk menutup indikator.
- `CBTUX.success('Data berhasil disimpan.')` menampilkan konfirmasi.
- `CBTUX.error('Data gagal disimpan.', { retry: fungsiCobaLagi })` menampilkan kesalahan dan tindakan pemulihan.
- `CBTUX.empty(elemen, { title, description, actionLabel, onAction })` menampilkan kondisi kosong dengan langkah berikutnya.
- `CBTUX.skeleton(elemen, { rows: 4, avatar: false })` menampilkan kerangka; panggil `CBTUX.restoreSkeleton(elemen)` setelah data siap.
- `CBTUX.setDisabledReason(tombol, 'Lengkapi data wajib terlebih dahulu.')` memberi alasan yang dapat dibaca pengguna.
- `CBTUX.setButtonBusy(tombol, 'Sedang menyimpan...')` dan `CBTUX.restoreButton(tombol)` mencegah klik berulang pada aksi tertentu.
- `CBTUX.formBusy(form)` dan `CBTUX.formDone(form)` mengunci/membuka formulir. Form yang menggunakan penguncian otomatis dapat diberi atribut `data-cbt-guard`.

## Atribut deklaratif

- `data-cbt-empty`: isi kondisi kosong ketika wadah memang belum memiliki konten. Judul/deskripsi dapat diatur melalui `data-cbt-empty-title` dan `data-cbt-empty-description`.
- `data-cbt-skeleton`: tampilkan skeleton saat halaman mulai dibuka. Gunakan `data-cbt-skeleton-rows` untuk jumlah baris dan `data-cbt-skeleton-avatar="true"` untuk pola avatar.
- `data-cbt-disabled-reason="..." `: tampilkan penjelasan saat tombol/aksi dinonaktifkan.
- `data-cbt-once`: kunci tombol segera setelah diklik.
- `data-cbt-loading="..." `: tampilkan status memproses; tombol dipulihkan otomatis setelah 30 detik atau melalui API.
- `data-cbt-guard`: cegah pengiriman formulir yang sama dua kali.

## Perilaku otomatis

- Permintaan ke endpoint `/api/gas` menampilkan garis progres hanya ketika proses berlangsung lebih dari 260 ms; tidak menampilkan persentase buatan.
- Saat perangkat kehilangan koneksi, halaman yang sudah tampil tidak dibersihkan. Pita offline menjelaskan bahwa perubahan belum dapat disimpan.
- Saat koneksi pulih, pita offline ditutup dan pemberitahuan pemulihan ditampilkan.
- Lapisan ini tidak menyimpan data pribadi atau nilai ujian ke cache offline.

## Pedoman integrasi

Pemanggilan `success`, `error`, `empty`, `skeleton`, dan alasan tombol nonaktif perlu ditempatkan pada callback komponen sesuai hasil nyata dari prosesnya. Jangan menampilkan pesan berhasil sebelum server mengonfirmasi penyimpanan. Jangan menampilkan progres persentase kecuali server benar-benar melaporkan progres.
