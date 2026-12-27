import { expect, test } from "@playwright/test";
import { PESAN_GALAT } from "../shared/protocol";
import { buatKonteks, buatRoomAudit, tangkap, tutupRoom } from "./alat";

test("B1. Lobby host sendirian: tombol terkunci dan salin kode/link", async ({ browser }) => {
  const ctx = await buatKonteks(browser);
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByLabel("Nama").fill("Ani");
  await page.getByRole("button", { name: "Buat room" }).click();
  await page.waitForURL(/\/r\/[A-Z]{4}$/);
  await expect(page.getByTestId("kode-room")).toBeVisible();
  await expect(page.getByTestId("pemain")).toHaveCount(1);

  await expect(page.getByRole("button", { name: "Mulai permainan" })).toBeDisabled();
  await expect(page.getByText("Butuh 3 pemain lagi")).toBeVisible();
  await tangkap(page, {
    grup: "B",
    nama: "lobby-host-sendirian",
    judul: "Lobby host, baru 1 pemain",
    deskripsi:
      "Host baru membuat room. Kode dan tautan undangan tampil, daftar pemain berisi Ani (Kamu, Host), tombol Mulai permainan kelabu dan terkunci dengan keterangan Butuh 3 pemain lagi. Di bawah daftar ada tombol Tambah AI untuk mengisi kursi dengan bot.",
  });

  await page.getByRole("button", { name: "Salin kode" }).click();
  await expect(page.getByRole("button", { name: "Tersalin!" })).toBeVisible();
  await tangkap(page, {
    grup: "B",
    nama: "lobby-salin-kode",
    judul: "Salin kode: umpan balik Tersalin!",
    deskripsi:
      "Setelah Salin kode ditekan dan clipboard berhasil ditulis, tombol berubah menjadi Tersalin! dengan ikon centang selama dua detik.",
  });

  await page.getByRole("button", { name: "Salin link" }).click();
  await expect(page.getByRole("button", { name: "Salin kode" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tersalin!" })).toBeVisible();
  await tangkap(page, {
    grup: "B",
    nama: "lobby-salin-link",
    judul: "Salin link: umpan balik Tersalin!",
    deskripsi:
      "Setelah Salin link ditekan, tombol Salin link yang berubah menjadi Tersalin!, sementara tombol Salin kode sudah kembali normal.",
  });
  await ctx.close();
});

test("B2. Lobby 4 pemain, pemain terputus, host offline", async ({ browser }) => {
  const room = await buatRoomAudit(browser, 4);
  try {
    const host = room.halaman[0];
    const tamu = room.halaman[1];
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeEnabled();
    await tangkap(host, {
      grup: "B",
      nama: "lobby-host-4-pemain",
      judul: "Lobby host, 4 pemain lengkap",
      deskripsi:
        "Ani, Budi, Citra, dan Dewi sudah bergabung. Penghitung 4/10, tombol Mulai permainan menyala merah, dan keterangan Butuh pemain lagi sudah hilang.",
    });

    await tangkap(tamu, {
      grup: "B",
      nama: "lobby-tamu-4-pemain",
      judul: "Lobby tamu (bukan host)",
      deskripsi:
        "Tampilan pemain biasa: kode dan tautan yang sama, daftar pemain dengan penanda Host pada Ani, dan kotak Menunggu host memulai… sebagai ganti tombol mulai. Tombol Tambah AI dan Hapus tidak muncul untuk tamu.",
    });

    // Dewi keluar; host harus melihat status terputus dan tombol mulai terkunci lagi.
    await room.konteks[3].close();
    const barisDewi = host.getByTestId("pemain").filter({ hasText: "Dewi" });
    await expect(barisDewi).toContainText("Terputus");
    await expect(host.getByText("Butuh 1 pemain lagi")).toBeVisible();
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeDisabled();
    await tangkap(host, {
      grup: "B",
      nama: "lobby-pemain-terputus",
      judul: "Lobby saat satu pemain terputus",
      deskripsi:
        "Dewi terputus. Barisnya berubah redup dengan label Terputus, penghitung tersambung turun, tombol Mulai permainan terkunci lagi, dan muncul Butuh 1 pemain lagi.",
    });

    // Host kehilangan koneksi: banner offline dan tombol mulai terkunci.
    const hostCtx = room.konteks[0];
    await hostCtx.setOffline(true);
    const peringatan = host.getByText("Kamu sedang offline — sambungkan lagi untuk lanjut main");
    if (!(await peringatan.isVisible().catch(() => false))) {
      await host.evaluate(() => window.dispatchEvent(new Event("offline")));
    }
    await expect(peringatan).toBeVisible();
    await expect(host.getByRole("button", { name: "Mulai permainan" })).toBeDisabled();
    await tangkap(host, {
      grup: "B",
      nama: "lobby-host-offline",
      judul: "Lobby host saat offline",
      deskripsi:
        "Host kehilangan koneksi. Banner Kamu sedang offline — sambungkan lagi untuk lanjut main tampil di atas, dan Mulai permainan terkunci meski 3 pemain lain masih terhubung.",
    });
  } finally {
    await tutupRoom(room);
  }
});

test("B3. Lobby 10 pemain penuh dan penolakan pemain ke-11", async ({ browser }) => {
  const room = await buatRoomAudit(browser, 10);
  try {
    const host = room.halaman[0];
    await expect(host.getByTestId("pemain")).toHaveCount(10);
    await expect(host.getByText("10/10")).toBeVisible();
    await tangkap(host, {
      grup: "B",
      nama: "lobby-10-pemain-penuh",
      judul: "Lobby penuh, 10 pemain",
      deskripsi:
        "Room terisi semua sepuluh kursi (Ani sampai Joko). Penghitung menunjukkan 10/10, tombol Mulai permainan menyala, dan tombol Tambah AI nonaktif dengan keterangan Room sudah penuh.",
    });

    const ctx = await buatKonteks(browser);
    const page = await ctx.newPage();
    await page.goto(`/r/${room.kode}`);
    await page.getByLabel("Nama").fill("Kesebelas");
    await page.getByRole("button", { name: "Gabung", exact: true }).click();
    await expect(page.getByTestId("galat")).toHaveText(PESAN_GALAT.ROOM_FULL);
    await tangkap(page, {
      grup: "B",
      nama: "gabung-room-penuh",
      judul: "Gabung ditolak: room sudah penuh",
      deskripsi:
        "Pemain ke-11 mencoba masuk ke room berisi 10 orang. Server menolak dengan pesan Room sudah penuh (10 pemain). dan form gabung tetap terbuka.",
    });
    await ctx.close();
  } finally {
    await tutupRoom(room);
  }
});
