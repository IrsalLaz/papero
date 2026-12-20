# Rencana deploy

Status: **rencana, belum dijalankan.** Info harga dan batas dicek 20 Desember 2026.

## Keputusan

Pakai **Cloudflare Workers Static Assets**, paket gratis, dengan alamat `*.workers.dev` dulu.

Aplikasi ini hanya file statis (`dist/`: 238 file, 7,4 MB), tanpa server, database, atau kunci rahasia. Yang dibutuhkan dari hosting hanya HTTPS dan header HTTP kustom, karena `frame-ancestors` tidak berlaku lewat `<meta>`.

| Opsi gratis | Batas utama | Header kustom | Penilaian |
| --- | --- | --- | --- |
| **Cloudflare Workers** | Request aset statis gratis dan tanpa batas; 20.000 file, 25 MiB per file; 3.000 menit build per bulan | Ya, file `_headers` | **Dipilih** |
| Cloudflare Pages | Request statis tanpa batas; 500 build per bulan | Ya, file `_headers` | Setara, tetapi Cloudflare mengarahkan proyek baru ke Workers |
| Netlify | 300 kredit per bulan, dipakai bersama oleh deploy dan trafik | Ya | Cadangan; situs bisa berhenti bila kredit habis |
| Vercel Hobby | Hanya untuk pemakaian pribadi nonkomersial | Ya | Tidak cocok selama model bisnis belum diputuskan |
| GitHub Pages | 100 GB per bulan (batas lunak); repo privat butuh paket berbayar | Tidak | Gugur karena butuh header `frame-ancestors` |

Biaya: **Rp0**. Satu-satunya biaya opsional adalah domain sendiri.

## Langkah

### 1. Persiapan kode

1. `public/_headers`:

   ```text
   /*
     Content-Security-Policy: frame-ancestors 'none'
     X-Content-Type-Options: nosniff
     Referrer-Policy: no-referrer
     Permissions-Policy: camera=(), microphone=(), geolocation=()

   /assets/*
     Cache-Control: public, max-age=31536000, immutable
   ```

   File di `/assets/` punya hash di namanya, jadi aman disimpan lama. `index.html` tetap diperiksa ulang tiap kunjungan (bawaan Cloudflare). Saat kamera langsung (F04) dibangun, ubah `camera=()` menjadi `camera=(self)`.

2. `wrangler.jsonc`, tanpa kode Worker:

   ```jsonc
   {
     "name": "pdf-scan-like",
     "compatibility_date": "2026-12-20",
     "assets": { "directory": "./dist" }
   }
   ```

3. **Cegah export gagal setelah ada versi baru.** Modul export, pdf.js, dan Word baru diunduh saat dipakai. Bila versi baru dirilis saat tab pengguna masih terbuka, file lama sudah tidak ada di server: export gagal, dan memuat ulang halaman menghapus dokumennya. Solusi: unduh semua modul di latar belakang setelah aplikasi siap. Kerjakan ini **sebelum** rilis publik.

### 2. Deploy pertama, manual

Dijalankan oleh pemilik repo, karena butuh akun Cloudflare:

```bash
npx -y pnpm@12.16.1 build
npx wrangler login
npx wrangler deploy
```

Hasilnya alamat `https://pdf-scan-like.<subdomain-akun>.workers.dev`. Cara ini tidak butuh GitHub, jadi cocok untuk mencoba dulu.

### 3. Verifikasi di alamat asli

- [ ] Di DevTools › Network: `content-security-policy: frame-ancestors 'none'` ada di respons `/`, dan `immutable` ada di `/assets/*`.
- [ ] Tidak ada error CSP di Console.
- [ ] Buka PDF, Word, dan foto, lalu export ke PDF dan gambar. Selama itu tidak ada request selain `GET` ke alamat sendiri.
- [ ] PDF dengan font CJK atau gambar JPEG 2000 tampil benar (memakai file di `/pdfjs/`).
- [ ] Coba di HP sungguhan: Chrome Android dan **Safari iPhone**, termasuk cubit untuk zoom. Safari dan Firefox belum pernah diuji.

### 4. Deploy otomatis (opsional)

1. Pemilik repo membuat repo GitHub (boleh privat), menambah remote, lalu push. Agen AI tidak melakukan ini (AGENTS §1.1).
2. Di dashboard Cloudflare: Workers & Pages › `pdf-scan-like` › Settings › Builds › hubungkan repo.
3. Branch produksi: `master`. Perintah build: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Perintah deploy: `npx wrangler deploy`.

Versi pnpm dibaca dari `packageManager` di `package.json`, dan Node.js 24 sudah menjadi bawaan. E2E tetap dijalankan di laptop sebelum push, atau nanti di GitHub Actions.

### 5. Domain sendiri (opsional)

Tunggu nama produk. Setelah domain masuk ke Cloudflare, tambahkan lewat Settings › Domains & Routes; HTTPS otomatis. Jangan nyalakan fitur Cloudflare yang menyisipkan skrip (Web Analytics otomatis, Rocket Loader), karena melanggar aturan privasi di AGENTS §1.2.

## Bila ada masalah

`npx wrangler rollback`, atau pilih versi sebelumnya di dashboard (Deployments). Tidak ada data pengguna di server, jadi rollback selalu aman.

## Yang perlu diputuskan sebelum rilis publik

- Nama produk dan domain. Nama Worker muncul di alamat.
- Lisensi kode, bila repo dibuat publik.
- Syarat penggunaan singkat tentang tanda tangan dan efek scan (PRD §11).

## Sumber

- [Batas dan biaya Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations), [header](https://developers.cloudflare.com/workers/static-assets/headers/), [batas Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/), [image build](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
- [Batas Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/)
- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Kredit Netlify](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- [Batas GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
