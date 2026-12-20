# M7 · Multi-dokumen dan tampilan

| | |
| --- | --- |
| Tanggal selesai | 2026-12-20 |
| Fase PRD | v1 |
| Commit | `8dcef49` s.d. commit changelog ini (9 commit) |

## Ringkasan

Pengguna kini bisa mengerjakan beberapa dokumen dalam satu sesi: "Dokumen baru" memulai lagi dari layar upload tanpa menutup dokumen sebelumnya. Hasil edit bisa dibandingkan dengan halaman aslinya lewat satu toggle, halaman bisa diperbesar sampai 400%, dan halaman bisa dihapus langsung dari thumbnail.

## Ditambahkan

- **F21 Multi-dokumen**:
  - daftar "Dokumen saya" berisi thumbnail, nama, jumlah halaman, ukuran, dan jam dibuat;
  - tiap dokumen punya halaman dan riwayat undo sendiri;
  - menghapus dokumen meminta konfirmasi, lalu membebaskan memorinya;
  - file yang dilepas di daftar dokumen memulai dokumen baru;
  - dokumen hanya bertahan selama tab terbuka, dan daftar memberi tahu hal itu.

  (`2b83273`, `4fb670b`)
- **F22 Bandingkan sebelum/sesudah**: toggle di kanan atas halaman (atau tombol `B`) menampilkan halaman saat diunggah, tanpa crop dan filter otomatis. Kembali ke "Sesudah" sendiri begitu halaman diedit. (`69c1af0`)
- **F23 Zoom** 100–400% lewat tombol, `+`/`-`/`0`, Ctrl+scroll, dan cubit dua jari, juga saat memotong, memberi anotasi, dan menempel tanda tangan. Halaman dirender ulang agar tetap tajam. (`306cab9`)

## Diubah

- **F14 Hapus halaman**: sebelumnya hanya lewat menu halaman dan tombol Delete; sekarang juga lewat tombol di thumbnail, karena menu itu sulit ditemukan. Di layar sentuh, tombol muncul pada halaman terpilih. (`8dcef49`)
- **Top bar**: kini berisi "Dokumen saya" dan "Dokumen baru". Di HP, "Dokumen baru" ada di daftar dokumen, dan tombol bahasa hanya ada di layar awal dan daftar dokumen, karena top bar HP tidak cukup lebar. (`4fb670b`)

## Dihapus

Tidak ada.

## Diperbaiki

Tidak ada.

## Teknis

- **Satu store aktif.** Store dokumen tetap berisi dokumen yang terbuka, dan isinya ditukar saat berpindah, sehingga semua alat tidak berubah. Dokumen lain menunggu di `useLibraryStore`. (`2b83273`)
- **Impor terikat ke dokumennya.** File Word yang masih dikonversi masuk ke dokumen asalnya walaupun pengguna sudah berpindah, dan notifikasi "Urungkan" hilang saat berpindah agar tidak mengenai dokumen lain. (`4fb670b`)
- **Memori zoom.** Render zoom dibatasi 16 MP (8 MP di layar sentuh) dan tidak masuk cache. (`306cab9`)
- **Tanpa dependency baru.** JS awal 192 KB gzip (sebelumnya 189 KB).
- **Tes:** 177 tes unit/komponen dan 39 skenario E2E × 2 perangkat (2 di antaranya khusus satu perangkat), ditambah 2 tes performa. Export 20 halaman tetap di bawah 10 detik. Tes privasi dan audit aksesibilitas kini mencakup daftar dokumen.

## Ditunda ke tahapan berikutnya

- **Multi-select halaman** untuk hapus atau putar massal (F14).
- **Ganti nama dokumen** dan pencarian di daftar dokumen.
- **Autosave (Dexie + OPFS)**, yang juga akan membuat daftar dokumen bertahan setelah tab ditutup, dan **PWA/offline**.
- **Uji di Safari/Firefox**, termasuk cubit dua jari di iPhone; sejauh ini hanya diuji di Chromium.
- **HEIC di Chrome/Firefox** masih menunggu persetujuan lisensi libheif-js (LGPL-3.0).
