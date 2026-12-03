# Catatan / TODO

## Jangan lupa: bug restrict CUCM (belum diperbaiki, sengaja ditunda)

File: `backend/services/cucmService.js`, method `restrictDevice`.

Di body SOAP `updatePhone`, nama device ditulis hardcode:

```xml
<name>UCSFRBARROWS</name>
```

Seharusnya `<name>${deviceName}</name>` (seperti di `unrestrictDevice`).

**Dampak sekarang:** setiap user yang melewati kuota akan memicu `updatePhone` ke
telepon `UCSFRBARROWS` saja, bukan ke telepon user tersebut. Sebaliknya, `unrestrictDevice`
memakai nama device yang benar, jadi restrict dan unrestrict tidak simetris.

**Kenapa belum disentuh:** ini menulis langsung ke CUCM (`CUCM_URL` di `backend/.env`).
Data di sana tidak boleh diubah sembarangan.

**Hati-hati sebelum memperbaiki / mengetes:**
- `evaluateUserQuotas()` dipanggil otomatis setiap selesai import CSV. Kalau ada user
  dengan `monthly_quota > 0`, `device_name` terisi, dan biaya melewati kuota, request
  ke CUCM ikut terkirim.
- Uji pakai CUCM lab atau kosongkan `CUCM_URL`/`device_name` di data uji, jangan di server asli.
- Setelah diperbaiki, cek juga `billingService.js` ~baris 232: restriction ditandai
  `is_restricted = true` di DB walau panggilan ke CUCM gagal (komentar "for testing").

## Temuan lain yang belum dikerjakan

- `/api/reports` dan `/api/master` belum memakai `authMiddleware` (app.js).
- Fallback kredensial/secret di kode: password CUCM `123456`, `JWT_SECRET` default.
- `axios` belum ada di `backend/package.json` (saat ini ter-resolve dari `~/node_modules`).
- `getInvoicePerCostCenter` memakai kolom `cost_center` yang sudah dihapus migrasi.
- Kuota yang dinaikkan tidak otomatis membuka restriction (baru buka saat cron tanggal 1).
- Importer: satu transaksi per file dan insert raw SQL dengan interpolasi string.
- Tabel `users` berisi baris duplikat (`admin`, `user1` masing-masing 4x).
- Warning Vue Router: `<router-view>` di dalam `<transition>` (frontend/src/App.vue).
