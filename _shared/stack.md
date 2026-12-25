# Stack & batas nol rupiah

Fakta tetap yang berlaku untuk semua tahap Bisik (desain, rencana, bangun, rilis). Satu rumah untuk versi, biaya, dan konvensi; dokumen lain menaut ke sini.

## Klien (menempel ke proyek `pemula/`)

- React 19.3 + TypeScript + Vite 8.4 + Tailwind CSS 4.3 lewat `@tailwindcss/vite`.
- Zustand 5 untuk state klien tipis, lucide-react untuk ikon.
- Fontsource variable, di-bundle Vite (tanpa CDN, tanpa Google Fonts).
- `vite-plugin-pwa` untuk manifest dan shell offline.
- Vitest 5 untuk unit test.
- Tanpa react-router (hanya `/` dan `/r/:kode`), tanpa Capacitor/APK.
- Versi mengikuti scaffold saat bangun; angka di atas adalah versi proyek saudara per Des 2026.

## Server (satu-satunya bagian baru)

- Cloudflare Workers + Durable Objects ber-storage SQLite: satu Durable Object per room.
- WebSocket Hibernation API untuk koneksi pemain; DO alarm untuk semua tenggat (giliran, voting, host pindah, pembersihan).
- Aset statis hasil build Vite dilayani Worker yang sama; fallback SPA untuk `/r/*`.
- Wrangler sebagai devDependency; `wrangler dev` jalan lokal tanpa akun Cloudflare.
- Migrasi DO memakai `new_sqlite_classes` (syarat Durable Objects di paket Free).
- Tes integrasi: `@cloudflare/vitest-pool-workers`. E2E wajib untuk alur multi-pemain: Playwright (lokal, tanpa layanan berbayar).

## Biaya (paket Free, fakta per Des 2026)

- Workers Free: 100.000 permintaan/hari; aset statis gratis tanpa batas permintaan.
- Durable Objects di paket Free: ±100.000 permintaan/hari, 13.000 GB-s durasi/hari, 5 juta baris dibaca/hari, 100.000 baris ditulis/hari, penyimpanan 5 GB.
- Tanpa kartu kredit; jangan upgrade ke paket Paid. Kuota habis = error, bukan tagihan.
- PartyKit sudah ditutup (deploy berhenti Okt 2026) — jangan dipakai.

## Konvensi

- Nama berkas, folder kode, tipe, dan fungsi: Inggris. Teks UI dan dokumen: Indonesia.
- `src/` hanya mengimpor `shared/`; `worker/` boleh mengimpor `shared/` dan tidak pernah diimpor `src/`.
- `shared/` hanya tipe dan konstanta protokol. Bank kata, aturan rahasia, dan `RoomView` hidup di `worker/`.
