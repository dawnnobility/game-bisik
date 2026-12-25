# 03_build — membangun aplikasi dari rencana yang disetujui

One job: membangun seluruh aplikasi Bisik sesuai rencana, tugas demi tugas, sampai semua perintah verifikasi lulus.

## Inputs
- Working (this run): `../02_plan/output/plan.md`
- Reference (every run): `../../_shared/stack.md`
- Reference (every run): `../../GLOSSARY.md`

Do NOT load: kode proyek `pemula/`, percakapan desain, berkas skill selain yang dirujuk rencana.

## Process
1. Baca frontmatter rencana. Kalau `status` bukan `approved`, berhenti dan sebut.
2. Eksekusi tugas di rencana berurutan (Tugas 0 sampai Tugas 10); tiap tugas: tes lebih dulu, implementasi, verifikasi, commit.
3. Jangan mengubah aturan main, batas keamanan, atau keputusan kunci design doc; kalau terpaksa, berhenti dan tanya pengguna.
4. Jalankan verifikasi penuh: `npm test`, `npm run test:workers`, `npm run typecheck`, `npm run build`, `npm run test:e2e`, `python -I _tools/links.py`.

## Outputs
- `laporan.md` -> `output/`

## Check
Semua perintah verifikasi di Process nomor 4 lulus dan `laporan.md` ditulis; `check.md` berisi `pass` atau `fail: <alasan>`.
