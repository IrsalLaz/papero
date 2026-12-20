# Panduan merek Papero

Acuan untuk siapa pun yang mendesain, menulis, atau mengembangkan Papero. Nilai warna di sini sama dengan token di [src/styles/index.css](../src/styles/index.css); bila salah satu berubah, ubah keduanya.

## 1. Inti merek

| | |
| --- | --- |
| Nama | **Papero** (huruf P besar, sisanya kecil) |
| Kategori | Utilitas dokumen berbasis web |
| Tagline | **Scan. Clean. Sign. Done.** · Indonesia: **Scan. Rapikan. Tanda tangani. Beres.** |
| Esensi | Simple documents. Private by nature. |
| Posisi | Cara yang sederhana, privat, dan praktis untuk mengurus dokumen |
| Kepribadian | Modern, minimalis, ramah, bisa dipercaya |
| Misi | Membuat pengolahan dokumen sederhana, mudah diakses, dan privat bagi semua orang |
| Visi | Menjadi utilitas dokumen sehari-hari yang diandalkan orang untuk merapikan, mengedit, menandatangani, dan mengekspor dokumen |

**Kesan yang dituju:** "Simpel. Berguna. Saya bisa memercayakan dokumen saya." Papero bukan aplikasi scanner kuno dan bukan editor PDF yang rumit.

**Nilai dan artinya saat mengambil keputusan**

| Nilai | Artinya |
| --- | --- |
| Sederhana | Satu tombol utama per layar; pengaturan muncul saat dibutuhkan |
| Privat | File tidak pernah diunggah, dan layar awal mengatakannya dengan jelas |
| Mudah diakses | Berfungsi di HP dan desktop, dengan keyboard, dan bagi orang yang tidak paham istilah teknis |
| Andal | Hasil export sama dengan pratinjau |
| Efisien | Foto dokumen langsung rapi tanpa membuka satu alat pun |

**Audiens utama:** pelajar dan mahasiswa, pekerja dengan dokumen administrasi, freelancer dan pekerja jarak jauh, pemilik usaha kecil. **Sekunder:** siapa pun yang ingin mendigitalkan kertas, menandatangani PDF dengan cepat, atau menjaga privasi.

**Pembeda:** tanpa instalasi, berjalan di browser, dokumen tidak pernah keluar dari perangkat, menerima banyak format, dan alurnya lengkap dari scan sampai tanda tangan dan export, di HP maupun desktop.

## 2. Logo

Simbolnya selembar kertas dengan sudut terlipat yang terbaca sebagai huruf **P**. Lipatan hijau adalah satu-satunya aksen.

<img src="brand/logo.svg" alt="Logo utama Papero: simbol kertas berbentuk P dan tulisan Papero" height="56">

| File | Pakai untuk |
| --- | --- |
| [logo.svg](brand/logo.svg) | **Logo utama.** Website, dokumen, latar terang |
| [logo-reversed.svg](brand/logo-reversed.svg) | Latar navy atau gelap |
| [logo-stacked.svg](brand/logo-stacked.svg) | Logo sekunder untuk ruang yang sempit atau tinggi |
| [symbol.svg](brand/symbol.svg), [symbol-reversed.svg](brand/symbol-reversed.svg) | Simbol tanpa kotak, sebagai elemen grafis besar |
| [symbol-mono.svg](brand/symbol-mono.svg) | Cetak satu warna, stempel, ukiran |
| [app-icon.svg](brand/app-icon.svg), [192](brand/app-icon-192.png), [512](brand/app-icon-512.png) | Ikon aplikasi. Tanpa sudut membulat, karena iOS dan Android memotongnya sendiri |
| [favicon.svg](../public/favicon.svg), [favicon-32.png](../public/favicon-32.png), [apple-touch-icon.png](../public/apple-touch-icon.png) | Tab browser dan layar utama iPhone; sudah terpasang di aplikasi |

**Aturan**

- Ruang kosong di sekeliling logo minimal setengah tinggi simbol.
- Ukuran minimum: simbol 16 px, logo lengkap setinggi 20 px.
- Jangan mengubah warna, memiringkan, memberi bayangan, meregangkan, atau menambahkan ilustrasi scanner dan printer.
- Jangan menaruh `symbol.svg` di latar gelap; pakai versi reversed.

Tulisan "Papero" di file logo sudah berupa outline, jadi tidak butuh font.

## 3. Warna

| Nama | Terang | Gelap | Token | Dipakai untuk |
| --- | --- | --- | --- | --- |
| **Navy** (utama) | `#14233F` | `#F3F1EC` | `primary` | Satu tombol utama per layar. Di mode gelap menjadi putih kertas, karena navy tidak terlihat |
| Navy, hover | `#24385F` | `#FFFFFF` | `primary-hover` | Tombol utama saat disorot |
| Teks di atas navy | `#FFFFFF` | `#14233F` | `primary-foreground` | Teks tombol utama |
| **Hijau** (aksen) | `#0E7550` | `#4CD198` | `accent` | Alat atau halaman terpilih, fokus, progres, ikon privasi |
| Teks di atas hijau | `#FFFFFF` | `#0B1F17` | `accent-foreground` | Nomor halaman terpilih |
| Hijau lembut | `#E3F3EA` | `#173A2D` | `accent-soft` | Latar pilihan aktif |
| Hijau di halaman | `#12855A` | `#12855A` | `accent-on-page` | Pegangan sudut dan garis bantu di atas dokumen, yang selalu berupa kertas terang |
| **Putih hangat** (latar) | `#FBFAF7` | `#10151F` | `background` | Latar layar |
| Permukaan | `#FFFFFF` | `#171E2B` | `surface` | Kartu, panel, top bar |
| Permukaan redup | `#F4F2ED` | `#212A3A` | `surface-muted` | Hover, badge |
| Kanvas | `#EAE7E0` | `#0B0F17` | `canvas` | Area di sekitar halaman |
| Garis | `#E0DCD3` | `#2E394C` | `border` | Batas dan pemisah |
| Tinta | `#172033` | `#F3F1EC` | `foreground` | Teks utama |
| **Abu-abu** (sekunder) | `#5C6470` | `#A6AEBB` | `muted-foreground` | Teks pendukung |
| Bahaya | `#C42B2B` | `#FF8A80` | `danger` | Hapus, error |
| Bahaya, latar | `#FDECEA` | `#47201F` | `danger-soft` | Latar pesan error |
| Peringatan | `#8F5A00` | `#F2C056` | `warning` | Peringatan |
| Peringatan, latar | `#FDF1D8` | `#42331A` | `warning-soft` | Latar peringatan |

Hijau terang `#4CD198` juga menjadi warna lipatan di logo. Di latar terang jangan pakai untuk teks, karena kontrasnya kurang.

- **Navy untuk bertindak, hijau untuk keadaan.** Jangan memakai hijau sebagai tombol utama.
- Semua pasangan teks dan latar memenuhi kontras WCAG AA (≥ 4,5:1) di kedua mode, dan dicek otomatis oleh `tests/e2e/accessibility.spec.ts`.
- Kira-kira 80% netral, 15% navy, 5% hijau.

## 4. Tipografi

Satu keluarga huruf, **Inter**, dalam dua potongan. Keduanya di-host sendiri.

| Peran | Huruf | Tebal | Ukuran |
| --- | --- | --- | --- |
| Judul layar awal | Inter Display | 600, rapat (−0,025em) | 36 px di HP, 48 px di desktop |
| Judul halaman | Inter Display | 600, rapat | 24 px |
| Judul dialog dan panel | Inter Display | 600 | 16–18 px |
| Teks isi | Inter | 400 | 16 px |
| Kontrol dan label | Inter | 500 | 14 px |
| Keterangan | Inter | 400 | 12–14 px |

Inter Display adalah potongan Inter untuk ukuran besar; bentuknya lebih rapat dan sedikit lebih berkarakter. Di kode: `font-display`, dan otomatis di `h1` dan `h2`.

Font anotasi (Lora, Caveat) adalah pilihan pengguna untuk isi dokumen, bukan bagian dari merek.

## 5. Ikon

- Pakai **Lucide**: garis 2 px, ujung membulat, 16 px di tombol dan 20–24 px di toolbar.
- Ikon selalu ditemani label teks. Pengecualian untuk tombol yang sudah umum (tutup, zoom), dengan nama yang terbaca pembaca layar.
- Warna mengikuti teks; hijau hanya saat aktif atau untuk pesan privasi.
- Jangan mencampur gaya isi (filled), emoji, atau ilustrasi 3D.

## 6. Komponen UI

| Komponen | Gaya |
| --- | --- |
| Tombol utama | Navy, teks putih, sudut 8 px, tinggi 36 px (44 px di layar sentuh). **Satu per layar** |
| Tombol sekunder | Permukaan putih, garis tipis, teks tinta |
| Tombol ghost | Tanpa latar; untuk aksi ringan seperti Urungkan |
| Tombol hapus | Teks merah, latar merah lembut saat hover |
| Pilihan aktif | Latar hijau lembut dengan teks hijau, ditambah `aria-pressed` atau radio |
| Kartu dan dialog | Permukaan putih, sudut 12–16 px, garis tipis; bayangan hanya untuk yang mengambang |
| Area unggah | Garis putus-putus, satu tombol, format didaftar di bawahnya |
| Fokus keyboard | Garis hijau 2 px berjarak 2 px |
| Progres | Bar atau ikon hijau dengan keterangan, misalnya "Mengonversi surat.docx" |

Grid spasi 8 px. Gerak hanya transisi warna yang singkat.

## 7. Suara dan pesan

Ramah, modern, sederhana, bisa dipercaya, dan sedikit jenaka tanpa kekanak-kanakan. Tulis seperti menjelaskan ke teman: kalimat pendek, kata sehari-hari, langsung ke manfaatnya. Dalam bahasa Indonesia, sapa pengguna dengan **Anda**.

| Hindari | Pakai |
| --- | --- |
| Advanced document image processing capabilities. | Make your documents look clean and professional. |
| Your data is processed locally. | Your files never leave your device. |
| Pemrosesan citra dokumen tingkat lanjut | Dokumen Anda jadi rapi dan enak dibaca |
| Data diproses secara lokal di sisi klien | File Anda tetap di perangkat ini |
| Terjadi kesalahan saat parsing file | File ini tidak bisa dibuka. Coba simpan ulang lalu pilih lagi |

**Pesan siap pakai**

| | English | Indonesia |
| --- | --- | --- |
| Utama | Everything you need to make your documents look better, all in one place. Clean, edit, sign, and export your documents directly in your browser. No uploads. No hassle. | Semua yang Anda perlukan agar dokumen tampil rapi, di satu tempat. Rapikan, edit, tanda tangani, dan export langsung di browser. Tanpa unggah, tanpa ribet. |
| Privasi | Your documents stay yours. Papero processes everything directly on your device. Your files are never uploaded to our servers. | Dokumen Anda tetap milik Anda. Papero memproses semuanya langsung di perangkat Anda. File Anda tidak pernah diunggah ke server kami. |

**Tagline alternatif** untuk kampanye: Documents, Simplified. · Your Documents, Perfected. · From Photo to Perfect Document. · Private by Design. Simple by Nature.

**Batas klaim.** Jangan menyebut tanda tangan Papero "tersertifikasi" atau "sah secara hukum", dan jangan menjanjikan hasil Word yang identik. Klaim privasi harus selalu benar: bila ada perubahan yang mengirim data dokumen, perubahan itu yang dibatalkan, bukan klaimnya.

## 8. Website dan landing page

Saat ini layar awal aplikasi sekaligus menjadi halaman depan: tagline, satu kalimat penjelas, area unggah, dan janji privasi. Pengunjung bisa langsung bekerja tanpa menggulir.

Bila kelak dibuat landing page terpisah, urutannya:

1. **Hero:** tagline, pesan utama, satu tombol "Pilih file", dan janji privasi tepat di bawahnya.
2. **Sebelum dan sesudah:** satu foto surat miring yang berubah menjadi halaman rapi. Ini bukti terkuat produk, jadi tampilkan sebesar mungkin.
3. **Tiga langkah:** masukkan file, rapikan dan tanda tangani, export.
4. **Privasi:** pesan privasi dan cara membuktikannya sendiri lewat tab Network di browser.
5. **Untuk siapa:** tugas kuliah, surat kantor, nota, dan formulir.
6. **Penutup:** tagline dan tombol yang sama.

Arah visual: latar putih hangat, banyak ruang kosong, judul besar rata kiri atau tengah, tangkapan layar asli, dan simbol P sebagai elemen grafis besar. Hindari foto stok orang tersenyum di kantor, gradasi ramai, serta gambar mesin scanner. Dokumen contoh harus fiktif.

## 9. Media sosial

| File | Pakai untuk |
| --- | --- |
| [profile-1024.png](brand/social/profile-1024.png) | Foto profil; simbol tetap utuh bila dipotong lingkaran |
| [header-1500x500.png](brand/social/header-1500x500.png) | Header X. Untuk ukuran lain, ubah di skrip |
| [post-1080.png](brand/social/post-1080.png) | Unggahan persegi, sekaligus templat: logo di kiri atas, satu kalimat besar, satu kalimat pendukung |
| [link-preview-1200x630.png](brand/social/link-preview-1200x630.png) | Pratinjau tautan. Dipasang setelah domain ada (lihat [deploy-plan.md](deploy-plan.md)) |

Satu unggahan, satu pesan. Frasa kunci boleh berwarna hijau.

## 10. Mengubah aset

Sumbernya adalah file SVG di [docs/brand/](brand/) dan `public/favicon.svg`. Simbol di [AppMark.tsx](../src/components/AppMark.tsx) adalah gambar yang sama. Setelah mengubah SVG atau teks media sosial, buat ulang semua PNG dari root repo:

```bash
node docs/brand/render.mjs
```

Sebelum dipakai secara publik, periksa ketersediaan nama "Papero" sebagai merek dagang, domain, dan akun media sosial. Itu belum dilakukan.
