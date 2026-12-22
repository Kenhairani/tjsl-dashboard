# Dashboard Manajemen TJSL PLN

Aplikasi web manajemen program Tanggung Jawab Sosial dan Lingkungan (TJSL) PLN, dibangun sebagai versi modern dari sistem lama berbasis Google Sheets. Dikelola oleh Divisi TJSL Kantor Induk.

## Stack Teknologi

| Layer | Teknologi |
|---|---|
| Frontend | Vue 3 (Composition API), Vite, Vue Router, Pinia, Axios |
| Backend | Node.js, Express.js, REST API |
| Database | SQLite + Prisma ORM (development; untuk production perusahaan sebaiknya PostgreSQL/MySQL sesuai infrastruktur) |
| Auth | JWT + bcrypt |
| Upload File | Multer (lokal, akses file terautentikasi) + dukungan link eksternal (Google Drive) |
| Export | ExcelJS |

## Struktur Project

```
tjsl-dashboard/
├── backend/          # REST API
│   ├── src/
│   │   ├── config/       # koneksi database, multer
│   │   ├── controllers/  # logic tiap endpoint
│   │   ├── middleware/   # auth, role, validasi, error handler
│   │   ├── routes/       # definisi endpoint
│   │   ├── services/     # logic bisnis reusable (status program)
│   │   └── utils/        # helper (JWT, response, password generator)
│   ├── prisma/
│   │   ├── schema.prisma # struktur database
│   │   └── seed.js       # data awal (akun + 28 jenis dokumen)
│   └── uploads/          # file dokumen yang diupload
│
└── frontend/         # Single Page Application
    └── src/
        ├── components/   # komponen reusable (common/, programs/)
        ├── composables/  # logic reaktif reusable (toast)
        ├── layouts/       # kerangka halaman (sidebar + navbar)
        ├── router/        # definisi routing + navigation guard
        ├── services/      # pemanggilan API per domain
        ├── stores/        # Pinia store (auth)
        ├── utils/         # helper format angka/tanggal
        └── views/         # halaman-halaman aplikasi
```

## Menjalankan dari Nol

Butuh dua terminal terpisah, backend dan frontend jalan bersamaan.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`, minimal ganti `JWT_SECRET` dengan string acak yang kuat (bukan nilai default).

```bash
npx prisma generate
npx prisma migrate dev --name init
npm run seed
npm run dev
```

Backend jalan di `http://localhost:5000`. Cek kesehatannya di `http://localhost:5000/api/health`. File dokumen lokal tidak disajikan sebagai folder publik; aksesnya melalui endpoint yang memerlukan login.

Akun awal hasil seed (opsional, buat testing cepat):
| Role | Email | Password |
|---|---|---|
| Admin | `admin@tjsl-pln.local` | `Admin123!` |
| User | `user@tjsl-pln.local` | `User123!` |

**Ganti kredensial development ini sebelum dipakai di production.** Registrasi publik sengaja dinonaktifkan; akun pengguna hanya dibuat oleh Admin melalui menu Kelola Pengguna.

### 2. Frontend

Buka terminal baru:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Frontend jalan di `http://localhost:5173`. Pastikan `VITE_API_URL` di `.env` sesuai alamat backend.

## Daftar Endpoint API

Semua endpoint diawali `/api`, kecuali `/health`.

| Base Path | Kegunaan |
|---|---|
| `/auth` | Login, profil user, ganti password |
| `/users` | Kelola akun (khusus Admin) |
| `/programs` | CRUD program, data turunan (pemohon/proposal/dst), dokumen & monitoring nested |
| `/documents` | Akses file terautentikasi, ganti/hapus dokumen per-ID |
| `/monitorings` | Update/hapus data monitoring per-ID |
| `/reports` | Data laporan terfilter + export Excel |
| `/dashboard` | Statistik ringkasan |
| `/audit-logs` | Riwayat aktivitas (khusus Admin) |

## Role & Hak Akses

Sistem pakai RBAC 2 level:

- **ADMIN** — akses penuh: kelola program, dokumen, monitoring, laporan, user, dan audit log.
- **USER** — akses baca saja: lihat dashboard, detail program, dokumen, monitoring, dan laporan (termasuk export).

## Keamanan yang Sudah Diterapkan

- Password di-hash pakai bcrypt, tidak pernah disimpan plaintext.
- Token lama dicabut setelah reset/perubahan password melalui validasi `passwordChangedAt`.
- File dokumen lokal tidak public dan hanya dapat dibuka melalui endpoint yang membutuhkan autentikasi.
- Rate limiting di endpoint login (10 percobaan / 15 menit per IP).
- Account lockout otomatis (akun terkunci 15 menit setelah 5 kali gagal login berturut-turut).
- Registrasi publik dinonaktifkan; Admin membuat akun dan sistem menghasilkan password sementara.
- Validasi tipe & ukuran file upload di level backend (Multer `fileFilter`), bukan cuma di frontend.
- Audit log mencatat aksi penting (create/update/delete) lengkap dengan siapa pelakunya.

## Catatan Penting: Asumsi yang Perlu Divalidasi

Beberapa keputusan di bawah ini diambil karena file sumber (spreadsheet lama) tidak menjelaskan detailnya secara eksplisit. Ini **bukan** aturan final, melainkan interpretasi terbaik yang sudah ditandai jelas di kode:

1. **Dokumen wajib untuk status LENGKAP** — saat ini hanya kategori SURVEI dan PEMBAYARAN (16 dari 28 dokumen) yang dianggap wajib. Lihat komentar di `backend/prisma/seed.js` bagian `documentTypesData`.
2. **Logika Status Pengajuan otomatis** — mengikuti kategori dokumen TERSEDIA yang paling terakhir diupload (berdasarkan waktu), bukan berdasarkan urutan tahap yang harus selesai dulu. Lihat `backend/src/services/programStatus.service.js`.
3. **Field "Total Anggaran"** di statistik dashboard diambil dari `nominalBantuan` (tabel `ProgramProposal`), bukan field lain yang mungkin lebih sesuai.

Kalau ada koreksi dari tim TJSL soal tiga poin di atas, perubahannya kecil dan terlokalisir, tidak perlu bongkar struktur besar.

## Rekomendasi Pengembangan Lanjutan (Opsional)

Fitur berikut **tidak** termasuk kebutuhan wajib dari file sumber, tapi bisa dipertimbangkan:

- Notifikasi/reminder otomatis untuk dokumen yang belum lengkap mendekati tenggat.
- Export laporan ke PDF, selain Excel.
- Endpoint "list semua monitoring lintas program" kalau dibutuhkan laporan monitoring global.
- Dashboard analytics tambahan (grafik tren per bulan/tahun).

### Aturan Item Dokumen
- Item dokumen bawaan/master (`program_id` NULL) berlaku untuk semua program.
- Item yang dibuat melalui **Tambah Item** memiliki `program_id` dan hanya berlaku untuk program yang sedang dibuka.
- Status kelengkapan dihitung dari seluruh item yang berlaku untuk program tersebut (master + item khusus program), bukan `isRequired`.
