# Rencana deploy

Status: **kode siap (langkah 1 selesai), belum di-deploy.** Info harga dan batas dicek 20 Desember 2026.

## Keputusan

Pakai **Cloudflare Workers Static Assets**, paket gratis, dengan alamat `*.workers.dev` dulu.

Aplikasi ini hanya file statis (`dist/`: 242 file, 7,4 MB), tanpa server, database, atau kunci rahasia. Yang dibutuhkan dari hosting hanya HTTPS dan header HTTP kustom, karena `frame-ancestors` tidak berlaku lewat `<meta>`.

| Opsi gratis | Batas utama | Header kustom | Penilaian |
| --- | --- | --- | --- |
| **Cloudflare Workers** | Request aset statis gratis dan tanpa batas; 20.000 file, 25 MiB per file; 3.000 menit build per bulan | Ya, file `_headers` | **Dipilih** |
| Cloudflare Pages | Request statis tanpa batas; 500 build per bulan | Ya, file `_headers` | Setara, tetapi Cloudflare mengarahkan proyek baru ke Workers |
| Netlify | 300 kredit per bulan, dipakai bersama oleh deploy dan trafik | Ya | Cadangan; situs bisa berhenti bila kredit habis |
| Vercel Hobby | Hanya untuk pemakaian pribadi nonkomersial | Ya | Tidak cocok selama model bisnis belum diputuskan |
| GitHub Pages | 100 GB per bulan (batas lunak); repo privat butuh paket berbayar | Tidak | Gugur karena butuh header `frame-ancestors` |

Biaya: **Rp0**. Satu-satunya biaya opsional adalah domain sendiri.

## Langkah

### 1. Persiapan kode (selesai)

- **Header:** [public/_headers](../public/_headers) melarang aplikasi dibingkai situs lain dan membuat file di `/assets/` disimpan lama oleh browser, karena namanya memuat hash. `index.html` tetap diperiksa ulang tiap kunjungan (bawaan Cloudflare). Saat kamera langsung (F04) dibangun, ubah `camera=()` menjadi `camera=(self)`.
- **Konfigurasi:** [wrangler.jsonc](../wrangler.jsonc) hanya menunjuk ke `dist/`, tanpa kode Worker.
- **Tab lama tetap berfungsi setelah ada versi baru.** Setiap deploy menghapus file versi lama dari server, padahal modul export, pdf.js, dan Word baru diunduh saat dipakai. Tanpa penanganan, export di tab yang sudah terbuka gagal, dan memuat ulang halaman menghapus dokumennya. Sekarang semua modul (±1,1 MB terkompresi) diunduh di latar belakang begitu dokumen pertama terbuka ([preload-modules.ts](../src/app/preload-modules.ts)). Pengunjung yang tidak membuka dokumen tidak mengunduhnya.

Sudah diperiksa dengan `wrangler dev` dan `wrangler deploy --dry-run` di laptop. Tes `tests/e2e/deploy.spec.ts` mengganti versi di tengah sesi, lalu mengimpor PDF dan Word serta mengekspor.

### 2. Deploy pertama, manual

Dijalankan oleh pemilik repo, karena butuh akun Cloudflare:

```bash
npx -y pnpm@12.16.1 build
npx -y wrangler@4.176.0 login
npx -y wrangler@4.176.0 deploy
```

Hasilnya alamat `https://papero.<subdomain-akun>.workers.dev`. Cara ini tidak butuh GitHub, jadi cocok untuk mencoba dulu. Wrangler butuh Node.js 22.19 atau lebih baru.

Untuk mencoba di laptop dengan header yang sama seperti di Cloudflare, tanpa akun: `npx -y wrangler@4.176.0 dev`.

### 3. Verifikasi di alamat asli

- [ ] Di DevTools › Network: `content-security-policy: frame-ancestors 'none'` ada di respons `/`, dan `immutable` ada di `/assets/*`.
- [ ] Tidak ada error CSP di Console.
- [ ] Buka PDF, Word, dan foto, lalu export ke PDF dan gambar. Selama itu tidak ada request selain `GET` ke alamat sendiri.
- [ ] PDF dengan font CJK atau gambar JPEG 2000 tampil benar (memakai file di `/pdfjs/`).
- [ ] Coba di HP sungguhan: Chrome Android dan **Safari iPhone**, termasuk cubit untuk zoom. Safari dan Firefox belum pernah diuji.

### 4. Deploy otomatis (opsional)

1. Pemilik repo membuat repo GitHub (boleh privat), menambah remote, lalu push. Agen AI tidak melakukan ini (AGENTS §1.1).
2. Di dashboard Cloudflare: Workers & Pages › `papero` › Settings › Builds › hubungkan repo.
3. Branch produksi: `master`. Perintah build: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Perintah deploy: `npx -y wrangler@4.176.0 deploy`.

Versi pnpm dibaca dari `packageManager` di `package.json`, dan Node.js 24 sudah menjadi bawaan. E2E tetap dijalankan di laptop sebelum push, atau nanti di GitHub Actions.

### 5. Domain sendiri (opsional)

Setelah domain masuk ke Cloudflare, tambahkan lewat Settings › Domains & Routes; HTTPS otomatis. Jangan nyalakan fitur Cloudflare yang menyisipkan skrip (Web Analytics otomatis, Rocket Loader), karena melanggar aturan privasi di AGENTS §1.2.

Begitu alamat akhirnya pasti, pasang gambar pratinjau tautan: salin `docs/brand/social/link-preview-1200x630.png` ke `public/`, lalu tambahkan `og:url` dan `og:image` di `index.html`. Keduanya butuh alamat lengkap, jadi belum bisa dipasang sekarang.

## Bila ada masalah

`npx -y wrangler@4.176.0 rollback`, atau pilih versi sebelumnya di dashboard (Deployments). Tidak ada data pengguna di server, jadi rollback selalu aman.

## Yang perlu diputuskan sebelum rilis publik

- Domain, dan apakah nama Papero bebas dipakai (merek dagang, akun media sosial). Nama Worker muncul di alamat.
- Lisensi kode, bila repo dibuat publik.
- Syarat penggunaan singkat tentang tanda tangan dan efek scan (PRD §11).

## Sumber

- [Batas dan biaya Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations), [header](https://developers.cloudflare.com/workers/static-assets/headers/), [batas Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [image build](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
- [Batas Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/)
- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Kredit Netlify](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- [Batas GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
