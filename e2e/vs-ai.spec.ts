import { test, expect, type Page } from "@playwright/test";

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Buat room dari beranda lewat tombol "Coba vs AI". */
async function buatRoomAi(page: Page, nama: string): Promise<string> {
  await page.goto("/");
  await page.getByLabel("Nama").fill(nama);
  await page.getByRole("button", { name: "Coba vs AI" }).click();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();
  return (await page.getByTestId("kode-room").textContent())!.trim();
}

/** Tunggu sampai snapshot terbaru memenuhi predikat. */
async function tungguSampai(page: Page, cek: () => Promise<boolean>, pesan: string, ms = 12_000) {
  const batas = Date.now() + ms;
  for (;;) {
    if (await cek().catch(() => false)) return;
    if (Date.now() > batas) throw new Error(pesan);
    await tunggu(75);
  }
}

/**
 * Main satu permainan penuh melawan bot: kirim petunjuk saat dapat giliran,
 * pilih target suara saat voting, lanjut babak, sampai pemenang diumumkan.
 */
async function mainkanSampaiFinal(page: Page): Promise<void> {
  const batas = Date.now() + 100_000;
  let votedBabak = -1;

  for (;;) {
    if (Date.now() > batas) throw new Error("Permainan vs AI tidak selesai dalam batas waktu.");

    if (await page.getByTestId("fase-hasil").isVisible().catch(() => false)) {
      if (await page.getByTestId("pemenang").isVisible().catch(() => false)) return;

      const lanjut = page.getByRole("button", { name: "Babak berikutnya" });
      if (await lanjut.isEnabled().catch(() => false)) {
        await lanjut.click();
        await tungguSampai(
          page,
          async () => !(await page.getByTestId("fase-hasil").isVisible().catch(() => false)),
          "Fase hasil tidak berganti setelah menekan Babak berikutnya.",
        );
      } else {
        await tunggu(80);
      }
      continue;
    }

    const formPetunjuk = page.getByTestId("form-petunjuk");
    if (await formPetunjuk.isVisible().catch(() => false)) {
      await formPetunjuk.locator("input").fill("sinyal");
      await page.getByRole("button", { name: "Kirim petunjuk" }).click();
      await tungguSampai(
        page,
        async () =>
          !(await formPetunjuk.isVisible().catch(() => false)) ||
          (await page.getByTestId("fase-voting").isVisible().catch(() => false)),
        "Form petunjuk tidak tertutup setelah dikirim.",
      );
      continue;
    }

    const kirimSuara = page.getByRole("button", { name: "Kirim suara" });
    if (await kirimSuara.isVisible().catch(() => false)) {
      const pita = (await page.getByTestId("pita-fase").textContent().catch(() => "")) ?? "";
      const nomorBabak = Number(pita.match(/Babak (\d+)/)?.[1] ?? 0);
      const status = (await page.getByTestId("fase-voting").textContent().catch(() => "")) ?? "";
      const sudahDikirim = status.includes("Suaramu terkirim");
      const opsi = page.getByTestId("pilihan-suara");

      if (!sudahDikirim && votedBabak !== nomorBabak && (await opsi.count()) > 0) {
        await opsi.first().click();
        if (await kirimSuara.isEnabled().catch(() => false)) {
          await kirimSuara.click();
          votedBabak = nomorBabak;
        }
      }
      await tunggu(80);
      continue;
    }

    // Giliran bot atau host sudah tereliminasi: tunggu snapshot berikutnya.
    await tunggu(80);
  }
}

test("Coba vs AI: lobby terisi AI, hapus dan tambah AI, lalu main penuh melawan bot", async ({
  page,
}) => {
  test.setTimeout(150_000);

  await page.goto("/");
  await page.getByLabel("Nama").fill("Ani");
  await expect(page.getByText(/Langsung dapat 3 pemain AI/)).toBeVisible();
  await page.getByRole("button", { name: "Coba vs AI" }).click();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();

  // 1 host + 3 AI
  await expect(page.getByTestId("pemain")).toHaveCount(4);
  await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(3);
  for (const nama of ["AI-1", "AI-2", "AI-3"]) {
    await expect(page.getByTestId("pemain").filter({ hasText: nama })).toContainText("AI");
  }
  const mulai = page.getByRole("button", { name: "Mulai permainan" });
  await expect(mulai).toBeEnabled();
  await expect(page.getByText(/Butuh \d+ pemain lagi/)).toHaveCount(0);

  // Hapus satu AI: jumlah kurang, tombol mulai mati
  await page.getByRole("button", { name: "Hapus AI-3" }).click();
  await expect(page.getByTestId("pemain")).toHaveCount(3);
  await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(2);
  await expect(mulai).toBeDisabled();
  await expect(page.getByText("Butuh 1 pemain lagi")).toBeVisible();

  // Tambah AI lagi: kembali 4 pemain dan siap mulai
  await page.getByRole("button", { name: "Tambah AI" }).click();
  await expect(page.getByTestId("pemain")).toHaveCount(4);
  await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(3);
  await expect(mulai).toBeEnabled();

  await mulai.click();
  await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
  await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
  // penanda jumlah AI di layar permainan
  await expect(page.locator("header").getByText("3 AI")).toBeVisible();

  await mainkanSampaiFinal(page);

  // Pengumuman final dan papan peringkat lengkap dengan label AI
  await expect(page.getByTestId("pemenang")).toHaveText(/^(Warga|Mata-mata) menang$/);
  await expect(page.getByTestId("peringkat")).toHaveCount(4);
  await expect(page.locator('[data-testid="peringkat"][data-bot="true"]')).toHaveCount(3);
  await expect(page.getByTestId("pemain-game")).toHaveCount(4);
  await expect(page.locator('[data-testid="pemain-game"][data-bot="true"]')).toHaveCount(3);

  // Tombol keluar room juga tersedia di hasil akhir
  const keluar = page.getByRole("button", { name: "Keluar room" });
  await expect(keluar).toBeVisible();
  await expect(keluar).toBeEnabled();

  // Main lagi: bot tetap ikut, babak kembali ke 1
  const mainLagi = page.getByRole("button", { name: "Main lagi" });
  await expect(mainLagi).toBeEnabled();
  await mainLagi.click();
  await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
  await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
  await expect(page.getByTestId("fase-hasil")).toHaveCount(0);
});

test("Coba vs AI: Keluar room dari hasil akhir kembali ke beranda dan menghapus sesi", async ({
  page,
}) => {
  test.setTimeout(150_000);

  const kode = await buatRoomAi(page, "Ani");
  await page.getByRole("button", { name: "Mulai permainan" }).click();
  await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");

  await mainkanSampaiFinal(page);
  await expect(page.getByTestId("pemenang")).toHaveText(/^(Warga|Mata-mata) menang$/);

  const keluar = page.getByRole("button", { name: "Keluar room" });
  await expect(keluar).toBeVisible();
  await expect(keluar).toBeEnabled();
  await keluar.click();

  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.getByRole("button", { name: "Buat room" })).toBeVisible();
  await expect(page.getByTestId("fase-hasil")).toHaveCount(0);
  expect(await page.evaluate((k) => localStorage.getItem(`bisik:sesi:${k}`), kode)).toBeNull();
});

test("lobby campuran: hanya host yang melihat tombol tambah dan hapus AI", async ({ browser }) => {
  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const kode = await buatRoomAi(host, "Ani");
  try {
    const tamuCtx = await browser.newContext();
    const tamu = await tamuCtx.newPage();
    await tamu.goto(`/r/${kode}`);
    await tamu.getByLabel("Nama").fill("Budi");
    await tamu.getByRole("button", { name: "Gabung", exact: true }).click();

    for (const page of [host, tamu]) {
      await expect(page.getByTestId("pemain")).toHaveCount(5);
      await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(3);
    }
    await expect(host.getByRole("button", { name: "Tambah AI" })).toBeVisible();
    await expect(host.getByRole("button", { name: "Hapus AI-1" })).toBeVisible();
    await expect(tamu.getByRole("button", { name: "Tambah AI" })).toHaveCount(0);
    await expect(tamu.getByTestId("hapus-bot")).toHaveCount(0);
    await expect(tamu.getByText("Menunggu host memulai…")).toBeVisible();
    // tamu melihat label AI di daftar
    await expect(tamu.getByTestId("pemain").filter({ hasText: "AI-2" })).toContainText("AI");

    // host hapus satu AI: tamu ikut melihat daftar terbaru tanpa reload
    await host.getByRole("button", { name: "Hapus AI-1" }).click();
    for (const page of [host, tamu]) {
      await expect(page.getByTestId("pemain")).toHaveCount(4);
      await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(2);
    }
    // 2 manusia + 2 AI = tetap bisa mulai
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeEnabled();

    // host tambah AI lagi
    await host.getByRole("button", { name: "Tambah AI" }).click();
    for (const page of [host, tamu]) {
      await expect(page.getByTestId("pemain")).toHaveCount(5);
      await expect(page.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(3);
    }
    await tamuCtx.close();
  } finally {
    await hostCtx.close();
  }
});
