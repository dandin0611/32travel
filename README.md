# Tri Two Rental (rental.tritwo.com)

Situs statis + fungsi `/api` di Vercel, database Neon Postgres.

## Env Vercel (wajib, jangan di-commit)
- `DATABASE_URL`: koneksi Neon.
- `SESSION_SECRET`: string acak panjang untuk menandatangani cookie login.

Tabel dibuat otomatis saat API pertama dipanggil (`lib/server.js` `ensureSchema`).

## Fitur akun
- Daftar/masuk: nomor WhatsApp + password (tanpa OTP). Terkunci 15 menit setelah 5 kali salah.
- Akun Saya (`akun.html`): saldo poin, perjalanan berikutnya, riwayat perjalanan, riwayat poin.
- Pesan (`booking.html`): bila masuk, pesanan disimpan lalu dibuka di WhatsApp.
- Admin (`admin.html`, akun `is_admin`): konfirmasi, selesai (isi total bayar + poin dipakai), batal, daftar pelanggan.
- Poin: 10% dari total bayar, masuk saat pesanan ditandai selesai. 1 poin = potongan Rp1.

## Rencana berikutnya
- Notifikasi WhatsApp otomatis ke admin saat ada pesanan baru (dan ke pelanggan saat dikonfirmasi/selesai).
- Lupa password mandiri (sekarang lewat chat WA, admin reset manual).
- OTP WhatsApp saat daftar.
