# Tri Two Rental (rental.tritwo.com)

Situs statis + fungsi `/api` di Vercel, database Neon Postgres.

## Hosting & deploy (catatan aman)
- Domain rental.tritwo.com saat ini ada di project Vercel milik akun **dandin0611** (auto-deploy dari GitHub `dandin0611/32travel`, branch main).
- Akun Vercel CLI default di laptop = tim **lentera-inovasi-globals-projects**, yang TIDAK punya akses ke project ini.
- Untuk project ini pakai token akun dandin0611 yang disimpan di `~/.config/vercel-dandin0611.token` (chmod 600, di luar repo, JANGAN di-commit/ditampilkan):
  `vercel <perintah> --token "$(cat ~/.config/vercel-dandin0611.token)"` (folder sudah di-link ke project `32travel`, lihat `.vercel/`).
  Contoh: `vercel env ls --token ...`, `vercel --prod --token ...`. Bila token dicabut/kedaluwarsa, buat baru di vercel.com (akun dandin0611) → Account Settings → Tokens.
- Push ke GitHub pakai akun dandin0611: `gh auth switch -u dandin0611 && git push && gh auth switch -u lenterainovasiglobal`.
- Jangan pernah commit `.env.local` (repo PUBLIK). Rahasia hanya di env Vercel.
- (Tidak dipakai) Bila suatu saat pindah ke tim Lentera: `vercel link --project tritwo-rental`, isi env (`vercel env add DATABASE_URL production`, `vercel env add SESSION_SECRET production`), `vercel --prod`, lalu pindahkan domain rental.tritwo.com dari project dandin0611 (hapus di sana dulu, tambah di sini, verifikasi DNS bila diminta).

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
