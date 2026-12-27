import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

export const NAMA_BAWAAN = [
  "Ani",
  "Budi",
  "Citra",
  "Dewi",
  "Eka",
  "Fajar",
  "Gita",
  "Hana",
  "Indra",
  "Joko",
];

export interface RoomUji {
  halaman: Page[];
  konteks: BrowserContext[];
  kode: string;
}

/** Buat room di konteks pertama, lalu pemain lain gabung lewat tautan /r/<kode>. */
export async function buatRoomDenganPemain(
  browser: Browser,
  jumlah: number,
  nama: string[] = NAMA_BAWAAN,
): Promise<RoomUji> {
  const konteks: BrowserContext[] = [];
  const halaman: Page[] = [];

  const hostCtx = await browser.newContext();
  konteks.push(hostCtx);
  const host = await hostCtx.newPage();
  halaman.push(host);
  await host.goto("/");
  await host.getByLabel("Nama").fill(nama[0]);
  await host.getByRole("button", { name: "Buat room" }).click();
  await host.waitForURL(/\/r\/[A-Z]{4}$/);
  const kode = (await host.getByTestId("kode-room").textContent())!.trim();

  for (let i = 1; i < jumlah; i++) {
    const ctx = await browser.newContext();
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
  return { halaman, konteks, kode };
}

/** Tahan kartu dengan mouse, baca kata, lepas, dan pastikan kartu tertutup lagi. */
export async function kataDiKartu(page: Page): Promise<string> {
  const kartu = page.getByTestId("kartu-kata");
  await expect(kartu).toBeVisible();
  await kartu.hover();
  await page.mouse.down();
  const kataEl = page.getByTestId("kata");
  await expect(kataEl).toBeVisible();
  const kata = (await kataEl.textContent())!.trim();
  await page.mouse.up();
  await expect(kataEl).toHaveCount(0);
  return kata;
}

/** Host menekan Mulai permainan; semua halaman menunggu pita Babak 1 · Petunjuk. */
export async function mulaiPermainan(halaman: Page[]): Promise<void> {
  await halaman[0].getByRole("button", { name: "Mulai permainan" }).click();
  for (const page of halaman) {
    await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
  }
}

async function teksPita(page: Page): Promise<string> {
  try {
    if (!(await page.getByTestId("pita-fase").isVisible())) return "";
    return (await page.getByTestId("pita-fase").textContent()) ?? "";
  } catch {
    return "";
  }
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Kirim satu petunjuk per giliran sampai semua halaman masuk fase voting.
 * Halaman yang pemainnya tidak dapat giliran tidak punya input; halaman yang
 * menampilkan form petunjuk itulah yang mengirim.
 */
export async function petunjukSemua(halaman: Page[], prefix: string): Promise<void> {
  let nomor = 0;
  for (let putar = 0; putar < 20; putar++) {
    let pengirim: Page | null = null;
    const batas = Date.now() + 10_000;
    while (!pengirim) {
      for (const page of halaman) {
        if (await page.getByTestId("form-petunjuk").isVisible().catch(() => false)) {
          pengirim = page;
          break;
        }
      }
      if (pengirim) break;
      const pita = await Promise.all(halaman.map(teksPita));
      if (pita.every((t) => t.includes("Voting"))) return;
      if (Date.now() > batas) throw new Error("Tidak ada halaman yang mendapat giliran petunjuk.");
      await tunggu(60);
    }

    nomor += 1;
    const teks = `${prefix}-${nomor}`;
    await pengirim.getByTestId("form-petunjuk").locator("input").fill(teks);
    await pengirim.getByRole("button", { name: "Kirim petunjuk" }).click();

    const batasKirim = Date.now() + 10_000;
    for (;;) {
      const pita = await teksPita(pengirim);
      const teksTampil = await pengirim
        .getByTestId("teks-petunjuk")
        .filter({ hasText: teks })
        .count()
        .catch(() => 0);
      const formMasih = await pengirim
        .getByTestId("form-petunjuk")
        .isVisible()
        .catch(() => false);
      if (pita.includes("Voting") || (teksTampil > 0 && !formMasih)) break;
      if (Date.now() > batasKirim) throw new Error(`Petunjuk ${teks} tidak terkirim.`);
      await tunggu(50);
    }
  }
  throw new Error("Terlalu banyak putaran petunjuk.");
}

/**
 * Pilih target dan kirim suara dari tiap halaman pemain aktif.
 * `namaTarget` boleh nama pemain atau "Lanjut" (pilihan lanjut babak).
 * Halaman tanpa tombol Kirim suara (tereliminasi atau penonton) dilewati.
 * Halaman milik target memilih pilihan pertama yang tersedia karena tidak bisa
 * memilih diri sendiri.
 */
export async function suaraSemua(halaman: Page[], namaTarget: string): Promise<void> {
  for (const page of halaman) {
    const form = page.getByTestId("fase-voting");
    if (!(await form.isVisible().catch(() => false))) continue;
    const tombolKirim = page.getByRole("button", { name: "Kirim suara" });
    if ((await tombolKirim.count()) === 0) continue;

    if (namaTarget.toLowerCase() === "lanjut") {
      await form.getByTestId("pilihan-lanjut").click();
    } else {
      const tombolTarget = form.getByRole("button", { name: namaTarget, exact: true });
      if ((await tombolTarget.count()) > 0) {
        await tombolTarget.click();
      } else {
        await page.getByTestId("pilihan-suara").first().click();
      }
    }
    await tombolKirim.click();
    await tunggu(40);
  }
  for (const page of halaman) {
    await expect(page.getByTestId("fase-hasil")).toBeVisible({ timeout: 10_000 });
  }
}

export async function ambilPlayerId(page: Page, kode: string): Promise<string> {
  return page.evaluate((k) => {
    const mentah = localStorage.getItem(`bisik:sesi:${k}`);
    if (!mentah) throw new Error("sesi tidak ada di localStorage");
    return (JSON.parse(mentah) as { playerId: string }).playerId;
  }, kode);
}
