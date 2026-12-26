import { test, expect, type Page, type BrowserContext } from "@playwright/test";

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:8787";

async function buatRoomLewatUi(page: Page, nama: string): Promise<string> {
  await page.goto("/");
  await page.getByLabel("Nama").fill(nama);
  await page.getByRole("button", { name: "Buat room" }).click();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();
  return (await page.getByTestId("kode-room").textContent())!.trim();
}

async function gabungLewatTautan(page: Page, kode: string, nama: string): Promise<void> {
  await page.goto(`/r/${kode}`);
  await page.getByLabel("Nama").fill(nama);
  await page.getByRole("button", { name: "Gabung", exact: true }).click();
}

async function pastikan(context: BrowserContext): Promise<void> {
  await context.close();
}

test("host membuat room, tiga pemain gabung lewat tautan, semua melihat lobby yang sama", async ({
  browser,
}) => {
  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const kode = await buatRoomLewatUi(host, "Ani");

  await expect(host).toHaveURL(new RegExp(`/r/${kode}$`));
  await expect(host.getByTestId("kode-room")).toHaveText(kode);
  await expect(host.getByTestId("pemain")).toHaveCount(1);
  await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeDisabled();
  await expect(host.getByText(/Butuh 3 pemain lagi/)).toBeVisible();

  const namaLain = ["Budi", "Citra", "Dewi"];
  const konteks: BrowserContext[] = [hostCtx];
  const halaman: Page[] = [host];
  for (const nama of namaLain) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await gabungLewatTautan(page, kode, nama);
    konteks.push(ctx);
    halaman.push(page);
  }

  for (const page of halaman) {
    await expect(page.getByTestId("pemain")).toHaveCount(4);
  }
  for (const page of halaman) {
    await expect(page.getByText("Ani", { exact: true })).toBeVisible();
    await expect(page.getByText("Budi", { exact: true })).toBeVisible();
    await expect(page.getByText("Citra", { exact: true })).toBeVisible();
    await expect(page.getByText("Dewi", { exact: true })).toBeVisible();
  }

  const tombolMulai = host.getByRole("button", { name: "Mulai permainan" });
  await expect(tombolMulai).toBeEnabled();
  for (const page of halaman.slice(1)) {
    await expect(page.getByRole("button", { name: "Mulai permainan" })).toHaveCount(0);
    await expect(page.getByText("Menunggu host memulai…")).toBeVisible();
  }

  // Tanpa reload: host dan pemain tetap di lobby yang sama
  await expect(host.getByTestId("kode-room")).toHaveText(kode);
  for (const ctx of konteks) await pastikan(ctx);
});

test("refresh host dan satu pemain di lobby: sesi dipulihkan otomatis tanpa form gabung", async ({
  browser,
}) => {
  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const kode = await buatRoomLewatUi(host, "Ani");

  const budiCtx = await browser.newContext();
  const budi = await budiCtx.newPage();
  await gabungLewatTautan(budi, kode, "Budi");
  await expect(budi.getByTestId("pemain")).toHaveCount(2);

  await host.reload();
  await budi.reload();

  for (const page of [host, budi]) {
    await expect(page.getByTestId("kode-room")).toHaveText(kode);
    await expect(page.getByTestId("pemain")).toHaveCount(2);
    await expect(page.getByText("Ani", { exact: true })).toBeVisible();
    await expect(page.getByText("Budi", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gabung", exact: true })).toHaveCount(0);
    await expect(page.getByLabel("Nama")).toHaveCount(0);
  }
  await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeVisible();
  await expect(budi.getByText("Menunggu host memulai…")).toBeVisible();

  await hostCtx.close();
  await budiCtx.close();
});

test("kode tak dikenal: pesan Room tidak ditemukan tampil dan form gabung tetap ada", async ({
  page,
}) => {
  await page.goto("/r/ZZZZ");
  await expect(page.getByText("Room tidak ditemukan.")).toBeVisible();
  await expect(page.getByLabel("Kode room")).toHaveValue("ZZZZ");
  await expect(page.getByLabel("Nama")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gabung", exact: true })).toBeVisible();

  // Menekan Gabung di room yang tidak ada tidak boleh menahan pemain di layar menunggu.
  await page.getByLabel("Nama").fill("Budi");
  await page.getByRole("button", { name: "Gabung", exact: true }).click();
  await expect(page.getByLabel("Nama")).toHaveValue("Budi");
  await expect(page.getByRole("button", { name: "Gabung", exact: true })).toBeEnabled();
  await expect(page.getByText("Room tidak ditemukan.")).toBeVisible();
  await expect(page.getByText("Menyambung ulang…")).toHaveCount(0);
});

test("dua kali submit cepat hanya membuat satu room", async ({ page }) => {
  let jumlah = 0;
  page.on("request", (req) => {
    if (req.method() === "POST" && new URL(req.url()).pathname === "/api/rooms") jumlah += 1;
  });
  await page.route("**/api/rooms", async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue();
  });

  await page.goto("/");
  await page.getByLabel("Nama").fill("Ani");
  await page.getByRole("button", { name: "Buat room" }).evaluate((tombol) => {
    const form = tombol.closest("form") as HTMLFormElement | null;
    form?.requestSubmit();
    form?.requestSubmit();
  });
  await expect(page.getByRole("button", { name: "Membuat room…" })).toBeDisabled();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();
  expect(jumlah).toBe(1);
});

test("sesi basi: resume gagal, sesi dihapus, form gabung muncul terisi kode, lalu bisa gabung", async ({
  browser,
}) => {
  const res = await fetch(`${BASE}/api/rooms`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nama: "Pembuat" }),
  });
  expect(res.status).toBe(200);
  const { kode } = (await res.json()) as { kode: string };

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  // Buka origin dulu supaya localStorage bisa ditimpa sebelum aplikasi dimuat ulang.
  await page.goto("/");
  await page.evaluate((k) => {
    localStorage.setItem(`bisik:sesi:${k}`, JSON.stringify({ playerId: "palsu", token: "salah" }));
  }, kode);

  await page.goto(`/r/${kode}`);
  await expect(page.getByText("Sesi tidak dikenali. Silakan gabung lagi.")).toBeVisible();
  await expect(page.getByLabel("Kode room")).toHaveValue(kode);
  await expect(page.getByLabel("Kode room")).toHaveAttribute("readonly");
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(`bisik:sesi:${k}`), kode))
    .toBeNull();

  await page.getByLabel("Nama").fill("Budi");
  await page.getByRole("button", { name: "Gabung", exact: true }).click();
  await expect(page.getByTestId("kode-room")).toHaveText(kode);
  await expect(page.getByTestId("pemain")).toHaveCount(2);
  await expect(page.getByText("Budi", { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((k) => {
        const isi = localStorage.getItem(`bisik:sesi:${k}`);
        return isi ? (JSON.parse(isi) as { playerId?: string }).playerId : null;
      }, kode),
    )
    .not.toBe("palsu");

  await ctx.close();
});
