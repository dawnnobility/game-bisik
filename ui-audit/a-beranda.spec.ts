import { expect, test } from "@playwright/test";
import { PESAN_GALAT } from "../shared/protocol";
import {
  BASE,
  buatKonteks,
  buatRoomAudit,
  mulaiPermainanAudit,
  tangkap,
  tutupRoom,
} from "./alat";

test("A. Beranda: form, validasi lokal, alamat salah, error server", async ({ browser }) => {
  // Beranda kosong lalu validasi nama kosong.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Bisik", exact: true })).toBeVisible();
    await tangkap(page, {
      grup: "A",
      nama: "beranda-kosong",
      judul: "Beranda kosong",
      deskripsi:
        "Layar depan saat baru dibuka: judul Bisik, form buat room dengan pilihan Buat room dan Coba vs AI, serta form masuk pakai kode. Belum ada isian atau pesan.",
    });

    await page.getByRole("button", { name: "Buat room" }).click();
    await expect(page.getByTestId("galat")).toHaveText("Isi nama dulu, ya.");
    await tangkap(page, {
      grup: "A",
      nama: "beranda-nama-kosong",
      judul: "Buat room tanpa nama",
      deskripsi:
        "Menekan Buat room dengan nama kosong memunculkan pesan Isi nama dulu, ya. di form buat room.",
    });
    await ctx.close();
  }

  // Tombol sedang menunggu jawaban server saat membuat room.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    let lanjutkan: (() => void) | null = null;
    const tertahan = new Promise<void>((r) => {
      lanjutkan = r;
    });
    await page.route("**/api/rooms", async (route) => {
      await tertahan;
      await route.continue();
    });
    await page.goto("/");
    await page.getByLabel("Nama").fill("Ani");
    await page.getByRole("button", { name: "Buat room" }).click();
    const tombolMenunggu = page.getByRole("button", { name: "Membuat room…" });
    await expect(tombolMenunggu).toBeVisible();
    await expect(tombolMenunggu).toBeDisabled();
    await tangkap(page, {
      grup: "A",
      nama: "beranda-membuat-room",
      judul: "Sedang membuat room",
      deskripsi:
        "Setelah Buat room ditekan, tombol berubah menjadi Membuat room… dan terkunci sambil menunggu jawaban server, jadi tekanan kedua tidak mengirim permintaan baru.",
    });
    lanjutkan!();
    await page.waitForURL(/\/r\/[A-Z]{4}$/);
    await ctx.close();
  }

  // Kode room kurang dari 4 huruf.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.locator("#kode").fill("AB");
    const formKode = page.locator("form").filter({ has: page.locator("#kode") });
    await formKode.getByRole("button", { name: "Gabung" }).click();
    await expect(page.getByTestId("galat")).toHaveText("Kode room harus 4 huruf, tanpa angka.");
    await tangkap(page, {
      grup: "A",
      nama: "beranda-kode-kurang",
      judul: "Kode room kurang dari 4 huruf",
      deskripsi:
        "Kode AB ditolak di klien sebelum menyentuh server. Pesan Kode room harus 4 huruf, tanpa angka. muncul di bawah kolom kode.",
    });
    await ctx.close();
  }

  // Alamat room tidak sah.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/r/ABC");
    await expect(page.getByText("Room tidak ditemukan.", { exact: true })).toBeVisible();
    await tangkap(page, {
      grup: "A",
      nama: "alamat-room-tidak-valid",
      judul: "Alamat room tidak valid (/r/ABC)",
      deskripsi:
        "Membuka alamat dengan kode kurang dari 4 huruf. Beranda menampilkan peringatan Room tidak ditemukan. dengan tautan Kembali ke beranda; kedua form tetap bisa dipakai.",
    });
    await ctx.close();
  }

  // Tautan /r/ZZZZ untuk room yang tidak ada: form, nama kosong, lalu ditolak server.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/r/ZZZZ");
    await expect(page.getByRole("heading", { name: "Gabung ke room" })).toBeVisible();
    await tangkap(page, {
      grup: "A",
      nama: "gabung-lewat-tautan",
      judul: "Layar gabung lewat tautan /r/ZZZZ",
      deskripsi:
        "Tautan undangan membuka form gabung dengan kode room terisi otomatis dan terkunci. Pemain hanya perlu mengisi nama.",
    });

    await page.getByRole("button", { name: "Gabung", exact: true }).click();
    await expect(page.getByTestId("galat")).toHaveText("Isi nama dulu, ya.");
    await tangkap(page, {
      grup: "A",
      nama: "gabung-nama-kosong",
      judul: "Gabung tanpa nama",
      deskripsi:
        "Menekan Gabung dengan nama kosong memunculkan pesan Isi nama dulu, ya. di layar gabung; kode room tetap terisi.",
    });

    await page.getByLabel("Nama").fill("Budi");
    await page.getByRole("button", { name: "Gabung", exact: true }).click();
    await expect(page.getByTestId("galat")).toHaveText(PESAN_GALAT.ROOM_NOT_FOUND);
    await expect(page.getByText("Menyambung ulang…")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Gabung", exact: true })).toBeEnabled();
    await tangkap(page, {
      grup: "A",
      nama: "gabung-room-tidak-ada",
      judul: "Room tidak ada: Room tidak ditemukan.",
      deskripsi:
        "Room ZZZZ tidak ada. Setelah Gabung ditekan, server menolak, pesan Room tidak ditemukan. muncul di form, dan tidak ada indikator Menyambung ulang yang menggantung.",
    });
    await ctx.close();
  }

  // Nama yang sudah dipakai di room.
  {
    const room = await buatRoomAudit(browser, 1);
    try {
      const ctx = await buatKonteks(browser);
      const page = await ctx.newPage();
      await page.goto(`/r/${room.kode}`);
      await page.getByLabel("Nama").fill("Ani");
      await page.getByRole("button", { name: "Gabung", exact: true }).click();
      await expect(page.getByTestId("galat")).toHaveText(PESAN_GALAT.NAME_TAKEN);
      await tangkap(page, {
        grup: "A",
        nama: "gabung-nama-terpakai",
        judul: "Nama sudah dipakai di room",
        deskripsi:
          "Pemain baru mencoba gabung dengan nama Ani, milik host. Pendaftaran ditolak dengan pesan Nama itu sudah dipakai di room ini. dan form tetap terbuka.",
      });
      await ctx.close();
    } finally {
      await tutupRoom(room);
    }
  }

  // Gabung saat permainan sudah berjalan.
  {
    const room = await buatRoomAudit(browser, 4);
    try {
      await mulaiPermainanAudit(room.halaman);
      const ctx = await buatKonteks(browser);
      const page = await ctx.newPage();
      await page.goto(`/r/${room.kode}`);
      await page.getByLabel("Nama").fill("Eka");
      await page.getByRole("button", { name: "Gabung", exact: true }).click();
      await expect(page.getByTestId("galat")).toHaveText(PESAN_GALAT.GAME_IN_PROGRESS);
      await tangkap(page, {
        grup: "A",
        nama: "gabung-saat-bermain",
        judul: "Gabung ditolak: permainan sedang berjalan",
        deskripsi:
          "Room sudah masuk Babak 1. Pemain baru ditolak dengan pesan Permainan sedang berjalan. Tunggu sampai selesai untuk gabung. dan form gabung tetap terbuka.",
      });
      await ctx.close();
    } finally {
      await tutupRoom(room);
    }
  }

  // Sesi lama yang tidak dikenali server.
  {
    const res = await fetch(`${BASE}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Pembuat" }),
    });
    expect(res.status).toBe(200);
    const { kode } = (await res.json()) as { kode: string };
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.evaluate(
      (k) =>
        localStorage.setItem(
          `bisik:sesi:${k}`,
          JSON.stringify({ playerId: "palsu", token: "salah" }),
        ),
      kode,
    );
    await page.goto(`/r/${kode}`);
    await expect(page.getByTestId("galat")).toHaveText(PESAN_GALAT.UNKNOWN_SESSION);
    await expect(page.getByLabel("Kode room")).toHaveValue(kode);
    await tangkap(page, {
      grup: "A",
      nama: "sesi-tidak-dikenali",
      judul: "Sesi lama tidak dikenali",
      deskripsi:
        "Browser masih menyimpan sesi untuk room ini, tetapi tokennya tidak berlaku. Aplikasi membuang sesi lama, menampilkan pesan Sesi tidak dikenali. Silakan gabung lagi., lalu membuka form gabung dengan kode terisi.",
    });
    await ctx.close();
  }

  // Layar tunggu saat sesi lama dipulihkan.
  {
    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto("/");
    await page.getByLabel("Nama").fill("Ani");
    await page.getByRole("button", { name: "Buat room" }).click();
    await page.waitForURL(/\/r\/[A-Z]{4}$/);
    await expect(page.getByTestId("kode-room")).toBeVisible();
    const kode = (await page.getByTestId("kode-room").textContent())!.trim();

    // Tahan balasan resume: socket tidak pernah selesai membuka, data room tidak tiba.
    await page.routeWebSocket(/\/api\/ws/, () => {});
    await page.reload();
    await expect(page.getByRole("heading", { name: "Menyambung ke room" })).toBeVisible();
    await tangkap(page, {
      grup: "A",
      nama: "menyambung-ke-room",
      judul: "Menyambung ke room (layar tunggu)",
      deskripsi:
        "Halaman dimuat ulang saat sesi lama masih tersimpan. Selama data room belum tiba, layar menampilkan Room XXXX, Menyambung ke room, Sebentar, ya., dan tombol Batal.",
    });
    await ctx.close();
  }
});
