# M4 · Filter dan efek scan

| | |
| --- | --- |
| Tanggal selesai | 2026-10-31 |
| Fase PRD | MVP |
| Commit | `c3eee88` s.d. `530d020` (12 commit) |

## Ringkasan

Halaman kini bisa diberi filter Kertas, Putih, Hitam-putih, atau Abu-abu, serta kecerahan dan kontras. Efek scan membuat dokumen digital tampak seperti hasil scanner. Foto yang tepinya terdeteksi saat impor langsung diberi filter Kertas, dan semuanya bisa di-undo.

## Ditambahkan

- **F12 Filter**:
  - preset Asli, Kertas (bayangan diratakan, putih hangat), Putih (latar putih murni, warna tinta tetap), Hitam-putih (ambang adaptif), dan Abu-abu;
  - kecerahan dan kontras ±100;
  - thumbnail pratinjau tiap preset dari halaman yang sedang dibuka;
  - terapkan ke semua halaman.
  
  (`c3eee88`, `91f53e7`)
- **F13 Efek scan**:
  - satu slider Intensitas (0 = mati);
  - warna kertas abu fotokopi atau kekuningan;
  - opsi lanjutan butiran, bintik debu, sedikit miring, dan blur ringan;
  - "Acak pola";
  - terapkan ke semua halaman, dengan pola tiap halaman tetap berbeda.
  
  (`9ff7db9`, `91f53e7`)
- **Shortcut**: F (Filter), S (Efek scan). (`91f53e7`)

## Diubah

- **Auto-rapikan saat impor** kini juga memasang filter Kertas pada foto yang lembar kertasnya terdeteksi. Foto tanpa kertas yang jelas (screenshot, gambar) tidak diubah. (`91f53e7`)
- **Halaman PDF dengan filter atau efek scan** diekspor sebagai gambar. Panel efek scan memberi tahu bahwa teksnya tidak bisa dipilih lagi. (`a63a8dd`, `91f53e7`)

## Dihapus

Tidak ada.

## Diperbaiki

- **Ctrl+Z tidak berfungsi setelah memilih filter atau menggeser slider**, karena fokus ada di kontrol form. Shortcut Ctrl/Cmd kini hanya mengalah pada kolom teks, sedangkan shortcut satu tombol seperti Delete tetap tidak aktif di kontrol form. (`40de018`)

## Teknis

- **Filter dan efek scan** adalah fungsi TypeScript murni di image worker. Implementasi yang sama dipakai untuk pratinjau, thumbnail, export PDF, dan export gambar. Pratinjau WebGL dari rencana awal tidak dipakai. (`a63a8dd`, `e01d8d6`)
- **Efek scan deterministik**: seed per halaman, angka acak diambil dalam urutan tetap, dan posisi/ukuran relatif terhadap lebar halaman, sehingga pratinjau dan export memakai pola yang sama. (`9ff7db9`)
- **Performa** (diukur di Node pada mesin pengembang):

  | Proses | Pratinjau HP (1170 × 1655) | A4 200 DPI |
  | --- | --- | --- |
  | Filter Kertas | 247 ms | 532 ms |
  | Hitam-putih | 48 ms | 127 ms |
  | Efek scan | 284 ms | 858 ms (sebelumnya 1,3 detik) |
  
  (`f249cf5`)
- **Tes:** 131 tes unit/komponen, termasuk filter pada halaman sintetis dengan cahaya tidak rata dan determinisme efek scan. E2E bertambah jadi 18 skenario × 2 perangkat (36 run): filter Hitam-putih menghasilkan piksel hitam/putih, undo setelah memilih filter, dan efek scan membuat halaman PDF diekspor sebagai gambar. (`c1d0133`, `8dddf62`)

## Ditunda ke tahapan berikutnya

- **Efek scan di atas anotasi**: urutan "anotasi lalu efek scan" diterapkan di M5 bersama anotasinya.
- **Pratinjau saat filter Kertas dan efek scan aktif bersamaan** butuh ±0,5 detik di HP, di atas target 300 ms. Opsinya optimasi lebih lanjut atau WebGL bila terbukti perlu di perangkat nyata.
- **"Mulai dokumen baru"** dan **uji di Safari/Firefox** masih tertunda dari M1.
