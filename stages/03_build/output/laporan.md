# Laporan build Bisik

Build selesai 26 Desember 2026 mengikuti [rencana implementasi](../../02_plan/output/plan.md) yang disetujui. Aplikasi berjalan lokal dan semua verifikasi lulus; rilis ke Cloudflare tinggal menunggu login pengguna di tahap `04_release`.

Repo: [github.com/dawnnobility/game-bisik](https://github.com/dawnnobility/game-bisik)

## Tugas selesai

| Tugas | Hasil | Commit |
|---|---|---|
| 0–1 | scaffold Vite + React + TypeScript + Tailwind CSS 4, protokol bersama (`shared/protocol.ts`), konfigurasi Wrangler dan Vitest | `877579a` |
| 2 | bank kata 132 pasang (264 kata unik) + aturan anggota room: nama, kursi, host, kode room | `fdbce8a` |
| 3 | aturan inti engine: bagi peran, petunjuk bergiliran 45 detik, voting 60 detik, eliminasi dan pemenang, skor | `c407b92` |
| 4 | babak berikutnya dan "Main lagi" | `cfa1566` |
| 5 | `roomView`: satu-satunya gerbang rahasia keluar server, snapshot pribadi per pemain | `88aae6b` |
| 6 | Durable Object `Room`: storage SQLite, WebSocket hibernasi, resume, heartbeat, host pindah, pembersihan room | `b1340ed` |
| 7 | semua aksi permainan lewat Durable Object, pemrosesan tenggat sebelum aksi | `c63ee04` |
| 8 | sesi browser, koneksi WebSocket dengan sambung ulang, beranda, lobby, form gabung lewat tautan | `91f5e09` |
| 9 | layar permainan: kartu tahan-untuk-mengintip, pita fase dengan hitung mundur, petunjuk, voting, hasil | `4062e31` |
| 10 | PWA: manifest, ikon 192/512/maskable, service worker, offline lalu pulih | `73a5f49` |
| 11 | verifikasi penuh, laporan ini, README jalan lokal, status tahap | `03c5bc3` |

## Hasil verifikasi

Dijalankan dari root `bisik/` pada 26 Desember 2026:

| Perintah | Hasil |
|---|---|
| `npm test` | 8 berkas, 96 tes lulus |
| `npm run test:workers` | 3 berkas, 36 tes lulus |
| `npm run typecheck` | lulus tanpa galat |
| `npm run build` | lulus; `Bersih: 0 dari 264 kata muncul di dist.` |
| `npm run test:e2e` | 10 tes lulus (Chromium) |
| `python -I _tools/links.py` | 0 tautan rusak |

E2E mencakup lobby, sesi basi, kode tak dikenal, alur warga menang, alur mata-mata menang sampai "Main lagi", kartu dengan keyboard, refresh di tengah permainan, manifest PWA, dan offline lalu pulih.

Catatan: `npm run test:workers` mencetak peringatan penggantian nama `@cloudflare/vitest-pool-workers` menjadi `@cloudflare/vitest-plugin`. Tes tetap lulus; paket belum diganti karena rencana mengunci versi ini.

## Yang belum selesai

Deploy ke Cloudflare belum dijalankan karena `npx wrangler whoami` menunjukkan belum ada akun yang login. Tahap `04_release` menunggu pengguna menjalankan `npx wrangler login`, lalu `npm run deploy`, asap uji produksi, dan pembaruan README dengan tautan main.

## Pembaruan 27 Desember 2026 — bank kata diperluas

- `worker/game/kata.json`: 132 pasang (264 kata) menjadi 250 pasang (500 kata unik); pasangan lama tidak diubah.
- `worker/game/kamus-bot.ts`: 500 entri dengan 4 petunjuk per kata (2.000 petunjuk); `kata.test.ts` mengunci minimal 250 pasang.
- Verifikasi lokal: `npm run typecheck` lulus; `npm test` 9 berkas/111 tes lulus; `npm run test:workers` 4 berkas/44 tes lulus; `npm run build` lulus dengan `Bersih: 0 dari 500 kata muncul di dist.`; `python -I _tools/links.py` 0 rusak.

## Pembaruan 27 Desember 2026 — pilihan Lanjut di voting

- `shared/protocol.ts`: `PILIHAN_LANJUT = "lanjut"` dan `HasilView.lanjut`.
- `worker/game/engine.ts`: pemain aktif bisa memilih `lanjut`; penghitungan suara memasukkan `lanjut` sebagai calon; pemain tereliminasi hanya bila suaranya sendirian di puncak dan lebih banyak daripada `lanjut`; `lanjut` menang sendiri mengisi `hasil.lanjut`, seri di puncak dengan pemain mengisi `hasil.seri`; keduanya tanpa eliminasi. `lanjut()` tetap menaikkan babak dengan kata, peran, dan peserta yang sama serta mengacak ulang giliran.
- `worker/game/view.ts`: `hasil.lanjut` dikirim ke klien; privasi suara tidak berubah.
- `src/ui/FaseVoting.tsx` dan `src/ui/FaseHasil.tsx`: kartu "Lanjut" (`pilihan-lanjut`) di voting, blok `hasil-lanjut` dan papan suara bertujuan "Lanjut" di hasil.
- Bot tidak pernah memilih `lanjut`.
- Verifikasi lokal: `npm run typecheck` lulus; `npm test` 9 berkas/120 tes lulus; `npm run test:workers` 4 berkas/45 tes lulus; `npm run test:e2e` 15 tes lulus; `npm run build` lulus dengan `Bersih: 0 dari 500 kata muncul di dist.`; `npm run audit:ui` 11 tes lulus dengan 71 tangkapan layar di galeri; `python -I _tools/links.py` 0 rusak.

## Pembaruan 27 Desember 2026 — tombol Keluar room di hasil final

- `worker/game/engine.ts`: `keluar` menerima fase `lobby` atau `hasil` final. Di hasil final kursi peserta diarsipkan (`terhubung=false`, `hapusPada=null`, nama dan skor tetap), penonton dihapus, bot dan id tak dikenal ditolak `UNKNOWN_SESSION`, dan host yang keluar langsung dipindahkan ke pemain manusia terhubung tertua atau `null`.
- `src/ui/FaseHasil.tsx`: tombol "Keluar room" untuk host dan non-host di hasil final, memakai `keluar()` yang sama dengan lobby.
- `ui-audit/g-vs-ai.spec.ts`: deskripsi tangkapan layar hasil akhir menyebut tombol "Keluar room".
- Verifikasi lokal: `npm run typecheck` lulus; `npm test` 9 berkas/122 tes lulus; `npm run test:workers` 4 berkas/48 tes lulus; `npm run test:e2e` 16 tes lulus; `npm run build` lulus dengan `Bersih: 0 dari 500 kata muncul di dist.`; `npm run audit:ui` 11 tes lulus dengan 71 tangkapan layar di galeri; `python -I _tools/links.py` 0 rusak.
