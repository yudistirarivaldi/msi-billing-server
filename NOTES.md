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

## Temuan lain yang belum dikerjakan

- Fallback `JWT_SECRET` default masih ada di `authMiddleware` dan `authController`.
- `/api/reports` dan `/api/master` sudah wajib login, tapi belum ada pembedaan role: semua user yang login bisa mengubah master data.
- Pilihan tahun di filter periode (InvoiceEngine dan header) masih ditulis tetap 2025 dan 2026.
- Importer: satu transaksi per file dan insert raw SQL dengan interpolasi string.
- Tabel `users` berisi baris duplikat (`admin`, `user1` masing-masing 4x).
- Warning Vue Router: `<router-view>` di dalam `<transition>` (frontend/src/App.vue).
