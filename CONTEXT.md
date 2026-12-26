# Bisik — pipeline

Alur dalam satu baris: desain → rencana → bangun → rilis; satu aplikasi, sekali jalan, tiap tahap berhenti di check.

| Stage | Job |
|---|---|
| [`01_design`](stages/01_design/CONTEXT.md) | Menulis dan menyepakati design doc — selesai, `approved` |
| [`02_plan`](stages/02_plan/CONTEXT.md) | Memecah desain jadi rencana implementasi — selesai, `approved` |
| [`03_build`](stages/03_build/CONTEXT.md) | Membangun aplikasi dari rencana, lulus verifikasi — selesai, `check.md` `pass` |
| [`04_release`](stages/04_release/CONTEXT.md) | Mendeploy ke Cloudflare, asap uji produksi, perbarui README — selesai, `check.md` `pass`; live di [game-bisik.pcfajar01.workers.dev](https://game-bisik.pcfajar01.workers.dev) |

Setiap tahap punya `CONTEXT.md` sendiri: input, proses, output, check.

Factory (stabil, tiap tahap): [`_shared/stack.md`](_shared/stack.md), [`GLOSSARY.md`](GLOSSARY.md)
Product (baru tiap jalan): `output/` milik tiap tahap.

Status ada di yang nyata: tahap selesai kalau artefaknya ada di `output/`, `check.md` (bila ada) berisi `pass`, dan frontmatter `status` untuk tahap dokumen berstatus `approved`.
