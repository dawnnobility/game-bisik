---
type: design-doc
project: bisik
status: approved
tanggal: 2026-12-25
disetujui: 2026-12-25
---

# Bisik — Desain Produk & Sistem

Bisik adalah game kata mata-mata untuk 4–10 orang yang main bareng dari HP masing-masing lewat satu link. Semua pemain mendapat kata yang sama, kecuali satu orang mendapat kata mirip dan tidak tahu bahwa dirinya mata-mata. Server memegang rahasia; pemain memberi petunjuk satu kata secara bergiliran, berdiskusi lisan, lalu voting.

Istilah domain mengikuti [GLOSSARY.md](../../../GLOSSARY.md); versi, biaya, dan konvensi stack ada di [_shared/stack.md](../../../_shared/stack.md) dan tidak diulang di sini.

## Konteks & batasan

- Permintaan dan batasan lengkap pengguna (25 Des 2026) ada di [brief.md](../brief.md); ringkasnya: game mata-mata; biaya Rp0 tanpa kartu kredit; stack menempel ke tujuh proyek di `pemula/`; server hanya boleh yang gratis.
- Pemain tidak memasang apa pun: buka link di browser HP, isi nama, main. Tanpa akun, tanpa APK, tanpa Play Store.
- Nama kerja "Bisik" dipilih karena permainannya soal bisikan dan kata yang mirip; boleh diganti sebelum rilis tanpa mengubah dokumen ini.
- Diskusi terjadi lisan (tatap muka atau voice call); aplikasi adalah meja dan wasit, bukan ruang obrolan.
- Tidak ada batas waktu pengembangan atau tanggal rilis yang dipatok; kualitas lebih penting daripada cepat.

## Niat

Rasanya seperti kartu rahasia yang diedarkan di bawah meja: meja beludru gelap, satu kartu kertas krem di tanganmu, dan kata yang hanya boleh kamu intip sambil menahan kartunya. Lalu semua orang bicara satu kata, saling menatap, dan mulai curiga.

Yang harus terasa oleh pemain:

- Dari link sampai kartu di tangan di bawah 30 detik: isi nama → masuk room → host menekan mulai.
- Rahasia terasa aman: kata hanya muncul saat kamu menahan kartumu sendiri.
- Tidak ada momen "giliran siapa, ya?" — aplikasi selalu menunjukkan siapa yang bicara, sisa waktu, dan apa yang sedang ditunggu.
- Kekacauan yang menyenangkan datang dari pemain, bukan dari UI: petunjuk yang aneh, tuduhan, dan voting yang seri.

## Tujuan

1. Room 4–10 pemain dengan kode 4 huruf; buat room, gabung lewat kode atau link, dan kembali ke kursi yang sama otomatis setelah refresh atau koneksi putus.
2. Satu permainan penuh: bagi kata dan peran rahasia → babak petunjuk bergiliran → voting → hasil → ulangi sampai warga atau mata-mata menang.
3. Server otoritatif: kata, peran, giliran, tenggat, suara, dan skor hanya ada di Worker; klien merender snapshot pribadi yang dikirim server.
4. Skor kumulatif di room; host bisa "Main lagi" dengan pemain terhubung tanpa membuat room baru.
5. Mobile-first 360–430 px yang terasa khas dan hidup, tetap enak di desktop; aksesibel dan ringan di jaringan lambat.
6. Bisa dipasang sebagai PWA; halaman yang sudah pernah dibuka tetap tampil saat offline dengan pesan jelas, permainan menunggu koneksi.
7. Teruji di tiga lapis: aturan main murni, privasi snapshot, integrasi WebSocket + alarm; ditambah E2E multi-pemain.

## Non-tujuan

- Akun, login, riwayat lintas room atau lintas perangkat, database pusat, profil.
- Chat, voice, emotikon, atau reaksi di dalam aplikasi.
- Mode satu perangkat bergiliran, mode offline penuh. Lawan AI awalnya bukan bagian versi 1, lalu ditambahkan 27 Desember 2026; lihat bagian Tambahan di akhir dokumen.
- Tebak kata bonus, lebih dari satu mata-mata, moderator manusia, menendang pemain.
- Kata kustom buatan pengguna; bank kata tetap dikurasi di server.
- APK/Play Store (tidak ada Capacitor), domain kustom, atau paket Cloudflare berbayar.

## Aturan permainan

### Room dan pemain

- Room dibuat bersama nama pemain; server membuat kode room 4 huruf dari alfabet 24 huruf (A–Z tanpa I dan O) dan menjadikan pembuat room sebagai host.
- Link undangan berbentuk `/r/<KODE>`; membukanya mengisi kode otomatis.
- Nama: 2–16 karakter setelah trim dan spasi beruntun dirapatkan; unik di dalam room tanpa peduli besar-kecil huruf; karakter kontrol ditolak.
- Satu room punya maksimal 10 **kursi** (pemain), terhubung atau tidak; kursi yang terputus tetap dihitung sampai dihapus oleh aturan di bawah. Resume tidak pernah ditolak karena room penuh — kursinya sudah ada.
- Gabung ditolak dengan alasan yang jelas saat: room tidak ada, kesepuluh kursi terisi, nama sudah dipakai, atau permainan sedang berjalan. Gabung baru hanya diterima saat fase `lobby`, atau saat fase `hasil` yang sudah final (permainan selesai) — di situ pendatang baru menjadi penonton sampai "Main lagi".
- Host adalah satu-satunya yang bisa: mulai permainan dari lobby (butuh minimal 4 pemain terhubung), "Babak berikutnya" di hasil yang belum final, dan "Main lagi" di hasil final (butuh minimal 4 pemain terhubung). Host tidak memutuskan apakah babak ditambah; keputusan itu ada di suara pemain aktif, dan "Babak berikutnya" hanya menjalankan hasilnya.
- Saat permainan dimulai atau "Main lagi", hanya pemain terhubung yang ikut; pemain yang terputus dikeluarkan dari room dan skornya hilang bersama kursinya.
- Tombol "Keluar room" ada di lobby dan di hasil final (permainan selesai), bisa dipakai pemain mana pun. Di lobby dan untuk penonton di hasil final, kursinya langsung dihapus. Di hasil final, kursi peserta yang keluar tetap diarsipkan dengan status terputus (nama dan skornya tetap tampil di papan suara dan peringkat) tetapi tidak ikut "Main lagi". Host yang sengaja keluar langsung memindahkan host ke pemain terhubung bukan AI yang paling lama bergabung; bila tidak ada, host menjadi kosong.
- Sejak 27 Desember 2026 room juga bisa berisi **pemain AI** (lihat bagian Tambahan di akhir dokumen).

### Pembagian rahasia

- Setiap permainan memilih satu pasang kata yang belum pernah dipakai di room ini; kalau semua pasangan sudah terpakai, catatan pemakaian direset lalu memilih lagi.
- Satu kata diberikan ke semua warga, pasangannya ke mata-mata. Pemilihan satu mata-mata (acak seragam di antara pemain yang ikut) dan penugasan kata dilakukan server.
- Setiap pemain hanya melihat kata miliknya sendiri. Mata-mata tidak diberi tahu bahwa dirinya mata-mata; kartunya tampak sama seperti kartu warga.
- Urutan giliran petunjuk diacak ulang di setiap babak.

### Babak dan fase

Room punya satu fase saat ini: `lobby`, `petunjuk`, `voting`, atau `hasil`. Satu permainan terdiri dari babak 1, 2, dan seterusnya; tiap babak berjalan `petunjuk` → `voting` → `hasil`. "Pemain aktif" berarti peserta permainan berjalan yang belum tereliminasi.

### Fase `petunjuk`

- Setiap pemain aktif mendapat giliran satu kali, berurutan sesuai urutan babak.
- Saat gilirannya, pemain mengirim tepat satu petunjuk: satu kata 1–20 karakter, hanya huruf, angka, atau tanda hubung, tanpa spasi; tidak boleh sama dengan kata di kartunya sendiri (tanpa peduli besar-kecil huruf). Input tidak valid ditolak dengan pesan dan tidak memajukan giliran.
- Batas waktu 45 detik per giliran. Lewat batas, giliran dicatat "lewat" dan lanjut ke giliran berikutnya.
- Setelah giliran terakhir selesai, masuk fase `voting`.

### Fase `voting`

- Setiap pemain aktif mengirim satu suara untuk satu pemain aktif lain atau pilihan **Lanjut**; diri sendiri tidak bisa dipilih. Pilihan Lanjut tampil sebagai kartu tersendiri di bawah calon pemain.
- Suara boleh diubah selama voting belum selesai. Voting selesai begitu semua pemain aktif punya suara, atau saat batas 60 detik habis; pemain aktif yang belum bersuara dihitung tidak memilih.
- Selama voting, semua petunjuk yang sudah masuk dari pemain aktif ditampilkan ulang di panel "Petunjuk tiap pemain" dan di tiap kartu calon. Pemain melihat siapa saja yang sudah bersuara dan suaranya sendiri; tujuan suara orang lain baru dibuka di fase `hasil`.

### Fase `hasil`

- Papan suara dibuka: tiap pemain aktif terlihat memilih siapa, memilih Lanjut, atau tidak memilih. Pilihan Lanjut dihitung seperti calon pemain lain.
- Seorang pemain tereliminasi hanya bila suaranya sendirian di puncak dan lebih banyak daripada Lanjut. Bila suara terbanyak diraih dua pemain atau lebih, atau Lanjut menang sendiri atau seri di puncak dengan pemain, babak berakhir tanpa eliminasi. Seri antarpemain tidak mengeliminasi siapa pun; Lanjut yang menang atau seri di puncak melanjutkan babak dengan pasangan kata dan peran yang sama.
- Kalau ada yang tereliminasi, perannya diungkap ke semua pemain.
- Pemenang ditentukan setelah eliminasi:
  - mata-mata tereliminasi → **warga** menang;
  - mata-mata masih hidup dan pemain aktif tinggal 2 → **mata-mata** menang;
  - selain itu permainan lanjut.
- Kalau permainan lanjut, host menekan "Babak berikutnya": pemain tereliminasi menjadi penonton, kata dan peran tetap, babak baru mulai di fase `petunjuk` dengan urutan giliran diacak ulang. Kalau babak tadi seri atau Lanjut menang atau seri di puncak, semua pemain aktif tetap dan kata tetap; Lanjut tidak pernah memilih pasangan kata baru.
- Kalau permainan selesai, kedua kata dan identitas mata-mata diungkap. Host menekan "Main lagi" untuk memulai permainan baru dengan pemain terhubung (termasuk yang tadi tereliminasi dan penonton); skor dibawa. Tombol host nonaktif dengan keterangan kekurangan pemain bila pemain terhubung kurang dari 4. Semua pemain juga bisa menekan "Keluar room" di hasil final.
- Room tidak pernah kembali ke `lobby` setelah permainan pertama; hasil final berperan sebagai ruang tunggu antarpermainan.

### Skor

- Warga menang: setiap pemain yang berperan warga di permainan itu, termasuk yang sudah tereliminasi, mendapat +2 poin. Mata-mata tidak dapat poin.
- Mata-mata menang: mata-mata mendapat +5 poin. Warga tidak dapat poin.
- Skor diakumulasi per kursi di room selama room hidup; tampil di lobby, papan hasil, dan sebagai peringkat setelah permainan selesai.

### Terputus, kembali, dan host pindah

- Identitas pemain adalah `playerId` (publik) dan token rahasia yang disimpan browser di `localStorage` dengan kunci per room. Token dikirim lewat pesan `resume` saat WebSocket terbuka; server mencocokkan token ke kursi lalu mengirim snapshot pribadi terbaru.
- Server menyimpan token hanya sebagai hash; snapshot pemain lain tidak pernah memuat token siapa pun.
- Satu kursi satu koneksi: resume yang sah menggantikan koneksi lama kursi itu dan koneksi lama ditutup.
- **Deteksi koneksi mati (heartbeat).** HP yang tidur atau sinyal hilang tidak mengirim close frame, jadi klien mengirim `{ t: "ping" }` setiap 10 detik selama WebSocket terbuka; pesan klien apa pun dihitung sebagai tanda hidup. Server mencatat waktu terakhir terlihat tiap pemain dan menganggap pemain **terputus** bila 30 detik tanpa pesan: socket ditutup dan aturan tenggang di bawah berjalan sama seperti close biasa. Hanya socket yang sudah terikat ke pemain yang dihitung untuk heartbeat dan alarm; socket yang belum join/resume tidak dijadwalkan alarm dan tidak disiarkan snapshot. Klien juga mengirim ping segera saat tab kembali terlihat, karena browser menunda timer di tab latar; klien yang socket-nya ditutup karena heartbeat menyambung ulang lalu resume seperti biasa. Ping tidak memicu siaran snapshot.
- Selama permainan, pemain terputus tetap memegang kursinya. Tenggat giliran dan voting tetap berjalan: giliran yang terlewat dicatat lewat, suara yang belum masuk dihitung tidak memilih.
- Di lobby, pemain terputus (karena close atau heartbeat) dihapus dari room setelah 60 detik. Penonton yang bergabung di hasil final dan terputus juga dihapus setelah 60 detik.
- Host selalu pemain terhubung selama ada minimal satu pemain terhubung. Kalau host terputus, setelah 30 detik host berpindah ke pemain terhubung yang paling lama bergabung; host lama yang kembali menjadi pemain biasa. Kalau saat 30 detik itu tidak ada pemain terhubung, pemain terhubung pertama yang datang kemudian langsung menjadi host.
- Resume dengan token yang tidak dikenal atau sudah dihapus gagal dengan pesan jelas; klien menghapus sesi lokal dan kembali ke formulir gabung.

### Umur room

- Room tanpa pemain terhubung selama 24 jam dibersihkan: state dan token dihapus, kode room boleh dipakai lagi. Koneksi yang belum terikat ke pemain (mis. layar gabung) atau gagal resume tidak dihitung: membuka atau menutupnya tidak menghapus maupun mengulang hitungan 24 jam. Hitungan mulai atau diulang hanya saat join/resume berhasil, dan alarm `proses()` hanya menyimpan serta menyiarkan snapshot bila state berubah.

## Alur layar

- **Beranda `/`** — isian nama, tombol "Buat room", tombol sekunder "Coba vs AI", isian kode 4 huruf, tombol "Gabung". Kalau dibuka lewat `/r/<KODE>`, kode terisi otomatis dan fokus ke nama. Kalau browser punya sesi untuk kode itu, langsung coba resume tanpa menampilkan formulir.
- **Lobby** (fase `lobby`) — kode room besar dan mudah dibacakan, tombol salin kode dan salin link; daftar pemain dengan penanda host, skor kumulatif, status terhubung, dan lencana AI untuk pemain AI; tombol "Mulai permainan" untuk host (nonaktif dengan keterangan "Butuh N pemain lagi" bila terhubung kurang dari 4); tombol "Tambah AI" dan tombol hapus per pemain AI hanya untuk host; pemain lain melihat "Menunggu host memulai…"; tombol "Keluar room".
- **Permainan** — kerangka yang sama untuk semua fase:
  - kartu kata pribadi selalu ada dan tertutup; pemain menekan-tahan kartu (pointer, sentuh, atau Space/Enter saat fokus) untuk mengintip kata dan melepasnya untuk menutup. Setelah permainan selesai, kartu dibuka permanen. Penonton yang tidak ikut permainan berjalan tidak punya kartu;
  - pita fase: "Babak 2 · Petunjuk" (atau Voting/Hasil) dan hitung mundur saat ada tenggat;
  - isi fase:
    - `petunjuk`: daftar pemain aktif dan petunjuk yang sudah masuk, sorotan pada giliran sekarang. Saat giliranmu: isian satu kata dan tombol "Kirim petunjuk". Saat giliran orang lain: "Menunggu [nama]…";
    - `voting`: daftar pemain aktif sebagai pilihan (diri sendiri tidak bisa dipilih) ditambah kartu "Lanjut", tombol "Kirim suara". Setelah memilih, suara sendiri terlihat dan bisa diubah selama voting belum selesai; indikator siapa yang sudah bersuara; setelah voting selesai, menunggu sebentar sampai server mengirim hasil;
    - `hasil`: papan suara lengkap (termasuk pilihan Lanjut), pengumuman eliminasi, seri, atau Lanjut, peran yang terbuka, dan pemenang bila selesai. Selama permainan lanjut, host melihat tombol "Babak berikutnya"; setelah selesai, host melihat "Main lagi", semua pemain melihat tombol "Keluar room", kedua kata, identitas mata-mata, serta peringkat skor.
  - pemain tereliminasi dan penonton melihat isi fase yang sama (petunjuk, papan suara, hasil) tanpa tombol aksi.
- **Status koneksi** — indikator kecil "Menyambung ulang…" dan lapisan redup saat koneksi putus; input dinonaktifkan sampai snapshot baru datang. Saat offline (PWA), tampil "Kamu sedang offline — sambungkan lagi untuk lanjut main".
- **Galat** — kode room tidak ada, room penuh, nama sudah dipakai, permainan sedang berjalan, aksi bukan hakmu, input tidak valid. Pesan tampil di dekat aksi yang gagal, bukan alert browser.

## Identitas visual & interaksi

Disempurnakan 26 Desember 2026 ke arah "berkas rahasia". 27 Desember 2026: pemain AI masuk dengan token robot dan lencana "AI". Di hari yang sama tampilan dirombak sekali lagi supaya perubahan visual dan UX benar-benar terasa, dan fase voting menampilkan petunjuk semua pemain. Poles 27 Desember 2026 merapikan ritme spasi 4 px, ukuran label minimum 12 px, kontras teks redup, serta memangkas animasi loop dan pantulan tanpa mengganti arah berkas rahasia. Aturan main, otoritas server, serta teks tombol yang diuji tetap sama.

- Arah: ruang arsip rahasia yang hangat. Latar hijau beludru gelap bertekstur garis halus dengan cahaya keemasan samar di sudut; kertas krem bergaris untuk undangan, kartu kata, dan pengumuman; panel hijau beraksen emas untuk isi permainan; segel lilin merah "B" sebagai tanda merek; stempel karet miring untuk status. Sudut panel dibuat tidak simetris (membulat di tiga sisi, tajam di satu sisi) supaya terasa seperti lembar arsip.
- Palet: latar `#081310` dan `#0F211B`, beludru `#14372C`, kertas `#F4ECD9`, tinta `#1B1813`, segel `#E8472F` dengan bayangan `#8E2415`, kuningan `#E9AE44` dan kuningan terang `#FFD98B`, kabut `#B6C4BA`. Kontras teks memenuhi WCAG AA, termasuk pita "3 AI" di atas kertas.
- Tipografi (Fontsource variable): **Fraunces Variable** sumbu penuh, tegak dan miring, dengan `font-variation-settings` (`opsz`, `SOFT`, `WONK`) untuk judul, angka besar, pengumuman, dan kata di kartu; **Instrument Sans Variable** untuk UI; **JetBrains Mono Variable** untuk kode room, label bagian, timer, dan potongan petunjuk.
- Tombol: empat gaya dengan efek tekan tiga dimensi. `.btn-segel` merah untuk aksi utama, `.btn-emas` kuningan untuk aksi masuk, `.btn-kertas` di atas kertas, dan `.btn-garis` untuk aksi sekunder di panel gelap. Label bagian memakai huruf mono kecil renggang; kode room memakai monospace besar dengan bayangan cetak.
- Beranda: dua kolom di desktop. Kiri berisi merek, judul "Bisik." raksasa dengan titik segel dan garis kuningan, ringkasan aturan, tiga kartu langkah bernomor, serta dua kartu rahasia miring sebagai hiasan. Kanan berisi lembar kertas "Buat room" dengan tab "Mulai sebagai host", tombol "Coba vs AI" bergaya kertas dengan lencana "3 AI" yang terbaca jelas, dan panel gelap "Sudah punya kode?". Di ponsel semua menumpuk satu kolom.
- Layar gabung lewat tautan dan layar sesi: kertas undangan berisi kode room raksasa dan cap "Khusus tamu", lalu panel gelap form nama yang menumpuk di tepi bawah kertas. Fokus input memakai cincin ganda kuningan. Layar menyambung dan sesi digantikan memakai panel serta kertas yang sama.
- Lobby: kiri kartu undangan kertas dengan kepala "Ajak teman biar ramai.", pelat kode room, tombol "Salin kode" dan "Salin link" (berubah menjadi "Tersalin" dengan cek), tautan undangan, dan stempel status. Kanan panel "Pemain" dengan hitungan `n/10`, sepuluh titik kursi, baris pemain yang menumpuk dua tingkat di ponsel, lencana Kamu/Host/AI/Terputus, tombol "Tambah AI"/"Hapus" khusus host, keterangan kekurangan pemain, dan tombol "Mulai permainan" merah yang menyala penuh saat siap.
- Kartu kata: tertutup berupa kartu merah kecokelatan bergaris diagonal dengan cincin segel dan tulisan "Tahan untuk mengintip"; ditekan atau ditahan lewat keyboard, kartu terangkat dan berubah menjadi kertas krem bergaris dengan kata dalam Fraunces besar dan cap "Terlihat". Dilepas, kartu tertutup lagi. Saat hasil final, kartu terbuka permanen dengan cap "Terbuka".
- Layar permainan: header berisi merek ringkas, chip kode room, lencana jumlah AI dan "Mode penonton" bila perlu, serta status koneksi. Pita fase menampilkan label "Fase sekarang", judul `Babak n · Fase`, timer, bar waktu, dan tiga langkah `01–03`. Di bawahnya kartu kata dan isi fase di kiri, daftar pemain menempel di kanan pada desktop dan turun ke bawah pada ponsel.
- Fase petunjuk: panel gelap dengan judul Fraunces kuningan, daftar giliran bernomor besar, penanda "Giliran sekarang" bergaris emas, potongan petunjuk berbentuk sobekan kertas, dan form satu kata di panel terdalam. Baris pemain sendiri memakai nama dengan penanda "(Kamu)" yang boleh turun baris agar tidak terpotong di layar sempit.
- Fase voting: panel "Petunjuk tiap pemain" selalu tampil, berisi petunjuk semua pemain aktif termasuk diri sendiri, dengan penanda "belum ada petunjuk" atau "lewat" bila perlu. Di bawahnya kartu calon berbentuk tombol berisi kutipan petunjuk besar, lalu kartu "Lanjut" bergaya sama dengan judul "Belum yakin?" dan keterangan "Dihitung seperti calon lain". Kartu diri sendiri bergaris putus dengan keterangan "Tidak ikut dipilih". Pemain memilih satu kartu, melihat centang dan lencana "Suaramu", lalu menekan "Kirim suara". Progres pemilih dan daftar "sudah memilih/belum memilih" tetap terlihat. Penonton dan pemain tereliminasi melihat panel petunjuk yang sama tanpa tombol pilih.
- Fase hasil: pengumuman pemenang, seri, atau Lanjut dengan segel, spanduk "Hasil putaran" dan stempel "Tersingkir", papan suara dua kolom di desktop, dua kartu kata rahasia (kertas untuk kata warga, merah untuk kata mata-mata), peringkat bernomor, dan tombol host "Babak berikutnya" atau "Main lagi".
- Gerak dan umpan balik: kartu dan daftar masuk dengan lemparan pendek 240–480 ms; giliran aktif ditandai bidang dan garis emas; centang pilihan dan skor muncul dengan skala pendek tanpa pantulan; pita fase berganti warna sesuai fase; galat bergetar singkat; tombol terangkat saat hover dan turun saat ditekan; hasil final memakai latar percikan sinar keemasan yang tenang. Tidak ada animasi loop; semua animasi di bawah 500 ms, tidak memblokir input, dan tidak memasang animasi masuk pada wadah sekaligus anaknya.
- `prefers-reduced-motion: reduce` memangkas durasi gerak dan jeda menjadi hampir nol, menyisakan perubahan warna dan opacity supaya hasil tetap terbaca.
- Tidak ada audio di versi 1.
- Tata letak: mobile 360–430 px satu kolom (pita fase → kartu → isi fase → daftar pemain); desktop ≥ 1024 px dua kolom. Lobby dan beranda memakai dua kolom di desktop. Target sentuh ≥ 44 px, aman untuk safe-area iOS.
- Aksesibilitas: fokus terlihat, kartu bisa ditahan lewat keyboard, `aria-live="polite"` untuk perubahan fase, giliran, dan pengumuman hasil, label ARIA berbahasa Indonesia, tidak mengandalkan warna saja (peran dan pemenang selalu berlabel teks, tombol bot berlabel "Nama, AI").
- PWA: manifest (nama Bisik, tema `#081310`, standalone), ikon, shell offline lewat `vite-plugin-pwa`; halaman yang sudah pernah dibuka tetap tampil saat offline dengan pesan, permainan sendiri butuh koneksi.

## Arsitektur

### Bentuk sistem

```
Browser (React PWA) ──POST /api/rooms──▶ Worker ──▶ Durable Object Room (per kode room)
        │                                               ├─ engine      (aturan murni)
        └──WebSocket /api/ws?kode=KODE ──▶ Worker ──▶  ├─ roomView    (snapshot per pemain)
                                                        ├─ bank kata   (rahasia)
                                                        └─ storage + alarm
Worker juga melayani aset statis hasil build Vite, dengan fallback SPA untuk /r/*.
```

- Satu repo, dua bundel: klien Vite di `src/` → `dist/`; Worker dan Durable Object di `worker/` dibundel Wrangler. `shared/` hanya tipe pesan dan konstanta protokol yang dipakai keduanya.
- **Satu room = satu Durable Object** (`idFromName` dari kode room). Durable Object adalah satu-satunya pemilik state room; semua pesan room masuk lewat situ, berurutan, tanpa kunci tambahan.
- **Worker** hanya: melayani aset statis; `POST /api/rooms` (pilih kode acak, panggil DO, ulangi bila kode terpakai, balas `{kode, playerId, token}`); meneruskan upgrade WebSocket `/api/ws?kode=…` ke DO room; menolak kode yang formatnya salah.
- **Penyimpanan**: seluruh state room (pemain, hash token, permainan, skor, pasangan kata terpakai, tenggat) disimpan sebagai satu nilai JSON di DO storage; ukurannya beberapa KB dan ditulis setelah setiap aksi atau transisi. Saat DO hibernasi atau bangun ulang, state dibaca dari storage; lampiran tiap WebSocket menyimpan `playerId`-nya.
- **Keacakan dan waktu disuntikkan**: `engine` menerima `sekarang` dan sumber acak (atau fungsi acak) dari `Room`; produksi memakai `crypto.getRandomValues`, tes memakai waktu palsu dan RNG deterministik.

### Modul

- `worker/game/engine.ts` — modul aturan murni: menerima state, aksi, `sekarang`, dan sumber acak; mengembalikan state baru atau kode galat. Tahu semua transisi fase, validasi petunjuk dan suara, eliminasi, pemenang, skor, main lagi, dan penerapan tenggat. Tidak tahu WebSocket, storage, atau HTTP.
- `worker/game/view.ts` — `roomView(state, playerId)`: satu-satunya fungsi yang mengubah state server menjadi `RoomView` untuk satu pemain; memilih apa yang boleh dilihat berdasarkan siapa yang bertanya dan fase apa.
- `worker/game/kata.ts` — bank pasangan kata Indonesia (minimal 250 pasang, dikurasi; contoh: kucing–harimau, bakso–soto, kopi–teh, payung–jas hujan, sepeda–motor, dokter–perawat). Pasangan adalah dua benda sehari-hari dari kategori yang sama: mirip, bukan sinonim, tidak menyinggung, dan bisa diberi petunjuk tanpa menyebut katanya. Hanya hidup di worker.
- `worker/game/rng.ts` — pembungkus keacakan: `crypto.getRandomValues` di produksi, sumber deterministik di tes.
- `worker/game/bot.ts` — penjadwal dan heuristik pemain AI yang murni: memilih petunjuk dari kamus kata sendiri, menilai kecurigaan tiap pemain dari petunjuk publik, menyimpan rencana suara per bot per babak, dan menjalankan bot yang sudah jatuh tempo lewat aksi `engine` yang sama dengan manusia. Tidak tahu WebSocket atau storage.
- `worker/game/kamus-bot.ts` — kamus petunjuk 500 kata × 4 petunjuk; hanya hidup di worker.
- `worker/room.ts` — kelas `Room` (Durable Object): menerima pesan WebSocket, menerapkan tenggat yang lewat lalu aksi lewat `engine`, menyimpan state, mengatur alarm, dan menyiarkan `roomView` yang dipersonalisasi ke tiap koneksi. Satu-satunya tempat efek samping.
- `worker/index.ts` — Worker: aset statis, `POST /api/rooms`, penerusan WebSocket ke DO room.
- `shared/protocol.ts` — tipe `ClientMessage`, `ServerMessage`, `RoomView`, `PlayerView`, kode galat, dan konstanta bersama (batas nama, panjang petunjuk, batas waktu, alfabet kode). Tanpa rahasia.
- `src/` — aplikasi React: store Zustand (`view`, `koneksi`, `sesi`), klien WebSocket dengan resume, ping heartbeat 10 detik, dan backoff, layar Beranda / Lobby / Permainan, komponen kartu tahan-untuk-intip, gaya Tailwind.

### Aliran data

Klien mengirim aksi → `Room` menerapkan semua tenggat yang sudah lewat lalu aksi lewat `engine` → state disimpan → snapshot dihitung per pemain terhubung dengan `roomView` → dikirim ke masing-masing socket. Klien tidak menghitung aturan dan tidak mengubah state salinan server; ia hanya menggambar snapshot terakhir, ditambah state lokal untuk isian yang sedang diketik dan animasi kartu.

**Snapshot, bukan delta.** Setiap perubahan (fase, pemain masuk/keluar, petunjuk, suara, hasil) memicu siaran snapshot pribadi ke semua pemain terhubung. Payload kecil (maksimal 10 pemain), idempoten, dan membuat resume serta pesan yang datang ganda aman. Setiap snapshot memuat `sekarang` (jam server) supaya klien bisa mengoreksi selisih jam perangkat saat menggambar hitung mundur.

### Protokol pesan

Pesan berupa JSON di atas WebSocket `/api/ws?kode=<KODE>`.

Klien → server:

- `{ t: "join", nama }` — gabung sebagai pemain baru; server membalas `sesi` lalu snapshot. Hanya di `lobby` atau `hasil` final.
- `{ t: "resume", playerId, token }` — kembali ke kursi; server membalas snapshot.
- `{ t: "mulai" }` — host, dari lobby.
- `{ t: "petunjuk", teks }` — pemain yang sedang giliran.
- `{ t: "suara", targetId }` — pemain aktif di fase voting.
- `{ t: "lanjut" }` — host, dari hasil non-final → babak berikutnya.
- `{ t: "mainLagi" }` — host, dari hasil final → permainan baru.
- `{ t: "keluar" }` — pemain di lobby atau di hasil final keluar dari room.
- `{ t: "tambahBot" }` — host, di lobby: tambah satu pemain AI.
- `{ t: "hapusBot", playerId }` — host, di lobby: hapus pemain AI dengan id itu; id non-bot ditolak `NOT_BOT`.
- `{ t: "ping" }` — heartbeat tiap 10 detik; hanya menyegarkan waktu terakhir terlihat, tidak dibalas.

Server → klien:

- `{ t: "sesi", playerId, token }` — sekali, untuk pemain baru.
- `{ t: "snapshot", view }` — `RoomView` pribadi untuk pemain pemilik koneksi ini.
- `{ t: "galat", kode, pesan }` — aksi ditolak; state tidak berubah.

`RoomView` memuat: kode room, `playerId` penerima, `fase`, `sekarang` (epoch ms), `hostId`, daftar pemain (id, nama, skor, terhubung, `bot`, `ikutPermainan`, tereliminasi), data babak berjalan (nomor babak, urutan giliran, giliran sekarang, `batasWaktu`, daftar petunjuk `{playerId, teks | null}`, daftar id yang sudah bersuara, `suaraSaya`), data pribadi (`kata` milik penerima), dan hasil (papan suara lengkap dengan target id pemain atau `lanjut`, `lanjut`/`seri`, tereliminasi, peran terbuka, pemenang, kata warga, kata mata-mata, `mataMataId` — kata dan identitas mata-mata hanya muncul setelah diungkap). Kolom yang tidak relevan dengan fase atau penerima bernilai `null`.

Kode galat stabil berbahasa Inggris (mis. `ROOM_NOT_FOUND`, `ROOM_FULL`, `NAME_TAKEN`, `GAME_IN_PROGRESS`, `NOT_HOST`, `NOT_YOUR_TURN`, `INVALID_CLUE`, `INVALID_VOTE`, `UNKNOWN_SESSION`, `NOT_ALLOWED_NOW`, `NOT_BOT`) dan `pesan` berbahasa Indonesia yang aman ditampilkan apa adanya.

### Aturan waktu

- Semua tenggat dihitung dari jam server. Sebelum aksi apa pun diproses, `Room` menerapkan semua tenggat yang sudah lewat (`engine` menerima `sekarang`), jadi tidak ada balapan antara alarm dan pesan yang datang tepat di batas waktu.
- Satu alarm DO untuk tenggat terdekat di antara: batas giliran (45 dtk), batas voting (60 dtk), jadwal aksi pemain AI berikutnya (1,6 dtk setelah awal giliran petunjuk bot; 4,2 dtk berurutan per bot sejak awal voting), heartbeat pemain terhubung (terakhir terlihat + 30 dtk), masa tenggang host (30 dtk), penghapusan pemain terputus di lobby atau penonton (60 dtk), dan pembersihan room (24 jam tanpa koneksi). Saat alarm bangun, semua yang jatuh tempo diproses berurutan lalu alarm dijadwalkan ulang. Waktu terakhir terlihat ikut lampiran WebSocket (`serializeAttachment`) supaya pulih saat Durable Object bangun dari hibernasi tanpa menulis state tiap ping.
- Klien hanya menggambar hitung mundur dari `batasWaktu` dan `sekarang`; saat mencapai nol klien menampilkan "menunggu…" dan menunggu snapshot server, tidak pernah memajukan fase sendiri.

### Keamanan & privasi

- Kata warga, kata mata-mata, identitas mata-mata, pilihan suara orang lain selama voting, token, dan hash token tidak pernah ada di `RoomView` pemain yang tidak berhak. Satu-satunya jalan keluar state server adalah `roomView`.
- Bank kata dan mesin aturan tidak pernah diimpor `src/`; `worker/` tidak ikut bundel klien. Build diperiksa skrip: tidak satu pun kata dari bank muncul di `dist/`.
- Semua input divalidasi di server: format kode, nama, petunjuk, suara, hak host, fase yang sah, dan ukuran pesan (≤ 2 KB).
- Tanpa akun: siapa pun yang punya kode room bisa gabung saat lobby; room hanya berisi nama pilihan dan skor, tidak ada data pribadi.
- Teks pemain dirender sebagai teks (React) dan tidak pernah sebagai HTML; tidak ada `dangerouslySetInnerHTML`.
- Token 256-bit acak dari `crypto.getRandomValues`, disimpan server sebagai hash SHA-256. Kode room dipilih dari `crypto.getRandomValues`.
- Tidak ada layanan berbayar, tidak ada kartu kredit, tidak ada rahasia di repo.

### Biaya & batas

Angka paket gratis ada di [_shared/stack.md](../../../_shared/stack.md). Ringkasnya: Worker Free + Durable Objects SQLite gratis tanpa kartu kredit; beban satu room (maksimal 10 pemain, puluhan pesan per babak) jauh di bawah kuota harian; kalau kuota habis, permintaan gagal, bukan tagihan.

### Gambaran berkas (tahap bangun)

Path final ditetapkan di rencana; gambaran kasarnya:

```
bisik/
├─ index.html, package.json, vite.config.ts, tsconfig*.json, wrangler.jsonc
├─ shared/protocol.ts
├─ worker/
│  ├─ index.ts            # Worker: aset statis, POST /api/rooms, upgrade WS
│  ├─ room.ts             # Durable Object Room
│  └─ game/
│     ├─ engine.ts, view.ts, kata.ts, rng.ts
│     └─ *.test.ts
├─ src/
│  ├─ main.tsx, App.tsx, index.css
│  ├─ net/                # klien WebSocket, sesi, store
│  ├─ ui/                 # Beranda, Lobby, Permainan, KartuKata, ...
│  └─ *.test.tsx
├─ e2e/                   # Playwright, multi-pemain
└─ ICM: AGENTS.md, CONTEXT.md, GLOSSARY.md, stages/, _shared/, _tools/
```

## Pengujian

- **Unit (Vitest, tanpa Cloudflare)**: `engine` — mulai (4–10 pemain, kurang dari 4 ditolak, RNG menentukan mata-mata dan pasangan), validasi petunjuk (pola, kata sendiri, bukan giliran, tenggat lewat), urutan giliran, voting (ubah suara, tidak memilih, memilih Lanjut, semua sudah memilih menutup voting, seri, eliminasi, pemenang warga/mata-mata, skor, main lagi, reset bank kata saat habis), dan semua aksi ilegal ditolak tanpa mengubah state. `view` — untuk tiap fase dan tiap peran, `roomView(state, id)` tidak memuat rahasia yang bukan haknya (kata orang lain, `mataMataId` sebelum hasil, suara orang lain selama voting, token).
- **Integrasi (`@cloudflare/vitest-pool-workers`)**: lewat Worker + Durable Object + WebSocket nyata: buat room, join, nama terpakai, room penuh (10 kursi, termasuk yang terputus), resume benar dan salah (resume tidak ditolak saat kursi penuh dan menggantikan koneksi lama), siaran snapshot ke semua pemain, aksi ditolak, alarm menggilir giliran dan menutup voting, heartbeat menandai pemain terputus setelah 30 detik tanpa ping lalu host pindah 30 detik kemudian, pemain lobby dan penonton terhapus 60 detik setelah terputus, room bersih setelah 24 jam tanpa koneksi, state dan lampiran bertahan saat DO hibernasi atau bangun ulang.
- **E2E (Playwright, lokal, wajib)**: 4–6 konteks browser dalam satu room menyelesaikan satu permainan penuh sampai warga menang dan satu sampai mata-mata menang; refresh di tengah permainan kembali ke kursi yang sama; kartu hanya menampilkan kata saat ditahan; voting Lanjut menang tanpa eliminasi lalu babak 2 memakai kata yang sama.
- **Build**: `npm run build` lalu skrip pemeriksa memastikan tidak ada kata dari `worker/game/kata.ts` di `dist/`; `npm run typecheck`.
- **Dokumen**: `python -I _tools/links.py` hijau.
- **Uji rasa (manual, oleh pengguna)**: main bareng teman setelah deploy.

## Risiko & hal yang ditunda

- Paket gratis Cloudflare bisa berubah; batasnya dicatat di [_shared/stack.md](../../../_shared/stack.md) dan tidak ada tagihan selama tidak upgrade ke paket berbayar. Risiko diterima.
- Kode room 4 huruf (24⁴ = 331.776): tabrakan sangat kecil dan ditangani dengan coba ulang saat membuat room; tidak ada kode room khusus.
- Satu Durable Object per room cukup untuk maksimal 10 pemain; tidak ada daftar room publik, pencarian, atau matchmaking.
- Ditunda (bukan bagian versi 1): chat atau reaksi dalam aplikasi, kata kustom, lebih dari satu mata-mata, tebak kata bonus, akun dan riwayat, menendang pemain, audio, APK.

## Keputusan kunci

| Keputusan | Alternatif yang ditolak | Alasan |
|---|---|---|
| Server otoritatif; klien hanya merender snapshot pribadi | Klien memegang state dan aturan; delta event | Rahasia hanya di server; reconnect dan pesan hilang tidak merusak state; aturan diuji di satu tempat |
| Cloudflare Worker + satu Durable Object per room | Firebase/Supabase/PartyKit, server Node sendiri | Gratis tanpa kartu; WebSocket + alarm + storage + hosting statis dalam satu platform; PartyKit tutup Okt 2026; cocok dengan satu koordinator per room |
| Selalu satu mata-mata, 4–10 pemain, tanpa moderator | Beberapa mata-mata, mode bot, moderator | Aturan paling mudah dijelaskan dalam 30 detik; peran ganda menambah aturan menang yang rumit. Mode bot kemudian ditambahkan sebagai teman latihan di room yang sama (27 Desember 2026). |
| Mata-mata tidak tahu dirinya mata-mata | Kartu memberi tahu peran | Inti ketegangan permainan; semua kartu tampak sama |
| Browser + link, tanpa Capacitor/APK | APK Android seperti proyek pemula | Pemain tidak perlu memasang; biaya Rp0; satu kode untuk semua perangkat |
| Identitas "kartu rahasia di bawah meja" | Tema detektif/noir, tema hacker neon | Menghindari klise genre; hangat, taktil, cocok dengan nama Bisik |
| Waktu dan keacakan disuntikkan ke `engine` | Jam dan RNG langsung di dalam aturan | Tes deterministik tanpa menunggu waktu nyata |
| Room dibersihkan setelah 24 jam tanpa koneksi | Room abadi | Menjaga paket gratis tetap ringan dan kode room bisa dipakai ulang |

## Yang diserahkan ke builder

Detail yang tidak mengubah aturan, keamanan, atau bahasa visual: salinan mikro persis, ikon, durasi dan easing animasi, susunan breakpoint, nama fungsi dan berkas internal, skema field internal state server, isi lengkap 250 pasang kata (dikurasi dengan kriteria di atas), dan pilihan pustaka pendukung kecil.

## Tambahan 27 Desember 2026 — lawan AI

Pengguna menyetujui opsi 1: pemain AI hidup di room Durable Object yang sama dengan manusia, bukan mode latihan terpisah. Biaya tetap Rp0, tanpa LLM eksternal, tanpa API berbayar.

### Aturan

- Pemain AI adalah Pemain biasa dengan `bot: true`: nama `AI-1`, `AI-2`, dan seterusnya (nomor terkecil yang belum dipakai, tanpa peduli besar-kecil huruf), id UUID acak dari server, `tokenHash` kosong, `skor` 0, dan `terhubung` true.
- Beranda punya tombol sekunder "Coba vs AI" di samping "Buat room". Tombol ini membuat room dengan host dan `BOT_BAWAAN = 3` pemain AI. `POST /api/rooms` menerima field opsional `bot` berupa bilangan bulat 0–3; nilai lain ditolak `INVALID_MESSAGE`.
- Host bisa menekan "Tambah AI" di lobby sampai 10 kursi terisi, dan "Hapus" pada baris AI. `tambahBot` dan `hapusBot` hanya sah untuk host di fase lobby (`NOT_HOST`, `NOT_ALLOWED_NOW`); `hapusBot` pada pemain manusia ditolak `NOT_BOT`. Room penuh ditolak `ROOM_FULL`.
- Pemain AI ikut dihitung saat mengecek minimal 4 pemain terhubung untuk mulai. Mereka tidak punya koneksi WebSocket; `hubungkan`, `putuskan`, dan `resume` memperlakukannya seperti sesi tak dikenal. Pemindahan host melewati bot, jadi bot tidak pernah menjadi host. Kalau hanya bot yang tersisa di lobby, `hostId` menjadi null.
- Pemain AI menerima giliran petunjuk dan suara lewat fungsi `engine` yang sama (`kirimPetunjuk`, `kirimSuara`), jadi semua validasi dan perhitungan skor tetap di satu tempat.

### Perilaku bot

- Petunjuk: `worker/game/kamus-bot.ts` memuat 4 petunjuk untuk setiap 500 kata bank. Dalam satu pasangan, petunjuk kedua kata tidak tumpang tindih dan tidak memuat kata sendiri atau kata pasangannya. Bot memilih petunjuk yang belum dipakai di babak itu secara deterministik dari benih `kode|babak|playerId|jumlah petunjuk`. Kalau keempatnya sudah terpakai, bot memilih salah satu dari empat itu lagi; kalau kata tidak dikenal, bot memakai "rahasia".
- Suara: bot hanya membaca kartunya sendiri dan petunjuk publik. Petunjuk yang cocok dengan kamus kata sendiri tanpa cocok kamus lawan berbobot 0, yang cocok dengan kamus lawan tanpa cocok kamus sendiri berbobot 2, sisanya 0,25, lalu ditambah derau deterministik 0–1,1. Bot memilih skor tertinggi selain dirinya dan menyimpan targetnya di `rencanaSuaraBot` supaya pilihannya tidak berubah selama babak.
- Waktu: bot tidak menyimpan jadwal tambahan. Jadwal diturunkan dari `batasWaktu`: petunjuk bot jatuh tempo `batasWaktu - 45 dtk + 1,6 dtk`; suara bot ke-n jatuh tempo `batasWaktu - 60 dtk + 4,2 dtk × (n + 1)`. `jadwalkanAlarm` ikut menghitung jadwal bot terdekat, dan `Room.proses` menjalankan `terapkanTenggat` lalu `jalankanBot`.
- Simulasi internal saat perancangan memperkirakan mata-mata manusia menang sekitar 29% di permainan 4 pemain, dan bot mata-mata tertangkap sekitar 89%. Angka itu bukan janji keseimbangan; kamus dan bobot bisa disetel tanpa mengubah protokol.

### UI

- Beranda: satu isian Nama dengan tombol utama "Buat room" dan tombol sekunder "Coba vs AI" bergaya kuningan; keterangan "Langsung dapat 3 pemain AI. Jumlahnya masih bisa diatur di lobby."
- Lobby: token robot dan lencana "AI" untuk bot; tombol "Tambah AI" dan "Hapus" hanya untuk host; keterangan sisa ruang; status "Butuh N pemain lagi" tetap satu-satunya teks yang cocok dengan pola itu.
- Layar permainan: token robot, lencana "AI" pada giliran petunjuk, pilihan voting, papan suara, peringkat, dan daftar pemain; header menampilkan jumlah AI. Saat giliran bot, teks giliran berbunyi "AI-1 sedang menyusun petunjuk…".

### Pengujian

- `worker/game/bot.test.ts`: cakupan kamus, bentuk petunjuk, larangan tumpang tindih dalam pasangan, pemilihan petunjuk, heuristik suara, tambah/hapus bot, perpindahan host, dan permainan multi-babak penuh yang digerakkan bot.
- `worker/bot-room.int.test.ts` dan `worker/index.int.test.ts`: pembuatan room lewat HTTP dengan bot, validasi 0–3, perintah WebSocket, dan satu putaran penuh melawan tiga bot lewat `Room.proses` pada waktu jadwal.
- `e2e/vs-ai.spec.ts`: alur "Coba vs AI" dari lobby, hapus dan tambah AI, permainan penuh sampai final, Main lagi, dan lobby campuran.
- `ui-audit/g-vs-ai.spec.ts`: delapan tangkapan layar baru di grup G galeri audit.

### Batas yang tetap dijaga

- `src/` tidak pernah mengimpor `worker/`; bank kata, kamus bot, dan heuristik tetap di `worker/`.
- Bot tidak pernah menerima kata pemain lain, peran, token, atau rencana bot lain; `roomView` tetap menyaring rahasia yang sama seperti untuk manusia.
- Pemeriksa rahasia tetap menyatakan 0 dari 500 kata muncul di `dist/`.

## Tambahan 27 Desember 2026 — bank kata 250 pasang

- `worker/game/kata.json` berisi 250 pasang (500 kata unik): 132 pasang lama ditambah 118 pasang baru dari kategori hewan, buah/sayur/bumbu, makanan/minuman, barang rumah tangga, pakaian, tubuh, tempat, profesi, transportasi, sekolah/teknologi, dan hobi/olahraga.
- `worker/game/kata.test.ts` mengunci minimal 250 pasang; tiap kata tetap 4–12 huruf a–z, unik lintas bank, tanpa pasangan ganda atau terbalik.
- `worker/game/kamus-bot.ts` memuat 4 petunjuk untuk tiap 500 kata (2.000 petunjuk); tiap pasangan tetap bebas petunjuk yang sama dan tidak menyebut kata sendiri atau kata pasangannya.
- Pemeriksa rahasia tetap melaporkan 0 dari 500 kata muncul di `dist/`.

## Tambahan 27 Desember 2026 — pilihan Lanjut di voting

Pengguna mengusulkan voting untuk memilih lanjut satu putaran petunjuk atau langsung menunjuk mata-mata. Dua bentuk awal ditolak: host yang memutuskan lanjut setelah hasil (host bekerja dua kali dan tidak tahu pendapat pemain lain) dan voting kesiapan dua tahap sebelum voting tersangka. Yang disetujui: satu fase voting dengan pilihan Lanjut sebagai calon biasa.

### Aturan

- Pemain aktif memilih satu pemain aktif lain atau `lanjut` di fase `voting`. Pilihan `lanjut` boleh dikirim, diganti, dan dibatalkan seperti suara pemain; diri sendiri, pemain tereliminasi, id asing, dan non-string ditolak `INVALID_VOTE`; pengirim bukan pemain aktif ditolak `NOT_ALLOWED_NOW`.
- Penghitungan memakai seluruh pilihan yang masuk, termasuk `lanjut`. Seorang pemain tereliminasi hanya bila suaranya sendirian di puncak dan lebih banyak daripada `lanjut`.
- Bila `lanjut` menang sendiri di puncak, `hasil.lanjut` bernilai `true` dan tidak ada yang tereliminasi. Bila `lanjut` seri di puncak dengan satu atau lebih pemain, `hasil.seri` bernilai `true` dan tidak ada yang tereliminasi. Seri antarpemain tetap `seri`. Tanpa suara masuk juga `seri`.
- `lanjut` tidak pernah memilih pasangan kata baru. Setelah host menekan "Babak berikutnya" (`{ t: "lanjut" }`), babak baru dimulai dengan `kataWarga`, `kataMataMata`, `mataMataId`, dan daftar peserta yang sama; giliran petunjuk diacak ulang; `petunjuk`, `suara`, `rencanaSuaraBot`, dan `hasil` dikosongkan.
- `lanjut` dan `seri` sama-sama non-final (`pemenang === null`), jadi host tetap menekan "Babak berikutnya". Host tidak mendapat tombol keputusan lain.
- Pemain AI tetap memilih pemain aktif lain lewat heuristik yang sama dan tidak pernah memilih `lanjut`.
- `PILIHAN_LANJUT = "lanjut"` ada di `shared/protocol.ts`. Id pemain dibuat server dengan `crypto.randomUUID()`, jadi tidak bisa bertabrakan dengan nilai itu.

### UI

- Fase voting menampilkan kartu "Lanjut" (`data-testid="pilihan-lanjut"`, `aria-label="Lanjut"`) di bawah calon pemain, dengan judul "Belum yakin?", keterangan "Dihitung seperti calon lain", dan penjelasan singkat. Konfirmasi suara berbunyi "Suaramu terkirim untuk Lanjut. Kamu masih bisa menggantinya."
- Fase hasil menampilkan papan suara dengan tujuan "Lanjut" untuk suara `lanjut`. Bila `hasil.lanjut` true, spanduk berbunyi "Lanjut — tidak ada yang tereliminasi." dengan keterangan satu putaran petunjuk lagi memakai kata dan peran sama.

### Pengujian

- `worker/game/engine.inti.test.ts`: suara `lanjut` diterima dan bisa diganti; menang sendiri di puncak; seri dengan pemain; kalah dari pemain yang suaranya lebih banyak; tenggat voting dengan `lanjut` memimpin; tenggat tanpa suara.
- `worker/game/engine.babak.test.ts`: `lanjut()` setelah hasil Lanjut menaikkan babak, mempertahankan kata, peran, dan peserta, mengacak ulang giliran, mengosongkan petunjuk/suara/rencana bot/hasil, dan menyetel tenggat 45 detik.
- `worker/game/view.test.ts`: `suaraSaya: "lanjut"` hanya terlihat oleh pemilihnya; hasil non-final dengan `hasil.lanjut` membuka papan lengkap tanpa membocorkan kata, peran, atau `mataMataId`.
- `worker/game/bot.test.ts`: target suara bot tidak pernah `lanjut`.
- `worker/room-game.int.test.ts`: pesan WebSocket `{ t: "suara", targetId: "lanjut" }` diterima; `lanjut` menang tanpa eliminasi; host melanjutkan ke babak 2 dengan kata dan peran sama; non-host ditolak `NOT_HOST`.
- `e2e/permainan.spec.ts`: semua pemain memilih Lanjut, hasil tanpa eliminasi, host menekan "Babak berikutnya", babak 2 memakai kata yang sama.
- `ui-audit/c-permainan.spec.ts`: tangkapan layar kartu Lanjut dipilih dan terkirim, Lanjut menang, Lanjut seri dengan pemain, babak 2 setelah Lanjut, dan pemain yang mengalahkan Lanjut tetap tereliminasi.

## Tambahan 27 Desember 2026 — tombol Keluar room di hasil final

Pengguna melaporkan setelah main melawan AI tidak ada opsi keluar room saat permainan selesai. Sebelumnya tombol "Keluar room" hanya ada di lobby, dan pesan `keluar` ditolak di fase lain.

### Aturan

- Pesan `keluar` diterima di fase `lobby` atau di `hasil` final (`pemenang !== null`). Di fase `petunjuk`, `voting`, atau `hasil` non-final ditolak `NOT_ALLOWED_NOW`. Pemain AI dan id tak dikenal ditolak `UNKNOWN_SESSION`.
- Di lobby, kursi yang keluar dihapus seperti sebelumnya. Di hasil final, kursi **peserta** yang keluar tidak dihapus: kursinya diarsipkan dengan `terhubung=false` dan `hapusPada=null`, sedangkan nama, skor, dan status pesertanya tetap. Dengan begitu papan suara, nama mata-mata, kata, dan peringkat tetap lengkap bagi pemain yang tinggal.
- Penonton (bukan peserta) yang keluar di hasil final kursinya langsung dihapus.
- Bila yang keluar adalah host, host langsung berpindah ke pemain terhubung bukan AI dengan `bergabungPada` terkecil, atau `hostId=null` bila tidak ada, dan `hostPindahPada=null`.
- Peserta yang sudah keluar tidak ikut "Main lagi" dan dihitung sebagai pemain tidak terhubung. "Main lagi" tetap butuh minimal 4 pemain terhubung; kursi arsip baru terbuang saat "Main lagi" berhasil. Bila jumlah pemain terhubung kurang, `mainLagi` ditolak `NOT_ENOUGH_PLAYERS` dan kursi arsip tetap ada.
- Host manusia yang sendirian melawan AI lalu keluar di hasil final membuat `hostId=null`; room tanpa socket terikat mengisi `sepiSejak` dan tetap dibersihkan setelah 24 jam. Pendatang baru yang bergabung di hasil final saat `hostId=null` menjadi host.
- Klien memakai `keluar()` yang sama dengan lobby: mengirim `{ t: "keluar" }`, menghapus sesi lokal, memutus socket, mereset store, lalu kembali ke `/`. Tombol tetap bisa ditekan saat offline karena pembersihan lokal tidak menunggu server.

### UI

- Fase hasil final menampilkan tombol "Keluar room" di bagian aksi, untuk host maupun non-host, di bawah tombol "Main lagi" atau status menunggu host. Gayanya mengikuti tombol keluar di lobby (`btn btn-garis btn-tipis`) dengan ikon `LogOut`. Tombol tidak ditampilkan di hasil non-final dan tidak ikut terkunci saat status koneksi tidak terhubung.

### Pengujian

- `worker/game/engine.pemain.test.ts`: peserta keluar di final diarsipkan dengan nama/skor utuh, penonton dihapus, host keluar di final pindah langsung, `mainLagi` ditolak saat terhubung tinggal 3 lalu berhasil dan membuang kursi arsip setelah tamu bergabung, `keluar` ditolak di fase berjalan dan hasil non-final, bot dan id tak dikenal ditolak `UNKNOWN_SESSION`.
- `worker/room-game.int.test.ts`: lewat WebSocket, peserta non-host keluar di final ditutup 4002, pemain lain menerima snapshot dengan kursi arsip `terhubung=false` dan papan/nama/skor utuh, host tidak bisa `mainLagi` karena kurang satu; host keluar di final memindahkan host di snapshot yang sama, host baru bisa `mainLagi` setelah tamu bergabung dan kursi arsip terbuang; penonton keluar di final dihapus dari snapshot.
- `e2e/vs-ai.spec.ts`: tombol "Keluar room" tampil dan aktif di hasil akhir melawan AI; menekannya kembali ke beranda dan menghapus sesi lokal.
- `e2e/permainan.spec.ts`: pemain non-host keluar di hasil final multiplayer; halaman lain tetap melihat namanya di peringkat dengan status terputus dan host melihat tombol "Main lagi" nonaktif dengan keterangan kekurangan satu pemain.
