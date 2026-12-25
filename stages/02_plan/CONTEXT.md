# 02_plan — rencana implementasi dari desain

One job: mengubah design doc yang disetujui menjadi rencana implementasi bertugas kecil yang bisa dieksekusi tanpa menebak.

## Inputs
- Working (this run): `../01_design/output/2026-12-25-bisik-design.md`
- Reference (every run): `../../_shared/stack.md`
- Reference (every run): `../../GLOSSARY.md`

Do NOT load: percakapan desain, kode proyek `pemula/`, keluaran tahap lain.

## Process
1. Baca frontmatter design doc. Kalau `status` bukan `approved`, berhenti dan sebut.
2. Muat skill `writing-plans`; tulis rencana bertugas berurutan dengan path berkas tepat, antarmuka, dan tes di tiap tugas.
3. Jangan mengubah aturan main, batas keamanan, atau keputusan kunci design doc secara diam-diam; kalau terpaksa, catat sebagai pertanyaan untuk pengguna.

## Outputs
- `plan.md` -> `output/` (frontmatter `status: review`)

## Check
Builder check (subagent general-purpose baru) membaca rencana dan melaporkan pertanyaan yang masih perlu dijawab; pengguna menyetujui rencana dan frontmatter `status` berubah menjadi `approved`. Check oleh manusia, jadi tidak perlu `check.md`.
