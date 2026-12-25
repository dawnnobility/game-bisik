# 01_design — desain produk & sistem Bisik

One job: menulis design doc Bisik yang siap diubah jadi rencana tanpa pertanyaan besar tersisa.

## Inputs
- Working (this run): `brief.md` (permintaan dan batasan pengguna, 25 Des 2026)
- Reference (every run): `../../_shared/stack.md`
- Reference (every run): `../../GLOSSARY.md`

Do NOT load: kode proyek `pemula/`, berkas skill, tahap lain, percakapan lama.

## Process
1. Ikuti skill `brainstorming`: tulis design doc ke `output/` dengan nama bertanggal, frontmatter `status: review`.
2. Builder check: subagent general-purpose baru tanpa akses ke percakapan ini membaca dokumen dan melaporkan pertanyaan yang masih perlu dijawab; perbaiki dokumen sampai tidak ada yang penting tersisa.
3. Perbarui `GLOSSARY.md` bila ada istilah yang mengeras.
4. Minta persetujuan pengguna; setelah disetujui ubah frontmatter `status` menjadi `approved`.

## Outputs
- `2026-12-25-bisik-design.md` -> `output/`

## Check
Pengguna membaca dan menyetujui dokumen; frontmatter `status` di `output/2026-12-25-bisik-design.md` berubah dari `review` ke `approved`. Sebelum itu tahap 02 tidak boleh mulai. Check oleh manusia, jadi tidak perlu `check.md`.
