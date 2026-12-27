import { test, expect, type Page } from "@playwright/test";
import {
  ambilPlayerId,
  buatRoomDenganPemain,
  kataDiKartu,
  mulaiPermainan,
  NAMA_BAWAAN,
  petunjukSemua,
  suaraSemua,
} from "./helpers";

const NAMA = NAMA_BAWAAN.slice(0, 4);

test("warga menang: kartu rahasia, petunjuk, voting, pengumuman final", async ({ browser }) => {
  const { halaman, konteks, kode } = await buatRoomDenganPemain(browser, 4);
  try {
    await mulaiPermainan(halaman);

    for (const page of halaman) {
      // kartu masih tertutup: kata belum ada di DOM
      await expect(page.getByTestId("kata")).toHaveCount(0);
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
    }

    const kata: string[] = [];
    for (const page of halaman) kata.push(await kataDiKartu(page));

    const hitung = new Map<string, number>();
    for (const k of kata) hitung.set(k, (hitung.get(k) ?? 0) + 1);
    expect([...hitung.values()].sort()).toEqual([1, 3]);
    const kataWarga = [...hitung.entries()].find(([, n]) => n === 3)![0];
    const kataMataMata = [...hitung.entries()].find(([, n]) => n === 1)![0];
    const indeksSpy = kata.findIndex((k) => k === kataMataMata);
    const namaSpy = NAMA[indeksSpy];

    for (const page of halaman) {
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
      await expect(page.getByTestId("kata")).toHaveCount(0);
    }

    await petunjukSemua(halaman, "petunjuk");
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Voting");
    }

    await suaraSemua(halaman, namaSpy);

    for (const page of halaman) {
      await expect(page.getByTestId("pemenang")).toHaveText("Warga menang");
      await expect(page.getByTestId("nama-mata-mata")).toHaveText(`Mata-mata: ${namaSpy}`);
      await expect(page.getByTestId("kata-warga")).toHaveText(kataWarga);
      await expect(page.getByTestId("kata-mata-mata")).toHaveText(kataMataMata);
      // kata tampil permanen di kartu setelah final
      await expect(page.getByTestId("kata")).toBeVisible();
      await expect(page.getByTestId("peringkat")).toHaveCount(4);
    }

    for (let i = 0; i < halaman.length; i++) {
      const page = halaman[i];
      await expect(page.getByTestId("kata")).toHaveText(kata[i]);
      // skor: warga +2, mata-mata 0
      const playerId = await ambilPlayerId(page, kode);
      const skor = page.locator(
        `[data-testid="peringkat"][data-player-id="${playerId}"] [data-testid="skor-peringkat"]`,
      );
      await expect(skor).toHaveText(i === indeksSpy ? "0" : "2");
    }

    // host melihat tombol Main lagi, pemain lain menunggu
    await expect(halaman[0].getByRole("button", { name: "Main lagi" })).toBeEnabled();
    for (const page of halaman.slice(1)) {
      await expect(page.getByRole("button", { name: "Main lagi" })).toHaveCount(0);
      await expect(page.getByText("Menunggu host memulai lagi…")).toBeVisible();
    }
    for (const page of halaman) {
      await expect(page.getByRole("button", { name: "Keluar room" })).toBeEnabled();
    }

    // Pemain non-host keluar dari hasil final: kembali ke beranda, namanya tetap
    // diarsipkan di papan peringkat, dan host butuh pemain terhubung lagi untuk main lagi.
    await halaman[1].getByRole("button", { name: "Keluar room" }).click();
    await halaman[1].waitForURL((url) => url.pathname === "/");
    await expect(halaman[1].getByRole("button", { name: "Buat room" })).toBeVisible();
    expect(
      await halaman[1].evaluate((k) => localStorage.getItem(`bisik:sesi:${k}`), kode),
    ).toBeNull();

    for (const page of [halaman[0], halaman[2], halaman[3]]) {
      await expect(page.getByTestId("peringkat")).toHaveCount(4);
      await expect(page.getByTestId("peringkat").filter({ hasText: NAMA[1] })).toHaveCount(1);
      await expect(page.getByTestId("pemain-game").filter({ hasText: NAMA[1] })).toContainText(
        "Terputus",
      );
    }
    await expect(halaman[0].getByRole("button", { name: "Main lagi" })).toBeDisabled();
    await expect(
      halaman[0].getByText("Butuh 1 pemain terhubung lagi untuk main lagi."),
    ).toBeVisible();
  } finally {
    for (const c of konteks) await c.close();
  }
});

test("mata-mata menang: babak berikutnya, eliminasi warga, lalu main lagi", async ({ browser }) => {
  const { halaman, konteks, kode } = await buatRoomDenganPemain(browser, 4);
  try {
    await mulaiPermainan(halaman);
    const kata: string[] = [];
    for (const page of halaman) kata.push(await kataDiKartu(page));
    const hitung = new Map<string, number>();
    for (const k of kata) hitung.set(k, (hitung.get(k) ?? 0) + 1);
    const kataMataMata = [...hitung.entries()].find(([, n]) => n === 1)![0];
    const indeksSpy = kata.findIndex((k) => k === kataMataMata);
    const indeksWarga = [0, 1, 2, 3].filter((i) => i !== indeksSpy);
    const namaSpy = NAMA[indeksSpy];
    const namaWarga1 = NAMA[indeksWarga[0]];
    const namaWarga2 = NAMA[indeksWarga[1]];
    const halamanTereliminasi = halaman[indeksWarga[0]];
    const idSpy = await ambilPlayerId(halaman[indeksSpy], kode);

    // Babak 1: petunjuk lalu voting ke warga pertama
    await petunjukSemua(halaman, "babak1");
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Voting");
    }
    await suaraSemua(halaman, namaWarga1);

    for (const page of halaman) {
      await expect(page.getByTestId("eliminasi")).toHaveText(`${namaWarga1} tereliminasi`);
      await expect(page.getByTestId("peran-terbuka")).toHaveText("Warga");
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      // bukan final: kartu belum terbuka permanen
      await expect(page.getByTestId("kata")).toHaveCount(0);
    }
    await expect(halaman[0].getByRole("button", { name: "Babak berikutnya" })).toBeVisible();
    for (const page of halaman.slice(1)) {
      await expect(page.getByText("Menunggu host melanjutkan…")).toBeVisible();
    }

    // Host lanjut ke babak 2
    await halaman[0].getByRole("button", { name: "Babak berikutnya" }).click();
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 2 · Petunjuk");
      await expect(page.getByTestId("baris-giliran")).toHaveCount(3);
    }
    // pemain tereliminasi hanya menonton: tidak ada input/tombol aksi
    await expect(halamanTereliminasi.getByTestId("form-petunjuk")).toHaveCount(0);
    await expect(halamanTereliminasi.getByRole("button", { name: "Kirim petunjuk" })).toHaveCount(0);

    // Babak 2: petunjuk 3 pemain aktif, lalu voting ke warga kedua
    await petunjukSemua(halaman, "babak2");
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 2 · Voting");
    }
    await expect(halamanTereliminasi.getByTestId("fase-voting")).toBeVisible();
    await expect(halamanTereliminasi.getByRole("button", { name: "Kirim suara" })).toHaveCount(0);
    await expect(halamanTereliminasi.getByTestId("pilihan-suara")).toHaveCount(0);
    await suaraSemua(halaman, namaWarga2);

    for (const page of halaman) {
      await expect(page.getByTestId("pemenang")).toHaveText("Mata-mata menang");
      await expect(page.getByTestId("nama-mata-mata")).toHaveText(`Mata-mata: ${namaSpy}`);
      await expect(page.getByTestId("kata")).toBeVisible();
      await expect(
        page.locator(
          `[data-testid="peringkat"][data-player-id="${idSpy}"] [data-testid="skor-peringkat"]`,
        ),
      ).toHaveText("5");
      await expect(page.getByTestId("peringkat")).toHaveCount(4);
    }

    // Host main lagi: kembali ke babak 1 petunjuk, 4 pemain terhubung, skor terbawa
    await halaman[0].getByRole("button", { name: "Main lagi" }).click();
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
      await expect(page.getByTestId("daftar-pemain").getByText("Terputus")).toHaveCount(0);
      await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
      await expect(page.getByTestId("kata")).toHaveCount(0);
      await expect(
        page.locator(
          `[data-testid="pemain-game"][data-player-id="${idSpy}"] [data-testid="skor-pemain"]`,
        ),
      ).toHaveText("5");
    }
    await expect(halaman[0].getByTestId("pemain-game")).toHaveCount(4);
    // giliran pertama dimiliki pemain yang terhubung, form petunjuk muncul di satu halaman
    let adaForm = 0;
    for (const page of halaman) {
      if ((await page.getByTestId("form-petunjuk").count()) > 0) adaForm += 1;
    }
    expect(adaForm).toBe(1);
  } finally {
    for (const c of konteks) await c.close();
  }
});

test("lanjut: semua pilih Lanjut, tidak ada eliminasi, babak 2 dengan kata sama", async ({
  browser,
}) => {
  const { halaman, konteks } = await buatRoomDenganPemain(browser, 4);
  try {
    await mulaiPermainan(halaman);
    const kata: string[] = [];
    for (const page of halaman) kata.push(await kataDiKartu(page));

    await petunjukSemua(halaman, "lanjut");
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 1 · Voting");
      await expect(page.getByTestId("pilihan-lanjut")).toBeVisible();
    }

    await suaraSemua(halaman, "Lanjut");
    for (const page of halaman) {
      await expect(page.getByTestId("hasil-lanjut")).toHaveText(
        "Lanjut — tidak ada yang tereliminasi.",
      );
      await expect(page.getByTestId("eliminasi")).toHaveCount(0);
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      await expect(page.getByTestId("baris-suara").filter({ hasText: "Lanjut" })).toHaveCount(4);
    }
    await expect(halaman[0].getByRole("button", { name: "Babak berikutnya" })).toBeVisible();
    for (const page of halaman.slice(1)) {
      await expect(page.getByText("Menunggu host melanjutkan…")).toBeVisible();
    }

    await halaman[0].getByRole("button", { name: "Babak berikutnya" }).click();
    for (const page of halaman) {
      await expect(page.getByTestId("pita-fase")).toContainText("Babak 2 · Petunjuk");
      await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
    }
    for (let i = 0; i < halaman.length; i++) {
      expect(await kataDiKartu(halaman[i])).toBe(kata[i]);
    }
  } finally {
    for (const c of konteks) await c.close();
  }
});

test("kartu bisa ditahan dengan keyboard Space", async ({ browser }) => {
  const { halaman, konteks } = await buatRoomDenganPemain(browser, 4);
  try {
    await mulaiPermainan(halaman);
    const page = halaman[0];
    const kartu = page.getByTestId("kartu-kata");
    await expect(page.getByTestId("kata")).toHaveCount(0);
    await kartu.focus();
    await page.keyboard.down("Space");
    await expect(page.getByTestId("kata")).toBeVisible();
    const kata = (await page.getByTestId("kata").textContent())!.trim();
    expect(kata.length).toBeGreaterThan(0);
    await expect(kartu).toHaveAttribute("data-terbuka", "true");
    await page.keyboard.up("Space");
    await expect(page.getByTestId("kata")).toHaveCount(0);
    await expect(kartu).toHaveAttribute("data-terbuka", "false");

    // fokus hilang juga menutup kartu
    await page.keyboard.down("Enter");
    await expect(page.getByTestId("kata")).toBeVisible();
    await kartu.blur();
    await expect(page.getByTestId("kata")).toHaveCount(0);
    await page.keyboard.up("Enter");
  } finally {
    for (const c of konteks) await c.close();
  }
});

test("refresh di tengah permainan: sesi dan kata tetap, host terlihat terhubung", async ({
  browser,
}) => {
  const { halaman, konteks, kode } = await buatRoomDenganPemain(browser, 4);
  try {
    await mulaiPermainan(halaman);
    const host = halaman[0];
    const lain = halaman[1];
    const kataHost = await kataDiKartu(host);
    const hostId = await ambilPlayerId(host, kode);
    await expect(lain.getByTestId("daftar-pemain").getByText("Terputus")).toHaveCount(0);

    await host.reload();
    await expect(host.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
    await expect(host.getByLabel("Nama")).toHaveCount(0);
    await expect(host.getByRole("button", { name: "Gabung", exact: true })).toHaveCount(0);
    await expect(host.getByTestId("baris-giliran")).toHaveCount(4);

    expect(await kataDiKartu(host)).toBe(kataHost);

    await expect(lain.getByTestId("daftar-pemain").getByText("Terputus")).toHaveCount(0);
    await expect(rowPemain(lain, hostId)).toBeVisible();
    await expect(rowPemain(lain, hostId).getByText("Terputus")).toHaveCount(0);
    // permainan tetap berjalan: tepat satu halaman memegang giliran petunjuk
    let adaForm = 0;
    for (const page of halaman) {
      if ((await page.getByTestId("form-petunjuk").count()) > 0) adaForm += 1;
    }
    expect(adaForm).toBe(1);
  } finally {
    for (const c of konteks) await c.close();
  }
});

function rowPemain(page: Page, playerId: string) {
  return page.locator(`[data-testid="pemain-game"][data-player-id="${playerId}"]`);
}
