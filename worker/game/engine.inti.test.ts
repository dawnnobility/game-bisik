import { describe, it, expect } from "vitest";
import { BANK_KATA } from "./kata";
import {
  BATAS_GILIRAN_MS,
  BATAS_VOTING_MS,
  PILIHAN_LANJUT,
  SKOR_MATA_MATA,
  SKOR_WARGA,
} from "../../shared/protocol";
import {
  buatRoom,
  gabung,
  kataPemain,
  kirimPetunjuk,
  kirimSuara,
  mulai,
  pemainAktif,
  putuskan,
  terapkanTenggat,
  type Permainan,
  type State,
} from "./engine";
import type { Acak } from "./rng";

const T = 2_000_000;
const nol: Acak = () => 0;

function state4(): State {
  let s = buatRoom("ABCD");
  for (let i = 1; i <= 4; i++) {
    const r = gabung(s, `Pemain ${i}`, T + i, { id: `p${i}`, tokenHash: `h${i}` });
    if (!r.ok) throw new Error(r.kode);
    s = r.state;
  }
  return s;
}

function sukses(h: { ok: true; state: State } | { ok: false; kode: string }): State {
  if (!h.ok) throw new Error(`gagal: ${h.kode}`);
  return h.state;
}

/** Permainan berjalan 4 pemain, mata-mata p2, giliran p1→p2→p3→p4. */
function main4(): State {
  let s = sukses(mulai(state4(), "p1", T + 100, nol));
  s = {
    ...s,
    permainan: {
      ...s.permainan!,
      mataMataId: "p2",
      urutanGiliran: ["p1", "p2", "p3", "p4"],
      indeksGiliran: 0,
    },
  };
  return s;
}

function keVoting(s: State): State {
  let x = s;
  for (const [id, teks] of [
    ["p1", "bulat"],
    ["p2", "manis"],
    ["p3", "merah"],
    ["p4", "buah"],
  ] as const) {
    x = sukses(kirimPetunjuk(x, id, teks, T + 200));
  }
  return x;
}

describe("mulai", () => {
  it("menolak bukan host", () => {
    expect(mulai(state4(), "p2", T + 100, nol)).toEqual({ ok: false, kode: "NOT_HOST" });
  });

  it("menolak bila pemain terhubung kurang dari 4", () => {
    let s = state4();
    s = sukses(putuskan(s, "p4", T + 50));
    expect(mulai(s, "p1", T + 100, nol)).toEqual({ ok: false, kode: "NOT_ENOUGH_PLAYERS" });
  });

  it("membuang kursi terputus dan membagi peran sesuai urutan acak", () => {
    let s = state4();
    s = sukses(gabung(s, "Pemain 5", T + 50, { id: "p5", tokenHash: "h5" }));
    s = sukses(putuskan(s, "p5", T + 60));
    const r = sukses(mulai(s, "p1", T + 100, nol));
    expect(r.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(r.fase).toBe("petunjuk");
    expect(r.batasWaktu).toBe(T + 100 + BATAS_GILIRAN_MS);
    expect(r.hostPindahPada).toBeNull();
    expect(r.pasanganTerpakai).toEqual([0]);
    expect(r.permainan).toMatchObject({
      babak: 1,
      peserta: ["p1", "p2", "p3", "p4"],
      tereliminasi: [],
      mataMataId: "p1",
      kataWarga: BANK_KATA[0][0],
      kataMataMata: BANK_KATA[0][1],
      indeksGiliran: 0,
      petunjuk: [],
      suara: {},
      hasil: null,
    });
    expect([...r.permainan!.urutanGiliran].sort()).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("memanggil mulai lagi ditolak dan tidak mengubah state", () => {
    const s = sukses(mulai(state4(), "p1", T + 100, nol));
    const awal = structuredClone(s);
    expect(mulai(s, "p1", T + 101, nol)).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
    expect(s).toEqual(awal);
  });

  it("menerima 10 pemain", () => {
    let s = buatRoom("ABCD");
    for (let i = 1; i <= 10; i++) {
      const r = gabung(s, `Pemain ${i}`, T + i, { id: `p${i}`, tokenHash: `h${i}` });
      if (!r.ok) throw new Error(r.kode);
      s = r.state;
    }
    const r = sukses(mulai(s, "p1", T + 100, nol));
    expect(r.permainan!.peserta).toHaveLength(10);
    expect(r.permainan!.mataMataId).toBe("p1");
  });
});

describe("kataPemain", () => {
  it("mata-mata dapat kata mata-mata, warga dapat kata warga, non-peserta null", () => {
    const p = main4().permainan!;
    expect(kataPemain(p, "p2")).toBe(p.kataMataMata);
    expect(kataPemain(p, "p1")).toBe(p.kataWarga);
    expect(kataPemain(p, "p3")).toBe(p.kataWarga);
    expect(kataPemain(p, "p4")).toBe(p.kataWarga);
    expect(kataPemain(p, "orang-luar")).toBeNull();
  });
});

describe("kirimPetunjuk", () => {
  it("menolak giliran yang salah, fase yang salah, dan id asing", () => {
    const s = main4();
    expect(kirimPetunjuk(s, "p2", "manis", T + 200)).toEqual({ ok: false, kode: "NOT_YOUR_TURN" });
    expect(kirimPetunjuk(s, "asing", "manis", T + 200)).toEqual({
      ok: false,
      kode: "NOT_YOUR_TURN",
    });
    const voting: State = { ...s, fase: "voting", batasWaktu: T + 1, permainan: { ...s.permainan!, indeksGiliran: 4, suara: {} } };
    expect(kirimPetunjuk(voting, "p1", "bulat", T + 200)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
  });

  it("menolak petunjuk yang tidak sesuai pola atau panjang", () => {
    const s = main4();
    const kataP1 = kataPemain(s.permainan!, "p1")!;
    for (const salah of [
      "dua kata",
      "",
      "   ",
      "a".repeat(21),
      "kata!",
      "kafé",
      "😀",
      "kopi_2",
      "kopi.",
      kataP1,
      kataP1.toUpperCase(),
      ` ${kataP1} `,
      123 as unknown as string,
    ]) {
      expect(kirimPetunjuk(s, "p1", salah, T + 200)).toEqual({ ok: false, kode: "INVALID_CLUE" });
    }
  });

  it("menerima petunjuk valid, merapikan spasi, dan menyetel ulang tenggat", () => {
    const s = main4();
    const a = sukses(kirimPetunjuk(s, "p1", " bulat ", T + 200));
    expect(a.permainan!.petunjuk).toEqual([{ playerId: "p1", teks: "bulat" }]);
    expect(a.permainan!.indeksGiliran).toBe(1);
    expect(a.batasWaktu).toBe(T + 200 + BATAS_GILIRAN_MS);
    expect(kirimPetunjuk(a, "p1", "bulat", T + 201)).toEqual({ ok: false, kode: "NOT_YOUR_TURN" });

    const b = sukses(kirimPetunjuk(a, "p2", "KOPI-2", T + 300));
    expect(b.permainan!.petunjuk[1]).toEqual({ playerId: "p2", teks: "KOPI-2" });
    const c = sukses(kirimPetunjuk(b, "p3", "x".repeat(20), T + 400));
    expect(c.permainan!.petunjuk[2].teks).toHaveLength(20);
  });

  it("petunjuk terakhir memindahkan fase ke voting dengan tenggat 60 detik", () => {
    const v = keVoting(main4());
    expect(v.fase).toBe("voting");
    expect(v.batasWaktu).toBe(T + 200 + BATAS_VOTING_MS);
    expect(v.permainan!.petunjuk).toHaveLength(4);
    expect(v.permainan!.suara).toEqual({});
  });
});

describe("kirimSuara", () => {
  it("menolak aksi di luar voting atau oleh bukan pemain aktif", () => {
    const s = main4();
    expect(kirimSuara(s, "p1", "p2", T + 500)).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
    const v = keVoting(s);
    const denganPenonton: State = {
      ...v,
      pemain: [...v.pemain, { id: "p9", nama: "Nonton", tokenHash: "h9", skor: 0, terhubung: true, bergabungPada: T, terputusPada: null, hapusPada: null, bot: false }],
    };
    expect(kirimSuara(denganPenonton, "p9", "p2", T + 500)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
    expect(kirimSuara(denganPenonton, "asing", "p2", T + 500)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
  });

  it("menolak target tidak sah", () => {
    const v = keVoting(main4());
    for (const target of ["p1", "asing", "", 5 as unknown as string, null as unknown as string]) {
      expect(kirimSuara(v, "p1", target, T + 500)).toEqual({ ok: false, kode: "INVALID_VOTE" });
    }
    // target tereliminasi juga tidak sah
    const p: Permainan = { ...v.permainan!, tereliminasi: ["p4"] };
    const v2: State = { ...v, permainan: p };
    expect(kirimSuara(v2, "p1", "p4", T + 500)).toEqual({ ok: false, kode: "INVALID_VOTE" });
  });

  it("menerima lanjut sebagai pilihan sah dan bisa berganti ke atau dari pemain", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 500));
    expect(v.permainan!.suara.p1).toBe(PILIHAN_LANJUT);
    expect(v.fase).toBe("voting");
    v = sukses(kirimSuara(v, "p1", "p2", T + 505));
    expect(v.permainan!.suara.p1).toBe("p2");
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 510));
    expect(v.permainan!.suara.p1).toBe(PILIHAN_LANJUT);
    for (const id of ["p2", "p3", "p4"]) {
      v = sukses(kirimSuara(v, id, PILIHAN_LANJUT, T + 515));
    }
    expect(v.fase).toBe("hasil");
  });

  it("boleh mengubah suara sebelum semua masuk; suara terakhir menutup voting", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p3", T + 500));
    expect(v.permainan!.suara.p1).toBe("p3");
    v = sukses(kirimSuara(v, "p1", "p2", T + 505));
    expect(v.permainan!.suara.p1).toBe("p2");
    expect(v.fase).toBe("voting");
    v = sukses(kirimSuara(v, "p2", "p1", T + 510));
    v = sukses(kirimSuara(v, "p3", "p1", T + 515));
    expect(v.fase).toBe("voting");
    const akhir = sukses(kirimSuara(v, "p4", "p1", T + 520));
    expect(akhir.fase).toBe("hasil");
    expect(akhir.batasWaktu).toBeNull();
    expect(akhir.permainan!.hasil).not.toBeNull();
  });

  it("tenggat voting menutup voting; yang belum memilih tercatat null", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p2", T + 500));
    v = sukses(kirimSuara(v, "p2", "p3", T + 501));
    const r = terapkanTenggat(v, v.batasWaktu!);
    expect(r.fase).toBe("hasil");
    const papan = r.permainan!.hasil!.papan;
    expect(papan).toEqual([
      { pemilihId: "p1", targetId: "p2" },
      { pemilihId: "p2", targetId: "p3" },
      { pemilihId: "p3", targetId: null },
      { pemilihId: "p4", targetId: null },
    ]);
    expect(r.permainan!.hasil!.seri).toBe(true);
    expect(r.permainan!.hasil!.lanjut).toBe(false);
    expect(r.permainan!.hasil!.pemenang).toBeNull();
  });

  it("tenggat voting dengan lanjut di puncak: lanjut menang tanpa eliminasi; yang belum memilih null", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    v = sukses(kirimSuara(v, "p3", PILIHAN_LANJUT, T + 502));
    const r = terapkanTenggat(v, v.batasWaktu!);
    expect(r.fase).toBe("hasil");
    const h = r.permainan!.hasil!;
    expect(h.lanjut).toBe(true);
    expect(h.seri).toBe(false);
    expect(h.tereliminasiId).toBeNull();
    expect(h.pemenang).toBeNull();
    expect(h.papan).toEqual([
      { pemilihId: "p1", targetId: PILIHAN_LANJUT },
      { pemilihId: "p2", targetId: "p1" },
      { pemilihId: "p3", targetId: PILIHAN_LANJUT },
      { pemilihId: "p4", targetId: null },
    ]);
    expect(r.permainan!.tereliminasi).toEqual([]);
  });

  it("suara yang masuk setelah tenggat tidak dihitung: tenggat dulu, baru aksi", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p2", T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    v = sukses(kirimSuara(v, "p3", "p2", T + 502));
    const setelahTenggat = terapkanTenggat(v, v.batasWaktu!);
    expect(setelahTenggat.fase).toBe("hasil");
    // p4 belum sempat memilih; suaranya datang setelah voting tertutup
    expect(kirimSuara(setelahTenggat, "p4", "p2", v.batasWaktu! + 1)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
  });
});

describe("hasil voting, pemenang, dan skor", () => {
  it("mayoritas 3-1 mengeliminasi mata-mata dan warga menang +2", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p2", T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    v = sukses(kirimSuara(v, "p3", "p2", T + 502));
    const r = sukses(kirimSuara(v, "p4", "p2", T + 503));
    expect(r.fase).toBe("hasil");
    const h = r.permainan!.hasil!;
    expect(h.tereliminasiId).toBe("p2");
    expect(h.seri).toBe(false);
    expect(h.peranTerbuka).toEqual({ playerId: "p2", peran: "mata-mata" });
    expect(h.pemenang).toBe("warga");
    const skor = Object.fromEntries(r.pemain.map((p) => [p.id, p.skor]));
    expect(skor).toEqual({ p1: SKOR_WARGA, p2: 0, p3: SKOR_WARGA, p4: SKOR_WARGA });
  });

  it("mengeliminasi warga mengungkap peran warga dan permainan lanjut", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p3", T + 500));
    v = sukses(kirimSuara(v, "p2", "p3", T + 501));
    v = sukses(kirimSuara(v, "p3", "p1", T + 502));
    const r = sukses(kirimSuara(v, "p4", "p3", T + 503));
    const h = r.permainan!.hasil!;
    expect(h.tereliminasiId).toBe("p3");
    expect(h.peranTerbuka).toEqual({ playerId: "p3", peran: "warga" });
    expect(h.pemenang).toBeNull();
    expect(pemainAktif(r.permainan!)).toEqual(["p1", "p2", "p4"]);
    expect(r.pemain.every((p) => p.skor === 0)).toBe(true);
  });

  it("seri tidak mengeliminasi siapa pun", () => {
    for (const pilihan of [
      [
        ["p1", "p2"],
        ["p2", "p1"],
        ["p3", "p2"],
        ["p4", "p1"],
      ],
      [
        ["p1", "p3"],
        ["p2", "p4"],
        ["p3", "p4"],
        ["p4", "p3"],
      ],
      [
        ["p1", "p4"],
        ["p2", "p4"],
        ["p3", "p2"],
        ["p4", "p2"],
      ],
    ] as const) {
      let v = keVoting(main4());
      for (const [a, b] of pilihan) v = sukses(kirimSuara(v, a, b, T + 600));
      const h = v.permainan!.hasil!;
      expect(h.seri).toBe(true);
      expect(h.lanjut).toBe(false);
      expect(h.tereliminasiId).toBeNull();
      expect(h.peranTerbuka).toBeNull();
      expect(h.pemenang).toBeNull();
      expect(v.permainan!.tereliminasi).toEqual([]);
      expect(v.pemain.every((p) => p.skor === 0)).toBe(true);
    }
  });

  it("lanjut suara terbanyak: tidak ada eliminasi, pemenang null, skor tetap", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 500));
    v = sukses(kirimSuara(v, "p2", PILIHAN_LANJUT, T + 501));
    v = sukses(kirimSuara(v, "p3", PILIHAN_LANJUT, T + 502));
    const r = sukses(kirimSuara(v, "p4", "p1", T + 503));
    const h = r.permainan!.hasil!;
    expect(h.lanjut).toBe(true);
    expect(h.seri).toBe(false);
    expect(h.tereliminasiId).toBeNull();
    expect(h.peranTerbuka).toBeNull();
    expect(h.pemenang).toBeNull();
    expect(r.permainan!.tereliminasi).toEqual([]);
    expect(h.papan).toEqual([
      { pemilihId: "p1", targetId: PILIHAN_LANJUT },
      { pemilihId: "p2", targetId: PILIHAN_LANJUT },
      { pemilihId: "p3", targetId: PILIHAN_LANJUT },
      { pemilihId: "p4", targetId: "p1" },
    ]);
    expect(r.pemain.every((p) => p.skor === 0)).toBe(true);
  });

  it("lanjut seri di puncak dengan pemain: seri tanpa eliminasi", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 500));
    v = sukses(kirimSuara(v, "p2", PILIHAN_LANJUT, T + 501));
    v = sukses(kirimSuara(v, "p3", "p1", T + 502));
    const r = sukses(kirimSuara(v, "p4", "p1", T + 503));
    const h = r.permainan!.hasil!;
    expect(h.seri).toBe(true);
    expect(h.lanjut).toBe(false);
    expect(h.tereliminasiId).toBeNull();
    expect(h.peranTerbuka).toBeNull();
    expect(h.pemenang).toBeNull();
    expect(r.permainan!.tereliminasi).toEqual([]);
    expect(r.pemain.every((p) => p.skor === 0)).toBe(true);
  });

  it("pemain yang mengalahkan lanjut tetap tereliminasi dan perannya terbuka", () => {
    let v = keVoting(main4());
    v = sukses(kirimSuara(v, "p1", "p2", T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    v = sukses(kirimSuara(v, "p3", "p2", T + 502));
    const r = sukses(kirimSuara(v, "p4", PILIHAN_LANJUT, T + 503));
    const h = r.permainan!.hasil!;
    expect(h.lanjut).toBe(false);
    expect(h.seri).toBe(false);
    expect(h.tereliminasiId).toBe("p2");
    expect(h.peranTerbuka).toEqual({ playerId: "p2", peran: "mata-mata" });
    expect(h.pemenang).toBe("warga");
    expect(r.pemain.find((p) => p.id === "p1")!.skor).toBe(SKOR_WARGA);
  });

  it("seri 1-1-1-1 dan tanpa suara juga seri", () => {
    let v = keVoting(main4());
    const pilihan = [
      ["p1", "p2"],
      ["p2", "p3"],
      ["p3", "p4"],
      ["p4", "p1"],
    ] as const;
    for (const [a, b] of pilihan) v = sukses(kirimSuara(v, a, b, T + 600));
    expect(v.permainan!.hasil!.seri).toBe(true);
    expect(v.permainan!.hasil!.lanjut).toBe(false);
    expect(v.permainan!.hasil!.tereliminasiId).toBeNull();

    const kosong = terapkanTenggat(keVoting(main4()), T + 200 + BATAS_VOTING_MS);
    expect(kosong.permainan!.hasil!.seri).toBe(true);
    expect(kosong.permainan!.hasil!.lanjut).toBe(false);
    expect(kosong.permainan!.hasil!.papan.every((b) => b.targetId === null)).toBe(true);
  });

  it("mata-mata menang saat pemain aktif tinggal 2, dapat +5, dan skor diakumulasi", () => {
    let v = keVoting(main4());
    // babak 1: p3 (warga) tereliminasi
    for (const [a, b] of [
      ["p1", "p3"],
      ["p2", "p3"],
      ["p3", "p1"],
      ["p4", "p3"],
    ] as const) {
      v = sukses(kirimSuara(v, a, b, T + 700));
    }
    expect(v.permainan!.hasil!.pemenang).toBeNull();

    // beri skor lama untuk menguji akumulasi
    v = { ...v, pemain: v.pemain.map((p) => (p.id === "p2" ? { ...p, skor: 3 } : p)) };

    // babak 2: aktif p1, p2, p4; urutan p1, p2, p4
    const p2: State = {
      ...v,
      fase: "petunjuk",
      permainan: { ...v.permainan!, babak: 2, urutanGiliran: ["p1", "p2", "p4"], indeksGiliran: 0, petunjuk: [], suara: {}, hasil: null },
      batasWaktu: T + 800 + BATAS_GILIRAN_MS,
    };
    let x = p2;
    x = sukses(kirimPetunjuk(x, "p1", "satu", T + 800));
    x = sukses(kirimPetunjuk(x, "p2", "dua", T + 801));
    x = sukses(kirimPetunjuk(x, "p4", "tiga", T + 802));
    expect(x.fase).toBe("voting");
    // p4 (warga) tereliminasi → aktif tinggal p1, p2 → mata-mata menang
    x = sukses(kirimSuara(x, "p1", "p4", T + 810));
    x = sukses(kirimSuara(x, "p2", "p4", T + 811));
    const r = sukses(kirimSuara(x, "p4", "p1", T + 812));
    const h = r.permainan!.hasil!;
    expect(h.tereliminasiId).toBe("p4");
    expect(h.peranTerbuka).toEqual({ playerId: "p4", peran: "warga" });
    expect(h.pemenang).toBe("mata-mata");
    const skor = Object.fromEntries(r.pemain.map((p) => [p.id, p.skor]));
    expect(skor).toEqual({ p1: 0, p2: 3 + SKOR_MATA_MATA, p3: 0, p4: 0 });
  });

  it("skor warga diakumulasi di atas skor lama", () => {
    const basis: State = {
      ...main4(),
      pemain: main4().pemain.map((p) => (p.id === "p1" ? { ...p, skor: 4 } : p)),
    };
    let v = keVoting(basis);
    v = sukses(kirimSuara(v, "p1", "p2", T + 900));
    v = sukses(kirimSuara(v, "p2", "p1", T + 901));
    v = sukses(kirimSuara(v, "p3", "p2", T + 902));
    const r = sukses(kirimSuara(v, "p4", "p2", T + 903));
    expect(r.pemain.find((p) => p.id === "p1")!.skor).toBe(4 + SKOR_WARGA);
    expect(r.pemain.find((p) => p.id === "p2")!.skor).toBe(0);
  });
});

describe("tenggat giliran", () => {
  it("mencatat giliran lewat sebagai teks null dan memajukan giliran", () => {
    const s = main4();
    const r = terapkanTenggat(s, s.batasWaktu!);
    expect(r.permainan!.petunjuk).toEqual([{ playerId: "p1", teks: null }]);
    expect(r.permainan!.indeksGiliran).toBe(1);
    expect(r.fase).toBe("petunjuk");
    expect(r.batasWaktu).toBe(s.batasWaktu! + BATAS_GILIRAN_MS);
  });

  it("sebelum tenggat tidak ada perubahan", () => {
    const s = main4();
    const r = terapkanTenggat(s, s.batasWaktu! - 1);
    expect(r).toEqual(s);
  });

  it("giliran terakhir yang lewat memindahkan ke voting", () => {
    let s = main4();
    s = sukses(kirimPetunjuk(s, "p1", "satu", T + 200));
    s = sukses(kirimPetunjuk(s, "p2", "dua", T + 201));
    s = sukses(kirimPetunjuk(s, "p3", "tiga", T + 202));
    const r = terapkanTenggat(s, s.batasWaktu!);
    expect(r.fase).toBe("voting");
    expect(r.permainan!.petunjuk[3]).toEqual({ playerId: "p4", teks: null });
    expect(r.batasWaktu).toBe(s.batasWaktu! + BATAS_VOTING_MS);
  });

  it("petunjuk yang dikirim setelah gilirannya lewat ditolak pada state hasil tenggat", () => {
    const s = main4();
    const lewat = terapkanTenggat(s, s.batasWaktu!);
    expect(kirimPetunjuk(lewat, "p1", "bulat", s.batasWaktu! + 1)).toEqual({
      ok: false,
      kode: "NOT_YOUR_TURN",
    });
    expect(kirimPetunjuk(lewat, "p2", "manis", s.batasWaktu! + 1).ok).toBe(true);
  });
});

describe("imutabilitas", () => {
  it("setiap aksi gagal tidak mengubah state masukan", () => {
    const kasus: Array<[State, (s: State) => unknown]> = [
      [main4(), (s) => kirimPetunjuk(s, "p2", "manis", T)],
      [main4(), (s) => kirimPetunjuk(s, "p1", "dua kata", T)],
      [keVoting(main4()), (s) => kirimSuara(s, "p1", "p1", T)],
      [keVoting(main4()), (s) => kirimSuara(s, "p9", "p1", T)],
      [state4(), (s) => mulai(s, "p2", T, nol)],
    ];
    for (const [s, aksi] of kasus) {
      const awal = structuredClone(s);
      const r = aksi(s) as { ok: boolean };
      expect(r.ok).toBe(false);
      expect(s).toEqual(awal);
    }
  });
});
