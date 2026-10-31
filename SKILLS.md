# SKILLS.md

Kumpulan *skill*: prosedur langkah demi langkah untuk tugas yang berulang di repo ini. Agen AI dan kontributor membaca skill yang relevan sebelum mengerjakan tugas, lalu mengikuti checklist-nya sampai selesai. Aturan wajib tetap mengacu ke [AGENTS.md](AGENTS.md); jika ada yang bertentangan, AGENTS.md yang berlaku.

Setiap skill berisi tiga bagian: **Kapan dipakai**, **Langkah**, dan **Selesai bila**.

| Skill | Ringkasnya |
| --- | --- |
| [`commit`](#commit) | Membuat commit granular dengan Conventional Commits, tanpa push |
| [`add-dependency`](#add-dependency) | Menambah paket npm dengan aman |
| [`privacy-check`](#privacy-check) | Memastikan tidak ada data pengguna yang keluar ke jaringan |
| [`add-editor-tool`](#add-editor-tool) | Menambah alat baru di editor (crop, rotate, dan lain-lain) |
| [`add-filter`](#add-filter) | Menambah filter warna |
| [`scan-effect`](#scan-effect) | Mengubah efek scan (noise) |
| [`document-detection`](#document-detection) | Deteksi tepi dokumen dan koreksi perspektif |
| [`image-worker`](#image-worker) | Menjalankan pemrosesan piksel di Web Worker |
| [`pdf-export`](#pdf-export) | Mengubah logika export PDF |
| [`i18n-string`](#i18n-string) | Menambah teks UI |
| [`update-docs`](#update-docs) | Menjaga dokumentasi tetap sinkron |
| [`write-changelog`](#write-changelog) | Menulis ringkasan perubahan di akhir tahapan |

---

## `commit`

**Kapan dipakai:** setiap kali menyimpan perubahan ke git.

**Langkah**

1. Jalankan `git status` dan `git diff` untuk meninjau semua perubahan.
2. Kelompokkan perubahan per unit logis (satu fitur, satu perbaikan, satu perubahan dependency, satu refactor).
3. Stage satu unit dengan `git add <path> ...`. Jangan `git add -A` tanpa meninjau. Jika satu file berisi dua unit logis, pisahkan dulu perubahannya; agen tidak bisa memakai staging interaktif.
4. Tulis pesan sesuai [AGENTS.md §2](AGENTS.md#2-conventional-commits): `type(scope): subject` dalam bahasa Inggris, maksimal 72 karakter. Tambahkan body bila alasannya tidak jelas dari subject.
5. Periksa pesan: tidak ada `Co-Authored-By` untuk AI, "Generated with", atau penanda AI lain.
6. `git commit -m "<subject>" -m "<body>"`. Jangan `--no-verify`, jangan `--amend`.
7. Ulangi langkah 3–6 untuk unit berikutnya.
8. Verifikasi dengan `git log --oneline -n 10`.
9. **Berhenti di sini. Jangan push.** Laporkan daftar commit ke pemilik repo.

**Selesai bila:** working tree bersih (atau sisa perubahan memang sengaja belum di-commit), setiap commit berisi satu unit logis, dan tidak ada yang di-push.

---

## `add-dependency`

**Kapan dipakai:** sebelum menambah paket npm apa pun.

**Langkah**

1. Pastikan paket memang perlu. Cek apakah API browser atau dependency yang sudah ada bisa melakukannya.
2. Cek versi stabil terbaru: `pnpm view <pkg> dist-tags`. Tolak versi pre-release (alpha, beta, rc, canary, next).
3. Cek lisensi: `pnpm view <pkg> license`. Harus MIT, Apache-2.0, BSD, atau ISC.
4. Cek perawatan: rilis terakhir ≤ 12 bulan, issue kritis ditanggapi. Jika paket asli mati, cari fork yang dipelihara (contoh: `@cantoo/pdf-lib` menggantikan `pdf-lib`).
5. Pastikan paket tidak memuat aset dari CDN atau mengirim telemetri saat runtime.
6. Pasang: `pnpm add <pkg>@<versi>` (atau `pnpm add -D` untuk dev tool). Versi terkunci lewat `pnpm-lock.yaml`.
   - pnpm 12 menolak versi yang umurnya di bawah *minimum release age* (default 1 hari). Pilih versi yang sudah lewat batas itu (cek `pnpm view <pkg> time`).
   - Jangan menambahkan `minimumReleaseAgeExclude` di `pnpm-workspace.yaml` untuk melewati kebijakan tersebut. Jika pnpm menambahkannya otomatis, hapus dan turunkan versinya.
7. Ukur dampak bundle dengan `pnpm build`. Jika menambah > 50 KB gzip ke bundle awal, muat lewat `import()` dinamis.
8. Commit tersendiri: `build(deps): add <pkg> for <alasan>`, terpisah dari commit fitur yang memakainya.

**Selesai bila:** paket stabil, berlisensi permisif, tidak memanggil jaringan, dan bundle awal tetap ≤ 300 KB gzip.

---

## `privacy-check`

**Kapan dipakai:** setiap perubahan yang menyentuh jaringan, upload, export, analytics, service worker, atau dependency baru. Wajib sebelum rilis.

**Langkah**

1. Cari semua titik keluar jaringan di kode dan tinjau satu per satu:

   ```bash
   rg -n "fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts" src
   ```

2. Cari URL eksternal di hasil build: `rg -n "https?://" dist`. Setiap domain pihak ketiga harus punya alasan yang sah (misalnya tautan dokumentasi), bukan pemuatan aset.
3. Pastikan Content Security Policy tetap ketat. CSP didefinisikan di `vite.config.ts` (plugin `contentSecurityPolicy`) dan hanya disisipkan saat build:

   ```text
   default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self';
   img-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:;
   object-src 'none'; base-uri 'self'; form-action 'none'
   ```

   - `connect-src` tidak boleh dilonggarkan. Pengecualian lain harus dicatat di README beserta alasannya.
   - `frame-ancestors 'none'` harus diatur sebagai header HTTP di hosting, karena tidak berlaku lewat `<meta>`.
   - `style-src 'self'` memblokir elemen `<style>` yang disisipkan runtime. Pakai varian komponen yang tidak menyisipkannya (contoh: `DropdownMenu` non-modal).
4. Jalankan `pnpm test:e2e`. Fixture di `tests/e2e/fixtures.ts` berlaku otomatis untuk setiap tes dan menggagalkan tes bila ada:
   - request yang bukan `GET` ke origin sendiri,
   - error console, termasuk pelanggaran CSP.

   Tes privasi khusus (mencari nama atau isi file fixture di URL dan body request selama upload → edit → export) dijadwalkan di M6.
5. pdf.js 6 tidak lagi memakai `eval`. Jangan memuat `pdf.sandbox` (scripting PDF); file QuickJS sengaja tidak disalin ke `public/pdfjs/`.

**Selesai bila:** tes privasi lolos, CSP tidak dilonggarkan, dan tidak ada titik keluar jaringan baru yang membawa data pengguna.

---

## `add-editor-tool`

**Kapan dipakai:** menambah alat baru di editor, misalnya crop, rotate, distort, atau whiteout.

**Langkah**

1. **Model.** Tambahkan tipe parameter alat di `src/core/document/` (contoh `RotateParams`) dan daftarkan di tipe edit halaman. Parameter harus serializable (tanpa fungsi, tanpa `ImageBitmap`).
2. **Pipeline.** Implementasikan tahap render sebagai fungsi murni di `src/core/pipeline/`, di posisi yang benar: geometri → filter → anotasi → efek scan. Tulis unit test.
3. **Store.** Tambahkan action di store yang mencatat riwayat (patch Immer). Tes undo dan redo.
4. **Export.** Perbarui `needsRaster(page)`: apakah alat ini memaksa halaman PDF dirasterisasi? Alat geometri dan filter: ya. Anotasi: tidak.
5. **UI.** Buat folder `src/tools/<nama-alat>/` berisi panel pengaturan, overlay kanvas (handle Konva), ikon + label, dan shortcut keyboard. Pastikan target sentuh ≥ 44 px.
6. **i18n.** Tambahkan semua teks lewat skill `i18n-string`.
7. **E2E.** Tes Playwright: terapkan alat, undo, redo, export.
8. **Commit** granular, misalnya `feat(rotate): add fine rotation slider`, lalu `test(rotate): cover undo and export`.

**Selesai bila:** alat bekerja di desktop dan HP, bisa di-undo, hasil export sesuai pratinjau, dan Definition of Done di AGENTS.md terpenuhi.

---

## `add-filter`

**Kapan dipakai:** menambah atau mengubah filter warna (Kertas, Putih, Hitam-putih, Grayscale, dan seterusnya).

**Langkah**

1. Daftarkan filter di registry `src/core/image/filters.ts` dengan bentuk: `id`, `labelKey`, `defaultParams`, `cpu(imageData, params)`, dan `shader` (fragment GLSL untuk pratinjau WebGL2).
2. Implementasi CPU adalah acuan kebenaran dan dipakai saat export. Shader hanya untuk pratinjau cepat.
3. Resep acuan:
   - **Kertas:** estimasi latar dengan dilate 7×7 lalu median blur 21; bagi citra dengan latar (`src / bg × 255`), regangkan kontras, beri sedikit tint hangat.
   - **Putih:** sama seperti Kertas, lalu piksel yang mendekati putih dipaksa ke `#FFFFFF`; warna tinta dipertahankan.
   - **Hitam-putih:** grayscale lalu ambang adaptif Gaussian; ukuran blok sebanding resolusi (sekitar 1/40 sisi pendek, harus ganjil).
   - **Grayscale:** luminans Rec. 709.
4. Tes paritas: selisih rata-rata absolut antara hasil shader dan CPU ≤ 2/255 pada gambar fixture.
5. Ukur performa: pratinjau pada proxy 1600 px ≤ 300 ms.
6. Tambahkan label dan thumbnail pratinjau filter, lalu teks lewat `i18n-string`.

**Selesai bila:** tes paritas dan performa lolos, dan "Terapkan ke semua halaman" bekerja.

---

## `scan-effect`

**Kapan dipakai:** mengubah efek scan (F13), yaitu noise yang membuat dokumen tampak seperti hasil scanner.

**Aturan yang tidak boleh berubah**

- Deterministik: PRNG ber-seed (misalnya mulberry32), seed disimpan di parameter halaman. Seed yang sama harus menghasilkan piksel yang sama di pratinjau dan export.
- Diterapkan **paling akhir**, setelah anotasi, sehingga tanda tangan ikut tampak hasil scan.
- Halaman dengan efek scan selalu dirasterisasi saat export.
- Satu slider **Intensitas** (0–100) memetakan semua sub-parameter; opsi lanjutan hanya untuk pengguna yang membukanya.

**Urutan sub-efek**

1. **Tone:** desaturasi sebagian, angkat hitam sedikit, beri tint abu fotokopi atau kekuningan.
2. **Blur ringan:** Gaussian σ 0,3–0,8 px (pada 200 DPI).
3. **Miring dan geser:** rotasi acak ±0,5–1,5°, offset beberapa piksel, isi tepi dengan warna kertas.
4. **Pencahayaan tidak rata:** gradien halus dari satu sisi.
5. **Grain:** noise Gaussian per piksel, σ sebanding intensitas.
6. **Bintik debu:** titik gelap kecil acak, kepadatan per megapiksel sebanding intensitas.

**Langkah**

1. Ubah fungsi di `src/core/image/scan-effect.ts` dan shader pratinjaunya.
2. Pastikan semua parameter diturunkan dari skala resolusi (DPI), bukan piksel absolut, agar pratinjau proxy dan export terlihat sama.
3. Tes: seed sama → hasil identik; intensitas 0 → citra tidak berubah; tes paritas shader vs CPU.
4. Bandingkan visual pada fixture dokumen teks, foto, dan halaman bertanda tangan.

**Selesai bila:** tes lolos, intensitas 0 tidak mengubah apa pun, dan pratinjau sama dengan export.

---

## `document-detection`

**Kapan dipakai:** mengubah deteksi tepi otomatis atau koreksi perspektif (F05, F07).

Kode ada di `src/core/geometry/detect.ts` (TypeScript murni, dites dengan gambar sintetis di `detect.test.ts`) dan berjalan di image worker. OpenCV.js sengaja tidak dipakai: ukurannya 11 MB dan Embind-nya memakai `new Function`, yang butuh `unsafe-eval` di CSP.

**Langkah**

1. Grayscale (luma Rec. 709) lalu perkecil ke sisi terpanjang 320 px dengan rata-rata area.
2. Box blur 2 lintasan, lalu ambang Otsu.
3. Ambil region terang terbesar (kertas di atas meja gelap); bila gagal, coba region gelap (kertas di atas meja terang).
4. Tolak region yang menyentuh keempat tepi foto, atau yang luasnya di luar 12–97% foto.
5. Convex hull dari tepi kiri/kanan tiap baris dan tepi atas/bawah tiap kolom, lalu kurangi menjadi 4 titik dengan membuang titik yang kehilangan luas paling kecil.
6. Haluskan sudut: pasang garis (total least squares) ke titik di 15–85% panjang tiap sisi, lalu potongkan sisi yang bertetangga. Blur membulatkan sudut; sisi yang lurus tidak terpengaruh.
7. Urutkan sudut: kiri-atas = `min(x + y)`, kanan-atas = `max(x − y)`, kanan-bawah = `max(x + y)`, kiri-bawah = `max(y − x)`. Hasilnya dinormalisasi 0..1.
8. Bila tidak ada kandidat, kembalikan `null` (halaman dibiarkan utuh, bukan error).
9. Warp: `warpPerspective` di `src/core/geometry/warp.ts` (homografi dengan pemetaan terbalik dan bilinear; area di luar sumber menjadi putih).

**Selesai bila:** `detect.test.ts` lolos dengan toleransi ±2% lebar gambar, termasuk kasus kertas miring, kertas lurus, kertas gelap di meja terang, dan foto tanpa kertas.

---

## `image-worker`

**Kapan dipakai:** menambah pemrosesan piksel yang berat (warp, deteksi, filter, efek scan).

**Langkah**

1. Tulis logikanya sebagai fungsi murni atas `Raster` (`{ width, height, data }`, kompatibel dengan ImageData) di `src/core/geometry/` atau `src/core/image/`, tanpa DOM, supaya bisa dites di Vitest.
2. Ekspos lewat `src/workers/image.worker.ts` (Comlink). Worker dibuat sekali saat pertama dipakai (`imageWorker()`).
3. Kirim piksel dengan `transferRaster()` dan kembalikan dengan `transfer()`, supaya buffer besar tidak disalin. Raster yang sudah ditransfer tidak boleh dipakai lagi.
4. Render halaman (pdf.js, canvas) tetap di main thread lewat `renderView`; hanya kerja piksel murni yang masuk worker.
5. Jaga memori: `renderView` membatasi kanvas di 4096 px per sisi; panggil `releaseCanvas` setelah kanvas sementara dipakai.

**Selesai bila:** main thread tidak tersendat saat proses berjalan, dan fungsi intinya punya tes unit.

---

## `pdf-export`

**Kapan dipakai:** mengubah export PDF (F15) atau ukuran kertas.

**Aturan**

- Halaman PDF tanpa edit geometri, filter, atau efek scan memakai **jalur vektor**:
  - ukurannya sudah sama dengan kertas tujuan (selisih < 1 pt) → `copyPages` apa adanya, sehingga link dan anotasi ikut;
  - ukurannya beda → `embedPage` dengan bounding box = CropBox, lalu `drawPage` di tengah kertas. `/Rotate` ditangani `embeddedPagePlacement`, karena `embedPage` mengabaikannya.
- Halaman lain memakai **jalur raster**: render pipeline pada DPI pilihan → encode → `drawImage` memenuhi halaman.
- Kode: `core/export/plan.ts` (keputusan per halaman, murni), `core/export/build-pdf.ts` (pdf-lib, tanpa DOM), `workers/pdf-export.worker.ts`, dan `core/export/export-pdf.ts` (client yang bisa di-abort).
- PDF berpassword dibuka ulang dengan kata sandi yang disimpan di registry sumber (hanya di memori). Hasil export tidak dienkripsi, dan dialog memberi tahu pengguna.
- `copyPages` dikelompokkan per sumber agar font yang dipakai bersama hanya ditulis sekali. Halaman yang digandakan butuh panggilan terpisah, karena satu objek halaman tidak boleh muncul dua kali di page tree.

**Ukuran kertas (point, 1 pt = 1/72 inci)**

| Kertas | mm | pt |
| --- | --- | --- |
| A4 | 210 × 297 | 595,28 × 841,89 |
| F4 / Folio | 215 × 330 | 609,45 × 935,43 |
| Letter | 215,9 × 279,4 | 612 × 792 |

Ukuran piksel raster = `mm ÷ 25,4 × DPI`. Contoh A4 pada 200 DPI = 1654 × 2339 px.

**Langkah**

1. Tentukan jalur tiap halaman lewat `needsRaster(page)`.
2. Jalur vektor:
   - Teks: font di-embed lewat fontkit dengan `subset: true`, jangan font standar PDF (tidak mendukung semua karakter).
   - Coretan: `drawSvgPath`. Gambar/tanda tangan: `embedPng`/`embedJpg`. Whiteout: `drawRectangle`.
   - Konversi koordinat: anotasi disimpan dengan origin kiri-atas; PDF memakai origin kiri-bawah (`y_pdf = tinggi − y − h`). Perhitungkan `/Rotate` halaman sumber.
3. Jalur raster: `OffscreenCanvas.convertToBlob({ type: 'image/jpeg', quality })`; halaman Hitam-putih boleh PNG bila hasilnya lebih kecil.
4. Simpan dengan `pdfDoc.save({ useObjectStreams: true })`, unduh lewat `<a download>` dan object URL, lalu `revokeObjectURL`.
5. Jalankan seluruh export di worker dengan progress per halaman.
6. Tes:
   - unit (`build-pdf.test.ts`, environment Node): ukuran halaman, halaman yang disalin tetap punya Font tanpa XObject, halaman ber-`/Rotate`, duplikat, dan sumber berpassword;
   - E2E (`export.spec.ts`): buka file unduhan dengan pdf-lib di Node dan periksa ukuran serta resource-nya;
   - 20 halaman selesai ≤ 10 detik di mesin acuan.

**Selesai bila:** semua tes lolos. Dialog menampilkan ukuran file yang tepat, karena file dibangun di latar belakang sebelum tombol Unduh aktif.

---

## `i18n-string`

**Kapan dipakai:** setiap menambah atau mengubah teks yang terlihat pengguna.

**Langkah**

1. Tambahkan key di `src/i18n/id.json` dan `src/i18n/en.json` dengan pola `fitur.komponen.makna`, misalnya `export.dialog.paperSize`.
2. Pakai `t('export.dialog.paperSize')`. Jangan menyambung string; gunakan interpolasi (`{{count}}`) dan plural bawaan i18next.
   - Plural memakai sufiks `_one` dan `_other`. Bahasa Indonesia hanya memakai `_other`, tetapi tetap tulis `_one` agar key di `id.json` dan `en.json` sama (tes `translations.test.ts` memeriksanya).
3. Bahasa Indonesia: kalimat pendek, sapaan netral ("Anda" hanya bila perlu), istilah konsisten (Export, Crop, Filter tetap dalam bahasa Inggris seperti di UI).
4. Pastikan teks muat di HP (lebar 360 px) tanpa terpotong.

**Selesai bila:** tidak ada string hard-coded baru dan kedua file bahasa memiliki key yang sama.

---

## `update-docs`

**Kapan dipakai:** setiap kali perilaku produk, stack, struktur, atau aturan kerja berubah.

**Langkah**

1. Perubahan kebutuhan atau perilaku fitur → [PRD.md](PRD.md).
2. Perubahan cara menjalankan, stack, atau pengecualian CSP → [README.md](README.md).
3. Perubahan aturan, stack, struktur direktori, atau konvensi → [AGENTS.md](AGENTS.md).
4. Prosedur baru yang akan berulang → tambahkan skill di file ini, dengan format yang sama dan masukkan ke tabel di atas.
5. Ringkasan di akhir tahapan → [docs/changelog/](docs/changelog/) lewat skill `write-changelog`.
6. Commit terpisah: `docs(<scope>): <subject>`.

**Selesai bila:** semua dokumen tidak saling bertentangan.

---

## `write-changelog`

**Kapan dipakai:** setiap selesai satu tahapan development. Tahapan didefinisikan di [PRD.md §10](PRD.md#10-rencana-rilis), misalnya M1 sampai M6 untuk MVP. Buat changelog saat pemilik repo menyatakan tahapan selesai. Bila semua item tahapan sudah ter-commit, agen mengusulkan pembuatannya.

**Langkah**

1. Tentukan rentang commit tahapan. Ambil hash terakhir dari baris "Commit" di file changelog sebelumnya, lalu jalankan `git log --oneline --reverse <hash-itu>..HEAD`. Untuk tahapan pertama: `git log --oneline --reverse`.
2. Kelompokkan commit ke bagian changelog:

   | Commit | Bagian |
   | --- | --- |
   | `feat` yang menambah kemampuan baru | Ditambahkan |
   | `feat`, `perf`, atau `refactor` yang mengubah perilaku yang sudah ada | Diubah |
   | Commit yang menghapus fitur (biasanya bertanda `!` atau `BREAKING CHANGE`) | Dihapus |
   | `fix` | Diperbaiki |
   | `build`, `test`, `ci`, serta `perf`/`refactor` internal | Teknis (ringkas dan digabung) |
   | `docs`, `style`, `chore` | Tidak dicantumkan, kecuali penting |

3. Gabungkan beberapa commit untuk satu fitur menjadi satu butir. Rujuk ID fitur PRD dan hash commit utamanya.
4. Tulis dari sudut pandang pengguna: apa yang sekarang bisa atau tidak bisa dilakukan. Butir "Diubah" memuat perilaku lama → baru beserta alasannya. Butir "Dihapus" memuat alasan dan alternatif bagi pengguna.
5. Bandingkan dengan rencana tahapan di PRD. Item yang belum selesai masuk ke "Ditunda ke tahapan berikutnya".
6. Salin [docs/changelog/TEMPLATE.md](docs/changelog/TEMPLATE.md) ke `docs/changelog/YYYY-MM-DD-<slug>.md`, lalu isi semua bagian. Bagian kosong diisi "Tidak ada.".
7. Tambahkan satu baris di tabel [docs/changelog/README.md](docs/changelog/README.md), dengan entri terbaru di atas.
8. Bila ada fitur yang dihapus atau berubah signifikan, perbarui PRD lewat skill `update-docs` di commit terpisah.
9. Commit: `docs(changelog): add <slug> stage summary`. Jangan push.

**Selesai bila:** setiap commit di rentang tahapan tercakup (dicantumkan, atau sengaja dilewati karena `docs`/`style`/`chore`), dan index sudah diperbarui.
