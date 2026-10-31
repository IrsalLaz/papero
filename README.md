# pdf-scan-like

Editor dokumen berbasis web untuk merapikan hasil foto/scan, menandatangani, lalu mengekspor ke PDF atau gambar. **Semua proses berjalan di browser**, dan file Anda tidak pernah diunggah ke server.

> **Status:** tahap M6 (Word, HEIC, dan pengerasan) selesai; keenam tahapan MVP sudah dibangun. Sudah bisa: upload PDF, Word (.docx), gambar, dan HEIC (di browser yang bisa membacanya), foto dirapikan otomatis (tepi dan filter Kertas), potong, perspektif, putar, luruskan, posisi di kertas, filter Kertas/Putih/Hitam-putih/Abu-abu, efek scan, teks, pena, stabilo, whiteout, tanda tangan (gambar atau unggah, tersimpan di perangkat), kelola halaman, undo/redo, serta export ke PDF atau JPG/PNG. Ada tes E2E untuk privasi jaringan, aksesibilitas (nama kontrol, kontras, target sentuh, keyboard), dan performa (export 20 halaman ≤ 10 detik). Riwayat per tahapan ada di [docs/changelog/](docs/changelog/).
>
> `pdf-scan-like` adalah nama kerja; nama produk belum ditetapkan.

## Fitur yang direncanakan

**MVP**

- Upload PDF, gambar (JPG, PNG, WEBP, HEIC), dan Word (.docx)
- Deteksi tepi otomatis, crop, posisi dan skala, perspektif, rotate
- Filter: Asli, Kertas, Putih, Hitam-putih, Grayscale
- Efek scan (noise) agar dokumen tampak seperti hasil scanner
- Free edit: teks, pena, stabilo, whiteout
- Sisip gambar dan tanda tangan (hapus latar putih otomatis)
- Kelola halaman: urutkan, hapus, duplikat, gabung file
- Export PDF (A4, F4, Letter) dan gambar (JPG/PNG, ZIP)
- Undo/redo

**Berikutnya:** distort (mesh warp), kamera langsung, autosave lokal, mode offline (PWA), lalu OCR.

Rincian lengkap ada di [PRD.md](PRD.md).

## Privasi

- File dibaca dengan File API dan diproses di browser (Web Worker + WebAssembly).
- Server hanya menyajikan file aplikasi statis; tidak ada backend yang menerima dokumen.
- Font, WASM, dan library di-host sendiri; tidak ada CDN pihak ketiga saat runtime.
- Content Security Policy membatasi `connect-src` ke origin sendiri.
- Tes E2E memastikan tidak ada request jaringan yang membawa isi atau nama file.

## Tech stack

Baseline per Oktober 2026. Saat scaffold, pakai rilis stabil terbaru dalam versi mayor berikut.

| Area | Pilihan |
| --- | --- |
| Runtime dev | Node.js 24 LTS (minimal 22.13), pnpm 12 |
| Bahasa dan build | TypeScript 7.x, Vite 8.x |
| UI | React 19.x, Tailwind CSS 4.x, shadcn/ui (Radix UI), lucide-react |
| State | Zustand 5 + Immer |
| PDF | pdfjs-dist 6.x (render), @cantoo/pdf-lib + @cantoo/fontkit (tulis) |
| Gambar | TypeScript murni di Web Worker: deteksi tepi, warp perspektif, filter, efek scan |
| Anotasi | Overlay DOM + SVG sendiri, digambar ke canvas dan PDF |
| Word dan HEIC | docx-preview (digambar lewat SVG), decoder HEIC bawaan browser |
| Penyimpanan dan offline | IndexedDB (tanda tangan), Dexie 4 + OPFS dan vite-plugin-pwa (rencana) |
| Lain-lain | Comlink, fflate, i18next, Inter/Lora/Caveat (self-host) |
| Kualitas | Biome 2, Vitest 5, Testing Library, Playwright |

Alasan setiap pilihan ada di [PRD.md §8](PRD.md#8-pendekatan-teknis).

## Memulai

Prasyarat: Node.js 24 LTS (minimal 22.13) dan pnpm 12. pnpm versi lama ditolak (`engines.pnpm`), karena pnpm global versi lama mengabaikan field `packageManager` dan menulis ulang lockfile. Tanpa memperbarui pnpm global, jalankan lewat `npx pnpm@12 <perintah>`, misalnya `npx pnpm@12 dev`.

```bash
pnpm install
pnpm dev          # server dev di http://localhost:5173
```

Sebelum menjalankan tes E2E pertama kali, pasang browser Playwright:

```bash
pnpm exec playwright install chromium
```

| Perintah | Fungsi |
| --- | --- |
| `pnpm build` | Pemeriksaan tipe lalu build produksi ke `dist/` |
| `pnpm preview` | Pratinjau hasil build |
| `pnpm typecheck` | Pemeriksaan tipe |
| `pnpm lint` / `pnpm format` | Biome |
| `pnpm test` | Unit dan komponen (Vitest) |
| `pnpm test:e2e` | End-to-end di Chrome desktop dan mobile (Playwright) |

Tes E2E berjalan terhadap build produksi. Setiap tes gagal bila ada error console (termasuk pelanggaran CSP) atau request selain `GET` ke origin aplikasi sendiri.

## Deploy

Hasil `pnpm build` adalah situs statis dan bisa di-host di mana saja (Cloudflare Pages, Vercel, Netlify).

- Content Security Policy sudah disisipkan ke `index.html` saat build.
- `frame-ancestors` tidak berlaku lewat tag `<meta>`, jadi atur di header HTTP hosting: `Content-Security-Policy: frame-ancestors 'none'`.
- Pengecualian CSP: `img-src` mengizinkan `data:`. Halaman Word digambar dari gambar SVG, dan Chrome hanya mengizinkan membaca piksel SVG foreignObject bila dimuat dari data URL, bukan blob URL. data URL tidak membuat request jaringan.

## Dokumentasi

| File | Isi |
| --- | --- |
| [PRD.md](PRD.md) | Kebutuhan produk: tujuan, persona, fitur, kriteria penerimaan, metrik, roadmap |
| [AGENTS.md](AGENTS.md) | Aturan kerja untuk agen AI dan kontributor: git, privasi, stack, struktur, gaya kode |
| [SKILLS.md](SKILLS.md) | Prosedur langkah demi langkah untuk tugas berulang |
| [docs/changelog/](docs/changelog/) | Ringkasan fitur yang ditambahkan, diubah, dan dihapus di setiap tahapan development |

## Kontribusi

- Commit memakai [Conventional Commits](https://www.conventionalcommits.org/) dan dibuat granular (satu perubahan logis per commit).
- Push ke remote hanya dilakukan oleh pemilik repo.
- Baca [AGENTS.md](AGENTS.md) sebelum berkontribusi.

## Lisensi

Belum ditentukan.
