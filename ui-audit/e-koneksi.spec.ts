import { expect, test } from "@playwright/test";
import {
  buatRoomAudit,
  cariPengirim,
  coblos,
  identifikasi,
  kirimSemuaPetunjuk,
  mulaiPermainanAudit,
  tangkap,
  tungguFase,
  tutupRoom,
} from "./alat";

test("E1. Seri, offline di tengah permainan, sesi digantikan, muat ulang", async ({ browser }) => {
  const room = await buatRoomAudit(browser, 4);
  const { halaman, nama, kode } = room;
  const host = halaman[0];
  try {
    await mulaiPermainanAudit(halaman);
    const id = await identifikasi(room);

    // ---------- Seri: 2 suara ke Citra, 2 suara ke Ani ----------
    await kirimSemuaPetunjuk(halaman, id.kata, 0);
    await tungguFase(halaman, "Babak 1 · Voting");
    await coblos(halaman[0], "Citra");
    await coblos(halaman[1], "Citra");
    await coblos(halaman[2], "Ani");
    await coblos(halaman[3], "Ani");
    await tungguFase(halaman, "Babak 1 · Hasil");

    for (const page of halaman) {
      await expect(page.getByTestId("fase-hasil")).toContainText(
        "Seri — tidak ada yang tereliminasi.",
      );
      await expect(page.getByTestId("eliminasi")).toHaveCount(0);
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
    }
    await expect(host.getByRole("button", { name: "Babak berikutnya" })).toBeVisible();
    await tangkap(host, {
      grup: "E",
      nama: "hasil-seri",
      judul: "Hasil seri: tidak ada yang tereliminasi",
      deskripsi:
        "Suara terbagi dua-dua antara Citra dan Ani. Hasil menampilkan Seri — tidak ada yang tereliminasi., papan suara tetap terbuka, tidak ada lencana peran, dan host bisa melanjutkan ke babak berikutnya.",
    });

    // ---------- Babak 2 lalu pemain yang dapat giliran kehilangan koneksi ----------
    await host.getByRole("button", { name: "Babak berikutnya" }).click();
    await tungguFase(halaman, "Babak 2 · Petunjuk");
    const giliran = await cariPengirim(halaman);
    expect(giliran).not.toBeNull();
    const pageGiliran = giliran!.page;
    const ctxGiliran = room.konteks[giliran!.indeks];
    const inputGiliran = pageGiliran.getByTestId("form-petunjuk").locator("input");
    const tombolGiliran = pageGiliran.getByRole("button", { name: "Kirim petunjuk" });
    await expect(inputGiliran).toBeEnabled();

    await ctxGiliran.setOffline(true);
    const bannerOffline = pageGiliran.getByText(
      "Kamu sedang offline — sambungkan lagi untuk lanjut main",
    );
    await expect(bannerOffline).toBeVisible();
    const kunci = pageGiliran.getByText(
      "Aksi dikunci sampai koneksi kembali. Tampilan terakhir tetap bisa kamu lihat.",
    );
    if (!(await kunci.isVisible().catch(() => false))) {
      await pageGiliran.evaluate(() => window.dispatchEvent(new Event("offline")));
    }
    await expect(kunci).toBeVisible();
    await expect(inputGiliran).toBeDisabled();
    await expect(tombolGiliran).toBeDisabled();
    await tangkap(pageGiliran, {
      grup: "E",
      nama: "offline-saat-giliran",
      judul: "Offline di tengah permainan (pemegang giliran)",
      deskripsi:
        "Pemain yang sedang mendapat giliran kehilangan koneksi. Banner Kamu sedang offline — sambungkan lagi untuk lanjut main tampil di atas, catatan Aksi dikunci sampai koneksi kembali… muncul di bawah pita, dan kolom serta tombol Kirim petunjuk terkunci. Tampilan terakhir tetap terlihat.",
    });

    await ctxGiliran.setOffline(false);
    await expect(bannerOffline).toHaveCount(0);
    await expect(kunci).toHaveCount(0);
    await expect(inputGiliran).toBeEnabled();
    await expect(tombolGiliran).toBeEnabled();
    await expect(
      pageGiliran.getByLabel("Status koneksi: terhubung"),
    ).toBeVisible();
    await tangkap(pageGiliran, {
      grup: "E",
      nama: "online-kembali",
      judul: "Koneksi kembali: giliran terbuka lagi",
      deskripsi:
        "Setelah koneksi pulih, banner offline dan catatan kunci hilang, status kembali Terhubung, dan form petunjuk miliknya bisa dipakai lagi tanpa kehilangan giliran.",
    });

    // ---------- Sesi dipakai di tab lain ----------
    const ctxHost = room.konteks[0];
    const tabLain = await ctxHost.newPage();
    await tabLain.goto(`/r/${kode}`);
    const headingDigantikan = host.getByRole("heading", {
      name: "Sesi ini dipakai di tab atau perangkat lain.",
    });
    await expect(headingDigantikan).toBeVisible();
    await tangkap(host, {
      grup: "E",
      nama: "sesi-digantikan",
      judul: "Sesi dipakai di tab lain",
      deskripsi:
        "Host membuka room yang sama di tab kedua. Tab lama langsung digantikan dan menampilkan layar Sesi ini dipakai di tab atau perangkat lain. dengan dua pilihan: Sambung lagi atau Kembali ke beranda.",
    });

    await host.getByRole("button", { name: "Sambung lagi" }).click();
    await expect(headingDigantikan).toHaveCount(0);
    await expect(host.getByTestId("pita-fase")).toContainText("Babak 2 · Petunjuk");
    await expect(host.getByTestId("kartu-kata")).toBeVisible();
    await expect(
      tabLain.getByRole("heading", { name: "Sesi ini dipakai di tab atau perangkat lain." }),
    ).toBeVisible();
    await tangkap(host, {
      grup: "E",
      nama: "sesi-diambil-kembali",
      judul: "Sambung lagi: tab lama mengambil alih sesi",
      deskripsi:
        "Menekan Sambung lagi di tab lama membuat tab itu kembali ke permainan (Babak 2 · Petunjuk), sedangkan tab kedua yang tergeser menampilkan layar sesi digantikan.",
    });
    await tabLain.close();

    // ---------- Muat ulang di tengah babak ----------
    await host.reload();
    await expect(host.getByTestId("pita-fase")).toContainText("Babak 2 · Petunjuk");
    await expect(host.getByTestId("kartu-kata")).toBeVisible();
    await expect(host.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
    await expect(host.getByTestId("baris-giliran")).toHaveCount(4);
    await tangkap(host, {
      grup: "E",
      nama: "muat-ulang-tengah-babak",
      judul: "Muat ulang halaman di tengah Babak 2",
      deskripsi:
        "Host memuat ulang halaman. Sesi di localStorage memulihkan posisinya: pita Babak 2 · Petunjuk, kartu rahasia tertutup lagi, empat baris giliran, dan skor tetap utuh.",
    });
    void nama;
  } finally {
    await tutupRoom(room);
  }
});

test("E2. Host terputus saat masih di lobby", async ({ browser }) => {
  const room = await buatRoomAudit(browser, 4);
  try {
    const tamu = room.halaman[1];
    await room.konteks[0].close();
    await expect(
      tamu.getByText(
        "Host sedang terputus. Kalau tidak kembali dalam 30 detik, host pindah ke pemain terhubung paling lama.",
      ),
    ).toBeVisible();
    await expect(
      tamu.locator('[data-testid="pemain"]').filter({ hasText: "Ani" }),
    ).toContainText("Terputus");
    await tangkap(tamu, {
      grup: "E",
      nama: "lobby-host-terputus",
      judul: "Lobby saat host terputus",
      deskripsi:
        "Host Ani menutup tabnya di lobby. Baris Ani diberi label Terputus, baris itu tetap bertanda Host, dan pemain lain melihat peringatan Host sedang terputus. Kalau tidak kembali dalam 30 detik, host pindah ke pemain terhubung paling lama.",
    });
  } finally {
    await tutupRoom(room);
  }
});
