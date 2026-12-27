# Bisik — Glosarium

Kosakata domain game kata mata-mata. Satu istilah dipilih untuk UI, kode, dan dokumen; istilah Inggris di `_Avoid_` tetap boleh dipakai sebagai nama tipe di kode bila disebut di sini.

## Room & pemain

**Room**:
Satu meja permainan yang dikenali **Kode room**; memegang **Pemain**, **Skor**, dan **Permainan** yang sedang berjalan.
_Avoid_: Lobby (untuk seluruh room), sesi, meja (di kode)

**Kode room**:
Empat huruf kapital dari alfabet 24 huruf tanpa I dan O yang menjadi alamat **Room**.
_Avoid_: PIN, token room

**Pemain**:
Satu kursi di **Room**: nama, **Skor**, status koneksi; diisi manusia atau **Pemain AI**. Bukan akun.
_Avoid_: User, akun, member

**Pemain AI**:
**Pemain** yang dijalankan server, bukan manusia; label UI "AI", properti `bot` di kode, nama `AI-1`, `AI-2`, dan seterusnya. Hanya bisa ditambah atau dihapus **Host** saat fase `lobby`; selalu **Terhubung** selama masih di **Room**, tidak punya token sesi, dan tidak pernah menjadi **Host**.
_Avoid_: Bot di teks UI, NPC, komputer

**Peserta**:
**Pemain** yang mendapat kartu di **Permainan** berjalan atau yang baru saja selesai; tetap **Peserta** setelah **Tereliminasi**.
_Avoid_: Anggota, player

**Pemain aktif**:
**Peserta** yang belum **Tereliminasi**; boleh mengirim **Petunjuk** dan **Suara**.
_Avoid_: Pemain hidup, survivor

**Penonton**:
**Pemain** yang bukan **Peserta** (pendatang baru di **Hasil** final) atau sudah **Tereliminasi**; melihat jalannya **Permainan** tanpa aksi.
_Avoid_: Spectator, penikmat

**Host**:
**Pemain** manusia yang memegang kendali memulai **Permainan**, menambah atau menghapus **Pemain AI** di `lobby`, melanjutkan **Babak**, dan **Main lagi**. Host tidak memutuskan apakah **Babak** ditambah; setelah **Hasil** non-final dia hanya menekan "Babak berikutnya" untuk menjalankan keputusan **Suara**.
_Avoid_: Admin, ketua, owner

**Terhubung** / **Terputus**:
Status koneksi WebSocket seorang **Pemain** saat ini. **Pemain AI** selalu **Terhubung** selama masih di **Room**.
_Avoid_: Online/offline (offline khusus untuk PWA tanpa jaringan)

## Permainan

**Permainan**:
Satu pertandingan penuh: bagi kata dan peran, **Babak**-babak, sampai ada **Pemenang**.
_Avoid_: Game, match, sesi

**Babak**:
Satu siklus **Petunjuk** → **Suara** → **Hasil**. Nomornya mulai dari 1 di tiap **Permainan**.
_Avoid_: Ronde, turn, putaran

**Fase**:
Tahap **Room** saat ini: `lobby`, `petunjuk`, `voting`, `hasil`.
_Avoid_: Step, stage

**Kata warga** dan **kata mata-mata**:
Sepasang kata mirip; **Warga** mendapat satu, **Mata-mata** mendapat pasangannya.
_Avoid_: Kata rahasia (keduanya rahasia), kata sipil

**Warga**:
**Pemain** yang mendapat **Kata warga**; mayoritas, tidak tahu siapa **Mata-mata**.
_Avoid_: Civilian, polisi, orang baik

**Mata-mata**:
Satu-satunya **Pemain** yang mendapat **Kata mata-mata**; tidak diberi tahu bahwa dirinya **Mata-mata**.
_Avoid_: Spy, undercover, penyusup, pengkhianat

**Petunjuk**:
Satu kata yang dikirim **Pemain** aktif saat **Giliran**-nya di fase `petunjuk`.
_Avoid_: Clue, kata sandi, deskripsi

**Giliran**:
Hak satu **Pemain** aktif untuk mengirim **Petunjuk**, berbatas waktu 45 detik.
_Avoid_: Turn, ronde

**Suara**:
Pilihan satu **Pemain** aktif terhadap **Pemain** aktif lain atau **Lanjut** di fase `voting`; boleh diubah sampai voting selesai. Suara yang belum masuk sampai waktu habis dihitung tidak memilih.
_Avoid_: Vote, pilihan (kata "pilihan" dipakai untuk kontrol UI)

**Lanjut**:
Pilihan di **Suara** untuk menambah satu **Babak** baru dengan **Kata warga**, **Kata mata-mata**, dan peran yang sama. Dihitung seperti calon pemain: tidak ada yang **Tereliminasi** bila pilihan ini punya suara terbanyak sendiri atau seri di puncak. Tidak pernah memilih pasangan kata baru dan tidak pernah diisi **Pemain AI**.
_Avoid_: Skip, next round, teruskan

**Tereliminasi**:
**Pemain** yang keluar dari **Permainan** berjalan karena targetnya meraih **Suara** terbanyak sendirian dan lebih banyak daripada **Lanjut**; jadi penonton sampai **Permainan** selesai.
_Avoid_: Mati, gugur, keluar

**Seri**:
**Suara** terbanyak di puncak diraih dua pilihan atau lebih, baik dua **Pemain** maupun **Lanjut** dan seorang **Pemain**; tidak ada yang **Tereliminasi** di **Babak** itu dan **Babak** baru dimulai dengan kata dan peran yang sama.
_Avoid_: Draw, tie

**Hasil**:
Fase setelah voting: papan **Suara** dibuka, eliminasi, **Lanjut**, atau **Seri** diumumkan, peran yang **Tereliminasi** diungkap, **Pemenang** ditentukan.
_Avoid_: Reveal

**Pemenang**:
`warga` (**Mata-mata** **Tereliminasi**) atau `mata-mata` (**Mata-mata** masih hidup saat **Pemain** aktif tinggal 2).
_Avoid_: Winner

**Skor**:
Poin kumulatif **Pemain** di **Room**: **Warga** menang +2 untuk tiap **Warga**; **Mata-mata** menang +5 untuk **Mata-mata**.
_Avoid_: Nilai, poin (di teks UI "poin" boleh)

**Main lagi**:
Aksi **Host** memulai **Permainan** baru di **Room** yang sama; **Skor** tetap diakumulasi.
_Avoid_: Rematch, ulang

**Resume**:
Menyambungkan kembali WebSocket ke kursi **Pemain** yang sama memakai token browser.
_Avoid_: Login, reconnect (reconnect = perilaku klien; resume = pesan protokolnya)
