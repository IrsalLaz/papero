# PRD — Papero

| | |
| --- | --- |
| Nama produk | Papero (sebelumnya nama kerja `pdf-scan-like`) |
| Versi dokumen | 1.0 · 31 Oktober 2026 |
| Status | Draf, menunggu konfirmasi pertanyaan terbuka |
| Versi kolaboratif | [Claude Doc](https://claude.ai/artifact/3pByrhj8jwLB6jg2ngWqBh) |

---

## 1. Ringkasan

Aplikasi web untuk merapikan, menandatangani, dan mengekspor dokumen, dengan seluruh proses berjalan di browser. Tidak ada file pengguna yang diunggah ke server. Pengguna mengunggah PDF, gambar, atau Word, lalu memperbaiki hasil foto/scan (crop, perspektif, rotate, distort, filter, efek noise agar tampak seperti hasil scanner). Setelah itu pengguna bisa menambah teks atau tanda tangan dan mengekspor ke PDF atau gambar.

Nama produk: **Papero**, dengan tagline "Scan. Clean. Sign. Done." Logo, warna, dan gaya bahasa ada di [docs/branding.md](docs/branding.md).

**Masalah yang diselesaikan**

- Editor PDF online populer mewajibkan file diunggah ke server. Ini berisiko untuk dokumen sensitif seperti KTP, KK, slip gaji, kontrak, dan transkrip nilai.
- Aplikasi scanner di HP sering berbayar, penuh iklan, memberi watermark, atau mewajibkan login.
- Alurnya terpecah: crop di satu aplikasi, tanda tangan di aplikasi lain, konversi ke PDF di situs ketiga.

**Proposisi nilai**

| Nilai | Artinya bagi pengguna |
| --- | --- |
| Privat | File tidak pernah keluar dari perangkat; tetap bisa dipakai offline. |
| Cepat | Tanpa antre upload/download; foto dokumen jadi PDF rapi dalam kurang dari 1 menit. |
| Satu tempat | Rapikan scan, tanda tangani, atur halaman, dan ekspor dalam satu alur. |
| Sederhana | Tanpa akun, tanpa watermark, tampilan minimalis berbahasa Indonesia. |

## 2. Tujuan dan Non-Tujuan

Rilis pertama (MVP) berhasil bila pengguna bisa mengubah foto dokumen menjadi PDF rapi siap kirim dalam kurang dari 60 detik, tanpa satu byte isi file pun dikirim ke server.

**Tujuan**

1. **G1 — Cepat selesai:** median waktu dari upload sampai export untuk 1 halaman foto ≤ 60 detik.
2. **G2 — Privasi terbukti:** 0 request jaringan yang membawa isi atau metadata file, diverifikasi otomatis di CI dan lewat Content Security Policy.
3. **G3 — Jalan di mana saja:** browser modern di desktop dan HP; setelah kunjungan pertama, semua fitur tetap jalan offline.
4. **G4 — Hasil layak administrasi:** output cukup tajam dan ringan untuk tugas kuliah, lamaran kerja, reimburse, dan formulir instansi.

**Non-tujuan (di luar MVP)**

- Mengubah teks asli di dalam PDF (ganti kata, ubah font, reflow paragraf). "Free edit" di produk ini berarti lapisan anotasi di atas halaman.
- OCR dan PDF yang teksnya bisa dicari, yang dijadwalkan untuk v2.
- Akun pengguna, penyimpanan cloud, dan kolaborasi real-time.
- Tanda tangan elektronik tersertifikasi (PAdES/BSrE). Produk hanya menempelkan tanda tangan visual berupa gambar.
- Export ke format Word, serta dukungan file .doc lama (Word 97–2003).

## 3. Target Pengguna

Tiga segmen dilayani dengan satu alur yang sama; yang berbeda adalah perangkat dominan dan fitur yang paling sering disentuh.

| Persona | Situasi khas | Kebutuhan utama | Fitur kunci | Perangkat |
| --- | --- | --- | --- | --- |
| **Rani, mahasiswi (20)** | Memotret tugas tulisan tangan untuk dikumpulkan ke LMS; scan KTM dan KTP untuk beasiswa. | Gratis, cepat dari HP, ukuran file kecil sesuai batas upload LMS. | Perspektif otomatis, filter Kertas/Hitam-putih, gabung banyak foto jadi 1 PDF, kompresi. | HP Android kelas menengah |
| **Budi, staf admin/keuangan (32)** | Menandatangani surat, mengirim scan kontrak, melampirkan nota reimburse. | Dokumen kantor tidak boleh keluar perangkat; posisi tanda tangan presisi. | Sisip tanda tangan PNG, crop, posisi, export PDF A4/F4, efek scan. | Laptop Windows |
| **Sari, masyarakat umum (45)** | Menyiapkan berkas lamaran kerja, BPJS, bank, atau kelurahan. | Tidak bingung, berbahasa Indonesia, tidak perlu daftar akun. | Deteksi dan filter otomatis, satu tombol Export, efek scan bila instansi meminta "hasil scan". | HP Android atau iPhone |

Kebutuhan lintas persona: banyak instansi dan dosen meminta dokumen "hasil scan", padahal pengguna hanya punya kamera HP atau file digital. Filter dan efek noise menjawab kebutuhan itu tanpa mesin scanner.

## 4. Alur Pengguna Utama

Alur inti punya 4 langkah dan langkah Edit bersifat opsional: deteksi tepi dan filter otomatis sudah menghasilkan halaman layak kirim untuk kebanyakan foto dokumen.

```mermaid
flowchart LR
  subgraph U["1 · Upload"]
    A1["PDF"]
    A2["Gambar / foto"]
    A3["Word (.docx)"]
  end
  subgraph O["2 · Otomatis"]
    B1["Render halaman"]
    B2["Deteksi tepi otomatis<br/>lurus + filter Kertas"]
    B3["Konversi ke halaman"]
  end
  E["3 · Editor halaman (opsional)<br/>crop · posisi · rotate<br/>perspektif · distort<br/>filter · efek scan<br/>teks · pena · whiteout<br/>gambar · tanda tangan<br/>urutkan halaman"]
  subgraph X["4 · Export"]
    C1["PDF<br/>A4 · F4 · Letter"]
    C2["Gambar<br/>JPG/PNG atau ZIP"]
  end
  A1 --> B1 --> E
  A2 --> B2 --> E
  A3 --> B3 --> E
  E --> C1
  E --> C2
  O -. "lewati bila hasil sudah pas" .-> X
```

Satu dokumen boleh mencampur beberapa jenis file; semuanya digabung menjadi satu daftar halaman yang bisa diurutkan. Satu sesi boleh berisi beberapa dokumen: "Dokumen baru" memulai lagi dari layar upload, dan daftar "Dokumen saya" dipakai untuk berpindah (F21). Semua langkah berjalan di browser.

### User stories

| ID | Sebagai | Saya ingin | Agar |
| --- | --- | --- | --- |
| US-01 | Mahasiswa | Memotret 5 lembar tugas lalu menggabungkannya jadi 1 PDF | Bisa mengumpulkan ke LMS dalam satu file di bawah batas ukuran |
| US-02 | Mahasiswa | Foto yang miring otomatis diluruskan | Tidak perlu mengatur sudut satu per satu |
| US-03 | Pekerja kantoran | Menempelkan tanda tangan PNG di posisi yang tepat pada PDF | Bisa mengirim surat bertanda tangan tanpa mencetak |
| US-04 | Pekerja kantoran | Yakin file kontrak tidak diunggah ke server | Tidak melanggar kebijakan kerahasiaan kantor |
| US-05 | Pengguna umum | Memberi efek scan pada dokumen digital | Memenuhi syarat "hasil scan" dari instansi tanpa mesin scanner |
| US-06 | Pengguna umum | Mengubah file Word lamaran menjadi PDF | Berkas bisa diunggah ke portal lowongan |
| US-07 | Semua | Mengekspor halaman sebagai JPG | Bisa langsung dikirim lewat WhatsApp |
| US-08 | Semua | Membatalkan edit yang salah | Tidak takut mencoba alat baru |

## 5. Kebutuhan Fungsional

MVP memuat 15 dari 23 fitur di bawah. Distort, kamera langsung, autosave, dan mode offline menyusul di v1, sedangkan OCR di v2.

Prioritas: **P0** = MVP, **P1** = v1, **P2** = v2.

| ID | Fitur | Kebutuhan inti | Prioritas |
| --- | --- | --- | --- |
| F01 | Upload PDF | Drag-drop, pilih file, banyak file sekaligus; PDF berpassword meminta kata sandi. | P0 |
| F02 | Upload gambar | JPG, PNG, WEBP; HEIC dari iPhone dikonversi otomatis bila browser bisa membacanya (Safari), selain itu muncul panduan mengubah ke JPG. | P0 |
| F03 | Upload Word | File .docx dirender menjadi halaman; layout dasar (teks, tabel, gambar) dipertahankan. | P0 |
| F04 | Kamera langsung | Foto beruntun dari HP; tiap jepretan menjadi satu halaman. | P1 |
| F05 | Crop | Crop bebas atau rasio preset (A4, F4, Letter, 1:1); tepi dokumen terdeteksi otomatis. | P0 |
| F06 | Posisi dan skala | Geser, zoom, fit/fill, margin, dan ukuran kertas output. | P0 |
| F07 | Perspektif | Tarik 4 titik sudut dengan kaca pembesar; hasil diluruskan menjadi persegi panjang. | P0 |
| F08 | Rotate | Putar 90° per klik dan putar halus ±45°. | P0 |
| F09 | Distort | Mesh warp untuk meluruskan kertas melengkung atau terlipat. | P1 |
| F10 | Free edit | Teks, pena, stabilo, dan whiteout di lapisan anotasi; bentuk (kotak, garis, panah) menyusul. | P0 |
| F11 | Sisip gambar / tanda tangan | Tempel PNG/JPG, hapus latar putih otomatis, gambar tanda tangan langsung, simpan di perangkat. | P0 |
| F12 | Filter | Asli, Kertas, Putih, Hitam-putih, Grayscale, plus brightness dan kontras. | P0 |
| F13 | Efek scan (noise) | Grain, bintik debu, tone fotokopi, dan sedikit miring agar tampak seperti hasil scanner. | P0 |
| F14 | Kelola halaman | Thumbnail, urut ulang dengan drag, hapus, duplikat, gabung beberapa file. | P0 |
| F15 | Export PDF | Pilih ukuran kertas, kualitas/kompresi, dan nama file. | P0 |
| F16 | Export gambar | JPG/PNG per halaman; banyak halaman diunduh sebagai ZIP. | P0 |
| F17 | Undo / redo | Riwayat minimal 50 langkah dan tombol reset per halaman. | P0 |
| F18 | Autosave lokal | Sesi tersimpan di perangkat dan pulih setelah tab tertutup. | P1 |
| F19 | Mode offline (PWA) | Bisa dipasang ke home screen dan jalan tanpa internet. | P1 |
| F20 | OCR | Teks hasil scan bisa dicari dan disalin. | P2 |
| F21 | Multi-dokumen | Beberapa dokumen dalam satu sesi, masing-masing dengan halaman dan riwayat undo sendiri; hanya selama tab terbuka. | P1 |
| F22 | Bandingkan sebelum/sesudah | Toggle untuk melihat halaman asli dan hasil edit. | P1 |
| F23 | Zoom | Perbesar tampilan 100–400%, juga saat memotong dan memberi anotasi. | P1 |

### Kriteria penerimaan

**Input (F01–F04)**

- File dibaca lewat File API dan tidak pernah dikirim lewat jaringan.
- Batas 50 MB per file dan 100 halaman per dokumen; di atas itu muncul peringatan, bukan error.
- Format tak didukung (.doc, .xlsx) memunculkan pesan jelas plus saran, misalnya "Simpan sebagai .docx atau PDF dari Word".
- Halaman pertama tampil sebagai pratinjau ≤ 1 detik setelah file dipilih (PDF 10 halaman, laptop kelas menengah).
- Hasil Word diberi label "Pratinjau konversi"; font yang tidak tersedia diganti font serupa dan pengguna diberi tahu.

**Geometri (F05–F09)**

- Foto yang masuk langsung dideteksi 4 sudutnya, lalu crop dan perspektif diterapkan otomatis; pengguna cukup menyetujui atau menyesuaikan.
- Deteksi benar (sudut dalam ±2% lebar gambar) pada ≥ 85% foto dokumen berlatar kontras; bila gagal, bingkai default = seluruh gambar.
- Saat titik sudut ditarik, kaca pembesar 2× muncul di atas jari agar presisi di layar sentuh.
- Semua transformasi non-destruktif: gambar asli disimpan, setiap edit bisa diubah atau di-reset kapan pun.
- Distort memakai grid 3×3 (bisa dinaikkan ke 5×5) yang titiknya dapat ditarik.

**Anotasi (F10–F11)**

- Setiap objek (teks, coretan, gambar) bisa dipilih, dipindah, diubah ukuran, diputar, dan dihapus; Shift mengunci rasio.
- Teks: 3 pilihan font (sans, serif, tulisan tangan), ukuran, warna, dan perataan; huruf dan simbol umum tampil benar di PDF.
- Tanda tangan PNG/JPG: latar putih atau hampir putih otomatis dibuat transparan, dengan slider ambang.
- Tanda tangan yang digambar atau diunggah bisa disimpan di perangkat (maks. 5) dan dipakai ulang, dengan tombol hapus permanen.
- Whiteout menutup area dengan warna yang diambil otomatis dari latar halaman di sekitarnya.

**Filter dan efek scan (F12–F13)**

- Filter preset:
  - **Asli**: tanpa perubahan.
  - **Kertas**: bayangan dan pencahayaan diratakan, latar putih hangat, tinta dipertegas.
  - **Putih**: latar menjadi putih murni, warna tinta dipertahankan.
  - **Hitam-putih**: ambang adaptif, ukuran file terkecil, cocok untuk teks.
  - **Grayscale**: abu-abu tanpa ambang.
- Pratinjau filter tampil ≤ 300 ms per halaman; tersedia tombol "Terapkan ke semua halaman".
- Efek scan punya satu slider **Intensitas** (0–100) dan opsi lanjutan: grain, bintik debu, tone (abu fotokopi atau kekuningan), miring acak ±0,5–1,5°, dan blur ringan.
- Efek scan diterapkan paling akhir, di atas anotasi, sehingga tanda tangan ikut tampak hasil scan; bisa dimatikan per halaman.
- Noise memakai seed tetap per halaman, sehingga pratinjau sama persis dengan hasil export.

**Halaman dan export (F14–F16)**

- Thumbnail bisa di-drag untuk mengurutkan; tombol hapus ada di tiap thumbnail, dengan "Urungkan". Multi-select untuk hapus atau rotate massal belum dibangun.
- Export PDF: ukuran kertas (A4 sebagai default, F4/Folio, Letter, Asli), orientasi (Otomatis, Potret, Lanskap), dan kualitas (Kecil 150 DPI, Standar 200 DPI, Tinggi 300 DPI).
- "Asli" mempertahankan ukuran halaman PDF. Foto tidak punya ukuran fisik, jadi dibuat selebar A4 dengan rasio aslinya.
- Pada kertas A4/F4/Letter, isi halaman diskalakan agar muat dan diletakkan di tengah. Orientasi "Otomatis" mengikuti bentuk halamannya.
- Estimasi ukuran file tampil sebelum unduh.
- Halaman PDF yang hanya diberi anotasi tetap vektor (teks asli tetap bisa dipilih). Halaman dengan edit geometri, filter, atau efek scan dirasterisasi.
- Export gambar: JPG (kualitas 60–95) atau PNG; lebih dari 1 halaman diunduh sebagai ZIP.
- Export 20 halaman selesai ≤ 10 detik di laptop kelas menengah, dengan progress bar.

**Sistem (F17–F19)**

- Undo/redo lewat tombol dan Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z.
- Autosave setiap perubahan (jeda 2 detik) ke penyimpanan lokal; saat dibuka lagi muncul tawaran "Lanjutkan dokumen terakhir?".
- Menu menyediakan tombol "Hapus semua data di perangkat ini".

**Dokumen dan tampilan (F21–F23)**

- File yang masih dibaca masuk ke dokumen tempat file itu dipilih, walaupun pengguna sudah membuka dokumen lain.
- Menghapus dokumen meminta konfirmasi, membebaskan memorinya, dan tidak bisa diurungkan. Daftar dokumen memberi tahu bahwa isinya hilang saat tab ditutup atau dimuat ulang.
- "Sebelum" adalah halaman saat diunggah, tanpa crop dan filter otomatis. Toggle ini tidak masuk riwayat undo, tidak memengaruhi export, dan nonaktif saat alat Potong, Perspektif, Posisi, Anotasi, atau Tanda tangan terbuka.
- Zoom lewat tombol, keyboard (+, -, 0), Ctrl+scroll, dan cubit dua jari; titik di bawah kursor atau jari tetap di tempatnya. Halaman dirender ulang agar tetap tajam.

## 6. Prinsip UI/UX

Satu layar editor, satu tombol utama (Export), dan alat yang hanya muncul saat dibutuhkan; kebanyakan dokumen harus bisa diekspor tanpa membuka satu alat pun.

1. **Default yang cerdas.** Foto otomatis di-crop, diluruskan, dan diberi filter Kertas. Untuk kasus umum, pengguna langsung menekan Export.
2. **Alur linear.** Upload → Edit → Export. Tombol Export selalu di kanan atas (desktop) atau kanan bawah (HP).
3. **Toolbar kontekstual.** Maksimal 7 alat utama terlihat; pengaturan detail muncul di panel atau bottom sheet hanya untuk alat yang aktif.
4. **Non-destruktif dan bisa dibandingkan.** Semua bisa di-undo; toggle Sebelum/Sesudah di kanan atas kanvas menampilkan versi asli.
5. **Feedback instan.** Pratinjau real-time; proses lebih dari 1 detik menampilkan progress berketerangan, bukan spinner kosong.
6. **Ramah sentuhan.** Target sentuh ≥ 44 px, pinch-zoom dan pan, kaca pembesar saat menarik titik.
7. **Privasi terlihat.** Layar upload menampilkan "File Anda tetap di perangkat ini" beserta tautan penjelasan singkat.
8. **Label, bukan hanya ikon.** Ikon selalu disertai teks pendek; bahasa Indonesia default, Inggris tersedia.
9. **Aksesibel.** WCAG 2.2 AA, navigasi keyboard penuh, shortcut (C potong, P perspektif, R putar, F filter, S efek scan, T anotasi, G tanda tangan, L posisi di kertas, B bandingkan, +/-/0 zoom), mode gelap.
10. **Tanpa tutorial panjang.** Petunjuk kontekstual muncul sekali pada pemakaian pertama tiap alat dan bisa ditutup.

**Gaya visual:** mengikuti [docs/branding.md](docs/branding.md): latar putih hangat, navy untuk tombol utama, hijau untuk pilihan aktif, font Inter (judul: Inter Display, di-host sendiri), ikon garis (Lucide), grid spasi 8 px, tanpa iklan di sekitar kanvas.

**Wireframe desktop**

```text
+------------------------------------------------------------------+
| laporan-tugas.pdf            Undo . Redo            [  Export  ] |
+----------+------------------------------------+------------------+
|  +----+  |                                    | Perspektif       |
|  | 1  |  |     o------------------o           | (*) 4 titik      |
|  +----+  |     | ============     |           | ( ) Distort      |
|  +----+  |     | ============     |           | [Deteksi ulang]  |
|  | 2  |  |     | ========         |           | [Reset]          |
|  +----+  |     o------------------o           |                  |
| Halaman  |      Kanvas: zoom dan geser        | Panel alat aktif |
+----------+------------------------------------+------------------+
| Crop [Perspektif]  Rotate  Filter  Efek scan  Teks  Tanda tangan |
+------------------------------------------------------------------+
```

**Wireframe HP**

```text
+--------------------------+
| laporan-tugas.pdf   Undo |
+--------------------------+
|    o--------------o      |
|    | ==========   |      |
|    | ==========   |      |
|    | ======       |      |
|    o--------------o      |
+--------------------------+
| [1] [2] [3] [+]          |
+--------------------------+
| Crop Filter Teks Lainnya |
| [        Export        ] |
+--------------------------+
```

Di HP, panel alat berubah menjadi bottom sheet yang muncul saat tab alat disentuh, dan alat yang jarang dipakai masuk ke "Lainnya". Tombol Export tetap terlihat di bawah layar.

## 7. Kebutuhan Non-Fungsional

Privasi adalah syarat rilis, bukan fitur: build yang gagal tes "tanpa request berisi file" tidak boleh dirilis.

| Area | Kebutuhan | Target terukur |
| --- | --- | --- |
| Privasi | Isi file, nama file, dan metadata tidak pernah dikirim ke jaringan. Analytics hanya menghitung event anonim. | 0 request berisi data file (tes otomatis di CI); CSP `connect-src 'self'`; tanpa cookie pelacak. |
| Keamanan | Library dihosting sendiri, tanpa `eval`; PDF dibuka dengan eksekusi skrip PDF dimatikan. | Lolos audit CSP ketat; tidak ada skrip pihak ketiga di halaman editor. |
| Performa muat | Shell aplikasi ringan; modul berat (pemrosesan gambar, Word) dimuat saat pertama dipakai. | Interaktif ≤ 3 detik di 4G; JS awal ≤ 300 KB gzip. |
| Performa edit | Interaksi drag dan pratinjau tetap mulus. | ≥ 30 fps di Android kelas menengah, ≥ 60 fps di laptop; pratinjau filter ≤ 300 ms. |
| Kapasitas | Dokumen besar tidak membuat tab crash. | 100 halaman / 50 MB per dokumen; gambar sampai 48 MP diperkecil otomatis untuk pratinjau. |
| Kompatibilitas | Browser modern desktop dan mobile. | Chrome, Edge, Firefox, Safari 2 versi terakhir; iOS 16+; Android 10+. |
| Offline | Setelah kunjungan pertama, semua fitur jalan tanpa internet. | 100% fitur MVP lolos tes mode pesawat (v1). |
| Kualitas output | Hasil tajam namun ringan. | Default 200 DPI; 1 halaman A4 berwarna ≤ 500 KB pada kualitas Standar. |
| Aksesibilitas | Bisa dipakai dengan keyboard dan pembaca layar. | WCAG 2.2 AA; skor Lighthouse Accessibility ≥ 95. |
| Lokalisasi | Bahasa Indonesia default, Inggris tersedia. | 100% teks UI lewat file terjemahan, tanpa teks hard-coded. |

## 8. Pendekatan Teknis

Aplikasi berupa situs statis tanpa backend. Server hanya menyajikan file aplikasi (HTML, JS, WASM), dan semua pemrosesan dokumen berjalan di browser lewat Web Worker dan WebAssembly.

```mermaid
flowchart LR
  S["Server statis<br/>hanya aset aplikasi"]
  F["File pengguna<br/>dibaca via File API"]
  D["Unduhan<br/>PDF, JPG, PNG, ZIP"]
  subgraph B["Browser pengguna"]
    UI["Antarmuka (React)<br/>editor, panel alat, overlay anotasi"]
    SW["Service worker<br/>cache aset untuk offline"]
    ST["Document store (Zustand)<br/>halaman, parameter edit, riwayat undo"]
    LS["Penyimpanan lokal<br/>IndexedDB + OPFS"]
    DX["docx-preview (main thread, lazy)<br/>Word ke gambar halaman"]
    subgraph W["Web Worker"]
      P["pdf.js<br/>render halaman PDF"]
      CV["Image worker (TypeScript)<br/>deteksi tepi, warp, filter, efek scan"]
      EX["Export<br/>@cantoo/pdf-lib, fflate"]
    end
  end
  S --> SW
  S --> UI
  F --> ST
  UI <--> ST
  ST <--> LS
  ST <--> W
  ST <--> DX
  EX --> D
```

Satu-satunya lalu lintas jaringan adalah unduhan aset aplikasi dari server statis. File pengguna masuk lewat File API, diproses di browser, dan keluar sebagai unduhan lokal.

**Stack (baseline Oktober 2026; pakai rilis stabil terbaru dalam versi mayor ini)**

| Kebutuhan | Pilihan | Alasan |
| --- | --- | --- |
| Runtime dev | Node.js 24 LTS (minimal 22.13) + pnpm 12 | LTS, didukung Vite 8 dan pdfjs-dist 6. |
| Bahasa | TypeScript 7.x, mode `strict` | Rilis stabil terbaru dengan type-check native yang cepat. |
| Build | Vite 8.x | Bundler Rolldown, build cepat, dukungan WASM dan worker bawaan. |
| Framework UI | React 19.x | Ekosistem besar, mudah mencari kontributor. |
| Styling dan komponen | Tailwind CSS 4.x + shadcn/ui (Radix UI) + lucide-react | Tampilan minimalis, aksesibilitas bawaan. |
| State dan riwayat | Zustand 5 + Immer | Ringan; patch Immer dipakai untuk undo/redo. |
| Render PDF | pdfjs-dist 6.x | Standar de facto, parsing di worker bawaan. |
| Tulis PDF | @cantoo/pdf-lib + @cantoo/fontkit | Fork pdf-lib yang masih dipelihara (pdf-lib asli tidak dirilis ulang sejak 2021). Font anotasi di-subset dari file WOFF; subset WOFF2 di fontkit rusak. |
| Pemrosesan gambar | TypeScript murni di Web Worker (deteksi tepi, warp perspektif, filter) | OpenCV.js (11 MB) ditinggalkan di M3: Embind-nya memakai `new Function` sehingga butuh `unsafe-eval` di CSP. Implementasi sendiri kecil, lolos CSP, dan bisa dites. |
| Filter dan efek scan | TypeScript di image worker (satu implementasi untuk pratinjau dan export) | Pratinjau dan export identik; tiap proses ≤ 300 ms untuk pratinjau HP. WebGL ditunda sampai ada kebutuhan yang terukur. |
| Overlay anotasi | DOM + SVG sendiri (`src/features/annotate`), digambar ke canvas oleh `src/core/annotate` | Konva ditinggalkan di M5: overlay DOM memberi tombol yang bisa difokus dan dibaca pembaca layar, tanpa dependency tambahan. Pratinjau dan export memakai satu model anotasi. |
| Word (.docx) | docx-preview, digambar lewat SVG foreignObject ke canvas | Tanpa server; jalan di main thread dan di-lazy-load; fidelity layout terbatas. HTML dibuat di dokumen terpisah agar CSP `style-src 'self'` tetap utuh; html-to-image tidak diperlukan. |
| HEIC | Decoder bawaan browser (Safari) | libheif-js berlisensi LGPL-3.0, di luar AGENTS §1.3; dipakai hanya bila pemilik repo menyetujui. iOS umumnya sudah mengubah HEIC ke JPG saat memilih file. |
| ZIP | fflate | Kecil dan cepat. |
| Penyimpanan lokal | IndexedDB (langsung) untuk tanda tangan tersimpan; Dexie 4 + OPFS saat autosave dibangun | Satu object store kecil belum butuh Dexie. |
| Komunikasi worker | Comlink | RPC sederhana ke Web Worker. |
| PWA | vite-plugin-pwa (Workbox) | Cache aset untuk mode offline. |
| i18n | i18next + react-i18next | Bahasa Indonesia default, Inggris. |
| Font | Inter (UI), Inter/Lora/Caveat untuk teks anotasi, semua via @fontsource | Di-host sendiri, tanpa request ke Google Fonts. |
| Lint dan format | Biome 2 | Satu alat, cepat, tidak bergantung pada API compiler TypeScript. |
| Tes | Vitest 5 + Testing Library; Playwright untuk E2E | Unit, komponen, dan tes privasi jaringan. |
| Hosting | Hosting statis (Cloudflare Pages, Vercel, atau Netlify) | Tanpa server aplikasi untuk dipelihara. |

Jika ada alat yang belum kompatibel dengan TypeScript 7, kunci di 6.0.x dan catat alasannya di README.

**Model dokumen non-destruktif.** Dokumen adalah daftar halaman. Tiap halaman menyimpan sumber asli, parameter edit (sudut perspektif, mesh distort, rotasi, filter, intensitas dan seed noise), dan objek anotasi dalam koordinat halaman. Pratinjau dihitung dari salinan kecil (sisi terpanjang ≤ 1600 px); resolusi penuh hanya dipakai saat export.

**Urutan pemrosesan per halaman**

1. Sumber: halaman PDF dirender pdf.js, gambar didekode, atau halaman Word dirasterisasi.
2. Geometri: crop dan perspektif, distort, rotate, lalu posisi dan skala pada kertas output.
3. Filter warna (F12).
4. Anotasi: teks, coretan, whiteout, gambar, dan tanda tangan dikomposit.
5. Efek scan (F13), bila aktif, di atas semuanya.
6. Encode: JPEG/PNG untuk halaman raster.

**Aturan export PDF.** Halaman PDF tanpa edit geometri, filter, atau efek scan disalin apa adanya, lalu anotasi ditulis sebagai objek PDF (teks, path, gambar). Hasilnya tetap vektor dan teks asli tetap bisa dipilih. Halaman lain dirasterisasi pada DPI pilihan pengguna.

## 9. Metrik Keberhasilan

Metrik utama adalah **tingkat selesai**, yaitu persentase sesi yang mengunggah file lalu berhasil export. Targetnya ≥ 60% dalam 3 bulan setelah rilis MVP.

| Metrik | Definisi | Target awal |
| --- | --- | --- |
| Tingkat selesai | Sesi dengan export berhasil ÷ sesi dengan upload | ≥ 60% |
| Aktivasi | Sesi dengan ≥ 1 upload ÷ semua sesi di halaman editor | ≥ 70% |
| Waktu ke export | Median detik dari upload sampai export, dokumen 1 halaman foto | ≤ 60 detik |
| Export tanpa edit manual | Export yang hanya memakai hasil otomatis (deteksi + filter default) | ≥ 40% |
| Pemakaian fitur | Persentase export yang memakai perspektif, filter, tanda tangan, efek scan | Dipantau, tanpa target |
| Tingkat error | Export gagal atau tab crash per 100 sesi | < 1 |
| Kepuasan | Survei mikro opsional setelah export (skala 1–5) | ≥ 4,3 |
| Privasi (guardrail) | Request jaringan yang membawa isi atau nama file | 0, selalu |

Pengukuran memakai analytics tanpa cookie yang dihosting sendiri (misalnya Plausible atau Umami). Event hanya berisi nama aksi, jumlah halaman, dan durasi; tidak pernah nama file, isi, atau dimensi dokumen. Target ditinjau ulang setelah 4 minggu data pertama.

## 10. Rencana Rilis

MVP ditargetkan siap rilis publik sekitar 10 minggu setelah kickoff (2 minggu discovery + 8 minggu build), dan v1 menyusul sekitar 6 minggu kemudian. Estimasi ini untuk 2 engineer frontend dan 1 desainer.

| Fase | Estimasi | Isi | Gate untuk lanjut |
| --- | --- | --- | --- |
| Discovery | ±2 minggu | Wawancara 8 orang, wireframe, prototipe + uji, nama produk | **Gate 1 · Prototipe:** 6 dari 8 peserta selesai tanpa bantuan |
| MVP | ±8 minggu | 15 fitur P0: upload PDF/gambar/Word, crop, perspektif, rotate, filter, efek scan, teks, whiteout, tanda tangan, kelola halaman, undo/redo, export PDF dan gambar | **Gate 2 · Rilis publik:** audit privasi lolos + 0 bug kritis |
| v1 | ±6 minggu | Distort (mesh warp), kamera langsung, autosave lokal, mode offline (PWA) | **Gate 3 · Lanjut v2:** tingkat selesai ≥ 60% |
| v2 | Berkelanjutan | OCR, luruskan otomatis, LibreOffice WASM untuk Word, Web Share | — |

Setiap fase baru dimulai setelah gate sebelumnya terpenuhi. Estimasi durasi dikoreksi di akhir Discovery, setelah ukuran tim dipastikan.

### Tahapan development MVP

MVP dibangun dalam 6 tahapan. Export dikerjakan di tahapan kedua agar alur upload → export sudah utuh sejak awal, lalu alat-alat lain ditambahkan di atasnya. Setiap tahapan ditutup dengan satu file di [docs/changelog/](docs/changelog/).

| Tahapan | Isi | Fitur |
| --- | --- | --- |
| M1 · Fondasi dan upload | Scaffold proyek dan tooling, app shell, i18n, model dokumen dengan undo/redo, upload PDF dan gambar, render halaman, thumbnail dan kelola halaman | F01, F02 (tanpa HEIC), F14, F17 |
| M2 · Export dasar | Export PDF (jalur vektor dan raster), export gambar dan ZIP, pilihan ukuran kertas dan kualitas | F15, F16 |
| M3 · Geometri | Image worker, deteksi tepi otomatis, crop, perspektif, rotate, posisi dan skala | F05, F06, F07, F08 |
| M4 · Filter dan efek scan | Filter preset, brightness dan kontras, efek scan (noise) | F12, F13 |
| M5 · Anotasi | Teks, pena, stabilo, whiteout, sisip gambar, tanda tangan | F10, F11 |
| M6 · Word, HEIC, dan pengerasan | Upload Word, foto HEIC, tes privasi E2E, aksesibilitas, performa | F03, F02 (HEIC) |

### Tahapan development v1

| Tahapan | Isi | Fitur |
| --- | --- | --- |
| M7 · Multi-dokumen dan tampilan | Beberapa dokumen per sesi, hapus halaman dari thumbnail, toggle sebelum/sesudah, zoom | F21, F22, F23, F14 |
| M8 · Merek Papero dan persiapan deploy | Nama, logo, warna, gaya bahasa, konfigurasi hosting gratis | — |

## 11. Risiko dan Pertanyaan Terbuka

Risiko terbesar adalah keterbatasan perangkat pengguna, yaitu memori HP kelas bawah, dan fidelity konversi Word tanpa server.

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Konversi Word tidak sama dengan tampilan di MS Word (font, tabel, header) | Pengguna kecewa, hasil export berbeda | Label "Pratinjau konversi"; sarankan simpan sebagai PDF dari Word; evaluasi LibreOffice versi WASM di v2. |
| Deteksi tepi buatan sendiri kurang akurat pada foto sulit (latar ramai, kertas sewarna meja) | Pengguna harus menarik sudut manual | Bila deteksi tidak yakin, halaman dibiarkan utuh; sudut bisa ditarik dengan kaca pembesar; tambah fixture foto nyata ke tes deteksi. |
| Memori HP kelas bawah dan batas kanvas Safari iOS | Tab crash pada PDF besar atau foto beresolusi tinggi | Pratinjau dari salinan kecil, proses per halaman, rendering bertahap (tiling), peringatan ukuran. |
| Font standar PDF tidak mendukung semua karakter | Teks anotasi rusak di PDF | Tanam subset font (misalnya Inter, Noto Sans) lewat fontkit. |
| Penyalahgunaan: tanda tangan atau efek scan dipakai untuk memalsukan dokumen | Risiko hukum dan reputasi | Syarat penggunaan yang jelas; produk tidak mengklaim tanda tangan sah secara hukum; tidak menyediakan stempel atau kop instansi. |
| Klaim privasi dipertanyakan | Kepercayaan pengguna turun | Kode sumber terbuka atau audit pihak ketiga; halaman "Cara kerja privasi" dengan langkah verifikasi lewat DevTools. |

**Pertanyaan terbuka**

- [x] Nama produk: Papero.
- [ ] Domain, serta ketersediaan nama Papero sebagai merek dagang.
- [ ] Model bisnis: gratis penuh, donasi, atau premium? Ini menentukan apakah "tanpa watermark dan tanpa akun" berlaku untuk semua fitur.
- [ ] Ukuran kertas default: A4 atau F4/Folio (umum untuk berkas administrasi di Indonesia)?
- [ ] Apakah file .doc lama dan .pptx perlu didukung?
- [ ] Apakah kode sumber dibuka (open source) untuk memperkuat klaim privasi?
- [ ] Jumlah engineer dan desainer; estimasi di Rencana Rilis mengasumsikan 2 engineer frontend dan 1 desainer.
- [ ] "Free edit" cukup berupa anotasi di atas halaman, atau perlu bisa mengubah teks asli PDF?
