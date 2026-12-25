# Bisik

Game kata mata-mata untuk 4–10 orang yang main dari HP masing-masing. Semua pemain dapat kata yang sama, kecuali satu orang dapat kata mirip dan tidak tahu bahwa dirinya mata-mata. Dia harus membaur lewat petunjuk satu kata, sementara yang lain berusaha menebaknya lewat voting.

Satu orang membuka room dan mendapat kode empat huruf; yang lain gabung lewat kode atau link. Tidak ada yang perlu dipasang dan tidak ada akun. Diskusi terjadi secara lisan, entah tatap muka atau voice call; aplikasi ini meja dan wasitnya.

## Status

Desain sudah disetujui 25 Desember 2026. Rencana implementasi ada di [`stages/02_plan/output/plan.md`](stages/02_plan/output/plan.md) dan menunggu persetujuan; kode belum ditulis. Aturan main, arsitektur, dan tampilan lengkapnya ada di [design doc](stages/01_design/output/2026-12-25-bisik-design.md).

## Aturan singkat

- Room menampung 4–10 pemain. Host memulai permainan setelah minimal 4 pemain terhubung.
- Tiap permainan punya satu mata-mata. Kartu semua pemain tampak sama; mata-mata tidak diberi tahu perannya.
- Tiap pemain memegang kartunya untuk mengintip kata. Saat giliran, dia mengirim tepat satu petunjuk, maksimal 45 detik.
- Setelah semua dapat giliran, pemain voting siapa mata-mata dalam 60 detik. Suara boleh diubah selama voting belum selesai.
- Suara terbanyak mengeliminasi satu pemain; kalau seri, tidak ada yang keluar. Warga menang saat mata-mata tereliminasi. Mata-mata menang saat pemain aktif tinggal dua.
- Warga yang menang dapat +2 poin; mata-mata yang menang dapat +5 poin. Skor dikumpulkan selama room masih ada.

## Stack

Klien: React 19, TypeScript, Vite 8, Tailwind CSS 4, Zustand, vite-plugin-pwa, Vitest. Tampilannya mengikuti kebiasaan proyek di folder `pemula/` (tidak ikut di repo ini): PWA mobile-first yang bisa dipasang ke layar utama.

Server: satu Cloudflare Worker dengan satu Durable Object per room, WebSocket Hibernation API, dan alarm untuk semua tenggat. Semuanya masuk paket gratis Cloudflare dan tidak butuh kartu kredit.

## Isi repo

| Path | Isi |
|---|---|
| `stages/` | pipeline dokumen: `01_design`, `02_plan`, lalu tahap bangun dan rilis |
| `_shared/stack.md` | versi stack, batas paket gratis, konvensi kode |
| `GLOSSARY.md` | istilah domain yang dipakai di UI, kode, dan dokumen |
| `AGENTS.md` | rute kecil untuk agen: mulai dari mana, berhenti di mana |
| `_tools/links.py` | pemeriksa tautan dan input; jalankan dengan `python -I _tools/links.py` |

## Bahasa

Kode, nama berkas, dan tipe memakai bahasa Inggris. Teks UI dan dokumen berbahasa Indonesia. Design doc adalah sumber aturan main; kalau README dan design doc berbeda, yang dipakai design doc.
