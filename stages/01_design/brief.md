# Brief pengguna — Bisik (25 Des 2026)

Catatan permintaan dan batasan dari percakapan sebelum desain ditulis. Fakta di sini adalah input; keputusan desain ada di [design doc](output/2026-12-25-bisik-design.md).

## Permintaan

- Rekomendasi proyek berikutnya setelah tujuh proyek di `pemula/` (calculator, digitalclock, ECommerce, moneytracker, music player, todolist, weather app).
- Pengguna memilih ide game kata mata-mata: 4–10 pemain, satu kata mirip untuk satu orang, server memegang kata dan peran, main lewat link.

## Batasan

- Biaya Rp0: tidak bisa mengeluarkan uang sepeser pun untuk server atau layanan lain; tanpa kartu kredit.
- Server harus gratis dan tidak menagih saat kuota habis; paket gratis Cloudflare Workers + Durable Objects (SQLite, ±100.000 permintaan/hari) diterima pengguna.
- Stack mengikuti proyek di `pemula/`: React 19 + TypeScript + Vite 8 + Tailwind 4 + Zustand + Vitest.
- Pengguna bertanya apakah agen bisa menangani semuanya; batasnya: akun Cloudflare, verifikasi email, dan klik "Allow" saat `wrangler login` dilakukan pengguna sendiri.
- Pengguna meminta folderisasi dengan `icm-architect` dan penulisan design doc dengan skill yang tersedia di workspace.

## Keputusan yang sudah dipegang pengguna

- Ide game mata-mata diterima ("menarik").
- Stack frontend menempel proyek `pemula/`, server Cloudflare gratis.
- 25 Des 2026: design doc disetujui; keputusan desain permainan diserahkan ke agen asal permainannya terasa menyenangkan.
- Repo publik: `github.com/dawnnobility/game-bisik`.
