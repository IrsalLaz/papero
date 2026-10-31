# M1 · Fondasi dan upload

| | |
| --- | --- |
| Tanggal selesai | 2026-10-31 |
| Fase PRD | MVP |
| Commit | `a36d3ae` s.d. `ebbf99e` (37 commit) |

## Ringkasan

Pengguna kini bisa mengunggah PDF dan gambar dengan memilih file atau menariknya ke jendela, lalu melihat halaman serta mengurutkan, menggandakan, dan menghapusnya dengan undo/redo. Semua diproses di browser. Tombol Export sudah ada di posisi akhirnya, tetapi baru aktif di M2.

## Ditambahkan

- **F01 Upload PDF**: pilih file atau tarik ke mana saja di jendela, banyak file sekaligus. PDF berpassword memunculkan dialog kata sandi. File di atas 50 MB dan dokumen di atas 100 halaman tetap diimpor dengan peringatan. (`c6f1f5f`, `d97793b`, `130b60e`)
- **F02 Upload gambar** (JPG, PNG, WEBP): satu gambar menjadi satu halaman, mengikuti orientasi EXIF. (`d97793b`)
- **F14 Kelola halaman**: thumbnail, pilih halaman, urutkan dengan drag (tekan lama di layar sentuh), serta menu halaman untuk memindahkan, menggandakan, dan menghapus. (`45208af`, `8722883`)
- **F17 Undo/redo**: tombol di top bar, Ctrl/Cmd+Z, dan Ctrl/Cmd+Shift+Z atau Ctrl+Y, dengan riwayat 100 langkah. Menghapus halaman memunculkan toast berisi tombol "Urungkan". (`b705315`, `96ad1a5`, `7ba9e50`)
- **Layar awal**: tombol pilih file, area drop, dan catatan privasi "File diproses di perangkat Anda, tidak diunggah" beserta penjelasan singkat. (`130b60e`)
- **Editor**: halaman terpilih menyesuaikan ukuran layar. Rail thumbnail ada di kiri pada desktop dan di bawah pada HP. Toolbar halaman berisi navigasi sebelum/berikut. (`cc03822`, `8722883`)
- **Shortcut keyboard**: Delete untuk menghapus, Alt+↑/↓ untuk memindahkan, PageUp/PageDown untuk berpindah halaman. (`7ba9e50`)
- **Bahasa**: Indonesia sebagai default dan Inggris, dengan tombol pengganti bahasa. (`85d936d`)
- **Tema** terang dan gelap mengikuti pengaturan perangkat. (`bc6bf24`)
- **Format yang belum didukung** (Word, HEIC, dan lainnya) memunculkan pesan beserta saran alternatif. (`d97793b`)

## Diubah

Tidak ada.

## Dihapus

Tidak ada.

## Diperbaiki

- Undo dan redo kini memilih halaman yang dikembalikan. Sebelumnya halaman yang dipulihkan bisa berada di luar layar. (`389034a`)
- Label halaman tidak lagi menutupi tepi bawah halaman dan tidak terpecah dua baris di HP. Petunjuk shortcut disembunyikan di layar sentuh. (`50de691`, `96d1222`)

## Teknis

- Scaffold memakai Vite 8, React 19, TypeScript 7, Tailwind CSS 4, Biome 2, Vitest 5, dan Playwright. pnpm 12 dijalankan lewat `npx`, tanpa instalasi global.
- Baseline stack di dokumentasi diperbarui ke rilis stabil terbaru: pnpm 12, pdfjs-dist 6, dan Vitest 5. (`a36d3ae`)
- Kebijakan *minimum release age* pnpm dipatuhi: i18next dikunci ke 26.5.11, bukan dengan menambah pengecualian. (`8eecf1e`)
- pdf.js baru dimuat saat PDF pertama dibuka. CMap, font standar, dan decoder WASM di-host sendiri, sedangkan QuickJS tidak disalin. (`c6f1f5f`)
- Model dokumen non-destruktif: halaman hanya merujuk sumber biner lewat id, dan undo/redo memakai patch Immer. (`b705315`)
- Render halaman memakai cache LRU (48 bitmap) dan antrean berprioritas, sehingga halaman terpilih dirender lebih dulu daripada thumbnail. (`77e0189`)
- Content Security Policy di build produksi, dengan `connect-src 'self'` sebagai pengaman privasi. (`66296a7`)
- Tes: 51 tes unit/komponen dan 7 skenario E2E yang dijalankan di Chrome desktop serta Pixel 7 (14 run). Fixture E2E menggagalkan tes bila ada error console atau request ke luar origin. (`a9b1280`, `aed679a`)
- JS awal 155 KB gzip (target ≤ 300 KB). pdf.js (129 KB gzip) dimuat terpisah.

## Ditunda ke tahapan berikutnya

- **Word (F03) dan HEIC (F02)** dijadwalkan di M6, sesuai rencana.
- **Tes E2E untuk PDF berpassword** belum ada, karena fixture PDF terenkripsi butuh penulis PDF. Tes ini akan dibuat di M2 bersama `@cantoo/pdf-lib`. Logika kata sandinya sudah dicakup tes unit.
- **"Mulai dokumen baru"** belum ada. Setelah semua halaman dihapus, file sumber tetap di memori sampai tab ditutup.
- **Uji di Safari dan Firefox** belum dilakukan; E2E baru berjalan di Chromium.
