# M6 · Word, HEIC, dan pengerasan

| | |
| --- | --- |
| Tanggal selesai | 2026-10-31 |
| Fase PRD | MVP |
| Commit | `ac2a10e` s.d. commit changelog ini (17 commit) |

## Ringkasan

File Word (.docx) kini bisa dibuka langsung di browser dan menjadi halaman yang bisa diedit seperti foto atau PDF. Foto HEIC terbuka di browser yang bisa membacanya; di browser lain muncul panduan. Tahap ini juga menutup MVP dengan tiga jaring pengaman otomatis: tes privasi jaringan, audit aksesibilitas, dan anggaran performa export. Audit itu menemukan beberapa masalah kontras dan ukuran target sentuh, dan semuanya sudah diperbaiki. Export 20 halaman berfilter kini hampir tiga kali lebih cepat.

## Ditambahkan

- **F03 Upload Word (.docx)**:
  - tiap halaman Word menjadi halaman gambar (±192 dpi) yang bisa dipotong, difilter, dianotasi, dan diekspor;
  - ukuran kertas Word (A4, Letter, dan lainnya) dipertahankan saat export "Ukuran asli";
  - pemisah halaman dari Word diikuti; halaman yang melebihi satu lembar dipotong menjadi beberapa halaman;
  - progres "Mengonversi … halaman N" selama konversi, dan notifikasi bahwa hasilnya pratinjau konversi;
  - halaman Word tidak ikut dirapikan otomatis seperti foto.
  
  (`ea5afa8`, `4cc6613`)
- **F02 HEIC**: foto HEIC/HEIF dibuka dengan decoder bawaan browser (Safari) dan diubah ke JPG. Di browser yang belum mendukung (Chrome, Firefox), muncul panduan untuk membuka di Safari atau mengubah ke JPG. (`4cc6613`)
- **Tes privasi E2E**: setiap request selama sesi lengkap (impor PDF, Word, dan foto → filter → efek scan → anotasi → export PDF dan gambar) diperiksa. Tes gagal bila nama file atau isi dokumen muncul di URL, body, atau header, atau bila ada request dengan query string atau body. (`e6490c4`)
- **Audit aksesibilitas E2E**: setiap layar dan panel alat diperiksa untuk nama kontrol, kontras teks WCAG AA (mode terang dan gelap), target sentuh ≥ 44 px di HP, serta alur keyboard penuh (pilih file, shortcut alat, pindah halaman, export). (`cf8c0f2`)
- **Anggaran performa E2E**: export 20 halaman harus selesai ≤ 10 detik. Tes ini berjalan terakhir dan sendirian agar waktunya tidak terganggu tes lain. (`7cffe52`)

## Diubah

- **Format yang diterima** kini termasuk .docx dan .heic/.heif; pesan "segera hadir" untuk Word dan HEIC dihapus. (`4cc6613`)
- **Warna aksen** sedikit lebih gelap agar label alat aktif lolos kontras 4,5:1 (sebelumnya 4,32:1). (`1c9f7ac`)
- **Target sentuh di HP**: pilihan segmented (rasio crop, kertas, kualitas), slider, baris centang efek scan, dan kolom nama file export kini setinggi minimal 44 px. Keterangan DPI di dialog export tidak lagi dipudarkan (kontras sebelumnya 3,59:1). (`37307e7`)
- **Export lebih cepat**: halaman raster dirender bersamaan di beberapa image worker (hingga 3, satu core disisakan), dan filter Kertas/Putih 2,5–2,7× lebih cepat. (`84540e8`, `c54f8f6`)

  | Export 20 halaman (desktop, 200 DPI) | Sebelum | Sesudah |
  | --- | --- | --- |
  | Halaman PDF tanpa edit (vektor) | — | 1,0 detik |
  | Semua halaman dengan filter Kertas (raster) | 18,9 detik | 6,6 detik |
  | Filter Kertas per halaman A4 | 795 ms | 292 ms |

## Dihapus

- Pesan "Dukungan Word segera hadir" dan "Foto HEIC segera didukung". (`4cc6613`)

## Diperbaiki

- **Auto-rapikan memotong halaman Word** seolah-olah foto dokumen. Halaman yang punya resolusi cetak kini dilewati. (`4cc6613`)

## Teknis

- **Word tanpa melonggarkan CSP.** docx-preview membuat HTML di dokumen terpisah (`document.implementation.createHTMLDocument`) lewat opsi `h`, lalu tiap halaman digambar sebagai gambar SVG `foreignObject` ke canvas. Style inline Word hanya hidup di dalam gambar itu, jadi `style-src 'self'` tetap utuh dan html-to-image tidak diperlukan. (`4cc6613`)
- **CSP `img-src` kini mengizinkan `data:`**: Chrome menandai canvas tainted bila SVG `foreignObject` dimuat dari blob URL. data URL tidak membuat request jaringan; pengecualian ini dicatat di README. (`4cc6613`, `85f6748`)
- **Tinggi halaman Word** diukur dari baris terbawah yang terlukis pada render kecil (skala 0,25), lalu dipotong per tinggi halaman. (`4cc6613`)
- **Sumber gambar punya `dpi` opsional**, sehingga halaman Word mempertahankan ukuran fisiknya di export PDF maupun gambar. (`ac2a10e`, `c54f8f6`)
- **docx-preview 0.4.1** (Apache-2.0) dimuat lazy sebagai chunk 49 KB gzip; JS awal tetap 189 KB gzip. Dependency jszip-nya berlisensi ganda MIT/GPL-3.0 dan dipakai di bawah MIT. (`ea5afa8`)
- **Tes:** 151 tes unit/komponen (tambahan: pembagian halaman Word, impor Word dan HEIC, konkurensi, ukuran cetak). E2E: 28 skenario × 2 perangkat + 2 tes performa = 58 run, semuanya lolos. (`4ffe31e`, `e6490c4`, `cf8c0f2`, `7cffe52`)

## Ditunda ke tahapan berikutnya

- **HEIC di Chrome/Firefox** butuh libheif-js, yang berlisensi LGPL-3.0 dan di luar AGENTS §1.3. Perlu persetujuan pemilik repo sebelum dipasang.
- **axe-core** (MPL-2.0) tidak dipakai karena alasan lisensi yang sama; audit aksesibilitas ditulis sendiri dan belum mencakup semua aturan axe.
- **Fidelity Word**: font yang tidak terpasang di perangkat diganti font serupa, halaman lanjutan dari luapan tidak punya margin atas, dan isi setelah ±20 halaman dalam satu bagian Word terpotong. Hasil persis tetap lewat "Simpan sebagai PDF" dari Word.
- **Autosave (Dexie + OPFS), PWA/offline**, "Mulai dokumen baru", serta **uji di Safari/Firefox** belum dikerjakan.
- **Pratinjau saat filter Kertas dan efek scan aktif bersamaan** di HP perlu diukur ulang setelah filter dipercepat.
