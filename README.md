# Bisik

Game kata mata-mata untuk 4–10 orang yang main dari HP masing-masing. Semua pemain dapat kata yang sama, kecuali satu orang dapat kata mirip dan tidak tahu bahwa dirinya mata-mata. Dia harus membaur lewat petunjuk satu kata, sementara yang lain berusaha menebaknya lewat voting.

Satu orang membuka room dan mendapat kode empat huruf; yang lain gabung lewat kode atau link. Tidak ada yang perlu dipasang dan tidak ada akun. Diskusi terjadi secara lisan, entah tatap muka atau voice call; aplikasi ini meja dan wasitnya.

Kalau teman belum lengkap, host bisa mengisi kursi dengan pemain AI dari lobby. Mau langsung main? Isi nama di beranda lalu tekan "Coba vs AI"; room langsung berisi kamu dan tiga pemain AI.

## Status

Bisik live di [game-bisik.pcfajar01.workers.dev](https://game-bisik.pcfajar01.workers.dev), jalan di paket gratis Cloudflare Workers + Durable Objects SQLite. [Design doc](stages/01_design/output/2026-12-25-bisik-design.md) dan [rencana implementasi](stages/02_plan/output/plan.md) sudah disetujui 25 Desember 2026. Hasil build ada di [laporan build](stages/03_build/output/laporan.md), catatan rilis di [laporan rilis](stages/04_release/output/laporan.md). Aturan main, arsitektur, dan tampilan lengkapnya ada di design doc.

## Cara main

1. Buka [game-bisik.pcfajar01.workers.dev](https://game-bisik.pcfajar01.workers.dev) di HP masing-masing, 4–10 orang. Isi nama, lalu tekan "Buat room".
2. Bagikan kode empat huruf atau link room. Pemain lain membuka link itu, mengisi nama, lalu menekan "Gabung".
3. Setelah minimal 4 pemain terhubung, host menekan "Mulai permainan". Pemain bisa memasang Bisik ke layar utama lewat menu browser.
4. Tahan kartu untuk mengintip kata rahasia. Saat giliran, kirim satu kata petunjuk; setelah semua dapat giliran, voting siapa mata-matanya.
5. Saat voting, panel "Petunjuk tiap pemain" menampilkan ulang petunjuk semua pemain aktif, termasuk AI. Petunjuk yang sama juga muncul di tiap kartu pilihan. Tekan kartu yang dicurigai atau kartu "Lanjut" bila ingin satu putaran petunjuk lagi, lalu "Kirim suara"; suara masih bisa diganti selama waktu voting belum habis.
6. Setelah permainan selesai, host bisa menekan "Main lagi" untuk memulai babak baru dengan skor terbawa. Semua pemain bisa menekan "Keluar room" untuk kembali ke beranda.

Diskusi tetap lisan, entah tatap muka atau voice call.

## Lawan AI

Isi nama di beranda, lalu tekan "Coba vs AI". Room langsung dibuat dengan kamu sebagai host dan tiga pemain AI bernama AI-1, AI-2, AI-3, jadi permainan bisa dimulai tanpa menunggu pemain lain.

Di lobby, host bisa menekan "Tambah AI" untuk menambah pemain AI sampai room penuh (10 kursi), atau "Hapus" di samping nama pemain AI. Tombol itu tidak muncul untuk tamu. Pemain AI juga bisa dicampur dengan pemain manusia.

Pemain AI dijalankan server dengan aturan tetap: tidak ada LLM eksternal dan tidak ada panggilan jaringan tambahan. Mereka menerima giliran petunjuk dan suara seperti pemain lain, memakai kata di kartunya sendiri untuk menyusun petunjuk dan memilih suara, dan tidak pernah menjadi host.

## Tampilan

Bisik memakai arah "berkas rahasia": latar hijau beludru gelap, kertas krem bergaris untuk undangan dan kartu kata, panel hijau beraksen kuningan, segel lilin merah, dan judul Fraunces. Tombol aksi punya efek tekan tiga dimensi, dan label bagian memakai huruf mono kecil.

Undangan dan lobby tersusun dua kolom di desktop. Di layar permainan, kartu kata dan isi fase ada di kiri, daftar pemain menempel di kanan. Di ponsel semuanya turun menjadi satu kolom. Fase petunjuk memakai sobekan kertas untuk petunjuk yang sudah masuk, sedangkan fase voting menampilkan petunjuk semua pemain di panel tersendiri dan di tiap kartu pilihan.

## Jalan lokal

Butuh Node.js 26 dan browser Chromium untuk Playwright.

```sh
npm install
npx playwright install chromium   # sekali saja, untuk tes E2E
npm run dev                       # buka http://localhost:5173
```

`npm run dev` menjalankan Vite dan Worker lokal (`wrangler dev` di 127.0.0.1:8787) sekaligus; Vite meneruskan `/api` ke Worker. Semua data room tersimpan di SQLite lokal Durable Object.

Perintah lain:

- `npm test` — unit test Vitest.
- `npm run test:workers` — tes integrasi Worker + Durable Object.
- `npm run test:e2e` — Playwright terhadap server lokal.
- `npm run audit:ui` — mengambil screenshot tiap keadaan UI lewat Playwright lalu menyusun galeri di `ui-audit/output/index.html` untuk audit tampilan manual. Hasilnya tidak ikut git.
- `npm run typecheck` — TypeScript untuk klien dan Worker.
- `npm run build` — bundel produksi ke `dist/` lalu memeriksa tidak ada kata dari bank kata yang bocor ke bundel klien.
- `python -I _tools/links.py` — memeriksa tautan dan input dokumen.

Rilis ke Cloudflare memakai paket gratis Workers + Durable Objects (SQLite) sehingga tidak butuh kartu kredit. Jalankan `npx wrangler login` sekali, lalu `npm run deploy` dari folder ini. `npm run deploy` membangun ulang `dist/`, mengunggah Worker beserta asetnya, dan memasang binding pembatas laju `/api/*`.

## Aturan singkat

- Room menampung 4–10 pemain. Host memulai permainan setelah minimal 4 pemain terhubung.
- Pemain AI dihitung sebagai pemain terhubung. Host hanya bisa menambah atau menghapusnya saat fase lobby; pemain AI tidak pernah menjadi host dan tidak punya token sesi.
- Tiap permainan punya satu mata-mata. Kartu semua pemain tampak sama; mata-mata tidak diberi tahu perannya.
- Tiap pemain memegang kartunya untuk mengintip kata. Saat giliran, dia mengirim tepat satu petunjuk, maksimal 45 detik.
- Setelah semua dapat giliran, pemain voting siapa mata-mata dalam 60 detik. Suara boleh diubah selama voting belum selesai.
- Suara terbanyak mengeliminasi satu pemain; kalau seri, tidak ada yang keluar. Pemain juga bisa memilih "Lanjut" untuk menambah babak dengan kata dan peran yang sama. Lanjut yang menang sendiri atau seri di puncak tidak mengeliminasi siapa pun, dan host cukup menekan "Babak berikutnya" setelah hasil. Warga menang saat mata-mata tereliminasi. Mata-mata menang saat pemain aktif tinggal dua.
- Warga yang menang dapat +2 poin; mata-mata yang menang dapat +5 poin. Skor dikumpulkan selama room masih ada.
- Tombol "Keluar room" ada di lobby dan di hasil final. Peserta yang keluar di hasil final tetap tampil di papan suara dan peringkat dengan status terputus, tetapi tidak ikut "Main lagi". Host yang keluar langsung memindahkan host ke pemain manusia terhubung yang paling lama bergabung.

## Stack

Klien: React 19, TypeScript, Vite 8, Tailwind CSS 4, Zustand, vite-plugin-pwa, Vitest. Tampilannya mengikuti kebiasaan proyek di folder `pemula/` (tidak ikut di repo ini): PWA mobile-first yang bisa dipasang ke layar utama.

Server: satu Cloudflare Worker dengan satu Durable Object per room, WebSocket Hibernation API, dan alarm untuk semua tenggat. Semuanya masuk paket gratis Cloudflare dan tidak butuh kartu kredit. Aturan bot ada di `worker/game/bot.ts` dengan kamus petunjuk sendiri di `worker/game/kamus-bot.ts`; keduanya hanya hidup di server.

## Isi repo

| Path | Isi |
|---|---|
| `stages/` | pipeline dokumen: `01_design`, `02_plan`, lalu tahap bangun dan rilis |
| `_shared/stack.md` | versi stack, batas paket gratis, konvensi kode |
| `GLOSSARY.md` | istilah domain yang dipakai di UI, kode, dan dokumen |
| `AGENTS.md` | rute kecil untuk agen: mulai dari mana, berhenti di mana |
| `_tools/links.py` | pemeriksa tautan dan input; jalankan dengan `python -I _tools/links.py` |
| `ui-audit/` | harness screenshot audit UI; hasil dan galeri masuk ke `ui-audit/output/` yang diabaikan git |

## Bahasa

Kode, nama berkas, dan tipe memakai bahasa Inggris. Teks UI dan dokumen berbahasa Indonesia. Design doc adalah sumber aturan main; kalau README dan design doc berbeda, yang dipakai design doc.
