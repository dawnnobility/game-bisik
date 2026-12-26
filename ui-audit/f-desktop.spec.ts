import { expect, test } from "@playwright/test";
import { ambilPlayerId } from "../e2e/helpers";
import {
  buatKonteks,
  buatRoomAudit,
  cariPengirim,
  cekPeringkat,
  coblos,
  identifikasi,
  kirimSemuaPetunjuk,
  mulaiPermainanAudit,
  tangkap,
  tungguFase,
  tutupRoom,
} from "./alat";

test("F. Tampilan desktop 1280×860 pada layar-layar utama", async ({ browser }) => {
  // F1: beranda.
  {
    const ctx = await buatKonteks(browser, "Desktop");
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Bisik", exact: true })).toBeVisible();
    await tangkap(page, {
      grup: "F",
      nama: "desktop-beranda",
      judul: "Desktop: beranda",
      deskripsi:
        "Beranda pada layar 1280×860. Form buat room dan gabung tetap satu kolom di tengah dengan lebar terbatas.",
      layar: "Desktop",
    });
    await ctx.close();
  }

  const room = await buatRoomAudit(browser, 4, { layar: "Desktop" });
  const { halaman, nama, kode } = room;
  const host = halaman[0];
  try {
    await tangkap(host, {
      grup: "F",
      nama: "desktop-lobby",
      judul: "Desktop: lobby host dengan 4 pemain",
      deskripsi:
        "Lobby desktop: kode room besar di kartu kiri atas, tombol salin, daftar pemain, dan tombol Mulai permainan yang memanjang penuh.",
      layar: "Desktop",
    });

    await mulaiPermainanAudit(halaman);
    const id = await identifikasi(room);
    const giliran = await cariPengirim(halaman);
    expect(giliran).not.toBeNull();
    await tangkap(giliran!.page, {
      grup: "F",
      nama: "desktop-petunjuk",
      judul: "Desktop: fase petunjuk",
      deskripsi:
        "Permainan desktop: pita fase dan kartu kata di kolom kiri, daftar pemain dan skor di kolom kanan. Giliran aktif terlihat dari form dan sorotan kuning di daftar pemain.",
      layar: "Desktop",
    });

    await kirimSemuaPetunjuk(halaman, id.kata, 0);
    await tungguFase(halaman, "Babak 1 · Voting");
    await tangkap(host, {
      grup: "F",
      nama: "desktop-voting",
      judul: "Desktop: fase voting",
      deskripsi:
        "Voting desktop: tiga target tersusun dua kolom di kartu kiri, tombol Kirim suara di bawah, dan daftar pemain di kanan menunjukkan siapa yang belum memilih.",
      layar: "Desktop",
    });

    const spyId = await ambilPlayerId(halaman[id.indeksSpy], kode);
    for (let i = 0; i < 4; i++) {
      await coblos(halaman[i], i === id.indeksSpy ? nama[id.indeksSpy === 0 ? 1 : 0] : id.namaSpy);
    }
    await tungguFase(halaman, "Babak 1 · Hasil");
    for (const page of halaman) {
      await expect(page.getByTestId("pemenang")).toHaveText("Warga menang");
    }
    await cekPeringkat(host, 4, (pid) => (pid === spyId ? "0" : "2"));
    await tangkap(host, {
      grup: "F",
      nama: "desktop-hasil-final",
      judul: "Desktop: hasil final Warga menang",
      deskripsi:
        "Hasil final di desktop: kartu kata terbuka permanen, pengumuman pemenang, papan suara, rincian kata, peringkat di kolom kanan, dan tombol Main lagi di bawah.",
      layar: "Desktop",
    });
  } finally {
    await tutupRoom(room);
  }
});
