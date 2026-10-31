# Perencanaan dan dokumentasi awal

| | |
| --- | --- |
| Tanggal selesai | 2026-10-31 |
| Fase PRD | Discovery |
| Commit | `fe80225` s.d. `f685956` (9 commit) |

## Ringkasan

Tahap ini menetapkan ruang lingkup produk, stack, dan aturan kerja; belum ada kode aplikasi. Hasilnya PRD, panduan untuk agen dan kontributor, rencana 6 tahapan development MVP, dan sistem changelog per tahapan.

## Ditambahkan

- **Ruang lingkup MVP**: 15 fitur P0 ditetapkan di PRD §5, termasuk **F13 Efek scan (noise)** yang ditambahkan atas permintaan pemilik produk agar dokumen tampak seperti hasil scanner. (`fe80225`)
- **Rencana development**: MVP dipecah menjadi tahapan M1 sampai M6, dengan export dikerjakan di M2 agar alur upload → export utuh sejak awal. (`f685956`)
- **Aturan kerja**: tanpa push oleh agen, commit granular dengan Conventional Commits tanpa atribusi AI, invarian privasi, dan kebijakan dependency (AGENTS.md). (`2cd62a0`)
- **Playbook**: 12 skill untuk tugas berulang, termasuk cek privasi, deteksi tepi, efek scan, export PDF, dan penulisan changelog (SKILLS.md). (`d2022cf`, `a2c1bf3`)
- **Changelog per tahapan**: folder `docs/changelog/` dengan template dan index. (`0731b46`)

## Diubah

Tidak ada.

## Dihapus

Tidak ada.

## Diperbaiki

Tidak ada.

## Teknis

- Baseline stack Oktober 2026: Node.js 24 LTS, pnpm 10, TypeScript 7, Vite 8, React 19, Tailwind CSS 4, Zustand 5, pdfjs-dist 5, OpenCV.js 4, Biome 2, Vitest 4, dan Playwright.
- Penulis PDF memakai `@cantoo/pdf-lib`, bukan `pdf-lib`, karena pdf-lib asli tidak dirilis ulang sejak 2021.
- Konversi Word (docx-preview) dijalankan di main thread secara lazy-load karena membutuhkan DOM; pemrosesan lain berjalan di Web Worker.
- Lint dan format memakai Biome agar tidak bergantung pada API compiler TypeScript 7.

## Ditunda ke tahapan berikutnya

- Pertanyaan terbuka di PRD §11 masih menunggu keputusan pemilik produk: nama produk, model bisnis, ukuran kertas default (A4 atau F4), cakupan free edit, open source, dan ukuran tim.
- Kegiatan Discovery lain (wawancara pengguna, prototipe, Gate 1) belum dijalankan. Development dimulai paralel dari tahapan M1.
