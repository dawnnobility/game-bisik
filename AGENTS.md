# Bisik

Workspace ICM untuk Bisik: game kata mata-mata 4–10 pemain lewat browser, server Cloudflare Worker + Durable Objects, biaya Rp0. Yang keluar: aplikasi ter-deploy yang bisa dimainkan lewat satu link.

## Where things live

| Folder | What it holds |
|---|---|
| `stages/` | pipeline berurutan: desain → rencana → bangun → rilis |
| `_shared/` | factory: stack, batas biaya, konvensi untuk semua tahap |
| `_templates/` | starter `CONTEXT.md` untuk tahap baru |
| `_tools/` | skrip bersama; `links.py` memeriksa tautan dan input |
| `GLOSSARY.md` | kosakata domain: satu istilah untuk UI, kode, dokumen |
| `src/`, `worker/`, `shared/` | kode aplikasi (dibuat di tahap bangun) |

## Route by what just happened

| If | Go to | Then stop at |
|---|---|---|
| mulai atau mengubah desain | [01_design](stages/01_design/CONTEXT.md) | persetujuan pengguna atas design doc |
| mengubah rencana | [02_plan](stages/02_plan/CONTEXT.md) | persetujuan pengguna atas rencana |
| mengeksekusi rencana | [03_build](stages/03_build/CONTEXT.md) | verifikasi penuh + `laporan.md` |
| build lolos, siap rilis | [04_release](stages/04_release/CONTEXT.md) | asap uji produksi + README |
| ditanya status | `stages/*/output/` dan frontmatter `status` | laporkan apa yang ada di disk |
| menambah tahap baru | salin `_templates/stage-CONTEXT.md` ke `stages/NN_nama/CONTEXT.md` | `python -I _tools/links.py` hijau |
| memeriksa tautan & input | jalankan `python -I _tools/links.py` dari root | 0 broken |

## The one rule

Tidak ada yang maju ke tahap berikutnya sebelum check tahap sekarang lolos: artefak ada di `output/`, check-nya `pass`, dan `python -I _tools/links.py` hijau.

Status per 26 Desember 2026: keempat tahap selesai. `03_build` dan `04_release` `check.md` `pass`; aplikasi live di <https://game-bisik.pcfajar01.workers.dev>.
