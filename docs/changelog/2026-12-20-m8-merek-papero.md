# M8 · Merek Papero dan persiapan deploy

| | |
| --- | --- |
| Tanggal selesai | 2026-12-20 |
| Fase PRD | v1 |
| Commit | `beed6fe` s.d. commit changelog ini (15 commit) |

## Ringkasan

Aplikasi kini bernama **Papero**, dengan logo, warna, dan gaya bahasa sendiri. Cara pakainya tidak berubah. Kodenya juga siap di-deploy ke hosting gratis.

## Ditambahkan

- **Logo dan ikon**: simbol kertas terlipat berbentuk P di aplikasi, tab browser, dan layar utama iPhone. (`6503459`)
- **Panduan merek**: [docs/branding.md](../branding.md) berisi logo, palet HEX, tipografi, komponen, gaya bahasa, arah landing page, dan aset media sosial.

## Diubah

- **Nama**: dari nama kerja `pdf-scan-like` menjadi Papero, termasuk di metadata PDF hasil export dan alamat deploy. (`dc53ce1`)
- **Teks layar awal**: kini memakai tagline "Scan. Rapikan. Tanda tangani. Beres." dan janji "File Anda tetap di perangkat ini". (`dc53ce1`)
- **Warna**: sebelumnya biru dipakai untuk tombol utama dan pilihan aktif sekaligus; sekarang tombol utama navy dan pilihan aktif hijau, agar aksi utama langsung terlihat. Latar menjadi putih hangat. (`92df4b6`)
- **Judul**: memakai Inter Display. (`92df4b6`)

## Dihapus

Tidak ada.

## Diperbaiki

- Tab yang sudah terbuka tetap bisa mengimpor dan mengekspor setelah versi baru di-deploy. (`e3707ad`)

## Teknis

- **Nama penyimpanan lokal sengaja tidak diganti**, agar tanda tangan dan pengaturan yang sudah tersimpan tidak hilang. (`dc53ce1`)
- **Konfigurasi Cloudflare** tanpa kode server ([rencana deploy](../deploy-plan.md)). (`4960a99`)
- **Tanpa dependency baru.** Inter Display sudah ada di paket Inter; layar awal mengunduh satu font tambahan sebesar 73 KB. JS awal tetap sekitar 193 KB gzip.
- **Tes:** 177 tes unit/komponen dan 42 skenario E2E × 2 perangkat (2 di antaranya khusus satu perangkat), ditambah 2 tes performa. Tes cubit dua jari kini juga memastikan tidak ada langkah undo tersisa, dan tes zoom anotasi dibuat lebih stabil. (`6fc45aa`, `f34a93e`)

## Ditunda ke tahapan berikutnya

- **Deploy pertama** dan domain, menunggu pemilik repo.
- **Gambar pratinjau tautan** sudah dibuat, tetapi baru bisa dipasang setelah domain ada.
- **Pengecekan nama** "Papero" sebagai merek dagang, domain, dan akun media sosial.
- **Uji di Safari/Firefox**, serta hal lain yang tertunda di M7.
