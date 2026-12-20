# Changelog per tahapan

Folder ini berisi ringkasan fitur yang **ditambahkan, diubah, dan dihapus** di setiap tahapan development. Satu tahapan = satu file, dibuat saat tahapan tersebut selesai.

## Aturan

- Nama file: `YYYY-MM-DD-<slug-tahapan>.md` dengan tanggal selesai tahapan. Contoh: `2026-12-12-mvp-upload-dan-render.md`.
- Isi mengikuti [TEMPLATE.md](TEMPLATE.md). Semua bagian tetap ditulis; bagian yang kosong diisi "Tidak ada.".
- Ditulis dari sudut pandang pengguna dan merujuk ID fitur di [PRD.md](../../PRD.md) (F01–F20).
- File yang sudah dibuat tidak diubah lagi, kecuali untuk memperbaiki kesalahan faktual. Perubahan berikutnya masuk ke file tahapan berikutnya.
- Prosedur lengkap ada di skill [`write-changelog`](../../SKILLS.md#write-changelog).

## Daftar tahapan

Terbaru di atas.

| Tanggal selesai | Tahapan | Fase PRD | Ringkasan |
| --- | --- | --- | --- |
| 2026-12-20 | [M8 · Merek Papero dan persiapan deploy](2026-12-20-m8-merek-papero.md) | v1 | Nama, logo, warna, dan gaya bahasa Papero; konfigurasi hosting gratis |
| 2026-12-20 | [M7 · Multi-dokumen dan tampilan](2026-12-20-m7-multi-dokumen-dan-tampilan.md) | v1 | Beberapa dokumen per sesi, toggle sebelum/sesudah, zoom 100–400%, hapus halaman dari thumbnail |
| 2026-10-31 | [M6 · Word, HEIC, dan pengerasan](2026-10-31-m6-word-heic-dan-pengerasan.md) | MVP | Word dan HEIC, tes privasi, audit aksesibilitas, export 20 halaman 6,6 detik |
| 2026-10-31 | [M5 · Anotasi dan tanda tangan](2026-10-31-m5-anotasi.md) | MVP | Teks, pena, stabilo, whiteout, tanda tangan; anotasi diekspor sebagai objek PDF asli |
| 2026-10-31 | [M4 · Filter dan efek scan](2026-10-31-m4-filter-dan-efek-scan.md) | MVP | Filter Kertas/Putih/Hitam-putih/Abu-abu, kecerahan/kontras, efek scan deterministik |
| 2026-10-31 | [M3 · Geometri](2026-10-31-m3-geometri.md) | MVP | Auto-crop foto, potong, perspektif, putar, luruskan, posisi di kertas; tanpa OpenCV |
| 2026-10-31 | [M2 · Export dasar](2026-10-31-m2-export-dasar.md) | MVP | Export PDF vektor (A4/F4/Letter/asli) dan JPG/PNG/ZIP, ukuran file sebelum unduh |
| 2026-10-31 | [M1 · Fondasi dan upload](2026-10-31-m1-fondasi-dan-upload.md) | MVP | Upload PDF/gambar, kelola halaman, undo/redo, i18n, CSP |
| 2026-10-31 | [Perencanaan dan dokumentasi awal](2026-10-31-perencanaan.md) | Discovery | PRD, aturan kerja, playbook, rencana M1–M6; belum ada kode |
