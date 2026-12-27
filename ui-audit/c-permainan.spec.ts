import { expect, test } from "@playwright/test";
import { ambilPlayerId, kataDiKartu } from "../e2e/helpers";
import { PESAN_GALAT } from "../shared/protocol";
import {
  buatRoomAudit,
  cariPengirim,
  cekPeringkat,
  coblos,
  identifikasi,
  kirimSemuaPetunjuk,
  kirimSuara,
  lepasKartu,
  mulaiPermainanAudit,
  pilihKataPetunjuk,
  tahanKartu,
  tangkap,
  tungguFase,
  tungguSuaraTerkirim,
  tutupRoom,
} from "./alat";

test("C. Satu babak penuh: petunjuk, voting, warga menang", async ({ browser }) => {
  const room = await buatRoomAudit(browser, 4);
  const { halaman, nama, kode } = room;
  try {
    await mulaiPermainanAudit(halaman);
    for (const page of halaman) {
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
      await expect(page.getByTestId("kata")).toHaveCount(0);
    }
    const id = await identifikasi(room);

    // ---------- Fase petunjuk ----------
    const pertama = await cariPengirim(halaman);
    expect(pertama).not.toBeNull();
    const pagePertama = pertama!.page;
    const namaPertama = nama[pertama!.indeks];

    await tangkap(pagePertama, {
      grup: "C",
      nama: "petunjuk-giliran-sendiri",
      judul: `Petunjuk: giliran ${namaPertama}`,
      deskripsi:
        "Pemain yang mendapat giliran melihat kartu rahasia tertutup, pita Babak 1 · Petunjuk dengan hitung mundur, pesan Giliranmu. Tulis satu kata petunjuk untuk pemain lain., dan form satu kata. Di daftar pemain, barisnya bertanda Giliran sekarang.",
    });

    const pageLain = halaman.find((p) => p !== pagePertama)!;
    await expect(pageLain.getByTestId("fase-petunjuk")).toContainText(`Menunggu ${namaPertama}`);
    await tangkap(pageLain, {
      grup: "C",
      nama: "petunjuk-menunggu-giliran",
      judul: "Petunjuk: menunggu pemain lain",
      deskripsi: `Pemain yang bukan pemegang giliran tidak mendapat form. Pesannya Menunggu ${namaPertama}… dan daftar giliran menampilkan urutan pemain di babak ini.`,
    });

    await tahanKartu(pagePertama);
    await tangkap(pagePertama, {
      grup: "C",
      nama: "kartu-terbuka",
      judul: "Kartu rahasia sedang diintip",
      deskripsi:
        "Kartu ditahan dengan pointer: sisi depan kertas menampilkan Kata rahasiamu beserta katanya dan keterangan Tahan terus untuk mengintip. Lepas tekan, kartu kembali tertutup.",
    });
    await lepasKartu(pagePertama);

    await pagePertama.getByRole("button", { name: "Kirim petunjuk" }).click();
    await expect(pagePertama.getByText("Tulis satu kata dulu.")).toBeVisible();
    await tangkap(pagePertama, {
      grup: "C",
      nama: "petunjuk-kosong",
      judul: "Petunjuk: kirim tanpa mengisi",
      deskripsi:
        "Menekan Kirim petunjuk dengan kolom kosong memunculkan pesan Tulis satu kata dulu. di bawah form; tidak ada yang dikirim ke server.",
    });

    await pagePertama.getByTestId("form-petunjuk").locator("input").fill(id.kata[pertama!.indeks]);
    await pagePertama.getByRole("button", { name: "Kirim petunjuk" }).click();
    await expect(pagePertama.getByTestId("galat")).toContainText(PESAN_GALAT.INVALID_CLUE);
    await tangkap(pagePertama, {
      grup: "C",
      nama: "petunjuk-galat-server",
      judul: "Petunjuk: ditolak karena memakai kata sendiri",
      deskripsi:
        "Petunjuk yang sama dengan kata di kartu ditolak server. Banner merah di atas kartu menampilkan pesan panjang INVALID_CLUE dari server, dengan tombol X untuk menutupnya di kanan.",
    });
    await pagePertama.getByRole("button", { name: "Tutup pesan" }).click();
    await expect(pagePertama.getByTestId("galat")).toHaveCount(0);

    const teks1 = pilihKataPetunjuk(id.kata, [], 0);
    await pagePertama.getByTestId("form-petunjuk").locator("input").fill(teks1);
    await pagePertama.getByRole("button", { name: "Kirim petunjuk" }).click();
    await expect(
      pagePertama.getByTestId("teks-petunjuk").filter({ hasText: teks1 }),
    ).toBeVisible();
    await tangkap(pagePertama, {
      grup: "C",
      nama: "petunjuk-satu-terisi",
      judul: "Petunjuk: satu kata masuk, giliran berpindah",
      deskripsi: `Petunjuk pertama (${namaPertama}: ${teks1}) tampil di daftar giliran. Giliran pindah ke pemain berikutnya; halaman ini sekarang hanya menunggu.`,
    });

    const semuaTeks = await kirimSemuaPetunjuk(halaman, id.kata, 1);
    await tungguFase(halaman, "Babak 1 · Voting");

    // ---------- Fase voting ----------
    const host = halaman[0];
    const spyId = await ambilPlayerId(halaman[id.indeksSpy], kode);
    const targetUntuk = (i: number): string =>
      i === id.indeksSpy ? nama[id.indeksSpy === 0 ? 1 : 0] : nama[id.indeksSpy];

    await expect(host.getByTestId("fase-voting")).toContainText(
      "Pilih satu pemain atau Lanjut, lalu kirim suaramu.",
    );
    await expect(host.getByRole("button", { name: "Kirim suara" })).toBeDisabled();

    // Panel "Petunjuk tiap pemain" berisi empat kartu (diri sendiri + tiga calon) dengan petunjuk masing-masing.
    const semuaPetunjuk = [teks1, ...semuaTeks];
    expect(semuaPetunjuk).toHaveLength(4);
    const panelVoting = host.getByTestId("fase-voting");
    await expect(panelVoting).toContainText("Petunjuk tiap pemain");

    // Tiga kartu calon membawa kutipan petunjuk pemiliknya, dan kartu diri memuat petunjuk sendiri.
    const kartuCoblos = host.getByTestId("pilihan-suara");
    await expect(kartuCoblos).toHaveCount(3);
    const kartuDiri = host.getByTestId("kartu-diri");
    await expect(kartuDiri).toContainText("Petunjukmu");
    const kutipanTarget = await kartuCoblos.getByTestId("petunjuk-target").allTextContents();
    expect(kutipanTarget).toHaveLength(3);
    const kutipanDiri = (await kartuDiri.getByTestId("teks-petunjuk-voting").textContent()) ?? "";
    const teksPanel = [kutipanDiri, ...kutipanTarget].map((x) => x.trim());
    expect(teksPanel.every((x) => x.length > 0)).toBe(true);
    expect([...teksPanel].sort()).toEqual([...semuaPetunjuk].sort());
    for (const namaPemain of nama.slice(0, 4)) await expect(panelVoting).toContainText(namaPemain);

    await tangkap(host, {
      grup: "C",
      nama: "voting-awal",
      judul: "Voting: belum ada pilihan",
      deskripsi:
        "Semua petunjuk sudah masuk. Kartu rahasia kembali tertutup, pita berubah ke Babak 1 · Voting dengan hitung mundur 60 detik, dan pemain memilih salah satu pemain lain atau kartu Lanjut di bagian bawah. Panel Petunjuk tiap pemain menampilkan petunjuk keempat pemain, dan tiap kartu calon mengutip petunjuk pemiliknya. Tombol Kirim suara masih kelabu karena belum ada yang dipilih.",
    });

    const targetHost = targetUntuk(0);
    await host.getByTestId("fase-voting").getByRole("button", { name: targetHost, exact: true }).click();
    await expect(host.getByRole("button", { name: "Kirim suara" })).toBeEnabled();
    await tangkap(host, {
      grup: "C",
      nama: "voting-target-dipilih",
      judul: "Voting: target dipilih, belum dikirim",
      deskripsi: `Pemain menyorot ${targetHost}: kartu target bergaris kuning dengan ikon centang, dan tombol Kirim suara berubah menjadi merah menyala.`,
    });

    await kirimSuara(host);
    await tungguSuaraTerkirim(host, targetHost);
    await tangkap(host, {
      grup: "C",
      nama: "voting-suara-terkirim",
      judul: "Voting: suara terkirim",
      deskripsi: `Teks status berubah menjadi Suaramu terkirim untuk ${targetHost}. Kamu masih bisa menggantinya., tombol target diberi label suaramu, dan chip ${nama[0]} di daftar Pemilih berubah menjadi sudah memilih.`,
    });

    // Ganti suara ke target lain, lalu kembali ke target semula.
    const targetLain = await host
      .getByTestId("fase-voting")
      .getByTestId("pilihan-suara")
      .evaluateAll(
        (el, lama) =>
          (el as HTMLElement[])
            .map((x) => x.getAttribute("aria-label"))
            .find((x) => x !== null && x !== lama) ?? null,
        targetHost,
      );
    expect(targetLain).not.toBeNull();
    await host
      .getByTestId("fase-voting")
      .getByRole("button", { name: targetLain!, exact: true })
      .click();
    await kirimSuara(host);
    await tungguSuaraTerkirim(host, targetLain!);
    await tangkap(host, {
      grup: "C",
      nama: "voting-suara-diganti",
      judul: "Voting: suara diganti",
      deskripsi: `Sebelum voting ditutup, pemain bisa memilih target lain. Konfirmasi berubah menjadi Suaramu terkirim untuk ${targetLain}. dan label suaramu pindah ke target baru.`,
    });

    // Pilih kartu Lanjut, kirim, lalu kembali ke target pemain.
    await host.getByTestId("pilihan-lanjut").click();
    await expect(host.getByTestId("pilihan-lanjut")).toHaveAttribute("aria-pressed", "true");
    await tangkap(host, {
      grup: "C",
      nama: "voting-lanjut-dipilih",
      judul: "Voting: pilihan Lanjut disorot",
      deskripsi:
        "Pemain yang belum yakin bisa memilih kartu Lanjut di bawah daftar calon. Kartu itu mendapat centang seperti calon pemain lain, dengan keterangan bahwa pilihan ini menambah satu putaran petunjuk dengan kata yang sama dan tidak mengeliminasi siapa pun bila menang atau seri di puncak.",
    });
    await kirimSuara(host);
    await tungguSuaraTerkirim(host, "Lanjut");
    await tangkap(host, {
      grup: "C",
      nama: "voting-lanjut-terkirim",
      judul: "Voting: suara Lanjut terkirim",
      deskripsi:
        "Konfirmasi berubah menjadi Suaramu terkirim untuk Lanjut. Kamu masih bisa menggantinya. dan kartu Lanjut diberi lencana Suaramu. Suara masih bisa diganti ke pemain lain sebelum voting ditutup.",
    });

    await host
      .getByTestId("fase-voting")
      .getByRole("button", { name: targetHost, exact: true })
      .click();
    await kirimSuara(host);
    await tungguSuaraTerkirim(host, targetHost);

    await coblos(halaman[1], targetUntuk(1));
    await coblos(halaman[2], targetUntuk(2));
    await expect(host.getByTestId("fase-voting").getByText("sudah memilih")).toHaveCount(3);
    await expect(host.getByTestId("fase-voting").getByText("belum memilih")).toHaveCount(1);
    await tangkap(host, {
      grup: "C",
      nama: "voting-tiga-dari-empat",
      judul: "Voting: 3 dari 4 sudah memilih",
      deskripsi:
        "Tiga pemain sudah mengirim suara, satu belum. Chip Pemilih menunjukkan tiga sudah memilih dan satu belum memilih; voting belum ditutup sampai suara terakhir masuk.",
    });

    await coblos(halaman[3], targetUntuk(3));
    await tungguFase(halaman, "Babak 1 · Hasil");
    for (const page of halaman) {
      await expect(page.getByTestId("fase-hasil")).toBeVisible();
    }

    // ---------- Hasil final: warga menang ----------
    for (let i = 0; i < halaman.length; i++) {
      const page = halaman[i];
      await expect(page.getByTestId("pemenang")).toHaveText("Warga menang");
      await expect(page.getByTestId("nama-mata-mata")).toContainText(id.namaSpy);
      await expect(page.getByTestId("kata-warga")).toHaveText(id.kataWarga);
      await expect(page.getByTestId("kata-mata-mata")).toHaveText(id.kataMataMata);
      await expect(page.getByTestId("eliminasi")).toContainText(`${id.namaSpy} tereliminasi`);
      await expect(page.getByTestId("peran-terbuka")).toHaveText("Mata-mata");
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "true");
      await expect(page.getByTestId("kata")).toHaveText(id.kata[i]);
      await cekPeringkat(page, 4, (pid) => (pid === spyId ? "0" : "2"));
    }

    await tangkap(host, {
      grup: "C",
      nama: "hasil-final-warga-host",
      judul: "Hasil final: Warga menang (tampilan host)",
      deskripsi:
        "Mata-mata tereliminasi di babak pertama, jadi permainan selesai. Kartu rahasia terbuka permanen, pengumuman Warga menang menyebut nama mata-mata, papan suara menampilkan tujuan tiap pemilih, kedua kata rahasia dibuka, peringkat memberi warga +2, dan host mendapat tombol Main lagi.",
    });

    const tamu = halaman.find((p) => p !== host)!;
    await expect(tamu.getByText("Menunggu host memulai lagi…")).toBeVisible();
    await tangkap(tamu, {
      grup: "C",
      nama: "hasil-final-warga-tamu",
      judul: "Hasil final: Warga menang (tampilan tamu)",
      deskripsi:
        "Pemain selain host melihat hasil yang sama, tetapi di bagian bawah ada Menunggu host memulai lagi… tanpa tombol Main lagi.",
    });
  } finally {
    await tutupRoom(room);
  }
});

test("C. Voting Lanjut: menang di puncak, seri dengan pemain, lalu kalah dari pemain", async ({
  browser,
}) => {
  const room = await buatRoomAudit(browser, 4);
  const { halaman, nama } = room;
  const host = halaman[0];
  try {
    await mulaiPermainanAudit(halaman);
    const id = await identifikasi(room);

    // ---------- Babak 1: Lanjut menang sendiri di puncak ----------
    await kirimSemuaPetunjuk(halaman, id.kata, 0);
    await tungguFase(halaman, "Babak 1 · Voting");
    await coblos(halaman[0], "Lanjut");
    await coblos(halaman[1], "Lanjut");
    await coblos(halaman[2], nama[3]);
    await coblos(halaman[3], nama[2]);
    await tungguFase(halaman, "Babak 1 · Hasil");

    for (const page of halaman) {
      await expect(page.getByTestId("hasil-lanjut")).toHaveText(
        "Lanjut — tidak ada yang tereliminasi.",
      );
      await expect(page.getByTestId("eliminasi")).toHaveCount(0);
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      await expect(page.getByTestId("kartu-kata")).toHaveAttribute("data-terbuka", "false");
      await expect(page.getByTestId("baris-suara").filter({ hasText: "Lanjut" })).toHaveCount(2);
    }
    await expect(host.getByRole("button", { name: "Babak berikutnya" })).toBeVisible();
    await tangkap(host, {
      grup: "C",
      nama: "hasil-lanjut-menang-host",
      judul: "Hasil: Lanjut menang, tidak ada yang tereliminasi (host)",
      deskripsi: `${nama[0]} dan ${nama[1]} memilih Lanjut, dua pemain lain saling memilih. Lanjut menjadi pilihan tunggal terbanyak, jadi tidak ada yang tereliminasi: spanduk Lanjut — tidak ada yang tereliminasi. tampil, papan suara menulis Lanjut pada dua baris, dan host mendapat tombol Babak berikutnya.`,
    });

    const tamu = halaman[2];
    await expect(tamu.getByText("Menunggu host melanjutkan…")).toBeVisible();
    await tangkap(tamu, {
      grup: "C",
      nama: "hasil-lanjut-menang-tamu",
      judul: "Hasil: Lanjut menang (tampilan tamu)",
      deskripsi:
        "Pemain non-host melihat spanduk dan papan suara yang sama, tanpa eliminasi; di bawah tertulis Menunggu host melanjutkan… sampai host menekan Babak berikutnya.",
    });

    // ---------- Babak 2: kata, peran, dan semua peserta tetap ----------
    await host.getByRole("button", { name: "Babak berikutnya" }).click();
    await tungguFase(halaman, "Babak 2 · Petunjuk");
    for (const page of halaman) {
      await expect(page.getByTestId("baris-giliran")).toHaveCount(4);
      await expect(
        page.getByTestId("baris-giliran").filter({ hasText: "Tereliminasi" }),
      ).toHaveCount(0);
    }
    for (let i = 0; i < halaman.length; i++) {
      expect(await kataDiKartu(halaman[i])).toBe(id.kata[i]);
    }
    const giliran2 = await cariPengirim(halaman);
    expect(giliran2).not.toBeNull();
    await tangkap(giliran2!.page, {
      grup: "C",
      nama: "babak2-setelah-lanjut",
      judul: "Babak 2 setelah Lanjut: kata dan peran sama, empat pemain aktif",
      deskripsi:
        "Host menekan Babak berikutnya. Babak 2 dimulai dengan empat pemain aktif, giliran diacak ulang, dan kata rahasia tiap pemain sama seperti babak sebelumnya karena tidak ada yang tereliminasi.",
    });

    // ---------- Babak 2: Lanjut seri di puncak dengan seorang pemain ----------
    await kirimSemuaPetunjuk(halaman, id.kata, 1);
    await tungguFase(halaman, "Babak 2 · Voting");
    await coblos(halaman[0], "Lanjut");
    await coblos(halaman[1], "Lanjut");
    await coblos(halaman[2], nama[0]);
    await coblos(halaman[3], nama[0]);
    await tungguFase(halaman, "Babak 2 · Hasil");

    for (const page of halaman) {
      await expect(page.getByTestId("hasil-lanjut")).toHaveCount(0);
      await expect(page.getByTestId("eliminasi")).toHaveCount(0);
      await expect(page.getByTestId("fase-hasil")).toContainText(
        "Seri — tidak ada yang tereliminasi.",
      );
      await expect(page.getByTestId("fase-hasil")).toContainText(
        "Suara terbagi rata. Babak baru dimulai dengan kata dan peran yang sama.",
      );
    }
    await tangkap(host, {
      grup: "C",
      nama: "hasil-seri-lanjut-pemain",
      judul: "Hasil: Lanjut seri dengan pemain di puncak",
      deskripsi: `${nama[0]} dan ${nama[1]} memilih Lanjut, ${nama[2]} dan ${nama[3]} memilih ${nama[0]}. Kedua pilihan sama kuat di puncak, jadi babak berakhir seri tanpa eliminasi; host tetap menekan Babak berikutnya untuk memulai babak baru dengan kata dan peran yang sama.`,
    });

    // ---------- Babak 3: seorang pemain mengalahkan Lanjut ----------
    await host.getByRole("button", { name: "Babak berikutnya" }).click();
    await tungguFase(halaman, "Babak 3 · Petunjuk");
    await kirimSemuaPetunjuk(halaman, id.kata, 2);
    await tungguFase(halaman, "Babak 3 · Voting");
    const idxKorban = [0, 1, 2, 3].find((i) => i !== id.indeksSpy)!;
    for (let i = 0; i < 4; i++) {
      await coblos(halaman[i], i === idxKorban ? "Lanjut" : nama[idxKorban]);
    }
    await tungguFase(halaman, "Babak 3 · Hasil");

    for (const page of halaman) {
      await expect(page.getByTestId("eliminasi")).toHaveText(`${nama[idxKorban]} tereliminasi`);
      await expect(page.getByTestId("peran-terbuka")).toHaveText("Warga");
      await expect(page.getByTestId("hasil-lanjut")).toHaveCount(0);
      await expect(page.getByTestId("pemenang")).toHaveCount(0);
      await expect(page.getByTestId("baris-suara").filter({ hasText: "Lanjut" })).toHaveCount(1);
    }
    await tangkap(host, {
      grup: "C",
      nama: "hasil-pemain-kalahkan-lanjut",
      judul: "Hasil: pemain mengalahkan Lanjut",
      deskripsi: `Tiga pemain memilih ${nama[idxKorban]} dan satu memilih Lanjut. Karena suara pemain lebih banyak daripada Lanjut, ${nama[idxKorban]} tereliminasi dengan lencana Warga dan bermain sebagai penonton di babak berikutnya.`,
    });
    await host.getByRole("button", { name: "Babak berikutnya" }).click();
    await tungguFase(halaman, "Babak 4 · Petunjuk");
    for (const page of halaman) {
      await expect(page.getByTestId("baris-giliran")).toHaveCount(3);
    }
  } finally {
    await tutupRoom(room);
  }
});
