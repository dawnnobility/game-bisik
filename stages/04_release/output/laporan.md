# Laporan rilis Bisik

Bisik live di [game-bisik.pcfajar01.workers.dev](https://game-bisik.pcfajar01.workers.dev) sejak 26 Desember 2026 pukul 07.23 WIB. Deploy memakai paket gratis Cloudflare Workers + Durable Objects (SQLite), tanpa kartu kredit.

- Deploy pertama 07.20 WIB (versi `82923aa0-eda0-4b56-913d-a1e2ff6179d4`).
- Versi aktif `38c6fcb4-7734-4567-92f9-ad36168de0fa`, deploy 07.23 WIB. Versi ini membawa perbaikan audit, perbaikan hasil review, dan pembatas laju `/api/*`, lalu dipakai untuk asap uji dan E2E produksi.

## Asap uji produksi

- `GET /` membalas 200 `text/html`.
- `POST /api/rooms` dengan `{"nama":"Uji"}` membalas 200 berisi kode 4 huruf, `playerId`, dan `token`.
- `GET /manifest.webmanifest` membalas 200.
- `POST /api/rooms` dengan body lebih dari 2 KB membalas 400.
- `GET /r/ZZZZ` membalas 200 dari shell PWA; pesan "Room tidak ditemukan." muncul setelah aplikasi tersambung.

## E2E terhadap produksi

`PLAYWRIGHT_BASE_URL=https://game-bisik.pcfajar01.workers.dev npm run test:e2e` lulus 12 dari 12 tes: lobby, refresh, kode tak dikenal, submit ganda, sesi basi, manifest PWA, offline lalu pulih, offline sebentar di lobby, alur warga menang, alur mata-mata menang sampai "Main lagi", kartu dengan keyboard, dan refresh di tengah permainan.

Sebelum rilis, verifikasi lokal juga hijau: 96 unit test, 39 tes integrasi Worker, 12 tes E2E lokal, typecheck, build dengan pemindai rahasia bersih (`Bersih: 0 dari 264 kata muncul di dist.`), dan `python -I _tools/links.py` 0 broken.

## Audit dan review

Audit `@ponytail-audit` menemukan delapan hal, semuanya sudah ditutup dan diuji di commit `5e8af64`, `46f9815`, dan `57ab51b`. Isinya: join ke room yang tidak ada, submit ganda pembuat room, batas body `/api/rooms`, status offline yang macet, tombol mulai saat offline, batas laju `/api/*`, laporan build yang menunjuk commit lama, dan layar join lama yang tidak terpakai. Batas laju dikerjakan lewat binding Rate Limiting Worker (120 permintaan per menit per alamat) karena aturan WAF dasbor tidak menempel ke subdomain `workers.dev`.

`@ponytail-review` atas perubahan audit menemukan satu hal: form join sempat menampilkan "Menyambung ulang…" padahal socket sudah berhenti permanen. Sudah diperbaiki di commit `46f9815` dan diuji.

## Catatan

- Pembatas laju dihitung per alamat IP dan per lokasi Cloudflare. Peserta yang berbagi satu WiFi publik juga berbagi kuota 120 permintaan per menit, jadi room yang penuh tetap muat.
- Belum diuji di HP fisik, Safari, Firefox, atau dengan uji beban.

## Pembaruan 27 Desember 2026 — lawan AI

Commit `49897eb` menambahkan pemain AI ke room yang sama: tombol "Coba vs AI" di beranda membuat room berisi host dan tiga bot, atau host bisa menekan "Tambah AI" dan "Hapus" di lobby. Deploy 27 Desember 2026 memakai versi `7492ec5f-e587-47cf-990a-8b5b1eae13e8` di alamat yang sama, tetap di paket gratis.

Verifikasi lokal sebelum deploy semuanya hijau:

- typecheck klien dan worker;
- 111 unit test, termasuk kamus bot dan permainan multi-babak yang digerakkan bot;
- 44 tes integrasi Worker, termasuk pembuatan room dengan bot dan satu putaran penuh melawan tiga bot;
- 14 tes E2E lokal, termasuk dua tes baru `e2e/vs-ai.spec.ts`;
- build dengan pemindai rahasia bersih (`Bersih: 0 dari 264 kata muncul di dist.`);
- `python -I _tools/links.py` 0 broken;
- audit UI 10 tes lulus, galeri berisi 64 tangkapan layar setelah grup G "Lawan AI" ditambahkan.

Asap uji produksi setelah deploy:

- `GET /` dan `GET /manifest.webmanifest` membalas 200.
- `POST /api/rooms` dengan `{"nama":"Uji","bot":4}` ditolak 400 `INVALID_MESSAGE`.
- `POST /api/rooms` dengan `{"nama":"Uji","bot":3}` membalas 200; setelah resume WebSocket, snapshot lobby berisi host dan AI-1 sampai AI-3.
- Perintah `tambahBot` menambah AI-4, `hapusBot` mengembalikan daftar ke empat pemain, dan `mulai` masuk fase petunjuk dengan empat giliran.
- Bot pertama di produksi mengirim petunjuk sekitar 1,6 detik setelah permainan dimulai, jadi alarm dan penjadwal bot bekerja di runtime Cloudflare.

Catatan: E2E Playwright penuh belum dijalankan ulang terhadap produksi untuk pembaruan ini; yang dijalankan adalah asap uji WebSocket di atas.

## Pembaruan 27 Desember 2026 — tampilan baru dan petunjuk saat voting

Commit `50ac06c` di `origin/main` membawa arah visual baru ("berkas rahasia" dengan panel hijau beraksen emas, kertas bergaris, segel lilin, dan Fraunces penuh) serta panel "Petunjuk tiap pemain" di fase voting.

- Deploy produksi 27 Desember 2026 sekitar pukul 09.00 WIB, versi `b48ca574-5a64-4c14-9548-b71cfdb466cf`, URL <https://game-bisik.pcfajar01.workers.dev>.
- `GET /` membalas 200 `text/html` dan memuat bundel CSS baru `index-CFZD7MCf.css`; `GET /manifest.webmanifest` membalas 200.
- Pemeriksaan sebelum deploy: typecheck bersih; 9 berkas/111 unit test lulus; 4 berkas/44 tes integrasi Worker lulus; 14 tes E2E lokal lulus; build lolos dengan `Bersih: 0 dari 264 kata muncul di dist.`; `python -I _tools/links.py` memeriksa 16 berkas, 32 tautan dan input, 0 rusak; audit UI 10 tes lulus dengan 64 tangkapan layar.
- E2E Playwright penuh terhadap produksi (`PLAYWRIGHT_BASE_URL=https://game-bisik.pcfajar01.workers.dev npx playwright test`) lulus 14 dari 14 tes, termasuk permainan penuh melawan AI dan lobby campuran.
- Audit UI kini juga memeriksa bahwa fase voting menampilkan petunjuk keempat pemain aktif dan bahwa petunjuk manusia serta tiga bot terbaca di kartu voting saat melawan AI.

Catatan: audit UI (64 tangkapan layar) dijalankan terhadap build lokal, bukan terhadap produksi; verifikasi produksi memakai E2E di atas.

## Pembaruan 27 Desember 2026 — polish tampilan tanpa ganti arah

Commit `218a511` di `origin/main` merapikan eksekusi tampilan "berkas rahasia" tanpa mengganti palet, tipografi, segel, kertas, atau stempel yang sudah jadi arah brief.

- Spasi CSS dan kelas Tailwind diselaraskan ke ritme 4 px; ukuran label mikro dinaikkan sampai minimal 12 px dengan tracking lebih pendek.
- Kontras teks redup dinaikkan (eyebrow, petunjuk terlewat, tag, placeholder, tombol nonaktif), dan pesan galat di atas kertas kini memakai tinta merah tua dengan latar merah muda tipis agar terbaca.
- Animasi loop dekoratif, denyut emas, dan pantulan berlebih dihapus; bar progres waktu memakai `transform: scaleX()` alih-alih menganimasikan `width`, dengan easing tunggal dan durasi di bawah 500 ms. Sisa animasi loop hanya titik tunggu saat benar-benar memuat.
- Baris giliran aktif dan bayangan tab samping dirapikan; ikon diseragamkan ke ukuran 12/16/24 px. Teks tombol salin menjadi "Tersalin" tanpa tanda seru, dan assertion `ui-audit/b-lobby.spec.ts` serta catatan brief desain ikut disesuaikan.
- Deploy produksi 27 Desember 2026 pagi WIB, versi `96496f23-843b-4f3c-af2c-83429b41f4fa`, URL <https://game-bisik.pcfajar01.workers.dev>.
- Pemeriksaan sebelum deploy: typecheck bersih; 9 berkas/111 unit test lulus; 4 berkas/44 tes integrasi Worker lulus; 14 tes E2E lokal lulus; build lolos dengan `Bersih: 0 dari 264 kata muncul di dist.`; `python -I _tools/links.py` memeriksa 16 berkas, 32 tautan dan input, 0 rusak; audit UI 10 tes lulus dengan 64 tangkapan layar yang diperiksa ulang.
- E2E Playwright penuh terhadap produksi lulus 14 dari 14 tes. Asap uji setelah deploy: `GET /` 200 `text/html`, `GET /manifest.webmanifest` 200, dan `POST /api/rooms` membalas 200 berisi kode, `playerId`, dan token.

Catatan: audit UI (64 tangkapan layar) dijalankan terhadap build lokal, bukan terhadap produksi; verifikasi produksi memakai E2E di atas.

## Pembaruan 27 Desember 2026 — tutup sembilan temuan audit (20/20)

Commit `52308e0` di `origin/main` menutup seluruh sembilan temuan audit teknis (1 P1, 6 P2, 2 P3) dan menaikkan skor audit ulang dari 14/20 ke **20/20**. Arah visual "berkas rahasia" dan perilaku permainan tidak berubah.

- Kontras panel hasil "Kata mata-mata" kini 5,71–6,60:1; seluruh warna pindah ke 30 token `@theme` (0 literal warna di TSX dan di CSS luar `@theme`), termasuk gradient, bayangan, dan `color-mix()`.
- Error form beranda, gabung, dan petunjuk terhubung ke input lewat `aria-invalid`/`aria-describedby`, fokus otomatis, dan pembersihan saat mengetik; setiap fase punya satu H1; tombol sekunder dan "Tutup pesan" minimal 44 px; ketujuh `<main>` memakai `env(safe-area-inset-*)`.
- Font dibatasi ke 4 berkas Latin lewat `src/fonts.css`; precache PWA turun dari 27 entri / 1.252,9 KiB menjadi 21 entri / 858,65 KiB, dan CSS gzip turun dari 18,2 KB menjadi 14,33 KB.
- CSS mati (38 baris) dan kelas `segel-kecil` yang tak terdefinisi dibersihkan.
- Deploy produksi 27 Desember 2026 pukul 12.33 WIB, versi `157f91eb-61b1-4a2b-baf9-b3aa30c0d86b`, URL <https://game-bisik.pcfajar01.workers.dev>.
- Pemeriksaan sebelum deploy: typecheck bersih; 9 berkas/111 unit test lulus; 4 berkas/44 tes integrasi Worker lulus; 14 tes E2E lokal lulus; build lolos dengan `Bersih: 0 dari 264 kata muncul di dist.`; audit UI 10 tes lulus dengan 64 tangkapan layar; axe-core 0 pelanggaran di semua layar dan fase; `python -I _tools/links.py` 0 rusak.
- Asap uji produksi: `GET /` 200 `text/html` memuat `index-BZrskSnN.js` dan `index-pZXn6mah.css`, keempat berkas WOFF2 200 `font/woff2`, `GET /manifest.webmanifest` 200, dan `POST /api/rooms` membalas 200 berisi kode, `playerId`, dan token.
- E2E Playwright penuh terhadap produksi lulus 14 dari 14 tes. Percobaan pertama sempat timeout pada tes lobby pertama saat pemuatan dingin; tes lobby diulang lulus 5 dari 5, lalu seluruh suite diulang lulus 14 dari 14.
- Laporan audit ulang tersimpan lokal di `.impeccable/audit/2026-12-27T05-32-08Z__bisik.md` (gitignored).

Catatan: audit UI (64 tangkapan layar) dan axe-core dijalankan terhadap build lokal lewat preview 8787, bukan terhadap produksi; verifikasi produksi memakai asap uji dan E2E di atas. Safe-area diverifikasi lewat inspeksi sumber dan emulasi viewport, belum di iPhone fisik; Safari dan Firefox belum diuji ulang.

## Pembaruan 27 Desember 2026 — pembersihan room, kode mati, dan scroll beranda

Commit `939c11a` di `origin/main` menerapkan temuan audit ponytail beserta review-nya, lalu menambahkan perbaikan jarak beranda desktop. Deploy produksi 27 Desember 2026 pukul 17.24 WIB, versi `737d0c3b-8300-49c5-9662-6bc582242b19`, URL <https://game-bisik.pcfajar01.workers.dev>.

- Socket anonim tidak lagi menghapus atau menunda `sepiSejak`; hitungan 24 jam mulai atau diulang hanya saat join/resume berhasil. Alarm dan heartbeat juga hanya menghitung socket yang terikat ke pemain.
- `proses()` menyimpan dan menyiarkan snapshot hanya bila state berubah. Satu siklus alarm 30 detik tetap memakai 1 request dan 1 baris tulis `setAlarm`, jadi yang dihemat 1 baris tulis state dan snapshot per siklus.
- Skrip `ikon`, `scripts/buat-ikon.mjs`, dependency langsung `sharp`, prop `TokenNama` (`besar`, `kertas`), prop `Segel` (`besar`), dan CSS varian tak terpakai dihapus. PNG ikon tetap di `public/`.
- `position: relative` dihapus dari `.paper`; dua kartu dekoratif di beranda jadi benar-benar `absolute` dan tinggi halaman 1280×860 turun dari 891 px ke 860 px tanpa scrollbar. Panel kertas lain sudah memakai kelas `relative` sendiri.
- Pemeriksaan sebelum deploy: typecheck bersih; 9 berkas/111 unit test lulus; 4 berkas/44 tes integrasi Worker lulus; build lolos dengan `Bersih: 0 dari 264 kata muncul di dist.`; audit UI 10 tes lulus dengan 64 tangkapan layar; `python -I _tools/links.py` 0 rusak.
- Pemeriksaan produksi: `GET /` 200 memuat `index--ti4eMLd.js` dan `index-M7zEvat4.css`; beranda 1280×860 punya `scrollHeight` 860 dan kedua kartu berposisi `absolute`; E2E Playwright 14 dari 14 tes lulus terhadap produksi.

Catatan: audit UI dan uji beban 10 room × 10 pemain dijalankan di lokal, bukan di produksi.

## Pembaruan 27 Desember 2026 — bank kata 250 pasang dan pilihan Lanjut

Dua commit sudah ada di `origin/main`: `fdcdd3d` memperbesar bank kata dari 132 menjadi 250 pasang (500 kata unik) dan `13b8dea` menambah pilihan **Lanjut** di fase voting.

- Deploy produksi 27 Desember 2026 sekitar pukul 20.15 WIB, versi `d9b73445-d5d5-495d-ba9d-9aed0972261d`, URL <https://game-bisik.pcfajar01.workers.dev>.
- Pemeriksaan sebelum deploy di lokal: typecheck bersih; 9 berkas/120 unit test lulus; 4 berkas/45 tes integrasi Worker lulus; 15 tes E2E lokal lulus; build lolos dengan `Bersih: 0 dari 500 kata muncul di dist.`; audit UI 11 tes lulus dengan 71 tangkapan layar (7 di antaranya untuk pilihan Lanjut); `python -I _tools/links.py` 0 rusak.
- Asap uji produksi: `GET /` 200 `text/html` memuat `index-CqFYT95S.js` dan `index-BlxO9ede.css`; bundel JS memuat teks pilihan Lanjut dan `hasil-lanjut`; empat berkas WOFF2 membalas 200 `font/woff2`; `GET /manifest.webmanifest` 200; `POST /api/rooms` dengan `{"nama":"Uji"}` membalas 200 berisi kode, `playerId`, dan token; body lebih dari 2 KB ditolak 400; `GET /r/ZZZZ` membalas 200.
- E2E Playwright penuh terhadap produksi lulus 15 dari 15 tes, termasuk tes baru "lanjut: semua pilih Lanjut, tidak ada eliminasi, babak 2 dengan kata sama".
- Audit UI dan tangkapan layar dijalankan terhadap build lokal lewat preview, bukan terhadap produksi.

## Pembaruan 27 Desember 2026 — tombol Keluar room di hasil final

Commit `00d8dfe` di `origin/main` menambah tombol "Keluar room" di hasil final, termasuk setelah main melawan AI.

- Deploy produksi 27 Desember 2026 sekitar pukul 23.54 WIB, versi `34b74040-32e9-4767-a369-b34e8ef8e62f`, URL <https://game-bisik.pcfajar01.workers.dev>.
- Pemeriksaan sebelum deploy di lokal: typecheck bersih; 9 berkas/122 unit test lulus; 4 berkas/48 tes integrasi Worker lulus; 16 tes E2E lokal lulus; build lolos dengan `Bersih: 0 dari 500 kata muncul di dist.`; audit UI 11 tes lulus dengan 71 tangkapan layar; `python -I _tools/links.py` 0 rusak.
- Asap uji produksi: `GET /` 200 `text/html` memuat `index-B593SUAO.js` dan `index-BlxO9ede.css`; empat berkas WOFF2 membalas 200 `font/woff2`; `GET /manifest.webmanifest` 200; `POST /api/rooms` dengan `{"nama":"Uji"}` membalas 200 berisi kode, `playerId`, dan token; body lebih dari 2 KB ditolak 400; `GET /r/ZZZZ` membalas 200.
- E2E Playwright penuh terhadap produksi: percobaan pertama 15 dari 16 lulus, tes lobby pertama timeout saat pemuatan dingin. Tes itu diulang lulus, lalu seluruh suite diulang dan lulus 16 dari 16 tes, termasuk tes baru "Coba vs AI: Keluar room dari hasil akhir kembali ke beranda dan menghapus sesi" dan pemeriksaan tombol keluar room di tes multiplayer.
- Audit UI dan tangkapan layar dijalankan terhadap build lokal lewat preview, bukan terhadap produksi.
