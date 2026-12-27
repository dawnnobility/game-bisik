---
type: implementation-plan
project: bisik
status: approved
tanggal: 2026-12-25
disetujui: 2026-12-25
catatan: disetujui oleh delegasi pengguna ("untuk game design aku serahkan padamu ... aku setuju")
---

# Bisik — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun Bisik sesuai design doc: game kata mata-mata 4–10 pemain yang berjalan di Cloudflare Worker + satu Durable Object per room, dengan klien React PWA, teruji di tiga lapis, dan ter-deploy di paket gratis Cloudflare.

**Architecture:** Satu repo; klien Vite di `src/` hanya merender snapshot pribadi (`RoomView`) dari server. `shared/protocol.ts` memuat tipe dan konstanta; `worker/` memuat Worker, Durable Object `Room` (satu per kode room), dan modul aturan murni `worker/game/` (`engine`, `view`, `kata`, `rng`). Durable Object menyimpan satu JSON state di storage, memegang WebSocket Hibernation, dan memakai alarm untuk semua tenggat.

**Tech Stack:** React 19.3, TypeScript 5.9, Vite 8.4, Tailwind CSS 4.3, Zustand 5, vite-plugin-pwa 2, Vitest 4.1 + `@cloudflare/vitest-pool-workers` 0.23, Wrangler 4.177, Playwright 1.66, Fontsource variable, lucide-react.

**Spec:** `stages/01_design/output/2026-12-25-bisik-design.md` — semua path di rencana ini relatif terhadap root workspace `bisik/`. Istilah domain: `GLOSSARY.md`. Batas stack dan biaya: `_shared/stack.md`.

## Global Constraints

- Kode, nama berkas, tipe, nama fungsi, dan nilai `KodeGalat`: bahasa Inggris. Teks UI, `pesan` galat, dan dokumen: bahasa Indonesia.
- Versi dependency yang dipasang (caret seperti proyek `pemula/`): `react` ^19.3.1, `react-dom` ^19.3.1, `zustand` ^5.1.1, `lucide-react` ^1.96.0, `@fontsource-variable/fraunces` ^6.0.0, `@fontsource-variable/instrument-sans` ^6.0.0, `@fontsource-variable/jetbrains-mono` ^6.0.0; dev: `vite` ^8.4.6, `@vitejs/plugin-react` ^6.4.0, `tailwindcss` ^4.3.5, `@tailwindcss/vite` ^4.3.5, `typescript` ~5.9.3, `vite-plugin-pwa` ^2.0.0, `vitest` ^4.1.0 (**bukan** 5.x; `@cloudflare/vitest-pool-workers@0.23.0` peer-nya `vitest ^4.1.0`), `@cloudflare/vitest-pool-workers` ^0.23.0, `wrangler` ^4.177.0, `@cloudflare/workers-types` ^5.20261223.1, `@playwright/test` ^1.66.1, `concurrently` ^10.1.0, `sharp` ^0.35.6 (hanya skrip ikon).
- Script `package.json` (nilai final, dibuat di Tugas 1): `dev` = `concurrently -k -n worker,web "wrangler dev --port 8787 --ip 127.0.0.1" "vite"`; `build` = `vite build && node scripts/periksa-rahasia.mjs` (Tugas 1: cukup `vite build`, disambungkan di Tugas 2); `preview` = `npm run build && wrangler dev --port 8787 --ip 127.0.0.1`; `deploy` = `npm run build && wrangler deploy`; `typecheck` = `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.worker.json --noEmit`; `test` = `vitest run --config vitest.config.ts`; `test:workers` = `vite build && vitest run --config vitest.workers.config.ts`; `test:e2e` = `playwright test`; `ikon` = `node scripts/buat-ikon.mjs`.
- `tsconfig.json` (aplikasi): `include: ["src", "shared"]`, `lib: ["ES2022", "DOM", "DOM.Iterable"]`, `jsx: "react-jsx"`, `module: "ESNext"`, `moduleResolution: "bundler"`, `strict: true`, `noEmit: true`, `skipLibCheck: true`, `verbatimModuleSyntax: true`, `types: ["vite/client", "vite-plugin-pwa/client"]`. `tsconfig.worker.json`: `include: ["worker", "shared"]`, `lib: ["ES2022"]`, `types: ["@cloudflare/workers-types"]`, `resolveJsonModule: true`, sisanya sama tanpa `jsx`.
- Batas impor: `src/` hanya boleh mengimpor `shared/protocol.ts`; `shared/` hanya tipe dan konstanta protokol (tanpa rahasia, tanpa impor `worker/`); `worker/` boleh mengimpor `shared/`. Bank kata hanya hidup di `worker/game/kata.json` dan `worker/game/kata.ts`; tidak pernah diimpor `src/`.
- Engine murni: setiap fungsi publik `worker/game/engine.ts` mengawali dengan `structuredClone(state)`; sukses mengembalikan `{ ok: true, state }`, gagal mengembalikan `{ ok: false, kode }` tanpa menyentuh input. Galat bukan exception.
- Urutan pemanggilan `acak` (fungsi `() => number` di `[0, 1)`): di `mulai` dan `mainLagi` — (1) pilih pasangan kata, (2) pilih mata-mata, (3) kocok urutan giliran; di `lanjut` — hanya (3). Indeks dipilih dengan `Math.min(panjang - 1, Math.floor(acak() * panjang))`; kocok = Fisher–Yates dari indeks terakhir turun ke 1.
- Angka dari design doc, satu sumber di `shared/protocol.ts`: `SKOR_WARGA = 2`, `SKOR_MATA_MATA = 5`, `MIN_PEMAIN = 4`, `MAKS_KURSI = 10`, `BATAS_GILIRAN_MS = 45_000`, `BATAS_VOTING_MS = 60_000`, `BATAS_TANPA_PESAN_MS = 30_000`, `BATAS_TENGGANG_HOST_MS = 30_000`, `BATAS_HAPUS_TERPUTUS_MS = 60_000`, `BATAS_SEPI_ROOM_MS = 86_400_000`, `JARAK_PING_MS = 10_000`, `MAKS_PESAN_BYTE = 2048`, `KODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"`, `KODE_PANJANG = 4`, `KODE_POLA = /^[A-HJ-NP-Z]{4}$/`, `NAMA_MIN = 2`, `NAMA_MAKS = 16`, `PETUNJUK_MAKS = 20`, `PETUNJUK_POLA = /^[A-Za-z0-9-]+$/`, `KODE_TUTUP = { digantikan: 4000, sesiTidakDikenal: 4001, keluar: 4002 }`.
- State Durable Object: satu nilai JSON di `storage.get("state")` dengan kunci `"state"`; tidak ada database lain. Lampiran tiap WebSocket: `{ playerId: string | null; lastSeen: number }`.
- Test memakai impor eksplisit (`import { describe, it, expect } from "vitest"`), tanpa globals.
- Biaya: tanpa layanan berbayar, tanpa kartu kredit, tanpa rahasia di repo. Jangan jalankan `wrangler deploy` tanpa persetujuan pengguna.
- Setiap teks yang ditulis (README, dokumen, pesan UI, pesan galat, pesan commit) ditulis ulang dengan skill `humanizer` sebelum disimpan; nilai dan istilah teknis tidak berubah.
- Teks UI kunci yang dipakai tes E2E (jangan diubah tanpa memperbarui tes): `Buat room`, `Gabung`, `Nama`, `Kode room`, `Salin kode`, `Salin link`, `Mulai permainan`, `Menunggu host memulai…`, `Keluar room`, `Babak {n} · Petunjuk` / `Babak {n} · Voting` / `Babak {n} · Hasil`, `Kirim petunjuk`, `Menunggu {nama}…`, `Kirim suara`, `Lanjut`, `Pilih satu pemain atau Lanjut, lalu kirim suaramu.`, `Lanjut — tidak ada yang tereliminasi.`, `Babak berikutnya`, `Main lagi`, `Warga menang`, `Mata-mata menang`, `Menyambung ulang…`, `Kamu sedang offline — sambungkan lagi untuk lanjut main`, `Room tidak ditemukan.`. Atribut tes: `data-testid="kode-room"`, `data-testid="kartu-kata"`, `data-testid="kata"` (hanya ada di DOM saat kartu ditahan atau setelah permainan selesai), `data-testid="pemain"` (satu per pemain di daftar pemain), `data-testid="galat"` (baris galat), `data-testid="pilihan-lanjut"` (kartu Lanjut di voting), `data-testid="hasil-lanjut"` (spanduk hasil Lanjut).

## Review Focus

Lima kelas input yang tersirat di spec tetapi tidak punya tugas eksplisit. Tesnya ditambahkan di tugas pemilik.

1. **Nama tidak rapi (Unicode & spasi).** Emoji, spasi tak terputus, kapitalisasi campur, spasi di ujung dan ganda, karakter kontrol. Pemilik: Tugas 2 — `normalisasiNama` dan keunikan nama tanpa peduli besar-kecil huruf; Tugas 3 — `" kopi "` dan `"KOPI"` sebagai petunjuk untuk kata sendiri.
2. **Pesan WebSocket rusak.** JSON tidak valid, `t` tak dikenal, field salah tipe, array/`null`, pesan > 2 KB. Balas `INVALID_MESSAGE` ke pengirim; pemain lain tidak terputus, state tidak berubah. Pemilik: Tugas 6.
3. **Aksi ganda di batas waktu.** `mulai`/`lanjut`/`mainLagi` dikirim dua kali cepat, suara diubah setelah voting ditutup, aksi datang setelah tenggat lewat. Yang kedua wajib ditolak tanpa menggandakan babak atau skor; tenggat selalu diterapkan sebelum aksi. Pemilik: Tugas 3, 4, 7.
4. **Jam perangkat klien salah.** Hitung mundur tidak boleh memakai `Date.now()` perangkat. Pakai `batasWaktu - sekarang - berlaluMs`, dengan `sekarang` dari snapshot dan `berlaluMs` dari `performance.now()`. Nilai negatif tampil `0:00` dan klien tidak pernah memajukan fase sendiri. Pemilik: Tugas 8 (`hitungSisaMs`, `formatSisa`) dan Tugas 9 (komponen hitung mundur).
5. **Petunjuk aneh.** Huruf beraksen, emoji, 20 karakter pas, 21 karakter, tanda hubung di ujung, kapitalisasi. Validasi menolak atau menerima persis sesuai `PETUNJUK_POLA` dan panjang, tanpa exception. Pemilik: Tugas 3.

## File Map

| Path | Tugas | Isi |
|---|---|---|
| `shared/protocol.ts` (+ test) | 1 | tipe pesan, view, galat, konstanta |
| `worker/env.ts`, `worker/index.ts`, `wrangler.jsonc` | 1, 6 | Worker, rute `/api/*`, aset statis |
| `worker/game/kata.json`, `kata.ts`, `rng.ts` | 2 | bank kata, keacakan |
| `worker/game/engine.ts` + 4 file tes | 2–4 | aturan murni |
| `scripts/periksa-rahasia.mjs` | 2 | pindai `dist/` terhadap bank kata |
| `worker/game/view.ts` (+ test) | 5 | `roomView` |
| `worker/room.ts`, `worker/test-client.ts`, `worker/*.int.test.ts` | 6–7 | Durable Object, tes integrasi |
| `src/lib/{sesi,format,rute,koneksi}.ts` | 8 | sesi, hitung mundur, rute, socket |
| `src/store/useRoom.ts`, `src/ui/Beranda.tsx`, `Lobby.tsx`, `src/App.tsx` | 8 | state klien, beranda, lobby |
| `src/ui/{Permainan,KartuKata,PitaFase,FasePetunjuk,FaseVoting,FaseHasil,DaftarPemain,StatusKoneksi}.tsx` | 9 | layar permainan |
| `playwright.config.ts`, `e2e/{lobby,permainan,offline}.spec.ts`, `e2e/helpers.ts` | 8–10 | E2E |
| `vite.config.ts`, `public/ikon*.svg`, `public/*.png`, `scripts/buat-ikon.mjs` | 1, 10 | PWA & ikon |

## Tugas 0: Kontrak tahap ICM untuk eksekusi

- [ ] Salin `_templates/stage-CONTEXT.md` menjadi `stages/03_build/CONTEXT.md` (job: "membangun aplikasi dari rencana yang disetujui") dan `stages/04_release/CONTEXT.md` (job: "mendeploy ke Cloudflare dan memperbarui README"). Input kerja `03_build`: `../02_plan/output/plan.md`; `04_release`: `../03_build/output/laporan.md`. Output: `laporan.md` di `output/` masing-masing. Check `03_build`: semua perintah verifikasi di Tugas 11 lulus dan `laporan.md` ditulis. Check `04_release`: URL produksi menjawab, E2E terhadap produksi lulus, `README.md` diperbarui.
- [ ] Perbarui tabel pipeline di `CONTEXT.md` dan `AGENTS.md` (tahap baru tidak lagi "menyusul"), lalu jalankan `python -I _tools/links.py` dan pastikan 0 broken.
- [ ] Commit: `docs: add build and release stage contracts`.

## Tugas 1: Scaffold proyek dan protokol bersama

**Files:**
- Create: `package.json`, `tsconfig.json`, `tsconfig.worker.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `shared/protocol.ts`, `shared/protocol.test.ts`, `worker/env.ts`, `worker/index.ts`, `wrangler.jsonc`
- Modify: `.gitignore` (tambah `test-results/`, `playwright-report/`)

**Interfaces (Produces):** seluruh isi `shared/protocol.ts` di bawah; Worker minimal yang melayani aset dan membalas 404 JSON untuk `/api/*`; `Env` dengan `ASSETS: Fetcher`.

- [ ] Buat `package.json` dengan dependency dan script dari Global Constraints (untuk Tugas 1, `build` masih `vite build`), lalu jalankan `npm install`.
- [ ] Tulis `shared/protocol.test.ts` yang gagal dulu: `KODE_ALPHABET` panjangnya 24, tanpa `I` dan `O`, semua hurufnya cocok dengan `KODE_POLA`; `KODE_POLA` menolak `"ABCI"`, `"ABCO"`, `"abcd"`, `"ABC"`, `"ABCDE"`; setiap kunci `KodeGalat` ada di `PESAN_GALAT` dan pesannya tidak kosong; nilai `KODE_TUTUP` = 4000, 4001, 4002. Jalankan `npm test` dan pastikan gagal karena modul belum ada.
- [ ] Tulis `shared/protocol.ts` persis seperti ini:

```ts
export const KODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const KODE_PANJANG = 4;
export const KODE_POLA = /^[A-HJ-NP-Z]{4}$/;
export const NAMA_MIN = 2;
export const NAMA_MAKS = 16;
export const PETUNJUK_MAKS = 20;
export const PETUNJUK_POLA = /^[A-Za-z0-9-]+$/;
export const MIN_PEMAIN = 4;
export const MAKS_KURSI = 10;
export const SKOR_WARGA = 2;
export const SKOR_MATA_MATA = 5;
export const BATAS_GILIRAN_MS = 45_000;
export const BATAS_VOTING_MS = 60_000;
export const BATAS_TANPA_PESAN_MS = 30_000;
export const BATAS_TENGGANG_HOST_MS = 30_000;
export const BATAS_HAPUS_TERPUTUS_MS = 60_000;
export const BATAS_SEPI_ROOM_MS = 86_400_000;
export const JARAK_PING_MS = 10_000;
export const MAKS_PESAN_BYTE = 2048;
export const KODE_TUTUP = { digantikan: 4000, sesiTidakDikenal: 4001, keluar: 4002 } as const;

export type Fase = "lobby" | "petunjuk" | "voting" | "hasil";
export type Peran = "warga" | "mata-mata";
export type Pemenang = "warga" | "mata-mata";

export type KodeGalat =
  | "ROOM_NOT_FOUND"
  | "ROOM_FULL"
  | "NAME_TAKEN"
  | "INVALID_NAME"
  | "GAME_IN_PROGRESS"
  | "NOT_HOST"
  | "NOT_YOUR_TURN"
  | "INVALID_CLUE"
  | "INVALID_VOTE"
  | "UNKNOWN_SESSION"
  | "NOT_ALLOWED_NOW"
  | "NOT_ENOUGH_PLAYERS"
  | "INVALID_MESSAGE";

export const PESAN_GALAT: Record<KodeGalat, string> = {
  ROOM_NOT_FOUND: "Room tidak ditemukan.",
  ROOM_FULL: "Room sudah penuh (10 pemain).",
  NAME_TAKEN: "Nama itu sudah dipakai di room ini.",
  INVALID_NAME: "Nama harus 2–16 karakter.",
  GAME_IN_PROGRESS: "Permainan sedang berjalan. Tunggu sampai selesai untuk gabung.",
  NOT_HOST: "Hanya host yang bisa melakukan itu.",
  NOT_YOUR_TURN: "Belum giliranmu.",
  INVALID_CLUE:
    "Petunjuk harus satu kata 1–20 karakter: huruf, angka, atau tanda hubung; tidak boleh sama dengan kata di kartumu.",
  INVALID_VOTE: "Pilihan suara tidak sah.",
  UNKNOWN_SESSION: "Sesi tidak dikenali. Silakan gabung lagi.",
  NOT_ALLOWED_NOW: "Aksi itu tidak bisa dilakukan sekarang.",
  NOT_ENOUGH_PLAYERS: "Butuh minimal 4 pemain terhubung.",
  INVALID_MESSAGE: "Pesan tidak dikenali.",
};

export type ClientMessage =
  | { t: "join"; nama: string }
  | { t: "resume"; playerId: string; token: string }
  | { t: "mulai" }
  | { t: "petunjuk"; teks: string }
  | { t: "suara"; targetId: string }
  | { t: "lanjut" }
  | { t: "mainLagi" }
  | { t: "keluar" }
  | { t: "ping" };

export interface PlayerView {
  id: string;
  nama: string;
  skor: number;
  terhubung: boolean;
  peserta: boolean;
  tereliminasi: boolean;
  host: boolean;
}

export interface PetunjukView {
  playerId: string;
  teks: string | null;
}

export interface SuaraView {
  pemilihId: string;
  targetId: string | null;
}

export interface HasilView {
  papan: SuaraView[];
  tereliminasiId: string | null;
  seri: boolean;
  peranTerbuka: { playerId: string; peran: Peran } | null;
  pemenang: Pemenang | null;
  final: boolean;
  mataMataId: string | null;
  kataWarga: string | null;
  kataMataMata: string | null;
}

export interface PermainanView {
  babak: number;
  kata: string | null;
  urutanGiliran: string[];
  giliranSekarang: string | null;
  petunjuk: PetunjukView[];
  sudahBersuara: string[];
  suaraSaya: string | null;
  hasil: HasilView | null;
}

export interface RoomView {
  kode: string;
  playerId: string;
  fase: Fase;
  sekarang: number;
  hostId: string | null;
  batasWaktu: number | null;
  pemain: PlayerView[];
  permainan: PermainanView | null;
}

export type ServerMessage =
  | { t: "sesi"; playerId: string; token: string }
  | { t: "snapshot"; view: RoomView }
  | { t: "galat"; kode: KodeGalat; pesan: string };
```

- [ ] Tulis `vite.config.ts`:

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: { "/api": { target: "http://127.0.0.1:8787", ws: true } } },
});
```

- [ ] Tulis `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["worker/game/**/*.test.ts", "shared/**/*.test.ts", "src/**/*.test.ts"],
    environment: "node",
  },
});
```

- [ ] Tulis `wrangler.jsonc` (binding Durable Object ditambah di Tugas 6):

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "game-bisik",
  "main": "worker/index.ts",
  "compatibility_date": "2026-12-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  }
}
```

- [ ] Tulis `index.html` (`lang="id"`, `viewport-fit=cover`, `meta name="theme-color" content="#0B1714"`, judul `Bisik`), `src/index.css` (token `@theme` dari "Identitas visual & interaksi" di design doc), `src/main.tsx` (impor font Fontsource variable: Fraunces, Instrument Sans, JetBrains Mono; render `<App />`), `src/App.tsx` placeholder ("Bisik"), `worker/env.ts` (`export interface Env { ASSETS: Fetcher; }`), dan `worker/index.ts`:

```ts
import type { Env } from "./env";

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return Response.json({ pesan: "Tidak ditemukan." }, { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
```

- [ ] Jalankan `npm test` (lulus), `npm run typecheck` (lulus), `npm run build` (lulus, `dist/` terbentuk).
- [ ] Commit: `chore: scaffold bisik app and shared protocol`.

## Tugas 2: Bank kata, keacakan, dan aturan pemain di room

**Files:**
- Create: `worker/game/kata.json`, `worker/game/kata.ts`, `worker/game/rng.ts`, `worker/game/engine.ts`, `worker/game/kata.test.ts`, `worker/game/engine.pemain.test.ts`, `scripts/periksa-rahasia.mjs`
- Modify: `package.json` (script `build` menjadi `vite build && node scripts/periksa-rahasia.mjs`)

**Interfaces (Produces):**

```ts
// worker/game/kata.ts
export const BANK_KATA: ReadonlyArray<readonly [string, string]>; // [kata warga, kata mata-mata]

// worker/game/rng.ts
export type Acak = () => number; // [0, 1)
export const acakSistem: Acak;   // crypto.getRandomValues

// worker/game/engine.ts
export interface Pemain {
  id: string; nama: string; tokenHash: string; skor: number;
  terhubung: boolean; bergabungPada: number;
  terputusPada: number | null; hapusPada: number | null;
}
export interface HasilBabak {
  papan: SuaraView[]; tereliminasiId: string | null; seri: boolean;
  peranTerbuka: { playerId: string; peran: Peran } | null; pemenang: Pemenang | null;
}
export interface Permainan {
  babak: number; peserta: string[]; tereliminasi: string[];
  mataMataId: string; kataWarga: string; kataMataMata: string;
  urutanGiliran: string[]; indeksGiliran: number;
  petunjuk: PetunjukView[]; suara: Record<string, string>; hasil: HasilBabak | null;
}
export interface State {
  kode: string; fase: Fase; hostId: string | null; pemain: Pemain[];
  permainan: Permainan | null; pasanganTerpakai: number[];
  batasWaktu: number | null; hostPindahPada: number | null; sepiSejak: number | null;
}
export type Hasil = { ok: true; state: State } | { ok: false; kode: KodeGalat };

export function buatRoom(kode: string): State;
export function normalisasiNama(masukan: unknown): string | null;
export function gabung(state: State, nama: unknown, sekarang: number, identitas: { id: string; tokenHash: string }):
  { ok: true; state: State; playerId: string } | { ok: false; kode: KodeGalat };
export function hubungkan(state: State, playerId: string): Hasil;
export function putuskan(state: State, playerId: string, sekarang: number): Hasil;
export function keluar(state: State, playerId: string): Hasil;
export function terapkanTenggat(state: State, sekarang: number): State;
```

**Aturan yang dikunci:**

- `kata.json`: minimal 60 pasang `[warga, mata-mata]`, dua kata Indonesia sehari-hari dari kategori sama, mirip tapi bukan sinonim, 4–12 huruf a–z, tidak menyinggung. Semua kata unik lintas bank, tidak ada pasangan ganda (termasuk terbalik). Hindari kata yang muncul di teks UI atau string runtime React (mis. `kata`, `data`, `mode`, `hasil`, `suara`, `papan`, `babak`, `pemain`); skrip pemeriksa akan menandai tabrakan.
- `normalisasiNama`: harus string; tolak karakter kontrol `/[\u0000-\u001F\u007F]/`; rapikan setiap rentang spasi Unicode (`/\p{White_Space}+/gu`) menjadi satu spasi ASCII dan trim; hitung panjang dengan code point; terima 2–16, selain itu `null`. Nama panggilan boleh Unicode/emoji.
- Keunikan nama: bandingkan `normalize("NFC").toLowerCase()`; nama tampilan tidak diubah selain dirapikan.
- `gabung` memeriksa berurutan: `INVALID_NAME`, `GAME_IN_PROGRESS` (fase bukan `lobby` dan bukan `hasil` final), `ROOM_FULL` (jumlah kursi ≥ `MAKS_KURSI`, termasuk yang terputus), `NAME_TAKEN`. Pemain baru: `skor: 0`, `terhubung: true`, `bergabungPada: sekarang`. Bila `hostId === null`, pemain baru jadi host.
- `hubungkan`: tidak dikenal → `UNKNOWN_SESSION`; set `terhubung=true`, `terputusPada=null`, `hapusPada=null`; bila dia host → `hostPindahPada=null`; bila `hostId === null` → dia jadi host.
- `putuskan`: tidak dikenal → `UNKNOWN_SESSION`; set `terhubung=false`, `terputusPada=sekarang`; `hapusPada = sekarang + BATAS_HAPUS_TERPUTUS_MS` bila fase `lobby`, atau bila fase `hasil` final dan dia bukan peserta permainan itu; selain itu `null`. Bila dia host → `hostPindahPada = sekarang + BATAS_TENGGANG_HOST_MS`.
- `keluar`: hanya boleh di fase `lobby` atau `hasil` final (`pemenang !== null`), selain itu `NOT_ALLOWED_NOW`; bot atau id tak dikenal → `UNKNOWN_SESSION`; di lobby hapus kursi; di hasil final peserta diarsipkan (`terhubung=false`, `hapusPada=null`, nama dan skor tetap) sedangkan penonton dihapus; bila dia host → host jadi pemain terhubung bukan AI dengan `bergabungPada` terkecil, atau `null` bila tidak ada, dan `hostPindahPada = null`.
- `terapkanTenggat(state, sekarang)`: (a) bila `hostPindahPada !== null && hostPindahPada <= sekarang`: bila host ada dan terhubung, cukup kosongkan timer; selain itu host jadi pemain terhubung dengan `bergabungPada` terkecil (atau `null`), timer `null`. (b) untuk tiap pemain dengan `hapusPada !== null && hapusPada <= sekarang`: hapus kursinya; bila yang dihapus host, pindahkan host seperti di atas. Tenggat giliran/voting ditambahkan di Tugas 3.

- [ ] Tulis `worker/game/kata.test.ts` dan `worker/game/engine.pemain.test.ts` lebih dulu (daftar kasus di bawah), jalankan `npm test`, pastikan gagal.
- [ ] Implementasikan `kata.json`, `kata.ts`, `rng.ts`, `engine.ts` (bagian pemain), lalu `npm test` lulus.
- [ ] Tulis `scripts/periksa-rahasia.mjs`: baca semua kata dari `worker/game/kata.json`, telusuri semua berkas di `dist/` (default; boleh argumen direktori), untuk tiap kata cari `\b<kata>\b` tanpa peduli besar-kecil huruf; cetak setiap tabrakan dan keluar dengan kode 1 bila ada, 0 bila bersih. Sambungkan ke script `build`.
- [ ] Verifikasi pemeriksa: `npm run build` (lulus); lalu `node -e "require('fs').writeFileSync('dist/bocor.txt','kucing')"` (ganti `kucing` dengan kata pertama bank), `node scripts/periksa-rahasia.mjs` harus keluar 1; hapus `dist/bocor.txt`, jalankan lagi harus keluar 0.
- [ ] Commit: `feat: add word bank and room membership rules`.

**Tes Tugas 2 (wajib, tabel/berparameter boleh):**

`kata.test.ts`: bank ≥ 60 pasang; tiap kata cocok `/^[a-z]{4,12}$/`; dua kata dalam pasangan berbeda; semua kata unik; tidak ada pasangan ganda atau terbalik.

`engine.pemain.test.ts` (identitas palsu `{ id: "p1", tokenHash: "h1" }`, dst.):
1. `buatRoom("ABCD")` → fase `lobby`, `hostId null`, `pemain []`, `permainan null`, `batasWaktu null`, `pasanganTerpakai []`.
2. `normalisasiNama`: `"  Ani   Budi "` → `"Ani Budi"`; `"Ani\u00A0Budi"` → `"Ani Budi"`; `"A"` → `null`; 17 karakter → `null`; `"Ani\u0007"` → `null`; `"Ani\nBudi"` → `null`; `"😀😀"` → tetap valid (2 code point); `123` → `null`.
3. `gabung`: pemain pertama jadi host; kedua bukan host; `"ani"` setelah `"Ani"` → `NAME_TAKEN` dan state tidak berubah; kursi ke-11 (termasuk yang terputus) → `ROOM_FULL`; saat fase `petunjuk`/`voting`/`hasil` non-final → `GAME_IN_PROGRESS`; saat `hasil` final → boleh (nanti jadi penonton); nama invalid → `INVALID_NAME` walau room penuh.
4. `keluar`: pemain biasa keluar tidak mengubah host; host keluar di lobby → host ke pemain terhubung dengan `bergabungPada` terkecil; `keluar` di fase `petunjuk`/`voting`/`hasil` non-final → `NOT_ALLOWED_NOW`; di hasil final peserta diarsipkan (`terhubung=false`, `hapusPada=null`, nama/skor tetap) dan penonton dihapus; host keluar di final pindah langsung; `mainLagi` setelah peserta keluar ditolak bila terhubung < 4 dan membuang kursi arsip bila berhasil; bot dan id tak dikenal → `UNKNOWN_SESSION`.
5. `putuskan`: di lobby → `terputusPada = t`, `hapusPada = t + 60_000`; di fase `petunjuk` (peserta) → `hapusPada = null`; di `hasil` final: peserta → `hapusPada = null`, penonton → `t + 60_000`; host terputus → `hostPindahPada = t + 30_000`; non-host → timer host tidak berubah.
6. `hubungkan`: mengembalikan `terhubung`, membersihkan `terputusPada`/`hapusPada`; host yang kembali sebelum tenggang membersihkan `hostPindahPada`; saat `hostId === null` yang tersambung jadi host; id tak dikenal → `UNKNOWN_SESSION`.
7. `terapkanTenggat`: host putus di `t`, `terapkanTenggat(state, t + 29_999)` belum pindah; `t + 30_000` → host ke pemain terhubung tertua; bila tak ada yang terhubung → `hostId null`; pemain lobby yang putus dihapus tepat di `t + 60_000` (belum di `t + 59_999`); penonton hasil final terhapus di `t + 60_000`; input tidak dimutasi (cek `structuredClone` pembanding) dan state yang tidak berubah tetap `toEqual`.

## Tugas 3: Aturan inti permainan (mulai, petunjuk, voting, hasil, skor)

**Files:**
- Modify: `worker/game/engine.ts`
- Create: `worker/game/engine.inti.test.ts`

**Interfaces (Produces):** tambahan ekspor di `worker/game/engine.ts`:

```ts
export function pemainAktif(p: Permainan): string[];            // peserta dikurangi tereliminasi, urutan peserta
export function kataPemain(p: Permainan, playerId: string): string | null; // null bila bukan peserta
export function mulai(state: State, playerId: string, sekarang: number, acak: Acak): Hasil;
export function kirimPetunjuk(state: State, playerId: string, teks: unknown, sekarang: number): Hasil;
export function kirimSuara(state: State, playerId: string, targetId: unknown, sekarang: number): Hasil;
```

**Aturan yang dikunci:**

- `mulai`: `playerId !== hostId` → `NOT_HOST`; fase ≠ `lobby` → `NOT_ALLOWED_NOW`; pemain terhubung < 4 → `NOT_ENOUGH_PLAYERS`; salin state, buang kursi yang terputus, `peserta` = id pemain tersisa (urutan kursi). Lalu pilih permainan baru dengan urutan `acak` (pasangan, mata-mata, kocok): `pasanganTerpakai` dipakai untuk memilih indeks dari `BANK_KATA` yang belum terpakai; bila semua sudah terpakai, kosongkan `pasanganTerpakai` dulu lalu pilih dari seluruh bank; catat indeks terpilih. `kataWarga = BANK[idx][0]`, `kataMataMata = BANK[idx][1]`. Permainan baru: `babak 1`, `tereliminasi []`, `urutanGiliran` = kocok Fisher–Yates dari `peserta`, `indeksGiliran 0`, `petunjuk []`, `suara {}`, `hasil null`. State: `fase "petunjuk"`, `batasWaktu = sekarang + BATAS_GILIRAN_MS`, `hostPindahPada null`.
- `kirimPetunjuk`: fase ≠ `petunjuk` → `NOT_ALLOWED_NOW`; `playerId !== urutanGiliran[indeksGiliran]` → `NOT_YOUR_TURN`; `teks` harus string; `teks.trim()` panjang code point 1–20 dan cocok `PETUNJUK_POLA`, dan tidak sama (case-insensitive) dengan `kataPemain(permainan, playerId)`; gagal → `INVALID_CLUE`. Simpan `{ playerId, teks: teks.trim() }`, `indeksGiliran++`. Bila giliran habis → `fase "voting"`, `suara {}`, `batasWaktu = sekarang + BATAS_VOTING_MS`; selain itu `batasWaktu = sekarang + BATAS_GILIRAN_MS`.
- `kirimSuara`: fase ≠ `voting` → `NOT_ALLOWED_NOW`; pengirim bukan pemain aktif → `NOT_ALLOWED_NOW`; `targetId` bukan string, bukan pemain aktif, tidak sama dengan `PILIHAN_LANJUT`, atau sama dengan pengirim → `INVALID_VOTE`. Set `suara[playerId] = targetId` (boleh mengubah suara). Bila semua pemain aktif sudah punya suara → selesaikan voting saat itu juga.
- `selesaikanVoting` (internal, memutasi salinan): `papan` = pemain aktif berurutan dengan `{ pemilihId, targetId: suara[id] ?? null }`. Hitung suara untuk tiap target non-null, termasuk `PILIHAN_LANJUT`. Bila tidak ada suara atau suara terbanyak diraih ≥ 2 target → `seri true`, `lanjut false`, `tereliminasiId null`, `peranTerbuka null`. Selain itu bila target terbanyak `PILIHAN_LANJUT` → `lanjut true`, `seri false`, `tereliminasiId null`, `peranTerbuka null`. Selain itu `lanjut false`, `tereliminasiId` = peraih terbanyak, tambahkan ke `tereliminasi`, `peranTerbuka = { playerId, peran }` (`"mata-mata"` bila dia `mataMataId`, selain itu `"warga"`). `pemenang`: `"warga"` bila `tereliminasiId === mataMataId`; selain itu `"mata-mata"` bila `pemainAktif(permainan).length <= 2`; selain itu `null`. Skor diberikan di sini sekali saja: bila `"warga"`, setiap peserta yang bukan `mataMataId` dapat `SKOR_WARGA`; bila `"mata-mata"`, `mataMataId` dapat `SKOR_MATA_MATA`. State: `fase "hasil"`, `batasWaktu null`, `permainan.hasil` terisi.
- `terapkanTenggat` (lanjutan): bila `batasWaktu !== null && batasWaktu <= sekarang`: di fase `petunjuk` → catat giliran sekarang `{ playerId: urutanGiliran[indeksGiliran], teks: null }`, majukan giliran, set tenggat berikutnya (`sekarang + 45_000`, atau masuk `voting` dengan `sekarang + 60_000` bila giliran habis); di fase `voting` → `selesaikanVoting`. Hanya satu tenggat permainan yang aktif pada satu waktu.

- [ ] Tulis `engine.inti.test.ts` lebih dulu (kasus di bawah) dengan helper `buatState(skorAwal?)` yang membuat room 4 pemain terhubung (p1 host, p2–p4) dan RNG terkontrol; jalankan `npm test`, pastikan gagal.
- [ ] Implementasikan di `engine.ts`, `npm test` lulus, `npm run typecheck` lulus.
- [ ] Commit: `feat: add core game rules to engine`.

**Tes Tugas 3 (wajib):**

1. `mulai`: bukan host → `NOT_HOST`; 3 pemain terhubung → `NOT_ENOUGH_PLAYERS`; pemain terputus dibuang dari kursi saat mulai; dengan `acak = () => 0` → `mataMataId === peserta[0]`, pasangan = `BANK_KATA[0]`, `pasanganTerpakai = [0]`; memanggil `mulai` lagi → `NOT_ALLOWED_NOW` dan state sama (Review Focus 3); 10 pemain → `peserta` 10.
2. `kataPemain`: mata-mata dapat `kataMataMata`, warga dapat `kataWarga`, non-peserta `null`.
3. `kirimPetunjuk`: bukan giliran → `NOT_YOUR_TURN`; fase salah → `NOT_ALLOWED_NOW`; petunjuk invalid → `INVALID_CLUE` untuk `"dua kata"`, `""`, `"   "`, 21 huruf, `"kata!"`, `"kafé"`, `"😀"`; valid untuk `"kopi"`, `"kopi-2"`, 20 karakter pas, `" kopi "` (disimpan `"kopi"`), `"KOPI"` untuk kata sendiri → `INVALID_CLUE`; sukses memajukan giliran dan menyetel ulang tenggat 45 dtk; petunjuk terakhir → fase `voting`, tenggat 60 dtk.
4. `kirimSuara`: fase salah / bukan pemain aktif → `NOT_ALLOWED_NOW`; diri sendiri, pemain tereliminasi, id asing, non-string → `INVALID_VOTE`; `PILIHAN_LANJUT` diterima dari pemain aktif; ubah suara sebelum semua masuk boleh, termasuk dari pemain ke `lanjut` dan sebaliknya; suara terakhir langsung menutup voting dan mengisi hasil; tenggat voting lewat → `terapkanTenggat` menutup dengan pemilih yang belum memilih tercatat `targetId: null`.
5. Voting: mayoritas 3–1 → tereliminasi, peran terbuka; seri 2–2, 1–1–1–1, dan tanpa suara → `seri`, tanpa eliminasi, `pemenang null`, skor tetap; suara 4–0 → eliminasi; `lanjut` terbanyak sendirian → `lanjut true`, tanpa eliminasi; `lanjut` seri di puncak dengan pemain → `seri true`, tanpa eliminasi; pemain mengalahkan `lanjut` → eliminasi biasa.
6. Pemenang & skor: mata-mata tereliminasi → `"warga"`, tiap warga (termasuk yang tereliminasi) +2, mata-mata +0; mata-mata hidup saat pemain aktif tinggal 2 → `"mata-mata"`, mata-mata +5, warga +0; skor diakumulasi di atas skor lama.
7. Tenggat giliran: `terapkanTenggat(state, batasWaktu)` mencatat `teks: null` untuk pemain giliran sekarang dan memajukan giliran; giliran terakhir yang lewat → `voting`; tenggat voting pada waktu yang sama dengan suara masuk → aksi diproses setelah tenggat (Review Focus 3).
8. Imutabilitas: setiap kasus gagal membandingkan state hasil dengan salinan awal (`toEqual`) dan input tidak berubah.

## Tugas 4: Babak berikutnya dan main lagi

**Files:**
- Modify: `worker/game/engine.ts`
- Create: `worker/game/engine.babak.test.ts`

**Interfaces (Produces):**

```ts
export function lanjut(state: State, playerId: string, sekarang: number, acak: Acak): Hasil;
export function mainLagi(state: State, playerId: string, sekarang: number, acak: Acak): Hasil;
```

**Aturan yang dikunci:**

- `lanjut`: bukan host → `NOT_HOST`; fase ≠ `hasil`, `hasil` belum ada, atau `hasil.pemenang !== null` → `NOT_ALLOWED_NOW`. Pemain aktif = peserta yang belum tereliminasi. `babak++`; `urutanGiliran` = kocok Fisher–Yates dari pemain aktif; `indeksGiliran 0`, `petunjuk []`, `suara {}`, `hasil null`; kata, `mataMataId`, `peserta`, `tereliminasi`, dan skor tetap. State: `fase "petunjuk"`, `batasWaktu = sekarang + 45_000`.
- `mainLagi`: bukan host → `NOT_HOST`; fase ≠ `hasil` atau `pemenang === null` → `NOT_ALLOWED_NOW`. Buang kursi yang terputus dari state (skor mereka hilang bersama kursi), `peserta` = pemain terhubung; < 4 → `NOT_ENOUGH_PLAYERS` (state asli tidak berubah). Pilih permainan baru dengan prosedur dan urutan `acak` yang sama seperti `mulai` (pasangan yang belum terpakai, mata-mata, kocok); skor terbawa; pemain tereliminasi dan penonton yang terhubung ikut sebagai peserta.

- [ ] Tulis `engine.babak.test.ts` lebih dulu, jalankan `npm test` (gagal), implementasikan, lalu `npm test` lulus.
- [ ] Commit: `feat: add next-round and rematch rules`.

**Tes Tugas 4 (wajib):**

1. `lanjut` pada hasil seri: babak naik, kata dan mata-mata sama, semua pemain aktif tetap, urutan giliran permutasi pemain aktif, `petunjuk []`, `suara {}`, `batasWaktu = sekarang + 45_000`.
2. `lanjut` pada hasil dengan eliminasi: pemain tereliminasi tidak ada di `urutanGiliran`; `tereliminasi` tetap; tidak ada skor baru.
3. `lanjut` ditolak: bukan host; di fase `petunjuk`; di hasil final (`NOT_ALLOWED_NOW`); dipanggil dua kali pada state hasil yang sama → panggilan kedua `NOT_ALLOWED_NOW` (Review Focus 3).
4. `mainLagi`: hanya host, hanya di hasil final; pemain terputus terbuang beserta skornya; < 4 terhubung → `NOT_ENOUGH_PLAYERS`; sukses dengan `acak = () => 0` → `mataMataId === peserta[0]`, pasangan berikutnya belum pernah dipakai di room itu, `pasanganTerpakai` bertambah; skor lama terbawa; mantan tereliminasi dan penonton ikut sebagai peserta; `babak 1`, `fase "petunjuk"`.
5. Bank habis: set `pasanganTerpakai` berisi semua indeks, `mainLagi` → `pasanganTerpakai` kembali berisi satu indeks (pilihan baru dari seluruh bank).
6. `mainLagi` dua kali pada state yang sama → panggilan kedua `NOT_ALLOWED_NOW` dan state sama (Review Focus 3).
7. `lanjut` pada hasil dengan `lanjut true`: babak naik, semua peserta aktif tetap, kata dan `mataMataId` sama, `rencanaSuaraBot {}`, `petunjuk []`, `suara {}`, `hasil null`, urutan giliran permutasi pemain aktif.

## Tugas 5: Snapshot pribadi `roomView`

**Files:**
- Create: `worker/game/view.ts`, `worker/game/view.test.ts`

**Interfaces (Produces):**

```ts
// worker/game/view.ts
export function roomView(state: State, playerId: string, sekarang: number): RoomView;
```

**Aturan yang dikunci:**

- `pemain`: urutan kursi; `PlayerView = { id, nama, skor, terhubung, peserta, tereliminasi, host: id === state.hostId }`. Di lobby semua `peserta` dan `tereliminasi` bernilai `false`.
- `permainan`: `null` bila `state.permainan === null`. Selain itu `PermainanView` dengan `kata: kataPemain(p, playerId)` — `null` untuk non-peserta seperti penonton; peserta yang sudah tereliminasi tetap peserta sehingga tetap mendapat katanya. `giliranSekarang` hanya terisi di fase `petunjuk` (`urutanGiliran[indeksGiliran] ?? null`), selain itu `null`. `petunjuk` = salinan `p.petunjuk`; `sudahBersuara` = pemain aktif yang ada di `p.suara` dengan urutan pemain aktif; `suaraSaya` = `p.suara[playerId] ?? null`; `hasil` = `null` bila `p.hasil === null`.
- `hasil`: `final = pemenang !== null`, dipakai UI untuk memilih tombol "Main lagi". `lanjut` dan `seri` disalin; `lanjut` true berarti `lanjut` menang sendiri di puncak. `mataMataId`, `kataWarga`, `kataMataMata` diisi hanya bila `final true`; selain itu `null`, termasuk ketika peran pemain yang tereliminasi sudah diungkap di babak yang belum selesai.
- `sekarang` diteruskan apa adanya; `batasWaktu` disalin.
- Fungsi ini murni dan tidak pernah mengembalikan referensi ke objek di dalam `state` (salin array/objek; `papan` elemen baru).

- [ ] Tulis `view.test.ts` lebih dulu, jalankan `npm test` (gagal), implementasikan, `npm test` lulus.
- [ ] Commit: `feat: add personalized room view`.

**Tes Tugas 5 (wajib — matriks privasi):**

1. Lobby: `fase "lobby"`, `permainan null`, `kata` tak ada, `hostId` benar, `PlayerView.host` hanya satu.
2. Fase `petunjuk`: untuk tiap pemain, `kata` = katanya sendiri; string JSON `RoomView` milik warga tidak memuat `kataMataMata`, milik mata-mata tidak memuat `kataWarga`; tidak ada `playerId` yang menerima kata orang lain; token dan `tokenHash` (mis. `"hash-rahasia-1"`) tidak muncul di JSON view pemain mana pun.
3. Fase `voting`: `hasil null`; pemain yang belum memilih `suaraSaya null` walaupun pemain lain sudah memilih; `sudahBersuara` benar; pemain tereliminasi dan penonton `suaraSaya null`; JSON view tidak memuat target suara orang lain yang belum diungkap.
4. Fase `hasil` belum final: `papan` lengkap untuk semua; `seri`/`tereliminasiId`/`peranTerbuka` benar; `pemenang null`; `final false`; `mataMataId`, `kataWarga`, `kataMataMata` semuanya `null`; JSON view tidak memuat id mata-mata bila yang tereliminasi warga.
5. Fase `hasil` final: `pemenang` terisi, `final true`, `mataMataId`, `kataWarga`, `kataMataMata` terisi untuk semua penerima (termasuk penonton); penonton `kata null`; peserta tereliminasi tetap mendapat `kata` miliknya.
6. `sekarang` diteruskan; `giliranSekarang null` di luar fase `petunjuk`.
7. Suara `lanjut` sendiri terlihat sebagai `suaraSaya: "lanjut"` dan tidak bocor ke pemain lain; papan hasil memuat `targetId: "lanjut"`; hasil non-final dengan `lanjut true` tidak memuat kata, peran, atau `mataMataId`.

## Tugas 6: Worker dan Durable Object — kursi, resume, siaran, heartbeat, alarm

**Files:**
- Modify: `wrangler.jsonc` (binding + migrasi), `worker/env.ts`, `worker/index.ts`, `package.json` (sudah memuat `test:workers`)
- Create: `vitest.workers.config.ts`, `worker/room.ts`, `worker/test-client.ts`, `worker/vitest-env.d.ts`, `worker/index.int.test.ts`, `worker/room.int.test.ts`

**Interfaces (Produces):**

```ts
// worker/env.ts
export interface Env {
  ROOMS: DurableObjectNamespace<Room>;
  ASSETS: Fetcher;
}

// worker/room.ts — satu Durable Object per kode room
export class Room {
  constructor(ctx: DurableObjectState, env: Env);
  fetch(request: Request): Promise<Response>;            // POST /init { nama } | upgrade WebSocket
  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void>;
  webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean): Promise<void>;
  webSocketError(ws: WebSocket, error: unknown): Promise<void>;
  alarm(): Promise<void>;                                // panggil proses(Date.now())
  proses(sekarang: number): Promise<void>;               // heartbeat basi, tenggat, pembersihan, simpan, siaran, jadwalkan alarm
}

// worker/index.ts
// POST /api/rooms { nama } -> 200 { kode, playerId, token } | 400 { kode, pesan } | 503 { pesan }
// GET  /api/ws?kode=KODE  -> upgrade ke DO room (400 JSON bila kode salah format)
// selain /api/*           -> 404 JSON { pesan: "Tidak ditemukan." }
// lainnya                 -> env.ASSETS.fetch(request)
```

**Aturan yang dikunci:**

- `wrangler.jsonc` ditambah `"durable_objects": { "bindings": [{ "name": "ROOMS", "class_name": "Room" }] }` dan `"migrations": [{ "tag": "v1", "new_sqlite_classes": ["Room"] }]`.
- `vitest.workers.config.ts` memakai `defineWorkersConfig` dari `@cloudflare/vitest-pool-workers/config` dengan `test.include: ["worker/**/*.int.test.ts"]` dan `poolOptions.workers.wrangler.configPath: "./wrangler.jsonc"`. `worker/vitest-env.d.ts` mendeklarasikan `declare module "cloudflare:test" { interface ProvidedEnv extends Env {} }`. Tes memakai `SELF`, `env`, `runInDurableObject`, `runDurableObjectAlarm` dari `cloudflare:test`. (Bila upgrade lewat `SELF.fetch` bermasalah di versi pool ini, buka lewat `env.ROOMS.get(env.ROOMS.idFromName(kode)).fetch(new Request("https://room/ws", { headers: { Upgrade: "websocket" } }))` di `worker/test-client.ts`; tes tetap sama.)
- `worker/test-client.ts` mengekspor `bukaSocket(kode): Promise<KlienUji>` dengan `KlienUji = { ws, pesan, kirim(pesan), tunggu(predikat, ms?), tutup() }`; helper mengumpulkan semua `ServerMessage`, `tunggu` menunggu pesan yang cocok dengan timeout default 2.000 ms dan gagal dengan pesan jelas.
- `POST /init` di DO: bila state sudah ada → 409; validasi nama dengan `normalisasiNama` (invalid → 400 `INVALID_NAME`); buat `playerId` (`crypto.randomUUID()`), `token` (32 byte acak base64url), `tokenHash` = hex SHA-256 UTF-8 token; `engine.buatRoom(kode)` + `engine.gabung`; **sebelum menyimpan**, `engine.putuskan(state, playerId, Date.now())` karena pembuat room belum punya socket: kursinya langsung berstatus terputus dengan `hapusPada = sekarang + 60_000` dan `hostPindahPada = sekarang + 30_000`; `sepiSejak = Date.now()`; simpan; `jadwalkanAlarm()`; balas 200 `{ kode, playerId, token }`. Dengan begitu pembuat yang menutup tab sebelum WebSocket tersambung tetap kena aturan tenggang dan pembersihan 24 jam. `POST /api/rooms` di Worker mencoba maksimal 5 kode acak (4 huruf dari `KODE_ALPHABET` via `crypto.getRandomValues`); 409 → coba lagi; setelah 5 kali → 503 `{ pesan: "Gagal membuat room. Coba lagi." }`; body bukan JSON / `nama` bukan string → 400 `INVALID_MESSAGE` (kecuali nama string invalid → 400 `INVALID_NAME`).
- Upgrade WebSocket di DO: kode room harus ada di storage; bila belum ada state → terima socket, kirim `{ t: "galat", kode: "ROOM_NOT_FOUND", pesan: PESAN_GALAT.ROOM_NOT_FOUND }`, tutup dengan `KODE_TUTUP.sesiTidakDikenal`. Socket baru diterima dengan `ctx.acceptWebSocket(server)`, lampiran `{ playerId: null, lastSeen: Date.now() }`; set `batasWaktu` alarm lewat `jadwalkanAlarm()`.
- `lastSeen` di lampiran socket diperbarui di awal `webSocketMessage` untuk setiap pesan yang diterima, sebelum parsing dan apa pun hasilnya (termasuk JSON rusak, pesan kepanjangan, dan aksi yang ditolak), sesuai aturan design "pesan klien apa pun dihitung sebagai tanda hidup". Pesan `ping`: perbarui `lastSeen`, tidak membalas, tidak menyiarkan snapshot.
- Pesan klien divalidasi bentuknya di `Room` sebelum aksi apa pun: harus string ≤ `MAKS_PESAN_BYTE` byte UTF-8, JSON valid, objek dengan `t` string yang dikenal, dan field wajib bertipe benar — `join.nama` string, `resume.playerId` string, `resume.token` string, `petunjuk.teks` string, `suara.targetId` string; field yang hilang atau bukan string → balas `INVALID_MESSAGE` ke pengirim dan jangan ubah state (Review Focus 2). Isi pesan (nama 2–16, petunjuk pola dan kata sendiri, suara sah) baru divalidasi engine setelah lolos bentuk, dengan galat engine masing-masing (`INVALID_NAME`, `INVALID_CLUE`, `INVALID_VOTE`, `UNKNOWN_SESSION`).
- Sebelum aksi non-ping diproses: muat state, jalankan `engine.terapkanTenggat(state, Date.now())`. Bila langkah tenggat itu mengubah state, simpan dan siarkan snapshot tenggat ke semua socket terikat lebih dulu, lalu proses aksi terhadap state hasil tenggat. Aksi gagal → kirim `galat` hanya ke pengirim, tanpa perubahan state atau siaran tambahan (perubahan tenggat yang sudah tersimpan dan tersiar tetap berlaku). Aksi sukses → simpan, siarkan snapshot ke semua socket terikat, jadwalkan ulang alarm. Dengan begitu petunjuk yang datang setelah gilirannya lewat tidak membatalkan giliran yang sudah berpindah, dan suara yang datang setelah voting ditutup tidak menghidupkan kembali voting (Review Focus 3).
- Handler pesan untuk tugas ini: `join` (hanya bila lampiran belum terikat; `engine.gabung` dengan `sekarang = Date.now()`; sukses → ikat lampiran `playerId`, `lastSeen`, kirim `sesi` ke socket itu lalu siarkan snapshot; gagal → `galat`), `resume` (`playerId` + `token` string; cari pemain dan cocokkan `tokenHash = sha256(token)`; gagal → `galat UNKNOWN_SESSION` tanpa menutup socket; sukses → ikat lampiran, tutup socket lain yang terikat ke `playerId` yang sama dengan `KODE_TUTUP.digantikan`, `engine.hubungkan`, simpan, siarkan), `keluar` (`engine.keluar`; sukses → simpan, tutup socket pengirim dengan `KODE_TUTUP.keluar`, siarkan ke sisanya), `mulai`/`petunjuk`/`suara`/`lanjut`/`mainLagi` sengaja dijawab `NOT_ALLOWED_NOW` dulu (disambungkan di Tugas 7). Socket terikat ke pemain yang sudah tidak ada di state → `UNKNOWN_SESSION` untuk aksi apa pun.
- Setiap pesan sukses memperbarui `lastSeen = Date.now()`. Bila beberapa socket terikat ke pemain yang sama (mis. dua tab dengan token sama), pemain dianggap terhubung selama ada satu socket terikat.
- `webSocketClose` / `webSocketError`: panggil `ws.close()` (untuk close) lalu bila pemain terikat dan tidak ada socket lain yang terikat ke pemain itu → muat state, `terapkanTenggat`, `engine.putuskan(state, playerId, Date.now())`, simpan, siarkan; bila tidak ada socket terbuka lain di room → set `sepiSejak = Date.now()`, simpan. Bila tidak ada state → abaikan.
- `proses(sekarang)` berurutan: (1) untuk tiap socket, bila `lastSeen + BATAS_TANPA_PESAN_MS <= sekarang` → tutup socket dengan kode 1001 (`"heartbeat habis"`) dan perlakukan seperti terputus (putuskan pemain bila tak ada socket lain untuknya); setelah itu, bila tidak ada socket terbuka sama sekali dan `sepiSejak === null` → `sepiSejak = sekarang` (jangan bergantung pada event close untuk socket yang ditutup server); (2) `engine.terapkanTenggat(state, sekarang)`; (3) bila `sepiSejak !== null` dan ada socket terbuka → `sepiSejak = null`; (4) bila `sepiSejak !== null && sekarang - sepiSejak >= BATAS_SEPI_ROOM_MS` → `storage.deleteAll()`, `deleteAlarm()`, berhenti (room bersih); (5) simpan state, siarkan snapshot ke semua socket terikat, panggil `jadwalkanAlarm(sekarang)`.
- `jadwalkanAlarm(sekarang)`: hitung waktu jatuh tempo terdekat di antara `batasWaktu`, `hostPindahPada`, tiap `hapusPada`, `sepiSejak + BATAS_SEPI_ROOM_MS`, dan `lastSeen + BATAS_TANPA_PESAN_MS` tiap socket; bila ada → `ctx.storage.setAlarm(waktu)`; bila tidak ada → `deleteAlarm()`.
- Upgrade sukses menyetel `sepiSejak = null` dan menyimpan state, lalu `jadwalkanAlarm()`.
- Snapshot untuk tiap socket terikat dihitung dengan `roomView(state, playerId, Date.now())`; socket belum terikat tidak dikirimi snapshot.

- [ ] Tulis `worker/index.int.test.ts` dan `worker/room.int.test.ts` lebih dulu (kasus di bawah), jalankan `npm run test:workers`, pastikan gagal. Lalu implementasikan `room.ts`, `worker/index.ts`, `env.ts`, `wrangler.jsonc`; jalankan sampai lulus. `npm run test:workers` menjalankan `vite build` dulu supaya `dist/` ada untuk binding aset.
- [ ] Jalankan juga `npm test`, `npm run typecheck`, `npm run build`.
- [ ] Commit: `feat: add room durable object with websocket sessions`.

**Tes Tugas 6 (wajib):**

`index.int.test.ts`:
1. `POST /api/rooms` body `{"nama":"Ani"}` → 200 `{ kode, playerId, token }`; `kode` cocok `KODE_POLA`; `token` ≥ 32 karakter.
2. `POST /api/rooms` body `{"nama":"A"}` → 400 `{ kode: "INVALID_NAME" }`; body `"{"` → 400 `INVALID_MESSAGE`; `GET /api/rooms` → 404; `GET /api/ws?kode=XX` → 400 JSON `ROOM_NOT_FOUND`; `GET /api/ws?kode=ZZZZ` (belum ada) → upgrade → pesan `galat ROOM_NOT_FOUND` lalu socket ditutup.

`room.int.test.ts`:
1. Room tak dikenal: `bukaSocket("ZZZZ")` menerima `galat ROOM_NOT_FOUND` lalu close 4001.
2. `POST /init` kedua untuk kode yang sama → 409.
3. Resume: buat room via `POST /api/rooms` (Worker), `bukaSocket(kode)`, kirim `resume { playerId, token }` → snapshot `fase "lobby"`, satu pemain, `hostId = playerId`. Token salah → `galat UNKNOWN_SESSION`, socket tetap terbuka, dan aksi berikutnya tetap bisa resume dengan benar.
4. Join: socket kedua kirim `join {"nama":"Budi"}` → menerima `sesi` lalu `snapshot`; socket pertama menerima snapshot 2 pemain; `join` nama sama (beda kapitalisasi) → `galat NAME_TAKEN` tanpa snapshot baru; isi sampai 10 kursi, join ke-11 → `ROOM_FULL`.
5. `resume` menggantikan koneksi lama: socket pertama membuka socket baru dan resume → socket lama ditutup dengan kode 4000; socket baru menerima snapshot; pemain tetap `terhubung true` di snapshot pemain lain.
6. `keluar` di lobby: pengirim ditutup 4002; pemain lain menerima snapshot tanpa dia; host keluar → snapshot menampilkan host baru. Di `room-game.int.test.ts` (Tugas 7): `keluar` di hasil final juga menutup pengirim 4002; kursi peserta diarsipkan (`terhubung=false`, nama/skor tetap) dan tetap tampil di snapshot; host keluar langsung pindah; penonton keluar dihapus.
7. Putus biasa: `ws.close()` → pemain lain menerima snapshot `terhubung false`; resume sebelum 60 dtk → snapshot `terhubung true` dan kursi masih ada.
8. Heartbeat basi (pakai `t0` = waktu socket tersambung, beri margin ±100 ms): (a) socket terikat tanpa pesan apa pun, `room.proses(t0 + 30_001)` → socket ditutup dengan kode 1001, snapshot `terhubung false`, dan bila itu socket terakhir `sepiSejak` terisi (room tetap kena pembersihan 24 jam tanpa bergantung pada event close); (b) socket baru, ping dikirim sekitar `t0 + 20_000` → `room.proses(t0 + 45_000)` masih `terhubung true` (baru 25 dtk sejak pesan terakhir), lalu `room.proses(t0 + 50_001)` → terputus; (c) socket baru, aksi yang ditolak dikirim sekitar `t0 + 20_000` (mis. `{"t":"suara","targetId":"x"}` di lobby → `NOT_ALLOWED_NOW`, atau `{"t":"suara"}` → `INVALID_MESSAGE`) → `room.proses(t0 + 45_000)` masih `terhubung true`, lalu `room.proses(t0 + 50_001)` → terputus.
8b. Pembuat room tidak pernah tersambung: `POST /api/rooms` tanpa membuka WebSocket; `runInDurableObject` memastikan `sepiSejak` sudah terisi dan `storage.getAlarm()` bukan null; `room.proses(waktuInit + 30_000)` → host tidak lagi menunjuk kursi terputus (bila ada pemain terhubung lain, host pindah ke mereka; bila tidak, `hostId null`); `room.proses(waktuInit + 60_000)` → kursi pembuat terhapus.
9. Garis waktu host & pembersihan lewat `proses` dengan `runInDurableObject`: di lobby host terputus → `proses(t + 30_000)` host pindah ke pemain terhubung tertua; `proses(t + 60_000)` kursi host lama terhapus. Di fase permainan berjalan (palsukan state lewat `storage.put("state", ...)` atau mainkan hingga `petunjuk` setelah Tugas 7) peserta terputus tidak terhapus setelah 60 dtk; penonton hasil final terhapus setelah 60 dtk.
10. Pembersihan 24 jam: setelah semua socket ditutup dan `sepiSejak` terisi, `room.proses(sepiSejak + BATAS_SEPI_ROOM_MS)` → storage kosong (`state` tidak ada); `POST /init` berikutnya untuk room itu → 200 room baru.
11. Alarm terjadwal: setelah join, `runInDurableObject` melihat `storage.getAlarm()` bukan null; backdate `batasWaktu`/`hapusPada` di storage lalu `runDurableObjectAlarm(stub)` memprosesnya (pemain lobby terhapus).
12. Pesan rusak (Review Focus 2): `"bukan json"`, `"[]"`, `"null"`, `{"t":"terbang"}`, `{"t":"join","nama":123}`, `{"t":"suara"}` dari socket terikat, `{"t":"petunjuk","teks":123}` dari socket terikat, dan string > 2 KB → semuanya dibalas `galat INVALID_MESSAGE`; socket tetap terbuka; pemain lain tidak menerima apa pun; state tidak berubah.

## Tugas 7: Aksi permainan lewat Durable Object

**Files:**
- Modify: `worker/room.ts`, `package.json` tidak berubah
- Create: `worker/room-game.int.test.ts`

**Interfaces (Consumes):** `engine.mulai`, `kirimPetunjuk`, `kirimSuara`, `lanjut`, `mainLagi`, `roomView`; (Produces) penanganan pesan `mulai`, `petunjuk`, `suara`, `lanjut`, `mainLagi` di `Room`.

**Aturan yang dikunci:**

- Tiap aksi dipetakan ke fungsi engine dengan `sekarang = Date.now()` dan `acak = acakSistem`: `mulai` → `mulai(state, playerId, sekarang, acak)`; `petunjuk` → `kirimPetunjuk(state, playerId, pesan.teks, sekarang)`; `suara` → `kirimSuara(state, playerId, pesan.targetId, sekarang)`; `lanjut` → `lanjut(...)`; `mainLagi` → `mainLagi(...)`. `playerId` diambil dari lampiran socket, bukan dari pesan.
- Gagal → kirim `galat` hanya ke pengirim. Sukses → simpan, siarkan snapshot semua socket terikat, jadwalkan ulang alarm.
- Pesan yang belum terikat ke pemain → `UNKNOWN_SESSION`. Validasi bentuk tetap yang pertama: `{ t: "suara" }` tanpa `targetId` dan `{ t: "petunjuk", teks: 123 }` dijawab `INVALID_MESSAGE` oleh `Room`, bukan oleh engine; engine baru menerima pesan yang field wajibnya sudah bertipe benar dan memvalidasi isinya (`"dua kata"` → `INVALID_CLUE`, `targetId: "asing"` atau diri sendiri → `INVALID_VOTE`).

- [ ] Tulis `worker/room-game.int.test.ts` lebih dulu (kasus di bawah), jalankan `npm run test:workers` (gagal), sambungkan handler di `room.ts`, jalankan sampai lulus.
- [ ] Commit: `feat: wire game actions through durable object`.

**Tes Tugas 7 (wajib):**

1. Empat klien (host hasil `POST /api/rooms` + resume, tiga lainnya join): host kirim `mulai` → semua menerima snapshot `fase "petunjuk"`, `babak 1`, masing-masing melihat `kata` miliknya; di antara empat snapshot, tepat 3 memuat kata yang sama dan 1 memuat kata berbeda; tidak ada snapshot yang memuat kata kedua (cek JSON).
2. Bukan host kirim `mulai` → hanya pengirim menerima `galat NOT_HOST`; tidak ada snapshot baru. Host mengirim `mulai` dua kali beruntun cepat → panggilan kedua `NOT_ALLOWED_NOW`, state tidak berubah (Review Focus 3).
3. Giliran petunjuk: pemain yang tampil sebagai `giliranSekarang` mengirim `petunjuk` valid → semua snapshot memuat petunjuk; pemain lain mengirim → `NOT_YOUR_TURN`; `petunjuk` dengan `teks: "dua kata"` → `INVALID_CLUE`; `petunjuk` dengan `teks: 123` → `INVALID_MESSAGE`; `{ "t": "suara" }` tanpa `targetId` → `INVALID_MESSAGE`; `{ "t": "resume", "playerId": 1, "token": "x" }` → `INVALID_MESSAGE`. Empat petunjuk masuk → `fase "voting"`.
4. Voting: `suara` ke diri sendiri atau `targetId: "asing"` → `INVALID_VOTE`; suara sah semua pemain → snapshot `fase "hasil"` dengan pemenang terisi atau `hasil` berisi; eliminasi, skor, dan pengungkapan sesuai aturan; aksi `suara` setelah masuk `hasil` → `NOT_ALLOWED_NOW` (Review Focus 3).
5. `lanjut` oleh non-host → `NOT_HOST`; oleh host di hasil non-final → `fase "petunjuk"`, `babak 2`; `mainLagi` di hasil non-final → `NOT_ALLOWED_NOW`; setelah final, host `mainLagi` → permainan baru untuk semua pemain terhubung dengan skor terbawa.
6. Socket belum terikat mengirim `mulai` → `UNKNOWN_SESSION`. Socket yang pemainnya sudah dihapus (tutup di lobby, tunggu `proses(t + 60_000)` lewat `runInDurableObject`, lalu socket itu masih terbuka) mengirim aksi → `UNKNOWN_SESSION`.
7. Tenggat tersimpan sebelum aksi ditolak (Review Focus 3): di fase `petunjuk`, mundurkan `batasWaktu` di storage sampai sudah lewat, lalu pemain yang gilirannya baru saja lewat mengirim `petunjuk` valid → semua socket terikat menerima snapshot yang mencatat giliran itu `teks: null` dan giliran sudah pindah (atau sudah masuk `voting` bila tadi giliran terakhir), dan pengirim juga menerima `galat` (`NOT_YOUR_TURN` atau `NOT_ALLOWED_NOW`). Kasus voting: mundurkan `batasWaktu` voting sampai lewat lalu pemain mengirim `suara` → semua menerima snapshot `fase "hasil"` dan pengirim juga menerima `galat NOT_ALLOWED_NOW`; state tersimpan dalam kondisi hasil, bukan voting.

## Tugas 8: Klien — sesi, koneksi, Beranda, Lobby, E2E lobby

**Files:**
- Create: `src/lib/sesi.ts`, `src/lib/format.ts`, `src/lib/rute.ts`, `src/lib/koneksi.ts`, `src/store/useRoom.ts`, `src/ui/Beranda.tsx`, `src/ui/Lobby.tsx`, `src/ui/StatusKoneksi.tsx`, `src/lib/sesi.test.ts`, `src/lib/format.test.ts`, `playwright.config.ts`, `e2e/lobby.spec.ts`
- Modify: `src/App.tsx`, `src/main.tsx` (tanpa registerSW dulu), `src/index.css`, `.gitignore` (bila belum), `package.json` (tidak; skrip sudah ada)

**Interfaces (Produces):**

```ts
// src/lib/sesi.ts
export interface Sesi { playerId: string; token: string }
export type Penyimpanan = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function kunciSesi(kode: string): string;                    // `bisik:sesi:${kode}`
export function bacaSesi(kode: string, storage?: Penyimpanan): Sesi | null; // default localStorage; JSON/field rusak → null
export function simpanSesi(kode: string, sesi: Sesi, storage?: Penyimpanan): void;
export function hapusSesi(kode: string, storage?: Penyimpanan): void;

// src/lib/format.ts
export function formatSisa(ms: number): string;            // <= 0 → "0:00"; selain itu Math.ceil(ms/1000) → "m:ss"
export function hitungSisaMs(batasWaktu: number, sekarangServer: number, berlaluMs: number): number; // max(0, batasWaktu - sekarangServer - berlaluMs)
export function urlUndangan(kode: string, origin: string): string; // `${origin}/r/${kode}`

// src/lib/rute.ts
export function kodeDariPath(pathname: string): string | null; // "/r/abcd" → "ABCD" bila cocok KODE_POLA; selain itu null
export function ke(path: string): void;                        // history.pushState + dispatch PopStateEvent("popstate")

// src/lib/koneksi.ts
export type StatusKoneksi = "menyambung" | "terhubung" | "terputus" | "offline";
export interface HandlerSocket {
  saatBuka(): void;
  saatPesan(pesan: ServerMessage): void;
  saatStatus(status: StatusKoneksi): void;
  saatDitutup(alasan: "digantikan" | "sesiTidakDikenal" | "keluar"): void;
}
export class SocketRoom {
  constructor(kode: string, handler: HandlerSocket);
  mulai(): void;
  kirim(pesan: ClientMessage): void; // antre bila belum terbuka, kirim saat terbuka; diabaikan setelah hentikan()
  hentikan(): void;                  // tutup permanen: tanpa sambung ulang, tanpa ping, antrean dibuang
}

// src/store/useRoom.ts
export interface RoomState {
  kode: string | null; view: RoomView | null; status: StatusKoneksi; menunggu: boolean;
  galat: { kode: KodeGalat; pesan: string } | null; digantikan: boolean;
  masuk(kode: string): void; buatRoom(nama: string): Promise<void>; gabung(nama: string): void;
  gabungRoom(kode: string, nama: string): void; kirim(pesan: ClientMessage): void;
  keluar(): void; sambungLagi(): void; lupakan(): void; tutupGalat(): void;
}
export const useRoom: UseBoundStore<StoreApi<RoomState>>;
```

**Aturan yang dikunci:**

- `SocketRoom`: URL `ws(s)://${location.host}/api/ws?kode=${kode}`. Saat terbuka: status `terhubung`, panggil `saatBuka()`, baru flush antrean; mulai interval `JARAK_PING_MS` mengirim `{ t: "ping" }`; `visibilitychange` ke `visible` saat terbuka → kirim ping segera. Tutup tak terduga (bukan `hentikan()`, bukan kode di `KODE_TUTUP`): status `offline` bila `navigator.onLine === false`, selain itu `terputus`; sambung ulang dengan backoff 500, 1000, 2000, 4000, lalu 5000 ms; event `window.online` memicu sambungan ulang segera. Tutup dengan kode `KODE_TUTUP.digantikan`/`sesiTidakDikenal`/`keluar`: tanpa sambung ulang, panggil `saatDitutup`. Close 1001 dari server (heartbeat basi) dianggap tutup tak terduga → sambung ulang → resume.
- Store `useRoom`:
  - `masuk(kode)`: idempoten untuk kode yang sama dan socket masih hidup. Set `kode`, `view null`, `galat null`, `digantikan false`, `menunggu = Boolean(bacaSesi(kode))`; buat `SocketRoom` baru dan `mulai()`.
  - `saatBuka`: bila `bacaSesi(kode)` ada → kirim `resume`; selain itu tunggu aksi pengguna.
  - `saatPesan`: `snapshot` → `view`, `menunggu false`; `sesi` → `simpanSesi`; `galat` → `galat`, `menunggu false` (view yang sudah ada tidak dihapus). Bila `galat.kode === "UNKNOWN_SESSION"` dan `view === null`: `hapusSesi(kode)` supaya kunjungan berikutnya tidak mencoba resume dengan token basi; socket tetap terbuka sehingga formulir gabung bisa langsung dipakai di socket yang sama.
  - `buatRoom(nama)`: `POST /api/rooms` JSON `{ nama }`; sukses → `simpanSesi(kode, { playerId, token })`, `ke(/r/${kode})`; gagal → `galat` (dari body bila ada `kode`, selain itu `NOT_ALLOWED_NOW` dengan pesan body).
  - `gabung(nama)`: `menunggu true`, `galat null`, `kirim({ t: "join", nama })`.
  - `gabungRoom(kode, nama)`: `kode` dirapikan ke huruf besar; `hapusSesi(kode)`; `masuk(kode)`; `gabung(nama)`; `ke(/r/${kode})`.
  - `kirim`: teruskan ke socket. `keluar`: `kirim({ t: "keluar" })`, `hentikan()`, `hapusSesi(kode)`, reset, `ke("/")`.
  - `saatDitutup("digantikan")`: `digantikan true`, status `terputus`, tanpa sambung ulang. `sambungLagi()`: `digantikan false`, buat socket baru untuk kode yang sama (resume memakai sesi tersimpan; ini merebut kembali kursi). `saatDitutup("sesiTidakDikenal")`: bila ada sesi tersimpan → `hapusSesi`, `view null`, `menunggu false`, lalu buat socket baru yang menunggu (form gabung); bila tidak ada sesi → biarkan berhenti (galat sudah tampil). `saatDitutup("keluar")`: tidak berbuat apa-apa; `keluar()` sudah mereset semuanya.
  - `lupakan()`: `hentikan()`, reset semua field ke awal.
- `App`: rute dibaca dari `useLocation`-mini: state `path` yang diperbarui oleh listener `popstate` (dipicu `ke()` atau tombol back). Path `/` → `Beranda` tanpa `kodeAwal`; path `/r/...` → `RoomGate`: `kode = kodeDariPath(path)`; bila `kode null` → pesan "Room tidak ditemukan." + tautan ke `/`; `useEffect(() => masuk(kode), [kode])`; render: `view` ada → `Lobby` bila `view.fase === "lobby"` selain itu placeholder `Permainan` (diisi Tugas 9); `view` belum ada → bila `menunggu` atau status `menyambung` → `StatusKoneksi` (dan teks "Menyambung…"), selain itu `Beranda kodeAwal={kode}` (form gabung) + baris `galat` (`data-testid="galat"`). `StatusKoneksi` juga tampil sebagai lapisan saat `view` ada dan `status !== "terhubung"`: teks `Menyambung ulang…`, atau `Kamu sedang offline — sambungkan lagi untuk lanjut main`, atau saat `digantikan` "Sesi ini dipakai di tab atau perangkat lain." + tombol "Sambung lagi" → `sambungLagi()`.
- `Beranda({ kodeAwal })`: input `Nama`; `kodeAwal` ada → input `Kode room` tampil read-only berisi kode (memenuhi "kode terisi otomatis" di design), fokus otomatis ke `Nama`, tombol `Gabung` memanggil `gabung(nama)`; tidak ada `kodeAwal` → tombol `Buat room` (`buatRoom(nama)`) dan input `Kode room` (4 huruf, dirapikan ke huruf besar) + tombol `Gabung` (`gabungRoom(kode, nama)`). Saat mount tanpa `kodeAwal`, panggil `lupakan()` agar socket lama tertutup. Galat tampil di `[data-testid="galat"]`. Saat `navigator.onLine === false` tampilkan `Kamu sedang offline — sambungkan lagi untuk lanjut main` (dengarkan event `online`/`offline`).
- `Lobby`: `[data-testid="kode-room"]` berisi kode; tombol `Salin kode` (`navigator.clipboard.writeText(kode)`) dan `Salin link` (`urlUndangan(kode, location.origin)`); daftar pemain `[data-testid="pemain"]` dengan nama, penanda host, skor, dan status terhubung; host melihat `Mulai permainan` (nonaktif bila pemain terhubung < `MIN_PEMAIN`, keterangan "Butuh N pemain lagi"; klik mengirim `{ t: "mulai" }`); non-host melihat `Menunggu host memulai…`; semua melihat `Keluar room` (`keluar()`). Baris galat di `[data-testid="galat"]`.
- Gaya: ikuti design doc bagian "Identitas visual & interaksi"; kelas Tailwind, token `@theme` di `src/index.css`; jangan ada teks bahasa Inggris di UI.
- `format.test.ts`: `formatSisa(45_000) === "0:45"`, `formatSisa(60_000) === "1:00"`, `formatSisa(61_500) === "1:02"` (ceil), `formatSisa(0) === "0:00"`, `formatSisa(-500) === "0:00"`; `hitungSisaMs(10_000, 4_000, 1_000) === 5_000`; `hitungSisaMs(10_000, 12_000, 0) === 0`; `urlUndangan("ABCD", "https://x.dev") === "https://x.dev/r/ABCD"`. `sesi.test.ts`: simpan → baca → hapus dengan `Penyimpanan` palsu (objek Map); JSON rusak → `null`; field kurang → `null`; kunci per kode berbeda.
- `playwright.config.ts`: `testDir "./e2e"`, `workers: 1`, `timeout: 60_000`, `use.baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:8787"`, `webServer` (hanya bila `PLAYWRIGHT_BASE_URL` tidak diset): `command: "npm run preview"`, `url: "http://127.0.0.1:8787"`, `reuseExistingServer: true`, `timeout: 120_000`; satu project chromium. Jalankan `npx playwright install chromium` sekali bila browser belum ada.

- [ ] Tulis `sesi.test.ts` dan `format.test.ts` lebih dulu, jalankan `npm test` (gagal), implementasikan `sesi.ts`, `format.ts`, `rute.ts`.
- [ ] Implementasikan `koneksi.ts`, `useRoom.ts`, `Beranda.tsx`, `Lobby.tsx`, `StatusKoneksi.tsx`, `App.tsx`, `main.tsx`, `index.css`.
- [ ] `npm run typecheck`, `npm test`, `npm run build` lulus.
- [ ] Tulis `playwright.config.ts` dan `e2e/lobby.spec.ts`; jalankan `npm run test:e2e` sampai lulus:
  1. Host membuat room dari `/` (isi `Nama`, klik `Buat room`) → URL `/r/<KODE>`, `[data-testid="kode-room"]` menampilkan kode; tiga konteks browser lain membuka `/r/<KODE>`, mengisi `Nama`, klik `Gabung` → keempat halaman melihat 4 `[data-testid="pemain"]`; host melihat `Mulai permainan` aktif, pemain lain tidak melihatnya dan melihat `Menunggu host memulai…`.
  2. Refresh halaman host dan satu pemain lain di lobby → tetap di lobby dengan nama sama, tidak ada form gabung (resume otomatis).
  3. Kode tak dikenal: buka `/r/ZZZZ` → teks `Room tidak ditemukan.` terlihat, form gabung tetap ada.
  4. Sesi basi: setelah room dibuat, timpa `localStorage` kunci `bisik:sesi:<KODE>` dengan `{"playerId":"palsu","token":"salah"}`, buka `/r/<KODE>` → resume gagal, form gabung muncul dengan input `Kode room` berisi kode, kunci sesi terhapus dari `localStorage`; isi `Nama` lalu `Gabung` → masuk lobby sebagai penonton/pemain dan snapshot tampil. (Pemain di room yang sama perlu menekan `Keluar room` dulu bila mereka masih di lobby; bila tidak ada yang bisa, pakai room baru untuk langkah ini.)
- [ ] Commit: `feat: add client session, room store, home and lobby screens`.

## Tugas 9: Klien — layar permainan, kartu, voting, hasil, E2E permainan penuh

**Files:**
- Create: `src/ui/Permainan.tsx`, `src/ui/KartuKata.tsx`, `src/ui/PitaFase.tsx`, `src/ui/FasePetunjuk.tsx`, `src/ui/FaseVoting.tsx`, `src/ui/FaseHasil.tsx`, `src/ui/DaftarPemain.tsx`, `e2e/helpers.ts`, `e2e/permainan.spec.ts`
- Modify: `src/App.tsx` (render `Permainan` untuk fase selain `lobby`), `src/ui/Lobby.tsx` (bila perlu), `src/index.css` (gaya identitas visual), `src/ui/StatusKoneksi.tsx` (bila perlu)

**Interfaces (Produces):**

```ts
// Komponen membaca store sendiri lewat useRoom; props hanya yang tidak ada di view.
import type { ReactElement } from "react";
export function KartuKata(props: { kata: string | null; selaluTerbuka: boolean }): ReactElement | null;
export function PitaFase(props: { babak: number; fase: Fase; batasWaktu: number | null; sekarang: number }): ReactElement;
export function FasePetunjuk(props: { view: RoomView }): ReactElement;
export function FaseVoting(props: { view: RoomView }): ReactElement;
export function FaseHasil(props: { view: RoomView }): ReactElement;
export function DaftarPemain(props: { view: RoomView }): ReactElement;
```

**Aturan yang dikunci:**

- `KartuKata`: bila `kata === null` → `null`. Tertutup menampilkan punggung kartu (motif segel, teks "Tahan untuk mengintip"), tanpa `[data-testid="kata"]` di DOM. Tahan (pointer: `pointerdown`/`pointerup`/`pointercancel`/`pointerleave`; keyboard: `Space`/`Enter` `keydown` tanpa repeat, `keyup`, `blur`) → `[data-testid="kata"]` muncul berisi kata dan kartu terangkat; dilepas → tertutup lagi. `selaluTerbuka` (hasil final) → kata tampil permanen dan tidak bisa ditutup. Elemen akar `[data-testid="kartu-kata"]`, bisa difokus (`tabIndex={0}`), `aria-label` Indonesia.
- Hitung mundur di `PitaFase`: simpan `{ batasWaktu, sekarang, mulaiPerformance: performance.now() }` saat props berubah; interval 250 ms menghitung `hitungSisaMs(batasWaktu, sekarang, performance.now() - mulaiPerformance)` lalu `formatSisa`; saat 0 tampilkan "menunggu…" dan jangan pernah memajukan fase sendiri (Review Focus 4). Teks pita: `Babak {n} · Petunjuk` / `Babak {n} · Voting` / `Babak {n} · Hasil`.
- `Permainan`: tata letak mobile satu kolom (pita → kartu → isi fase → daftar pemain) dan desktop dua kolom (kiri: kartu, giliran, input; kanan: daftar pemain, petunjuk, papan suara) pada `lg:`. Saat `status !== "terhubung"` atau `digantikan`, semua tombol dan input nonaktif dan `StatusKoneksi` tampil. Penonton dan pemain tereliminasi tidak melihat tombol aksi, hanya isi fase.
- `FasePetunjuk`: daftar pemain aktif sesuai `urutanGiliran` dengan petunjuk yang sudah masuk (`teks`) atau penanda giliran; bila `giliranSekarang === view.playerId` dan pemain terhubung: input satu kata + tombol `Kirim petunjuk` (submit → `kirim({ t: "petunjuk", teks })`, kosongkan input saat terkirim); selain itu `Menunggu {nama}…` dengan nama pemain giliran sekarang.
- `FaseVoting`: tombol untuk tiap pemain aktif selain diri sendiri, berisi nama pemain, ditambah kartu "Lanjut" (`data-testid="pilihan-lanjut"`) di bawah daftar; pilihan lokal bisa diganti sebelum dikirim; tombol `Kirim suara` mengirim `{ t: "suara", targetId }` untuk pilihan saat ini (boleh dikirim lagi untuk mengubah suara selama fase masih voting); suara sendiri ditandai dari `suaraSaya`; pemain di `sudahBersuara` ditandai "sudah memilih". Bukan pemain aktif → teks menunggu.
- `FaseHasil`: papan suara lengkap (pemilih → nama target, "Lanjut", atau "tidak memilih"); bila `lanjut` → "Lanjut — tidak ada yang tereliminasi."; bila `seri` → "Seri — tidak ada yang tereliminasi."; bila ada eliminasi → "{nama} tereliminasi" dan perannya ("Warga" atau "Mata-mata"); bila belum final dan pemain adalah host → tombol `Babak berikutnya` (`{ t: "lanjut" }`), non-host "Menunggu host melanjutkan…"; bila final → `Warga menang` atau `Mata-mata menang`, kedua kata (`kataWarga`, `kataMataMata`), "Mata-mata: {nama}", peringkat skor; host melihat `Main lagi` (`{ t: "mainLagi" }`, nonaktif dengan keterangan kekurangan pemain bila pemain terhubung < 4), non-host "Menunggu host memulai lagi…"; semua pemain melihat tombol `Keluar room` (`keluar()`).
- `Lobby` → `Permainan` otomatis lewat `App` saat snapshot `fase` berubah; tombol `Mulai permainan` di lobby sudah mengirim `{ t: "mulai" }`.
- Gaya mengikuti bagian "Identitas visual & interaksi" design doc: palet meja beludru, kartu kertas, segel; font Fraunces untuk judul/kata di kartu, Instrument Sans untuk UI, JetBrains Mono untuk kode room, timer, petunjuk; transisi fase 200–300 ms; `prefers-reduced-motion` mematikan gerak non-esensial; target sentuh ≥ 44 px; `aria-live="polite"` untuk perubahan fase, giliran, dan pengumuman hasil.
- `e2e/helpers.ts`:
  - `buatRoomDenganPemain(browser, jumlah)` → buat room di konteks pertama, pemain lain lewat `/r/<kode>`; kembalikan `{ halaman, kode }`.
  - `kataDiKartu(page)`: `hover` `[data-testid="kartu-kata"]`, `mouse.down()`, baca teks `[data-testid="kata"]`, `mouse.up()`; pastikan `[data-testid="kata"]` hilang setelah dilepas.
  - `mulaiPermainan(halaman)`: host klik `Mulai permainan`; semua halaman menunggu pita `Babak 1 · Petunjuk`.
  - `petunjukSemua(halaman, prefix)`: berulang sampai pita berganti ke `Voting`: cari halaman yang menampilkan input petunjuk (cek `locator("input")` di dalam form petunjuk), isi `{prefix}-{giliran}` (mis. `petunjuk-1`; pastikan bukan kata kartu), klik `Kirim petunjuk`, tunggu giliran berikutnya terlihat.
  - `suaraSemua(halaman, namaTarget)`: untuk tiap halaman pemain aktif, klik tombol bernama `namaTarget` lalu `Kirim suara`.
- `e2e/permainan.spec.ts` (wajib lulus):
  1. **Warga menang (4 pemain).** Baca kartu keempat pemain sebelum ada petunjuk; tepat 3 kata sama dan 1 berbeda; pemain dengan kata berbeda = mata-mata. Pastikan `[data-testid="kata"]` tidak ada di DOM sebelum ditahan. `petunjukSemua`; `suaraSemua` ke mata-mata; semua halaman melihat `Warga menang`, `Mata-mata: {nama}`, kedua kata, skor warga +2 dan mata-mata 0. Di hasil final semua halaman melihat tombol `Keluar room`; pemain non-host yang menekannya kembali ke `/` dan halaman lain tetap melihat namanya di peringkat dengan status terputus, sedangkan tombol `Main lagi` host nonaktif dengan keterangan kekurangan satu pemain.
  2. **Mata-mata menang, babak berikutnya, main lagi (4 pemain).** Babak 1: petunjuk; voting ke warga pertama (bukan mata-mata); halaman semua melihat teks eliminasi dan peran `Warga`; host klik `Babak berikutnya`; babak 2 hanya 3 pemain aktif yang mendapat giliran petunjuk dan voting; pemain tereliminasi tidak punya input/tombol aksi; voting ke warga kedua → `Mata-mata menang`, mata-mata +5; host klik `Main lagi` → semua kembali ke `Babak 1 · Petunjuk` dengan 4 pemain terhubung dan skor terbawa.
  3. **Tahan kartu dengan keyboard.** Fokus ke `[data-testid="kartu-kata"]`, `keyboard.down("Space")` → `[data-testid="kata"]` terlihat; `keyboard.up("Space")` → hilang.
  4. **Refresh di tengah permainan.** Host refresh saat `Babak 1 · Petunjuk`; setelah selesai memuat, halaman tetap di permainan (bukan form gabung), kata di kartu sama seperti sebelumnya, dan pemain lain tetap melihat host terhubung.
- [ ] Implementasikan komponen, jalankan `npm run typecheck`, `npm test`, `npm run build`.
- [ ] Tulis `e2e/helpers.ts` dan `e2e/permainan.spec.ts`, jalankan `npm run test:e2e`; semua tes (lobby + permainan) lulus.
- [ ] Periksa manual di `npm run dev`: tampilan mobile 390 px dan desktop 1280 px, `prefers-reduced-motion`, fokus keyboard.
- [ ] Commit: `feat: add game screen with hidden card, turns, voting and results`.

## Tugas 10: PWA, ikon, offline

**Files:**
- Create: `public/ikon.svg`, `public/ikon-maskable.svg`, `public/ikon-192.png`, `public/ikon-512.png`, `public/ikon-maskable-512.png`, `public/apple-touch-icon.png`, `scripts/buat-ikon.mjs`, `e2e/offline.spec.ts`
- Modify: `vite.config.ts` (tambah `VitePWA`), `src/main.tsx` (registerSW), `index.html` (tautan `apple-touch-icon`, meta description)

**Aturan yang dikunci:**

- `VitePWA` di `vite.config.ts`: `registerType: "autoUpdate"`, `includeAssets: ["ikon.svg", "apple-touch-icon.png"]`, manifest `{ name: "Bisik", short_name: "Bisik", description: "Game kata mata-mata untuk 4–10 pemain.", lang: "id", start_url: "/", display: "standalone", background_color: "#0B1714", theme_color: "#0B1714", icons: [/ikon-192.png 192x192, /ikon-512.png 512x512, /ikon-maskable-512.png 512x512 purpose "maskable"] }`, workbox `{ navigateFallback: "/index.html", navigateFallbackDenylist: [/^\/api\//], globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest}"], cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true }`.
- `src/main.tsx`: `import { registerSW } from "virtual:pwa-register"; registerSW({ immediate: true });`.
- `public/ikon.svg` (dan varian maskable dengan latar penuh dan segel di dalam zona aman 80%): gambar segel lilin merah `#C43D2B` berhuruf "B" di atas beludru `#0B1714`, sesuai identitas visual. `scripts/buat-ikon.mjs` merender dengan `sharp`: `ikon.svg` → `ikon-192.png`, `ikon-512.png`, `apple-touch-icon.png` (180); `ikon-maskable.svg` → `ikon-maskable-512.png`. Hasil PNG ikut di-commit. Jalankan `npm run ikon` sekali untuk membuatnya.
- `e2e/offline.spec.ts`:
  1. Manifest: `page.request.get("/manifest.webmanifest")` → JSON dengan `name "Bisik"`, `theme_color "#0B1714"`, `display "standalone"`, 3 ikon.
  2. Offline lalu pulih: buka `/`, tunggu `navigator.serviceWorker.ready`, reload online (halaman kini dikendalikan service worker), buat room (`Buat room`) sampai lobby tampil; `context.setOffline(true)`; reload → halaman shell tetap tampil dan teks `Kamu sedang offline — sambungkan lagi untuk lanjut main` terlihat; `context.setOffline(false)` (memicu event `online`) → dalam 10 dtk lobby kembali tampil dengan `[data-testid="kode-room"]` yang sama (resume otomatis).
- [ ] Implementasikan konfigurasi PWA, ikon, skrip; jalankan `npm run ikon`, `npm run build` (lulus; `dist/` memuat `manifest.webmanifest`, `sw.js`, ikon; `periksa-rahasia` tetap bersih).
- [ ] Tulis dan jalankan `e2e/offline.spec.ts` bersama seluruh suite `npm run test:e2e` sampai lulus.
- [ ] Commit: `feat: make bisik an installable offline-ready pwa`.

## Tugas 11: Rilis ke Cloudflare dan pembaruan README

**Files:**
- Modify: `README.md`, `stages/03_build/output/laporan.md` (buat), `stages/04_release/output/laporan.md` (buat), `CONTEXT.md` dan `AGENTS.md` (status tahap)

**Aturan yang dikunci:**

- Sebelum deploy, jalankan verifikasi penuh dari root `bisik/`: `npm test`, `npm run test:workers`, `npm run typecheck`, `npm run build`, `npm run test:e2e` — semuanya harus lulus.
- Deploy butuh pengguna: minta pengguna menjalankan `npx wrangler login` dan klik Allow di browser; verifikasi dengan `npx wrangler whoami`. Jangan pernah meminta atau menyimpan token Cloudflare di repo.
- `npm run deploy` → catat URL dari keluaran Wrangler (`https://game-bisik.<subdomain>.workers.dev`).
- Asap uji produksi: `curl.exe -s -X POST <URL>/api/rooms -H "content-type: application/json" -d '{\"nama\":\"Uji\"}'` mengembalikan `kode` 4 huruf; lalu dengan PowerShell `$env:PLAYWRIGHT_BASE_URL="<URL>"; npm run test:e2e` lulus (tes memakai room baru di produksi; biaya tetap Rp0 di paket Free).
- `README.md` diperbarui: status menjadi "live" dengan tautan main, cara main singkat, cara menjalankan lokal (`npm install`, `npm run dev` di <http://localhost:5173>, `npm run test:e2e`), dan catatan bahwa server memakai paket gratis Cloudflare. Gaya bahasa mengikuti `humanizer`; klaim hanya yang terverifikasi.
- `stages/03_build/output/laporan.md`: ringkasan hasil build (daftar tugas selesai, hasil perintah verifikasi, tautan commit). `stages/04_release/output/laporan.md`: URL produksi, waktu deploy, hasil asap uji, hasil E2E terhadap produksi.
- Perbarui `AGENTS.md` dan `CONTEXT.md` agar rute menunjuk ke laporan build dan rilis serta status selesai; jalankan `python -I _tools/links.py` dan pastikan 0 broken.
- [ ] Commit: `docs: record release of bisik` lalu `git push origin main`.
- [ ] Laporkan tautan main, tautan repo, dan ringkasan hasil verifikasi kepada pengguna.

## Catatan eksekusi

- Urutan tugas disusun untuk TDD: di tiap tugas, tes ditulis lebih dulu dan harus terlihat gagal sebelum implementasi.
- Tes unit & integrasi tidak butuh akun Cloudflare; hanya Tugas 11 yang butuh `wrangler login` oleh pengguna.
- Bila sebuah tes terbukti salah tulis (bukan salah implementasi), perbaiki tesnya di commit yang sama dan catat alasannya di laporan build.
- Bila ada keputusan yang tampaknya harus mengubah aturan main, batas keamanan, atau keputusan kunci design doc, berhenti dan tanyakan pengguna; jangan mengubahnya diam-diam.

## Revisi 27 Desember 2026 (audit ponytail)

Disetujui pengguna lewat "apply all finds and fix it" setelah audit dan review audit. Menggantikan aturan lama di atas:

- Heartbeat, `sepiSejak`, dan `jadwalkanAlarm` hanya menghitung socket yang sudah terikat ke pemain; socket anonim tidak dijadwalkan alarm dan tidak menghapus atau mengulang hitungan 24 jam. `sepiSejak` dikosongkan hanya saat join/resume berhasil.
- `proses()` hanya menyimpan dan menyiarkan snapshot bila state berubah; `jadwalkanAlarm()` tetap dipanggil. Perhitungan kuota: satu siklus alarm tetap memakai 1 request dan 1 baris tulis `setAlarm`, jadi perbaikan ini menghemat 1 baris tulis dan snapshot per siklus, bukan seluruh kuota 30 detik.
- Skrip `ikon`, `scripts/buat-ikon.mjs`, dependency langsung `sharp`, varian `TokenNama` (`besar`, `kertas`), dan prop `Segel` (`besar`) dihapus; PNG ikon tetap di `public/`.

## Revisi 27 Desember 2026 (bank kata)

Pengguna meminta bank kata dipastikan banyak. Ketentuan baru menggantikan batas minimal lama:

- `worker/game/kata.json` berisi 250 pasang (500 kata unik); `kata.test.ts` mengunci minimal 250 pasang. Kriteria kata dan pasangan tidak berubah.
- `worker/game/kamus-bot.ts` mencakup semua 500 kata dengan 4 petunjuk per kata; larangan petunjuk tumpang tindih dalam pasangan dan larangan menyebut kata sendiri atau pasangannya tetap diuji `bot.test.ts`.
- Batas impor tidak berubah: bank kata dan kamus bot hanya hidup di `worker/`.

## Revisi 27 Desember 2026 (pilihan Lanjut)

Pengguna menyetujui pilihan `Lanjut` di fase voting sebagai calon biasa, menggantikan usulan host yang memutuskan lanjut dan voting kesiapan dua tahap:

- `shared/protocol.ts` menambah `PILIHAN_LANJUT = "lanjut"` dan `HasilView.lanjut`. `kirimSuara` menerima `PILIHAN_LANJUT` dari pemain aktif selain diri sendiri; `selesaikanVoting` menghitungnya bersama pemain, menandai `lanjut true` bila menang sendiri di puncak, dan `seri true` bila seri di puncak dengan pemain.
- `lanjut()` tetap menjadi aksi host `{ t: "lanjut" }` untuk semua hasil non-final, termasuk `lanjut true` dan seri; babak baru memakai kata, peran, dan peserta yang sama dengan giliran diacak ulang, serta mengosongkan petunjuk, suara, rencana suara bot, dan hasil.
- Bot tidak pernah memilih `lanjut`. UI menambah kartu `pilihan-lanjut` di `FaseVoting` dan blok `hasil-lanjut` di `FaseHasil`; `e2e/helpers.ts` dan `ui-audit/alat.ts` menerima target `"Lanjut"`.
- Verifikasi saat revisi: 120 unit test, 45 tes integrasi Worker, 15 tes E2E lokal (termasuk tes Lanjut di `e2e/permainan.spec.ts`), build dengan pemeriksa rahasia bersih, dan galeri audit UI dengan tangkapan layar Lanjut.

## Revisi 27 Desember 2026 (Keluar room di hasil final)

Pengguna melaporkan tidak ada opsi keluar room saat permainan selesai, termasuk setelah main melawan AI. Aturan baru menggantikan batas lama yang hanya mengizinkan `keluar` di lobby:

- `engine.keluar`: menerima fase `lobby` atau `hasil` final; menolak bot dan id tak dikenal dengan `UNKNOWN_SESSION`. Di hasil final peserta diarsipkan (`terhubung=false`, `hapusPada=null`, nama/skor tetap), penonton dihapus, dan host yang keluar langsung dipindahkan ke pemain terhubung bukan AI tertua.
- `FaseHasil` menampilkan tombol "Keluar room" untuk host dan non-host hanya saat `hasil.final`, memanggil `keluar()` yang sudah ada.
- Dokumen aturan, pesan protokol, dan alur layar di design doc disesuaikan; tes engine, integrasi WebSocket, E2E vs AI dan multiplayer diperluas.
- Verifikasi saat revisi: 122 unit test, 48 tes integrasi Worker, 16 tes E2E lokal (termasuk tes Keluar room lawan AI dan multiplayer), build dengan pemeriksa rahasia bersih (0 dari 500 kata di `dist`), audit UI 11 tes dengan 71 tangkapan layar, dan 0 tautan rusak.

