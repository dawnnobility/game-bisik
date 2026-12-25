# 04_release — mendeploy ke Cloudflare dan memperbarui README

One job: merilis aplikasi yang lolos build ke Cloudflare paket gratis, menguji asap di produksi, dan memperbarui README.

## Inputs
- Working (this run): `../03_build/output/laporan.md`
- Reference (every run): `../../_shared/stack.md`

Do NOT load: kode proyek `pemula/`, riwayat percakapan, berkas skill.

## Process
1. Baca laporan build. Kalau `check.md` di `../03_build/output/` bukan `pass`, berhenti dan sebut.
2. Minta pengguna menjalankan `npx wrangler login` bila `npx wrangler whoami` belum menunjuk akun yang benar; jangan pernah menyimpan token di repo.
3. Jalankan `npm run deploy`, catat URL produksi.
4. Asap uji: `POST <URL>/api/rooms` membalas kode 4 huruf; `PLAYWRIGHT_BASE_URL=<URL> npm run test:e2e` lulus.
5. Perbarui `README.md` (status live, tautan main, cara main, cara jalan lokal) dan rute di `AGENTS.md` serta `CONTEXT.md`.

## Outputs
- `laporan.md` -> `output/` (URL produksi, waktu deploy, hasil asap uji)

## Check
URL produksi menjawab, E2E terhadap produksi lulus, `README.md` diperbarui, `python -I _tools/links.py` hijau. Tulis `check.md` berisi `pass` atau `fail: <alasan>`.
