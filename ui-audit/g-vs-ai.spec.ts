import { expect, test, type Browser, type Page } from "@playwright/test";
import { buatKonteks, tangkap, tunggu } from "./alat";

async function tungguSampai(page: Page, cek: () => Promise<boolean>, pesan: string, ms = 20_000) {
  const batas = Date.now() + ms;
  for (;;) {
    if (await cek().catch(() => false)) return;
    if (Date.now() > batas) throw new Error(pesan);
    await tunggu(80);
  }
}

async function pita(page: Page): Promise<string> {
  return (await page.getByTestId("pita-fase").textContent().catch(() => "")) ?? "";
}

/** Main satu babak melawan bot sambil menangkap layar petunjuk dan voting pada babak 1. */
async function mainkanSambilTangkap(
  page: Page,
  opsi: { tangkapPetunjuk: boolean; tangkapVoting: boolean },
): Promise<void> {
  let sudahPetunjuk = !opsi.tangkapPetunjuk;
  let sudahVoting = !opsi.tangkapVoting;
  let votedBabak = -1;
  const batas = Date.now() + 120_000;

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

    const teksPita = await pita(page);
    const babak = Number(teksPita.match(/Babak (\d+)/)?.[1] ?? 0);

    if (babak === 1 && teksPita.includes("Petunjuk") && !sudahPetunjuk) {
      const selesai = await page
        .locator('[data-testid="baris-giliran"][data-selesai="true"]')
        .count();
      if (selesai >= 1) {
        await tangkap(page, {
          grup: "G",
          nama: "vs-ai-petunjuk",
          judul: "Babak petunjuk melawan AI",
          deskripsi:
            "Satu pemain manusia ditemani tiga bot. Petunjuk yang sudah dikirim tampil di daftar giliran, nama bot memakai token dan lencana AI, dan giliran yang sedang berjalan ditandai.",
        });
        sudahPetunjuk = true;
        continue;
      }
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
      if (babak === 1 && !sudahVoting) {
        // Petunjuk manusia dan ketiga bot harus terbaca semua di layar voting.
        const petunjukDiri = page
          .getByTestId("kartu-diri")
          .getByTestId("teks-petunjuk-voting");
        await expect(petunjukDiri).not.toBeEmpty();
        const kartuAi = page
          .getByTestId("pilihan-suara")
          .filter({ has: page.locator(".tag-ai") });
        await expect(kartuAi).toHaveCount(3);
        for (let i = 0; i < 3; i++) {
          const kutipan = kartuAi.nth(i).getByTestId("petunjuk-target");
          const isi = ((await kutipan.textContent()) ?? "").trim();
          expect(isi.length).toBeGreaterThan(0);
          expect(isi).not.toBe("belum ada petunjuk");
        }
        await tangkap(page, {
          grup: "G",
          nama: "vs-ai-voting",
          judul: "Voting melawan AI",
          deskripsi:
            "Fase voting di babak pertama: petunjuk manusia dan ketiga bot tampil di kartu masing-masing, setiap pilihan bot punya lencana AI, dan penghitung suara menunjukkan berapa pemain yang sudah memilih. Bot memilih bergiliran dengan jeda singkat.",
        });
        sudahVoting = true;
        continue;
      }
      const status = (await page.getByTestId("fase-voting").textContent().catch(() => "")) ?? "";
      const sudahDikirim = status.includes("Suaramu terkirim");
      const opsiSuara = page.getByTestId("pilihan-suara");
      if (!sudahDikirim && votedBabak !== babak && (await opsiSuara.count()) > 0) {
        await opsiSuara.first().click();
        if (await kirimSuara.isEnabled().catch(() => false)) {
          await kirimSuara.click();
          votedBabak = babak;
        }
      }
      await tunggu(80);
      continue;
    }

    await tunggu(80);
  }
}

async function buatRoomAi(browser: Browser, nama: string): Promise<{
  ctx: Awaited<ReturnType<typeof buatKonteks>>;
  page: Page;
  kode: string;
}> {
  const ctx = await buatKonteks(browser);
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByLabel("Nama").fill(nama);
  await page.getByRole("button", { name: "Coba vs AI" }).click();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();
  const kode = (await page.getByTestId("kode-room").textContent())!.trim();
  return { ctx, page, kode };
}

test("G. Lawan AI: dari beranda sampai hasil akhir", async ({ browser }) => {
  test.setTimeout(240_000);

  // Beranda dengan nama terisi: dua pilihan, Buat room dan Coba vs AI.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByLabel("Nama").fill("Ani");
    await tangkap(page, {
      grup: "G",
      nama: "beranda-coba-vs-ai",
      judul: "Beranda: pilihan Coba vs AI",
      deskripsi:
        "Form buat room sekarang punya dua tombol: Buat room seperti biasa, dan Coba vs AI bergaya kuningan dengan keterangan bahwa room langsung berisi 3 pemain AI yang jumlahnya masih bisa diatur di lobby.",
    });
    await ctx.close();
  }

  const { ctx: hostCtx, page: host, kode } = await buatRoomAi(browser, "Ani");
  let tamuCtx: Awaited<ReturnType<typeof buatKonteks>> | null = null;

  try {
    await expect(host.getByTestId("pemain")).toHaveCount(4);
    await expect(host.locator('[data-testid="pemain"][data-bot="true"]')).toHaveCount(3);
    await tangkap(host, {
      grup: "G",
      nama: "vs-ai-lobby-host",
      judul: "Lobby host + 3 AI",
      deskripsi:
        "Setelah menekan Coba vs AI, room langsung berisi host dan tiga bot (AI-1 sampai AI-3). Tiap bot punya label AI dan tombol Hapus, dan di bawah daftar ada tombol Tambah AI. Tombol Mulai permainan sudah aktif.",
    });

    // Tamu manusia bergabung: 2 manusia + 3 AI.
    tamuCtx = await buatKonteks(browser);
    const tamu = await tamuCtx.newPage();
    await tamu.goto(`/r/${kode}`);
    await tamu.getByLabel("Nama").fill("Budi");
    await tamu.getByRole("button", { name: "Gabung", exact: true }).click();
    await expect(tamu.getByTestId("kode-room")).toHaveText(kode);
    await expect(tamu.getByTestId("pemain")).toHaveCount(5);
    await expect(host.getByTestId("pemain")).toHaveCount(5);
    await expect(tamu.getByRole("button", { name: "Tambah AI" })).toHaveCount(0);
    await tangkap(tamu, {
      grup: "G",
      nama: "vs-ai-lobby-campuran-tamu",
      judul: "Lobby campuran dari sisi tamu",
      deskripsi:
        "Tamu manusia bergabung ke room berisi host dan tiga AI. Tamu melihat label AI di daftar, tetapi tombol Tambah AI dan Hapus hanya muncul untuk host; tamu menunggu host memulai.",
    });

    // Host kurangi dua AI supaya pemain terhubung tinggal 3.
    await host.getByRole("button", { name: "Hapus AI-1" }).click();
    await expect(host.getByTestId("pemain")).toHaveCount(4);
    await host.getByRole("button", { name: "Hapus AI-2" }).click();
    await expect(host.getByTestId("pemain")).toHaveCount(3);
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeDisabled();
    await expect(host.getByText("Butuh 1 pemain lagi")).toBeVisible();
    await tangkap(host, {
      grup: "G",
      nama: "vs-ai-lobby-kurang-satu",
      judul: "Lobby setelah dua AI dihapus",
      deskripsi:
        "Host menghapus dua bot sampai tersisa dua manusia dan satu AI. Tombol Mulai permainan kembali terkunci dan muncul keterangan Butuh 1 pemain lagi.",
    });

    // Tambah AI lagi: kembali 5 pemain (2 manusia + 3 AI).
    await host.getByRole("button", { name: "Tambah AI" }).click();
    await host.getByRole("button", { name: "Tambah AI" }).click();
    await expect(host.getByTestId("pemain")).toHaveCount(5);
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeEnabled();

    // Tamu keluar supaya host main sendiri melawan tiga AI.
    await tamu.getByRole("button", { name: "Keluar room" }).click();
    await expect(host.getByTestId("pemain")).toHaveCount(4);
    await tamuCtx.close();
    tamuCtx = null;

    await host.getByRole("button", { name: "Mulai permainan" }).click();
    await expect(host.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
    await expect(host.getByTestId("baris-giliran")).toHaveCount(4);

    await mainkanSambilTangkap(host, { tangkapPetunjuk: true, tangkapVoting: true });

    await expect(host.getByTestId("pemenang")).toHaveText(/^(Warga|Mata-mata) menang$/);
    await expect(host.getByTestId("peringkat")).toHaveCount(4);
    await expect(host.locator('[data-testid="peringkat"][data-bot="true"]')).toHaveCount(3);
    await tangkap(host, {
      grup: "G",
      nama: "vs-ai-hasil-final",
      judul: "Hasil akhir melawan AI",
      deskripsi:
        "Pemenang diumumkan, papan suara dan peringkat menampilkan empat peserta dengan label AI pada bot. Host mendapat tombol Main lagi dan semua pemain melihat tombol Keluar room; bot ikut lagi di permainan berikutnya.",
    });

    await host.getByRole("button", { name: "Main lagi" }).click();
    await expect(host.getByTestId("pita-fase")).toContainText("Babak 1 · Petunjuk");
    await tangkap(host, {
      grup: "G",
      nama: "vs-ai-main-lagi",
      judul: "Main lagi melawan AI",
      deskripsi:
        "Setelah Main lagi, babak kembali ke 1 dengan empat peserta yang sama: host dan tiga bot. Bot tidak pernah menjadi host.",
    });
  } finally {
    await hostCtx.close().catch(() => {});
    if (tamuCtx) await tamuCtx.close().catch(() => {});
  }
});
