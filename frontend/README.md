# Frontend — Dashboard TJSL PLN

Single Page Application dibangun dengan Vue 3 (Composition API) + Vite.

## Setup Cepat

```bash
npm install
cp .env.example .env    # sesuaikan VITE_API_URL kalau backend beda alamat
npm run dev
```

Pastikan backend sudah jalan duluan (lihat `../backend/README.md`).

## Script Tersedia

| Script | Kegunaan |
|---|---|
| `npm run dev` | Jalankan dev server dengan hot-reload |
| `npm run build` | Build production ke folder `dist/` |
| `npm run preview` | Preview hasil build production secara lokal |

## Struktur

- `src/components/common/` — komponen generic (StatCard, StatusBadge, Pagination, ConfirmDialog, ToastContainer)
- `src/components/programs/` — komponen khusus domain Program (ProgramForm, tab-tab Detail Program, modal Dokumen/Monitoring)
- `src/composables/` — logic reaktif reusable (`useToast`)
- `src/layouts/MainLayout.vue` — kerangka sidebar + navbar, menu difilter otomatis sesuai role
- `src/router/index.js` — semua route + navigation guard (auth, admin-only, paksa ganti password)
- `src/services/` — satu file per domain API (program, document, monitoring, report, dst), semua lewat instance Axios di `services/api.js`
- `src/stores/auth.js` — Pinia store sesi login
- `src/utils/format.js` — format mata uang, tanggal, angka ala Indonesia

## Desain Visual

Token desain (warna, tipografi, spacing) ada di `src/assets/tokens.css`, dipakai lewat CSS custom properties di semua komponen. Palet warna diambil dari identitas korporat PLN (biru utama, kuning aksen), bukan tema generic.

## Catatan Teknis

- Autentikasi disimpan di `localStorage` (`tjsl_token`, `tjsl_user`), otomatis terverifikasi ulang ke backend tiap kali app dimuat lewat `fetchCurrentUser()` di `main.js`.
- Axios interceptor otomatis nempelin token JWT ke tiap request dan auto-logout kalau backend balikin `401`.
- Halaman Reports pakai `responseType: 'blob'` khusus buat request export Excel, supaya file binary nggak keparse jadi teks/JSON.
