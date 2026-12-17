# Catatan / TODO

## Pembatasan: departemen dan kuota user bulanan, otomatis (sudah dikerjakan)

Dua lapis dan PIN hanya bisa menelepon bila keduanya masih ada sisa. Keduanya menurunkan level FAC PIN ke `CUCM_FAC_LIMIT_LEVEL` (bawaan 0) lewat AXL, dan hanya jalan bila
CUCM_URL/USER/PASSWORD terisi. Pembatasan terjadi setelah tiap import CDR (jatah baru ketahuan setelah CDR masuk, jadi ada jeda).

1. **Departemen**: Monthly budget > 0 dan sisa <= 0 (budget + Temporary balance - pemakaian) membuat SEMUA PIN departemen yang
   tidak di-Exclude dibatasi, termasuk yang belum menelepon bulan itu (`limit_reason = 'department'`). Tombol manual **Limit PINs** dihapus (pembatasan hanya
   otomatis); **Restore PINs** tetap ada (memulihkan semua alasan). Temporary balance yang membuat sisa positif memulihkan hanya PIN alasan 'department';
   PIN yang kuota user-nya juga habis tetap dibatasi dan alasannya jadi 'user'. Cron tanggal 1 00:02 WIB memulihkan semuanya. Setiap import CDR juga memulihkan PIN yang dibatasi tapi sudah ada ruang lagi (menutup reset atau restore yang gagal di CUCM).
2. **Kuota user bulanan**: kuota per PIN (`master_department_pins.user_quota`, kolom "User quota" di tab PINs), diisi per PIN saja
   (bawaan departemen dihapus di migrasi 20261216240000, nilainya disalin ke PIN yang kosong); kosong = tanpa kuota: biaya PIN bulan ini >= kuota membuat PIN dibatasi (`limit_reason = 'user'`). Talangan tidak
   memulihkannya (talangan hanya untuk departemen). Pulih saat reset bulanan, atau langsung saat kuota dinaikkan/dikosongkan atau PIN di-Exclude (kalau
   jatah departemen habis, PIN tetap dibatasi dan alasannya jadi 'department'). Kuota yang diturunkan langsung membatasi PIN di atasnya.
   Tab Usage punya tabel **By user** (pemakaian, sisa kuota, status per PIN).
3. **Exclude**: PIN unlimited, tidak kena Limit departemen maupun kuota user. Pemakaiannya tetap dicatat dan tampil, tapi tidak
   mengurangi jatah departemen (kartu: "Rp X from Exclude PINs not counted"). Laporan/tagihan tetap memuat semua panggilan.

**Budget bulanan berupa riwayat** (`master_department_budgets`, migrasi 20261216230000; kolom `master_departments.monthly_budget`
dihapus, nilainya dipindah sebagai period '2000-01'). Form tidak punya pilihan bulan: perubahan budget selalu berlaku mulai bulan ini
(API masih menerima `budget_from`). Budget bulan X = baris period terbesar <= X, jadi bulan lalu tetap terbaca budget aslinya.
Kenaikan budget langsung memulihkan PIN alasan 'department'.
**Rate hanya dari menu Call Types**: rate khusus per departemen dihapus dari Dept Profiles dan dari hitung biaya
(tabel `master_department_call_types` tidak dipakai lagi, belum di-drop).
**Tagihan talangan**: hanya bagian talangan yang terpakai yang ditagih (min(talangan, pemakaian - budget dasar)); sisanya hangus.
Invoice departemen punya **Budget Summary**: dalam budget + talangan terpakai + lewat batas (panggilan sebelum pembatasan sempat
jalan) + PIN Exclude + bulan tanpa budget = Total Due. Cron tanggal 1 mencatat di Event Logs (tipe Temp. balance) per departemen:
"<bulan> closed: temporary balance X, used Y (billed), unused Z (lost)".
**Laporan lain ikut PIN**: Invoice Per User, top spenders (Dashboard, Cost Analytics) dan "Details by User" di invoice departemen
dikelompokkan per PIN (`usageByCaller` di ReportController; panggilan tanpa PIN per ekstensi). key `pin:<pin>` / `ext:<ekstensi>`
dipakai invoice-detail dan `/reports/user-calls/:key`. Per Cost Center (team) dihapus. Daftar Per Department dan tabel Cost by
Department di Cost Analytics memakai `monthSummary` yang sama dengan Budget Summary. Dashboard punya panel budget bulan berjalan
dari `/master/department-profiles`. PIN anggota di daftar dan invoice departemen disamarkan.

Pemakaian departemen = total PIN di dalamnya (tanpa PIN Exclude untuk sisa budget). Limit hanya mengena PIN yang tidak di-Exclude.
**Temporary balance** (`master_department_topups`, tombol "Temp. balance" di tiap departemen, dulu bernama Top up): talangan untuk bulan
terjadinya saja, dicatat (jumlah, catatan, siapa, kapan), BUKAN biaya di Invoice. Sisa = Monthly budget (dasar) + talangan bulan itu -
pemakaian; email peringatan ikut menghitungnya. Bagian yang tidak terpakai hangus saat reset bulanan, tetapi riwayatnya tetap terbaca
(tabel dan Event Logs); layar menampilkan "used / unused". Mengubah Monthly budget tidak me-restore apa pun.
**Sync from CUCM** (tab PINs; juga otomatis saat PIN ditambah): baca-saja, mengisi deskripsi PIN yang kosong dari nama FAC
("123456_Test" menjadi "Test") dan menyamakan level (PIN yang sedang dibatasi dilewati).
**Sync from CUCM di menu Users** (manual, baca-saja `listFacInfo`): setiap FAC jadi satu user, PIN = code; disimpan dengan
`ON CONFLICT (pin)` jadi tidak pernah dobel. Mengisi `fac_name`, `fac_uuid`, `authorization_level`, `in_cucm`
(migrasi 20261217100000); nama pemilik tidak disentuh. Kode yang hilang dari CUCM hanya ditandai "Not in CUCM", tidak dihapus.
Level PIN di Dept Profiles ikut disamakan dan hanya bisa dibaca (tidak bisa diedit di aplikasi; level tanpa aturan Call Types tampil "No rate"). Saat membatasi/memulihkan, uuid tetap diambil langsung dari CUCM, bukan dari kolom ini.
Modal Edit punya tab **Usage** (pemakaian bulan itu per tipe panggilan dan per hari WIB, semua PIN termasuk Exclude) dan
**Event Logs** (`master_department_events`: top up, Limit/Restore manual dan otomatis, PIN ditambah/dihapus/Exclude/kuota/level,
budget berubah; `system` = otomatis). Log hanya mencatat aksi sejak fitur ini; riwayat lama tidak ada.

CUCM (AXL 15.0, diuji lewat Postman ke 10.20.234.90): `listFacInfo` memberi uuid, name (deskripsi), code (= PIN), level. `updateFacInfo` hanya
menerima `uuid` atau `name` sebagai pengenal (`code` ditolak, error 5003), jadi aplikasi mencari FAC lewat `code` lalu memakai `uuid`-nya.
`CUCM_URL` cukup host/IP; dilengkapi jadi `https://<host>:8443/axl/`.

Kolom `master_users_extensions.monthly_quota` dan `is_restricted` masih ada di DB/model tapi tidak dipakai lagi
(belum di-drop). Panel "Over quota" di Dashboard dan `/api/quota` sudah dihapus.

**Belum pernah diuji ke CUCM sungguhan.** Tes memakai stub. Limit/Restore menolak dengan "CUCM is not configured"
selama `CUCM_URL`, `CUCM_USER`, `CUCM_PASSWORD` belum terisi semua di `backend/.env`. Uji pertama pakai CUCM lab.
Belum ada role: semua user yang login bisa menekan Limit/Restore.

## Jenis panggilan yang boleh: hanya level FAC di CUCM

Aturan tipe per departemen (`is_allowed`), centang **Exception** per PIN, dan penanda "Not allowed" sudah dihapus (16-17 Des 2026):
hanya penanda yang tidak memblokir apa pun dan menduplikasi level CUCM. Ke mana PIN bisa menelepon = level FAC-nya di CUCM;
aplikasi hanya mengurus berapa banyak (budget departemen, kuota user, Exclude). Leader yang bebas: Exclude + level 15 di CUCM.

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
- Pembatasan lewat authorization level (otomatis setelah import; tombol "Restore PINs" untuk memulihkan) menurunkan level FAC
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
