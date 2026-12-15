# Catatan / TODO

## Alur kuota: Block / Unblock manual (sudah dikerjakan)

Tidak ada lagi pemblokiran otomatis. Setelah impor CDR tidak ada pengecekan kuota. Dashboard
menghitung dua daftar langsung dari data bulan ini (`GET /api/quota/overview`):
- **Over quota**: pemakaian >= `monthly_quota`, belum diblok. Tombol **Block**.
- **Blocked**: `is_restricted = true`. Tombol **Unblock**.

Block/Unblock memanggil `restrictDevice`/`unrestrictDevice` di CUCM, dan `is_restricted` hanya
berubah kalau CUCM berhasil. Unblock bukan reset kuota: kalau user masih di atas kuota, ia muncul
lagi di Over quota. Reset otomatis hanya cron tanggal 1 (membuka semua yang terblokir).
Bug `UCSFRBARROWS` di `restrictDevice` sudah diperbaiki.

**Belum pernah diuji ke CUCM sungguhan.** Tes memakai stub. Tombol Block/Unblock menolak dengan
"CUCM is not configured" selama `CUCM_URL`, `CUCM_USER`, `CUCM_PASSWORD` belum terisi semua di
`backend/.env`. Uji pertama pakai CUCM lab atau satu telepon uji.

**Catatan:**
- `is_restricted = true` di database lama bisa menyesatkan: kode lama menandainya walau panggilan
  ke CUCM gagal. Periksa daftar "Blocked" di dashboard dan Unblock yang tidak benar.
- Belum ada role: semua user yang login bisa Block/Unblock.
- Kuota mingguan belum ada (hanya `monthly_quota`).
- Kuota yang dinaikkan tidak membuka blokir sendiri: pakai Unblock.

## Profil departemen: jatah bulanan, PIN, rate (sudah dikerjakan)

Menu **Dept Profiles** (`/department-profiles`): per departemen ada PIC, email PIC, jatah bulanan, batas
peringatan, tipe panggilan yang dibuka dengan rate per detik (kosong = pakai tarif prefix), dan daftar PIN
(manual, daftar koma, rentang `1001-1050`, atau CSV). Ringkasan di atas halaman menjumlahkan semua departemen.

- **Departemen sebuah panggilan:** dari PIN (`authorizationCodeValue` atau `clientMatterCode` yang cocok dengan
  tabel PIN), kalau tidak ada dari team pemakai extension. Panggilan tanpa keduanya masuk "Unassigned".
  Invoice per departemen memakai aturan yang sama.
- **Jatah** = jatah bulanan dikurangi pemakaian bulan berjalan, jadi reset sendiri tiap bulan (tanpa carry over).
- **Email threshold:** dikirim ke email PIC sekali per bulan saat sisa <= batas. Diperiksa setelah tiap file CDR
  diimpor dan setiap profil disimpan. Perlu `SMTP_HOST` dan `SMTP_FROM` di `backend/.env` (juga untuk proses
  importer). Kalau kosong, email tidak terkirim dan dicoba lagi pada pemeriksaan berikutnya.
- Pembatasan lewat authorization level: tombol "Limit PINs" / "Restore PINs" per departemen menurunkan level FAC
  semua PIN departemen ke `CUCM_FAC_LIMIT_LEVEL` (default 0) lewat AXL (`listFacInfo`/`updateFacInfo`), level asli
  disimpan di `master_department_pins`. PIN "Exclude from limit" dilewati. Cron tgl 1 00:02 WIB memulihkan semua.
  **Belum pernah diuji ke CUCM asli**, hanya ke AXL stub lokal; bentuk XML diambil dari tutorial DevNet (CUCM 10.5).
- **Belum teruji dengan data nyata:** apakah CDR kalian mengisi PIN di `authorizationCodeValue` atau
  `clientMatterCode`. Dump yang ada hanya berisi panggilan masuk dari trunk. Tipe "Local" belum ada: tambahkan di
  Call Types beserta aturannya bila dial plan kalian membedakannya dari SLJJ.

## Klasifikasi panggilan dan CDR: arahan Cisco (hasil riset)

Cisco tidak punya panduan khusus untuk membedakan Internal/National/International dari CDR mentah. Yang ada:
- Panduan CAR (Call Reporting and Billing): klasifikasi memakai nomor **sebagaimana tersimpan di CDR**, dengan
  kategori International, Local, Long Distance, On Net, Others (Others = tidak cocok aturan mana pun). Dial plan
  disesuaikan dengan tampilan digit di CDR. Sejalan dengan aturan di Call Types; bedanya kita belum punya "Local".
- Field CDR (panduan 12.5(1)): `finalCalledPartyNumber` = nomor tempat panggilan akhirnya dihadirkan;
  `originalCalledPartyNumber` mencerminkan translation rule; `outpulsedCalledPartyNumber` hanya terisi bila ada
  normalisasi di device (biasanya kosong, jangan dijadikan pengganti). `authorizationCodeValue` = kode FAC,
  `authorizationLevel` = level FAC, `clientMatterCode` = kode CMC, `authCodeDescription` = deskripsi FAC.
- Dokumentasi tidak menjelaskan apakah kode keluar (mis. `9`) ikut tercatat di `finalCalledPartyNumber`.

Jenis dan biaya dikunci saat impor; perubahan aturan atau tarif tidak menghitung ulang panggilan lama (CAR bisa
mengklasifikasi ulang, aplikasi ini belum).

## Temuan lain yang belum dikerjakan

- Fallback `JWT_SECRET` default masih ada di `authMiddleware` dan `authController`.
- `/api/reports` dan `/api/master` sudah wajib login, tapi belum ada pembedaan role: semua user yang login bisa mengubah master data.
- Pilihan tahun di filter periode (InvoiceEngine dan header) masih ditulis tetap 2025 dan 2026.
- Importer: satu transaksi per file dan insert raw SQL dengan interpolasi string.
- Tabel `users` berisi baris duplikat (`admin`, `user1` masing-masing 4x).
- Warning Vue Router: `<router-view>` di dalam `<transition>` (frontend/src/App.vue).
