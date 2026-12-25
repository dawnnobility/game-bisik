# Bisik — pipeline

Alur dalam satu baris: desain → rencana → bangun → rilis; satu aplikasi, sekali jalan, tiap tahap berhenti di check.

| Stage | Job |
|---|---|
| [`01_design`](stages/01_design/CONTEXT.md) | Menulis dan menyepakati design doc |
| [`02_plan`](stages/02_plan/CONTEXT.md) | Memecah desain jadi rencana implementasi |
| `03_build` | (menyusul setelah rencana disetujui) |
| `04_release` | (menyusul setelah build lolos) |

Setiap tahap punya `CONTEXT.md` sendiri: input, proses, output, check.

Factory (stabil, tiap tahap): [`_shared/stack.md`](_shared/stack.md), [`GLOSSARY.md`](GLOSSARY.md)
Product (baru tiap jalan): `output/` milik tiap tahap.

Status ada di yang nyata: tahap selesai kalau artefaknya ada di `output/` dan check-nya lolos. Untuk `01_design`, check = pengguna menyetujui dokumen dan frontmatter `status` berubah dari `review` ke `approved`. Tahap yang belum punya `CONTEXT.md` belum ada.
