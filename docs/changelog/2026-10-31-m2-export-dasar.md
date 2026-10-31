# M2 · Export dasar

| | |
| --- | --- |
| Tanggal selesai | 2026-10-31 |
| Fase PRD | MVP |
| Commit | `085f56c` s.d. `8956aef` (16 commit) |

## Ringkasan

Pengguna kini bisa menyimpan hasilnya: export ke PDF (A4, F4, Letter, atau ukuran asli) atau ke JPG/PNG, yang dibungkus ZIP bila lebih dari satu halaman. Halaman PDF tetap vektor sehingga teksnya masih bisa dipilih, dan ukuran file sudah terlihat sebelum diunduh.

## Ditambahkan

- **F15 Export PDF**: ukuran kertas A4 (default), F4/Folio, Letter, atau ukuran asli; orientasi Otomatis/Potret/Lanskap; kualitas Kecil 150 DPI, Standar 200 DPI, atau Tinggi 300 DPI. Isi halaman diskalakan agar muat dan diletakkan di tengah. Halaman PDF yang ukurannya sama dengan kertas disalin apa adanya, sedangkan yang lain di-embed sebagai vektor. Foto di-resample sesuai DPI. (`517c387`, `1e5d285`)
- **F16 Export gambar**: JPG atau PNG per halaman sesuai DPI pilihan. Satu halaman diunduh langsung, lebih dari satu dibungkus ZIP dengan nama berurutan (`nama-01.jpg`, …). (`c8cf3eb`)
- **Dialog export**: format, kertas, orientasi, kualitas, dan nama file. File dibangun di latar belakang dengan progress, sehingga ukuran file yang tampil adalah ukuran sebenarnya dan unduhan langsung jalan. Pengaturan diingat di browser. (`e1fce73`)
- **Ctrl/Cmd+S** membuka dialog export, bukan menyimpan halaman web. (`e1fce73`)
- **PDF berpassword bisa diekspor**: kata sandi disimpan di memori bersama file sumber. Dialog memberi tahu bahwa hasil export tidak dikunci. (`f20c2d6`, `e1fce73`)

## Diubah

- **Tombol Export** kini aktif. Di M1 tombol ini dinonaktifkan dengan keterangan "segera hadir". (`e1fce73`)

## Dihapus

Tidak ada.

## Diperbaiki

- **pnpm versi lama kini ditolak dengan pesan jelas.** Sebelumnya pnpm global 9.15 mengabaikan `packageManager` lalu diam-diam menulis ulang lockfile dan `node_modules`. (`085f56c`)

## Teknis

- `@cantoo/pdf-lib` (fork pdf-lib yang masih dipelihara) menyusun PDF di Web Worker lewat Comlink. Worker dihentikan saat build dibatalkan atau pengaturan berubah. (`fd583a7`, `1e5d285`)
- `/Rotate` dan CropBox halaman sumber ditangani sendiri, karena `embedPage` mengabaikannya. Matematikanya dites dengan memetakan sudut-sudut halaman. (`517c387`)
- `copyPages` dikelompokkan per sumber agar font bersama hanya ditulis sekali. Halaman duplikat memakai panggilan terpisah. (`1e5d285`)
- ZIP memakai fflate tanpa kompresi, karena JPG/PNG sudah terkompresi. (`c8cf3eb`)
- Render halaman PDF diekstrak ke `core/render/rasterize.ts` agar dipakai bersama renderer thumbnail dan export gambar. (`5602c19`)
- Tes: 89 tes unit/komponen, termasuk penyusun PDF di environment Node. E2E bertambah jadi 11 skenario × 2 perangkat (22 run). Tes baru mengunduh file lalu memeriksanya di Node: ukuran halaman, halaman teks tetap vektor, isi ZIP, dan PDF terenkripsi AES-256. (`0994345`)
- JS awal 166 KB gzip (target ≤ 300 KB). Worker export (pdf-lib) dan pdf.js dimuat terpisah saat dibutuhkan. (`7d26325`)

## Ditunda ke tahapan berikutnya

- **Jalur raster untuk halaman PDF** (setelah crop, perspektif, atau filter) baru dibutuhkan di M3/M4. Rencana export sudah disiapkan untuk menambah jenis konten itu.
- **Font tertanam untuk teks anotasi** dikerjakan di M5 bersama free edit.
- **Target "20 halaman ≤ 10 detik"** belum diukur di mesin acuan; fixture E2E hanya beberapa halaman.
- **"Mulai dokumen baru"** dan **uji di Safari/Firefox** masih tertunda dari M1.
