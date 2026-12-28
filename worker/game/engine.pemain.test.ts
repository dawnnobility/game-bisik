import { describe, it, expect } from "vitest";
import {
  BATAS_HAPUS_TERPUTUS_MS,
  BATAS_TENGGANG_HOST_MS,
  MAKS_KURSI,
} from "../../shared/protocol";
import {
  buatRoom,
  gabung,
  hubungkan,
  keluar,
  mainLagi,
  normalisasiNama,
  putuskan,
  tambahBot,
  terapkanTenggat,
  type State,
} from "./engine";

const T = 1_000_000;

function identitas(n: number) {
  return { id: `p${n}`, tokenHash: `hash-rahasia-${n}` };
}

function roomDengan(n: number): State {
  let s = buatRoom("ABCD");
  for (let i = 1; i <= n; i++) {
    const r = gabung(s, `Pemain ${i}`, T + i, identitas(i));
    if (!r.ok) throw new Error(r.kode);
    s = r.state;
  }
  return s;
}

function sukses(h: { ok: true; state: State } | { ok: false; kode: string }): State {
  if (!h.ok) throw new Error(`gagal: ${h.kode}`);
  return h.state;
}

describe("buatRoom", () => {
  it("membuat room lobby kosong", () => {
    const s = buatRoom("ABCD");
    expect(s).toMatchObject({
      kode: "ABCD",
      fase: "lobby",
      hostId: null,
      pemain: [],
      permainan: null,
      batasWaktu: null,
      pasanganTerpakai: [],
    });
  });
});

describe("normalisasiNama", () => {
  it("merapikan spasi", () => {
    expect(normalisasiNama("  Ani   Budi ")).toBe("Ani Budi");
    expect(normalisasiNama("Ani\u00A0Budi")).toBe("Ani Budi");
    expect(normalisasiNama("  Ani\tBudi  ")).toBeNull(); // tab karakter kontrol, ditolak
  });

  it("menolak nama yang tidak sah", () => {
    expect(normalisasiNama("A")).toBeNull();
    expect(normalisasiNama("x".repeat(17))).toBeNull();
    expect(normalisasiNama("Ani\u0007")).toBeNull();
    expect(normalisasiNama("Ani\nBudi")).toBeNull();
    expect(normalisasiNama(123)).toBeNull();
    expect(normalisasiNama(null)).toBeNull();
    expect(normalisasiNama("   ")).toBeNull();
  });

  it("menerima emoji dan nama 16 code point", () => {
    expect(normalisasiNama("😀😀")).toBe("😀😀");
    expect(normalisasiNama("x".repeat(16))).toBe("x".repeat(16));
  });
});

describe("gabung", () => {
  it("pemain pertama jadi host", () => {
    const r = gabung(buatRoom("ABCD"), "Ani", T, identitas(1));
    if (!r.ok) throw new Error(r.kode);
    expect(r.playerId).toBe("p1");
    expect(r.state.hostId).toBe("p1");
    expect(r.state.pemain[0]).toMatchObject({
      id: "p1",
      nama: "Ani",
      skor: 0,
      terhubung: true,
      bergabungPada: T,
      terputusPada: null,
      hapusPada: null,
    });
  });

  it("pemain kedua bukan host", () => {
    const s = buatRoom("ABCD");
    const a = gabung(s, "Ani", T, identitas(1));
    if (!a.ok) throw new Error(a.kode);
    const b = gabung(a.state, "Budi", T + 1, identitas(2));
    if (!b.ok) throw new Error(b.kode);
    expect(b.state.hostId).toBe("p1");
  });

  it("menolak nama yang sama tanpa peduli kapitalisasi dan tidak mengubah state", () => {
    const s = roomDengan(2); // Ani? nama "Pemain 1", "Pemain 2"
    const salinan = structuredClone(s);
    const r = gabung(s, "pemain 1", T + 10, identitas(3));
    expect(r).toEqual({ ok: false, kode: "NAME_TAKEN" });
    expect(s).toEqual(salinan);
    const r2 = gabung(s, "PEMAIN 2", T + 11, identitas(3));
    expect(r2).toEqual({ ok: false, kode: "NAME_TAKEN" });
  });

  it("menolak kursi ke-11 termasuk yang terputus", () => {
    const s = roomDengan(MAKS_KURSI);
    expect(gabung(s, "Orang Baru", T + 100, identitas(99))).toEqual({ ok: false, kode: "ROOM_FULL" });
    // kursi yang terputus tetap dihitung
    let sTerputus = sukses(putuskan(s, "p3", T + 20));
    expect(sTerputus.pemain.find((p) => p.id === "p3")?.terhubung).toBe(false);
    expect(gabung(sTerputus, "Orang Baru", T + 100, identitas(99))).toEqual({
      ok: false,
      kode: "ROOM_FULL",
    });
  });

  it("menolak saat permainan berjalan dan menerima di hasil final", () => {
    const s = roomDengan(4);
    const berjalan: State = { ...s, fase: "petunjuk" };
    expect(gabung(berjalan, "Budi", T + 10, identitas(9))).toEqual({
      ok: false,
      kode: "GAME_IN_PROGRESS",
    });
    const voting: State = { ...s, fase: "voting" };
    expect(gabung(voting, "Budi", T + 10, identitas(9))).toEqual({
      ok: false,
      kode: "GAME_IN_PROGRESS",
    });
    const hasilNonFinal: State = {
      ...s,
      fase: "hasil",
      permainan: {
        babak: 1,
        peserta: ["p1", "p2", "p3", "p4"],
        tereliminasi: [],
        mataMataId: "p2",
        kataWarga: "kucing",
        kataMataMata: "harimau",
        urutanGiliran: ["p1", "p2", "p3", "p4"],
        indeksGiliran: 4,
        petunjuk: [],
        suara: {},
        hasil: {
          papan: [],
          tereliminasiId: null,
          seri: true,
          lanjut: false,
          peranTerbuka: null,
          pemenang: null,
        },
      },
    };
    expect(gabung(hasilNonFinal, "Budi", T + 10, identitas(9))).toEqual({
      ok: false,
      kode: "GAME_IN_PROGRESS",
    });
    const hasilFinal: State = {
      ...hasilNonFinal,
      permainan: {
        ...hasilNonFinal.permainan!,
        hasil: { ...hasilNonFinal.permainan!.hasil!, pemenang: "warga" },
      },
    };
    const r = gabung(hasilFinal, "Budi", T + 10, identitas(9));
    if (!r.ok) throw new Error(r.kode);
    expect(r.state.pemain).toHaveLength(5);
    expect(r.state.hostId).toBe("p1");
  });

  it("nama invalid ditolak dengan INVALID_NAME walau room penuh", () => {
    const s = roomDengan(MAKS_KURSI);
    expect(gabung(s, "A", T + 10, identitas(99))).toEqual({ ok: false, kode: "INVALID_NAME" });
  });
});

describe("keluar", () => {
  function stateFinal(): State {
    const s = roomDengan(4);
    return {
      ...s,
      pemain: s.pemain.map((p) => ({ ...p, skor: p.id === "p2" ? 0 : 2 })),
      fase: "hasil",
      permainan: {
        babak: 1,
        peserta: ["p1", "p2", "p3", "p4"],
        tereliminasi: ["p2"],
        mataMataId: "p2",
        kataWarga: "kucing",
        kataMataMata: "harimau",
        urutanGiliran: ["p1", "p2", "p3", "p4"],
        indeksGiliran: 4,
        petunjuk: [],
        suara: {},
        hasil: {
          papan: [],
          tereliminasiId: "p2",
          seri: false,
          lanjut: false,
          peranTerbuka: null,
          pemenang: "warga",
        },
      },
    };
  }

  it("pemain biasa keluar tidak mengubah host", () => {
    const s = roomDengan(3);
    const r = sukses(keluar(s, "p2"));
    expect(r.pemain.map((p) => p.id)).toEqual(["p1", "p3"]);
    expect(r.hostId).toBe("p1");
  });

  it("host keluar memindahkan host ke pemain terhubung tertua", () => {
    let s = roomDengan(3);
    s = sukses(putuskan(s, "p2", T + 10)); // p2 terputus lebih dulu
    const r = sukses(keluar(s, "p1"));
    expect(r.hostId).toBe("p3");
    expect(r.hostPindahPada).toBeNull();
  });

  it("host keluar tanpa pemain terhubung lain menjadikan host null", () => {
    let s = roomDengan(2);
    s = sukses(putuskan(s, "p2", T + 10));
    const r = sukses(keluar(s, "p1"));
    expect(r.hostId).toBeNull();
  });

  it("peserta keluar di hasil final: kursinya diarsipkan, nama dan skor tetap, penonton dihapus", () => {
    let s = stateFinal();
    s = sukses(gabung(s, "Nonton", T + 50, identitas(5)));
    const hasil = sukses(keluar(s, "p2"));
    expect(hasil.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(hasil.pemain.find((p) => p.id === "p2")).toMatchObject({
      nama: "Pemain 2",
      skor: 0,
      terhubung: false,
      hapusPada: null,
      tokenHash: "",
    });
    expect(hasil.pemain.filter((p) => p.terhubung).map((p) => p.id)).toEqual([
      "p1",
      "p3",
      "p4",
      "p5",
    ]);
    expect(hasil.pemain.find((p) => p.id === "p3")!.skor).toBe(2);
    expect(hasil.hostId).toBe("p1");
    expect(hasil.permainan!.hasil).toEqual(s.permainan!.hasil);

    const tanpaPenonton = sukses(keluar(s, "p5"));
    expect(tanpaPenonton.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("host keluar di hasil final langsung memindahkan host; kursi arsip ikut terbuang saat main lagi", () => {
    const s = stateFinal();
    const h = sukses(keluar(s, "p1"));
    expect(h.hostId).toBe("p2");
    expect(h.hostPindahPada).toBeNull();
    expect(h.pemain.find((p) => p.id === "p1")).toMatchObject({
      terhubung: false,
      hapusPada: null,
    });

    // Tiga pemain terhubung tersisa: main lagi ditolak.
    expect(mainLagi(h, "p2", T + 100, () => 0)).toEqual({
      ok: false,
      kode: "NOT_ENOUGH_PLAYERS",
    });

    // Penonton baru bergabung di hasil final → cukup 4 pemain terhubung untuk main lagi.
    const denganTamu = sukses(gabung(h, "Tamu", T + 110, identitas(5)));
    expect(denganTamu.hostId).toBe("p2");
    const baru = sukses(mainLagi(denganTamu, "p2", T + 120, () => 0));
    expect(baru.fase).toBe("petunjuk");
    expect(baru.pemain.map((p) => p.id)).toEqual(["p2", "p3", "p4", "p5"]);
    expect(baru.pemain.map((p) => p.skor)).toEqual([0, 2, 2, 0]);
    expect(baru.permainan!.peserta).toEqual(["p2", "p3", "p4", "p5"]);
  });

  it("keluar ditolak saat permainan berjalan dan di hasil non-final", () => {
    const s = roomDengan(2);
    expect(keluar({ ...s, fase: "petunjuk" }, "p2")).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
    expect(keluar({ ...s, fase: "voting" }, "p2")).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
    const nonFinal = stateFinal();
    nonFinal.permainan!.hasil!.pemenang = null;
    expect(keluar(nonFinal, "p2")).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
  });

  it("id tak dikenal dan bot ditolak UNKNOWN_SESSION", () => {
    expect(keluar(roomDengan(2), "hantu")).toEqual({ ok: false, kode: "UNKNOWN_SESSION" });
    const s = sukses(tambahBot(roomDengan(2), "p1", T + 10, "b1"));
    expect(keluar(s, "b1")).toEqual({ ok: false, kode: "UNKNOWN_SESSION" });
    expect(keluar(stateFinal(), "hantu")).toEqual({ ok: false, kode: "UNKNOWN_SESSION" });
  });
});

describe("putuskan", () => {
  it("di lobby pemain dijadwalkan dihapus 60 detik", () => {
    const s = roomDengan(3);
    const r = sukses(putuskan(s, "p2", T + 100));
    const p2 = r.pemain.find((p) => p.id === "p2")!;
    expect(p2.terhubung).toBe(false);
    expect(p2.terputusPada).toBe(T + 100);
    expect(p2.hapusPada).toBe(T + 100 + BATAS_HAPUS_TERPUTUS_MS);
  });

  it("di tengah permainan peserta terputus tidak dihapus", () => {
    const s: State = { ...roomDengan(4), fase: "petunjuk" };
    const r = sukses(putuskan(s, "p2", T + 100));
    const p2 = r.pemain.find((p) => p.id === "p2")!;
    expect(p2.hapusPada).toBeNull();
  });

  it("di hasil final peserta tidak dihapus, penonton dihapus", () => {
    const s: State = {
      ...roomDengan(4),
      fase: "hasil",
      permainan: {
        babak: 1,
        peserta: ["p1", "p2", "p3", "p4"],
        tereliminasi: ["p2"],
        mataMataId: "p2",
        kataWarga: "kucing",
        kataMataMata: "harimau",
        urutanGiliran: ["p1", "p2", "p3", "p4"],
        indeksGiliran: 4,
        petunjuk: [],
        suara: {},
        hasil: { papan: [], tereliminasiId: "p2", seri: false, lanjut: false, peranTerbuka: null, pemenang: "warga" },
      },
    };
    const denganPenonton = sukses(gabung(s, "Nonton", T + 50, identitas(5)));
    expect(denganPenonton.pemain.find((p) => p.id === "p5")?.id).toBe("p5");
    const a = sukses(putuskan(denganPenonton, "p3", T + 100)); // peserta tereliminasi tetap peserta
    expect(a.pemain.find((p) => p.id === "p3")?.hapusPada).toBeNull();
    const b = sukses(putuskan(denganPenonton, "p5", T + 100));
    expect(b.pemain.find((p) => p.id === "p5")?.hapusPada).toBe(T + 100 + BATAS_HAPUS_TERPUTUS_MS);
  });

  it("host terputus menjadwalkan perpindahan host; non-host tidak", () => {
    const s = roomDengan(3);
    const a = sukses(putuskan(s, "p2", T + 100));
    expect(a.hostPindahPada).toBeNull();
    const b = sukses(putuskan(a, "p1", T + 100));
    expect(b.hostPindahPada).toBe(T + 100 + BATAS_TENGGANG_HOST_MS);
  });

  it("id tak dikenal ditolak", () => {
    expect(putuskan(roomDengan(1), "hantu", T)).toEqual({ ok: false, kode: "UNKNOWN_SESSION" });
  });
});

describe("hubungkan", () => {
  it("mengembalikan status terhubung dan membersihkan tenggat", () => {
    const s = roomDengan(2);
    const putus = sukses(putuskan(s, "p1", T + 100));
    const balik = sukses(hubungkan(putus, "p1"));
    const p1 = balik.pemain.find((p) => p.id === "p1")!;
    expect(p1.terhubung).toBe(true);
    expect(p1.terputusPada).toBeNull();
    expect(p1.hapusPada).toBeNull();
    expect(balik.hostPindahPada).toBeNull();
  });

  it("saat host kosong, pemain yang tersambung jadi host", () => {
    const s: State = { ...roomDengan(2), hostId: null };
    const r = sukses(hubungkan(s, "p2"));
    expect(r.hostId).toBe("p2");
  });

  it("id tak dikenal ditolak", () => {
    expect(hubungkan(roomDengan(1), "hantu")).toEqual({ ok: false, kode: "UNKNOWN_SESSION" });
  });
});

describe("terapkanTenggat", () => {
  it("host pindah tepat 30 detik setelah putus, belum di detik sebelumnya", () => {
    let s = roomDengan(3);
    s = sukses(putuskan(s, "p1", T + 1_000));
    const sebelum = terapkanTenggat(s, T + 1_000 + BATAS_TENGGANG_HOST_MS - 1);
    expect(sebelum.hostId).toBe("p1");
    const tepat = terapkanTenggat(s, T + 1_000 + BATAS_TENGGANG_HOST_MS);
    expect(tepat.hostId).toBe("p2");
    expect(tepat.hostPindahPada).toBeNull();
  });

  it("tanpa pemain terhubung, host menjadi null", () => {
    let s = roomDengan(2);
    s = sukses(putuskan(s, "p1", T + 1_000));
    s = sukses(putuskan(s, "p2", T + 1_000));
    const r = terapkanTenggat(s, T + 1_000 + BATAS_TENGGANG_HOST_MS);
    expect(r.hostId).toBeNull();
    expect(r.hostPindahPada).toBeNull();
  });

  it("pemain lobby terhapus tepat 60 detik setelah putus", () => {
    let s = roomDengan(3);
    s = sukses(putuskan(s, "p2", T + 1_000));
    const sebelum = terapkanTenggat(s, T + 1_000 + BATAS_HAPUS_TERPUTUS_MS - 1);
    expect(sebelum.pemain).toHaveLength(3);
    const tepat = terapkanTenggat(s, T + 1_000 + BATAS_HAPUS_TERPUTUS_MS);
    expect(tepat.pemain.map((p) => p.id)).toEqual(["p1", "p3"]);
  });

  it("host yang terhapus memindahkan host ke pemain terhubung tertua", () => {
    let s = roomDengan(3);
    s = sukses(putuskan(s, "p1", T + 1_000));
    const r = terapkanTenggat(s, T + 1_000 + BATAS_HAPUS_TERPUTUS_MS);
    expect(r.pemain.map((p) => p.id)).toEqual(["p2", "p3"]);
    expect(r.hostId).toBe("p2");
  });

  it("penonton hasil final terhapus setelah 60 detik; peserta tidak", () => {
    const s: State = {
      ...roomDengan(4),
      fase: "hasil",
      permainan: {
        babak: 1,
        peserta: ["p1", "p2", "p3", "p4"],
        tereliminasi: [],
        mataMataId: "p2",
        kataWarga: "kucing",
        kataMataMata: "harimau",
        urutanGiliran: ["p1", "p2", "p3", "p4"],
        indeksGiliran: 4,
        petunjuk: [],
        suara: {},
        hasil: { papan: [], tereliminasiId: null, seri: true, lanjut: false, peranTerbuka: null, pemenang: "warga" },
      },
    };
    let x = sukses(gabung(s, "Nonton", T + 50, identitas(5)));
    x = sukses(putuskan(x, "p2", T + 1_000));
    x = sukses(putuskan(x, "p5", T + 1_000));
    const r = terapkanTenggat(x, T + 1_000 + BATAS_HAPUS_TERPUTUS_MS);
    expect(r.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("tidak memutasi input dan mengembalikan state setara bila tidak ada yang jatuh tempo", () => {
    const s = roomDengan(3);
    const awal = structuredClone(s);
    const r = terapkanTenggat(s, T + 10);
    expect(s).toEqual(awal);
    expect(r).toEqual(s);
    expect(r).not.toBe(s);
  });
});
