import { test, expect } from "@playwright/test";

test("manifest PWA: nama, warna, mode standalone, tiga ikon", async ({ page }) => {
  const res = await page.request.get("/manifest.webmanifest");
  expect(res.ok()).toBe(true);
  const manifest = (await res.json()) as {
    name?: string;
    theme_color?: string;
    display?: string;
    icons?: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };
  expect(manifest.name).toBe("Bisik");
  expect(manifest.theme_color).toBe("#0B1714");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons).toHaveLength(3);
  expect(manifest.icons!.map((x) => x.sizes)).toEqual(["192x192", "512x512", "512x512"]);
  expect(manifest.icons!.some((x) => x.purpose === "maskable")).toBe(true);
});

test("offline lalu pulih: shell tetap tampil dan room tersambung lagi", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  try {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Muat ulang online supaya halaman dikendalikan service worker sebelum diuji offline.
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true);

    await page.getByLabel("Nama").fill("Ani");
    await page.getByRole("button", { name: "Buat room" }).click();
    await page.waitForURL(/\/r\/[A-Z]{4}$/);
    const kodeRoom = page.getByTestId("kode-room");
    await expect(kodeRoom).toBeVisible();
    const kode = (await kodeRoom.textContent())!.trim();

    await ctx.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });

    await expect(
      page.getByText("Kamu sedang offline — sambungkan lagi untuk lanjut main"),
    ).toBeVisible();
    await expect(page).toHaveTitle("Bisik");
    await expect(page.getByTestId("kode-room")).toHaveCount(0);

    await ctx.setOffline(false);
    await expect(page.getByTestId("kode-room")).toHaveText(kode, { timeout: 10_000 });
    await expect(page.getByTestId("pemain")).toHaveCount(1);
  } finally {
    await ctx.close();
  }
});
