import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NAMA_BAWAAN, kataDiKartu } from "../e2e/helpers";

export const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:8787";

export type Layar = "HP" | "Desktop";
export type Grup = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export interface Entri {
  file: string;
  grup: Grup;
  langkah: number;
  judul: string;
  deskripsi: string;
  layar: Layar;
  waktu: string;
}

export interface RoomAudit {
  halaman: Page[];
  konteks: BrowserContext[];
  kode: string;
  nama: string[];
  layar: Layar;
}

export interface Identitas {
  kata: string[];
  kataWarga: string;
  kataMataMata: string;
  indeksSpy: number;
  namaSpy: string;
}

const DIR_OUT = fileURLToPath(new URL("./output", import.meta.url));
const DIR_SHOTS = path.join(DIR_OUT, "shots");
const BERKAS_ENTRI = path.join(DIR_OUT, "entri.json");

let daftarEntri: Entri[] = [];
let nomorLangkah = 0;

export function siapkanKeluaran(): void {
  fs.rmSync(DIR_OUT, { recursive: true, force: true });
  fs.mkdirSync(DIR_SHOTS, { recursive: true });
  daftarEntri = [];
  nomorLangkah = 0;
  fs.writeFileSync(BERKAS_ENTRI, "[]\n");
}

function tulisEntri(): void {
  fs.writeFileSync(BERKAS_ENTRI, JSON.stringify(daftarEntri, null, 2));
}

function slug(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const tunggu = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function buatKonteks(browser: Browser, layar: Layar = "HP"): Promise<BrowserContext> {
  const ctx = await browser.newContext(
    layar === "HP"
      ? {
          viewport: { width: 390, height: 844 },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
          locale: "id-ID",
        }
      : { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, locale: "id-ID" },
  );
  await ctx
    .grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE })
    .catch(() => {});
  return ctx;
}

/** Simpan screenshot penuh halaman dan catat entrinya untuk galeri. */
export async function tangkap(
  page: Page,
  info: { grup: Grup; nama: string; judul: string; deskripsi: string; layar?: Layar },
): Promise<Entri> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Tinggikan viewport setinggi isi halaman supaya latar gradien menutup seluruh
  // tangkapan, bukan hanya setinggi layar pertama seperti pada screenshot fullPage.
  const ukuran = page.viewportSize();
  if (ukuran) {
    const tinggi = await page.evaluate(() =>
      Math.ceil(Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)),
    );
    if (tinggi > ukuran.height) {
      await page.setViewportSize({ width: ukuran.width, height: Math.min(tinggi + 16, 12_000) });
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  }
  nomorLangkah += 1;
  const file = `${String(nomorLangkah).padStart(2, "0")}-${slug(info.nama)}.png`;
  try {
    await page.screenshot({
      path: path.join(DIR_SHOTS, file),
      fullPage: false,
      animations: "disabled",
    });
  } finally {
    if (ukuran) await page.setViewportSize(ukuran).catch(() => {});
  }
  const entri: Entri = {
    file: `shots/${file}`,
    grup: info.grup,
    langkah: nomorLangkah,
    judul: info.judul,
    deskripsi: info.deskripsi,
    layar: info.layar ?? "HP",
    waktu: new Date().toISOString(),
  };
  daftarEntri.push(entri);
  tulisEntri();
  return entri;
}

/** Buat room lewat UI host, lalu gabungkan pemain lain lewat tautan /r/<kode>. */
export async function buatRoomAudit(
  browser: Browser,
  jumlah: number,
  opsi: { layar?: Layar; nama?: string[] } = {},
): Promise<RoomAudit> {
  const layar = opsi.layar ?? "HP";
  const nama = opsi.nama ?? [...NAMA_BAWAAN];
  const konteks: BrowserContext[] = [];
  const halaman: Page[] = [];

  const hostCtx = await buatKonteks(browser, layar);
  konteks.push(hostCtx);
  const host = await hostCtx.newPage();
  halaman.push(host);
  await host.goto("/");
  await host.getByLabel("Nama").fill(nama[0]);
  await host.getByRole("button", { name: "Buat room" }).click();
  await host.waitForURL(/\/r\/[A-Z]{4}$/);
  const kode = (await host.getByTestId("kode-room").textContent())!.trim();

  for (let i = 1; i < jumlah; i++) {
    const ctx = await buatKonteks(browser, layar);
    konteks.push(ctx);
    const page = await ctx.newPage();
    halaman.push(page);
    await page.goto(`/r/${kode}`);
    await page.getByLabel("Nama").fill(nama[i]);
    await page.getByRole("button", { name: "Gabung", exact: true }).click();
    await expect(page.getByTestId("kode-room")).toHaveText(kode);
  }
  for (const page of halaman) {
    await expect(page.getByTestId("pemain")).toHaveCount(jumlah);
  }
  return { halaman, konteks, kode, nama, layar };
}

export async function tutupRoom(room: Pick<RoomAudit, "konteks">): Promise<void> {
  for (const ctx of room.konteks) {
    await ctx.close().catch(() => {});
  }
}

export async function mulaiPermainanAudit(halaman: Page[]): Promise<void> {
  await halaman[0].getByRole("button", { name: "Mulai permainan" }).click();
  await tungguFase(halaman, "Babak 1 · Petunjuk");
  for (const page of halaman) {
    await expect(page.getByTestId("kartu-kata")).toBeVisible();
  }
}

/** Baca kartu tiap pemain (tahan lalu lepas) untuk menemukan kata dan mata-mata. */
export async function identifikasi(room: RoomAudit): Promise<Identitas> {
  const kata: string[] = [];
  for (const page of room.halaman) kata.push(await kataDiKartu(page));
  const hitung = new Map<string, number>();
  for (const k of kata) hitung.set(k, (hitung.get(k) ?? 0) + 1);
  const nilai = [...hitung.values()].sort((a, b) => a - b);
  if (nilai.length !== 2 || nilai[0] !== 1) {
    throw new Error(`Kata kartu tidak terduga: ${kata.join(", ")}`);
  }
  const kataWarga = [...hitung.entries()].find(([, n]) => n === nilai[1])![0];
  const kataMataMata = [...hitung.entries()].find(([, n]) => n === 1)![0];
  const indeksSpy = kata.findIndex((k) => k === kataMataMata);
  return {
    kata,
    kataWarga,
    kataMataMata,
    indeksSpy,
    namaSpy: room.nama[indeksSpy],
  };
}

export async function tungguFase(halaman: Page[], teks: string, batasMs = 15_000): Promise<void> {
  for (const page of halaman) {
    await expect(page.getByTestId("pita-fase")).toContainText(teks, { timeout: batasMs });
  }
}

/** Cari halaman yang sedang memegang giliran petunjuk; null bila semua sudah voting/hasil. */
export async function cariPengirim(
  halaman: Page[],
  batasMs = 20_000,
): Promise<{ page: Page; indeks: number } | null> {
  const akhir = Date.now() + batasMs;
  while (Date.now() < akhir) {
    for (let i = 0; i < halaman.length; i++) {
      if (await halaman[i].getByTestId("form-petunjuk").isVisible().catch(() => false)) {
        return { page: halaman[i], indeks: i };
      }
    }
    let semuaSelesai = true;
    for (const p of halaman) {
      const pita = (await p.getByTestId("pita-fase").textContent().catch(() => null)) ?? "";
      if (!pita.includes("Voting") && !pita.includes("Hasil")) {
        semuaSelesai = false;
        break;
      }
    }
    if (semuaSelesai) return null;
    await tunggu(70);
  }
  throw new Error("Tidak ada halaman yang mendapat giliran petunjuk.");
}

const KANDIDAT_PETUNJUK = [
  "warna",
  "bulat",
  "kecil",
  "manis",
  "cepat",
  "terang",
  "enak",
  "wangi",
  "bersih",
  "ringan",
  "hangat",
  "lembut",
  "asin",
  "pahit",
  "licin",
  "tipis",
];

export function pilihKataPetunjuk(
  kataTerlarang: string[],
  sudahDipakai: string[],
  offset = 0,
): string {
  const larangan = new Set(kataTerlarang.map((k) => k.toLowerCase()));
  for (let i = 0; i < KANDIDAT_PETUNJUK.length; i++) {
    const calon = KANDIDAT_PETUNJUK[(i + offset) % KANDIDAT_PETUNJUK.length];
    if (!larangan.has(calon) && !sudahDipakai.includes(calon)) return calon;
  }
  throw new Error("Kehabisan kata petunjuk.");
}

/** Isi form giliran yang sedang terbuka lalu tunggu sampai petunjuk tercatat. */
export async function kirimSatuPetunjuk(page: Page, teks: string): Promise<void> {
  const form = page.getByTestId("form-petunjuk");
  await form.locator("input").fill(teks);
  await page.getByRole("button", { name: "Kirim petunjuk" }).click();
  const akhir = Date.now() + 10_000;
  for (;;) {
    const pita = (await page.getByTestId("pita-fase").textContent().catch(() => null)) ?? "";
    if (pita.includes("Voting") || pita.includes("Hasil")) return;
    const tampil = await page
      .getByTestId("teks-petunjuk")
      .filter({ hasText: teks })
      .count()
      .catch(() => 0);
    const formMasih = await form.isVisible().catch(() => false);
    if (tampil > 0 && !formMasih) return;
    if (Date.now() > akhir) throw new Error(`Petunjuk "${teks}" tidak terkirim.`);
    await tunggu(50);
  }
}

/** Kirim petunjuk dari pemain yang mendapat giliran sampai fase voting dimulai. */
export async function kirimSemuaPetunjuk(
  halaman: Page[],
  kataTerlarang: string[],
  offset = 0,
): Promise<string[]> {
  const teksTerkirim: string[] = [];
  for (let putaran = 0; putaran < 12; putaran++) {
    const pengirim = await cariPengirim(halaman);
    if (!pengirim) return teksTerkirim;
    const teks = pilihKataPetunjuk(kataTerlarang, teksTerkirim, offset + putaran);
    teksTerkirim.push(teks);
    await kirimSatuPetunjuk(pengirim.page, teks);
  }
  throw new Error("Terlalu banyak putaran petunjuk.");
}

/** Tahan kartu kata dengan pointer sampai sisi depan terbuka. */
export async function tahanKartu(page: Page): Promise<void> {
  const kartu = page.getByTestId("kartu-kata");
  await kartu.scrollIntoViewIfNeeded();
  await kartu.hover();
  await page.mouse.down();
  await expect(page.getByTestId("kata")).toBeVisible();
}

export async function lepasKartu(page: Page): Promise<void> {
  await page.mouse.up();
  await expect(page.getByTestId("kata")).toHaveCount(0);
}

/** Klik tombol target di fase voting. `"Lanjut"` memilih kartu lanjut; bila nama target tidak tersedia (diri sendiri), pilih target pertama. */
export async function pilihTarget(page: Page, namaTarget: string): Promise<string> {
  const form = page.getByTestId("fase-voting");
  const target = form.getByRole("button", { name: namaTarget, exact: true });
  const tombol =
    namaTarget.toLowerCase() === "lanjut"
      ? form.getByTestId("pilihan-lanjut")
      : (await target.count()) > 0
        ? target
        : page.getByTestId("pilihan-suara").first();
  const nama = (await tombol.getAttribute("aria-label")) ?? namaTarget;
  await tombol.click();
  return nama;
}

export async function kirimSuara(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Kirim suara" }).click();
}

export async function tungguSuaraTerkirim(page: Page, namaTarget: string): Promise<void> {
  await expect(page.getByTestId("fase-voting")).toContainText(
    `Suaramu terkirim untuk ${namaTarget}.`,
  );
}

/** Pilih target, kirim suara, lalu tunggu konfirmasi atau fase hasil. */
export async function coblos(page: Page, namaTarget: string): Promise<string> {
  const nama = await pilihTarget(page, namaTarget);
  await kirimSuara(page);
  const akhir = Date.now() + 10_000;
  for (;;) {
    if (await page.getByTestId("fase-hasil").isVisible().catch(() => false)) return nama;
    const teks = (await page.getByTestId("fase-voting").textContent().catch(() => null)) ?? "";
    if (teks.includes(`Suaramu terkirim untuk ${nama}.`)) return nama;
    if (Date.now() > akhir) throw new Error(`Suara untuk ${nama} tidak terkirim.`);
    await tunggu(50);
  }
}

/** Pastikan semua baris peringkat di halaman memakai skor yang diharapkan. */
export async function cekPeringkat(
  page: Page,
  jumlah: number,
  skorUntuk: (playerId: string) => string,
): Promise<void> {
  const baris = page.getByTestId("peringkat");
  await expect(baris).toHaveCount(jumlah);
  for (let i = 0; i < jumlah; i++) {
    const pid = (await baris.nth(i).getAttribute("data-player-id"))!;
    await expect(baris.nth(i).getByTestId("skor-peringkat")).toHaveText(skorUntuk(pid));
  }
}
