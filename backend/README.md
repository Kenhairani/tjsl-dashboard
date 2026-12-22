# Backend — Dashboard TJSL PLN

REST API Node.js + Express + Prisma + SQLite.

## Setup Cepat

```bash
npm install
cp .env.example .env    # lalu edit JWT_SECRET
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

## Script Tersedia

| Script | Kegunaan |
|---|---|
| `npm run dev` | Jalankan server dengan auto-reload (nodemon) |
| `npm start` | Jalankan server mode production |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Bikin/jalankan migrasi database |
| `npm run prisma:studio` | Buka Prisma Studio, GUI buat lihat isi database |
| `npm run seed` | Isi database dengan akun awal + 28 jenis dokumen |

## Struktur

- `src/config/` — koneksi database (Prisma singleton), konfigurasi Multer
- `src/controllers/` — logic tiap endpoint, dikelompokkan per domain
- `src/middleware/` — auth (JWT), role check, validasi input, rate limiter, error handler
- `src/routes/` — pemetaan URL ke controller
- `src/services/` — logic bisnis yang dipakai lintas controller (kalkulasi status program)
- `src/utils/` — helper kecil (generate token, format response, generate password)
- `prisma/schema.prisma` — struktur database lengkap
- `prisma/seed.js` — data awal

## Debugging Umum

**Error `Failed to fetch sha256 checksum` pas `prisma generate`** — biasanya masalah jaringan/firewall yang blokir `binaries.prisma.sh`. Pastikan koneksi internet stabil, atau kalau di lingkungan corporate, cek apakah domain itu perlu di-whitelist.

**Error koneksi database pas `npm run dev`** — pastikan `DATABASE_URL` di `.env` sudah benar dan `prisma migrate dev` sudah pernah dijalankan sebelumnya.

**Login selalu gagal walau password benar** — cek apakah akun kena lockout (respons `423`), tunggu 15 menit atau reset manual field `failedLoginAttempts` dan `lockedUntil` di database lewat Prisma Studio.
