import { expect, test } from "@playwright/test";
import { ambilPlayerId } from "../e2e/helpers";
import {
  buatRoomAudit,
  cariPengirim,
  cekPeringkat,
  coblos,
  identifikasi,
  kirimSemuaPetunjuk,
  kirimSatuPetunjuk,
  mulaiPermainanAudit,
  pilihKataPetunjuk,
  tangkap,
  tungguFase,
  tutupRoom,
} from "./alat";

test("D. Babak lanjut: warga tereliminasi, lalu mata-mata menang, lalu main lagi", async ({
  browser,
}) => {
  const room = await buatRoomAudit(browser, 4);
  const { halaman, nama, kode } = room;
  try {
    await mulaiPermainanAudit(halaman);
    const id = await identifikasi(room);
    const semuaId = await Promise.all(halaman.map((p) => ambilPlayerId(p, kode)));
    const spyId = semuaId[id.indeksSpy];
    const host = halaman[0];

    // ---------- Babak 1: eliminasi warga (permainan belum selesai) ----------
    const idxKorban1 = id.indeksSpy === 0 ? 1 : 0;
    const idxKorban2 = [0, 1, 2, 3].find(
      (i) => i !== id.indeksSpy && i !== idxKorban1,
    )!;
    const idxAktif1 = [0, 1, 2, 3].find((i) => i !== idxKorban1)!;
    const namaKorban1 = nama[idxKorban1];
    const namaKorban2 = nama[idxKorban2];

    await kirimSemuaPetunjuk(halaman, id.kata, 0);
    await tungguFase(halaman, "Babak 1 · Voting");
    for (let i = 0; i < 4; i++) {
      await coblos(halaman[i], i === idxKorban1 ? id.namaSpy : namaKorban1);
    }
    await tungguFase(halaman, "Babak 1 · Hasil");

    for (const page of halaman) {
      await expect(page.getByTestId("eliminasi")).toHaveText(`${namaKorban1} tereliminasi`);
      await expect(page.getByTestId("peran-terbuka")).toHaveText("Warga");
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
    }
    await expect(host.getByRole("button", { name: "Babak berikutnya" })).toBeVisible();
    await tangkap(host, {
      grup: "D",
      nama: "hasil-babak1-host",
      judul: "Hasil Babak 1: warga tereliminasi, host lanjut",
      deskripsi: `${namaKorban1} tereliminasi dengan lencana Warga. Karena yang keluar bukan mata-mata dan pemain aktif masih tiga, belum ada pemenang. Papan suara menampilkan empat suara, dan host mendapat tombol Babak berikutnya.`,
    });

    const tamu = halaman[idxAktif1 === 0 ? 1 : idxAktif1];
    await expect(tamu.getByText("Menunggu host melanjutkan…")).toBeVisible();
    await tangkap(tamu, {
      grup: "D",
      nama: "hasil-babak1-tamu",
      judul: "Hasil Babak 1: tampilan tamu",
      deskripsi:
        "Pemain non-host melihat eliminasi dan papan suara yang sama, dengan keterangan Menunggu host melanjutkan… di bawah tanpa tombol lanjut.",
    });

    await host.getByRole("button", { name: "Babak berikutnya" }).click();
    await tungguFase(halaman, "Babak 2 · Petunjuk");

    // ---------- Babak 2: tiga pemain aktif ----------
    const tereliminasi = halaman[idxKorban1];
    await expect(tereliminasi.getByTestId("form-petunjuk")).toHaveCount(0);
    await expect(tereliminasi.getByTestId("baris-giliran")).toHaveCount(3);
    await expect(
      tereliminasi.locator('[data-testid="pemain-game"]').filter({ hasText: namaKorban1 }),
    ).toContainText("Tereliminasi");
    await tangkap(tereliminasi, {
      grup: "D",
      nama: "petunjuk-babak2-tereliminasi",
      judul: "Babak 2: tampilan pemain tereliminasi",
      deskripsi:
        "Babak 2 dimulai dengan tiga pemain aktif. Pemain yang sudah tereliminasi tetap bisa menonton: tidak ada form petunjuk, kartu rahasianya masih bisa diintip, daftar giliran hanya berisi tiga nama, dan barisnya di daftar pemain berlabel Tereliminasi.",
    });

    const giliran2 = await cariPengirim(halaman);
    expect(giliran2).not.toBeNull();
    expect(giliran2!.page).not.toBe(tereliminasi);
    await tangkap(giliran2!.page, {
      grup: "D",
      nama: "petunjuk-babak2-giliran",
      judul: "Babak 2: giliran petunjuk pemain aktif",
      deskripsi:
        "Salah satu dari tiga pemain aktif mendapat giliran di Babak 2. Pita menunjukkan Babak 2 · Petunjuk, daftar giliran berisi tiga pemain, dan form satu kata tersedia untuknya.",
    });

    const teks2a = pilihKataPetunjuk(id.kata, [], 0);
    await kirimSatuPetunjuk(giliran2!.page, teks2a);
    await expect(
      tereliminasi.getByTestId("teks-petunjuk").filter({ hasText: teks2a }),
    ).toBeVisible();
    await tangkap(tereliminasi, {
      grup: "D",
      nama: "petunjuk-babak2-berjalan",
      judul: "Babak 2: petunjuk pertama sudah masuk",
      deskripsi: `Petunjuk ${teks2a} tampil di daftar giliran Babak 2. Giliran berikutnya disorot, dan pemain tereliminasi hanya bisa menonton.`,
    });

    await kirimSemuaPetunjuk(halaman, id.kata, 1);
    await tungguFase(halaman, "Babak 2 · Voting");

    // ---------- Voting Babak 2: pemain tereliminasi tidak punya suara ----------
    await expect(tereliminasi.getByTestId("fase-voting")).toContainText(
      "Kamu sudah tereliminasi. Tunggu pemain lain memilih.",
    );
    await expect(tereliminasi.getByTestId("fase-voting")).toContainText(
      "0 dari 3 pemain sudah memilih.",
    );
    await expect(tereliminasi.getByRole("button", { name: "Kirim suara" })).toHaveCount(0);
    await tangkap(tereliminasi, {
      grup: "D",
      nama: "voting-babak2-tereliminasi",
      judul: "Voting Babak 2: penonton tereliminasi",
      deskripsi:
        "Saat voting Babak 2, pemain tereliminasi tidak mendapat pilihan target. Kartu voting hanya berisi keterangan Kamu sudah tereliminasi. Tunggu pemain lain memilih. dan hitungan 0 dari 3 pemain sudah memilih.",
    });

    await tangkap(halaman[idxAktif1], {
      grup: "D",
      nama: "voting-babak2-aktif",
      judul: "Voting Babak 2: pemain aktif",
      deskripsi:
        "Pemain aktif memilih di antara dua pemain aktif lain; yang sudah tereliminasi tidak muncul sebagai target. Hitungan menyebut 3 pemain, sesuai jumlah yang masih punya suara.",
    });

    for (let i = 0; i < 4; i++) {
      if (i === idxKorban1) continue;
      await coblos(halaman[i], i === idxKorban2 ? id.namaSpy : namaKorban2);
    }
    await tungguFase(halaman, "Babak 2 · Hasil");

    // ---------- Hasil final: mata-mata menang ----------
    for (let i = 0; i < 4; i++) {
      const page = halaman[i];
      await expect(page.getByTestId("pemenang")).toHaveText("Mata-mata menang");
      await expect(page.getByTestId("nama-mata-mata")).toContainText(id.namaSpy);
      await expect(page.getByTestId("eliminasi")).toHaveText(`${namaKorban2} tereliminasi`);
      await expect(page.getByTestId("peran-terbuka")).toHaveText("Warga");
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "true");
      await expect(page.getByTestId("kata")).toHaveText(id.kata[i]);
      await expect(page.getByTestId("kata-warga")).toHaveText(id.kataWarga);
      await expect(page.getByTestId("kata-mata-mata")).toHaveText(id.kataMataMata);
      await cekPeringkat(page, 4, (pid) => (pid === spyId ? "5" : "0"));
    }
    await expect(host.getByRole("button", { name: "Main lagi" })).toBeVisible();
    await tangkap(host, {
      grup: "D",
      nama: "hasil-final-mata-mata-host",
      judul: "Hasil final Babak 2: Mata-mata menang (host)",
      deskripsi: `${namaKorban2} tereliminasi sebagai Warga, tersisa dua pemain, dan mata-mata ${id.namaSpy} menang. Peringkat memberi mata-mata +5; warga tetap 0. Host mendapat tombol Main lagi.`,
    });

    const idxTamuAktif = [1, 2, 3].find((i) => i !== idxKorban1)!;
    const tamuFinal = halaman[idxTamuAktif];
    await expect(tamuFinal.getByText("Menunggu host memulai lagi…")).toBeVisible();
    await tangkap(tamuFinal, {
      grup: "D",
      nama: "hasil-final-mata-mata-tamu",
      judul: "Hasil final Babak 2: Mata-mata menang (tamu)",
      deskripsi:
        "Tampilan pemain non-host pada hasil final: pengumuman, kata rahasia, papan suara, dan peringkat sama; di bawah tertulis Menunggu host memulai lagi….",
    });

    // ---------- Main lagi: skor terbawa, babak kembali ke 1 ----------
    await host.getByRole("button", { name: "Main lagi" }).click();
    await tungguFase(halaman, "Babak 1 · Petunjuk");
    for (const page of halaman) {
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
      await expect(page.getByTestId("kata")).toHaveCount(0);
      await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
      await expect(
        page.locator('[data-testid="pemain-game"]').filter({ hasText: id.namaSpy }),
      ).toContainText("5");
    }
    let jumlahForm = 0;
    for (const page of halaman) {
      jumlahForm += await page.getByTestId("form-petunjuk").count();
    }
    expect(jumlahForm).toBe(1);
    await tangkap(host, {
      grup: "D",
      nama: "main-lagi-babak1-baru",
      judul: "Setelah Main lagi: Babak 1 baru, skor terbawa",
      deskripsi:
        "Host menekan Main lagi. Permainan kembali ke Babak 1 · Petunjuk dengan empat pemain, kartu rahasia tertutup lagi, dan skor kumulatif tetap: mata-mata sebelumnya masih memimpin dengan 5 poin.",
    });
  } finally {
    await tutupRoom(room);
  }
});
