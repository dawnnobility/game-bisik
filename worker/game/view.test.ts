import { describe, it, expect } from "vitest";
import { PILIHAN_LANJUT } from "../../shared/protocol";
import {
  buatRoom,
  gabung,
  kirimPetunjuk,
  kirimSuara,
  lanjut,
  mulai,
  type Pemain,
  type State,
} from "./engine";
import { roomView } from "./view";
import type { Acak } from "./rng";

const T = 4_000_000;
const nol: Acak = () => 0;

function sukses(h: { ok: true; state: State } | { ok: false; kode: string }): State {
  if (!h.ok) throw new Error(`gagal: ${h.kode}`);
  return h.state;
}

function identitas(n: number) {
  return { id: `p${n}`, tokenHash: `hash-rahasia-${n}` };
}

function stateLobby(): State {
  let s = buatRoom("ABCD");
  for (let i = 1; i <= 4; i++) {
    const r = gabung(s, `Pemain ${i}`, T + i, identitas(i));
    if (!r.ok) throw new Error(r.kode);
    s = r.state;
  }
  return s;
}

/** Permainan 4 pemain: mata-mata p2, giliran p1→p2→p3→p4. */
function main4(): State {
  let s = sukses(mulai(stateLobby(), "p1", T + 100, nol));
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
    ["p1", "satu"],
    ["p2", "dua"],
    ["p3", "tiga"],
    ["p4", "empat"],
  ] as const) {
    x = sukses(kirimPetunjuk(x, id, teks, T + 200));
  }
  return x;
}

function pilih(s: State, pilihan: ReadonlyArray<readonly [string, string]>): State {
  let x = s;
  for (const [pemilih, target] of pilihan) {
    x = sukses(kirimSuara(x, pemilih, target, T + 300));
  }
  return x;
}

function pemainBaru(id: string, nama: string, tokenHash: string): Pemain {
  return {
    id,
    nama,
    tokenHash,
    skor: 0,
    terhubung: true,
    bergabungPada: T + 1,
    terputusPada: null,
    hapusPada: null,
    bot: false,
  };
}

/** Hasil non-final: p3 (warga) tereliminasi di babak 1. */
function hasilWargaTereliminasi(): State {
  return pilih(keVoting(main4()), [
    ["p1", "p3"],
    ["p2", "p3"],
    ["p3", "p1"],
    ["p4", "p3"],
  ]);
}

/** Babak 2 (3 pemain aktif: p1, p2, p4), urutan p1→p2→p4, siap voting. */
function babak2Voting(): State {
  let b = sukses(lanjut(hasilWargaTereliminasi(), "p1", T + 400, nol));
  b = {
    ...b,
    permainan: {
      ...b.permainan!,
      urutanGiliran: ["p1", "p2", "p4"],
      indeksGiliran: 0,
    },
  };
  b = sukses(kirimPetunjuk(b, "p1", "satu", T + 500));
  b = sukses(kirimPetunjuk(b, "p2", "dua", T + 501));
  b = sukses(kirimPetunjuk(b, "p4", "tiga", T + 502));
  return b;
}

/** Hasil final warga menang: p2 (mata-mata) tereliminasi di babak 2. */
function hasilFinalWarga(): State {
  return pilih(babak2Voting(), [
    ["p1", "p2"],
    ["p2", "p1"],
    ["p4", "p2"],
  ]);
}

/** Hasil final mata-mata menang: p4 tereliminasi di babak 2, aktif tinggal p1, p2. */
function hasilFinalMataMata(): State {
  return pilih(babak2Voting(), [
    ["p1", "p4"],
    ["p2", "p4"],
    ["p4", "p1"],
  ]);
}

describe("roomView — lobby", () => {
  it("permainan null, tanpa kata, host tunggal, peserta/tereliminasi false", () => {
    const s = stateLobby();
    for (const id of ["p1", "p2", "p3", "p4"]) {
      const v = roomView(s, id, T + 10);
      expect(v.kode).toBe("ABCD");
      expect(v.playerId).toBe(id);
      expect(v.fase).toBe("lobby");
      expect(v.sekarang).toBe(T + 10);
      expect(v.hostId).toBe("p1");
      expect(v.batasWaktu).toBeNull();
      expect(v.permainan).toBeNull();
      expect(v.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
      expect(v.pemain.filter((p) => p.host).map((p) => p.id)).toEqual(["p1"]);
      expect(v.pemain.every((p) => p.peserta === false)).toBe(true);
      expect(v.pemain.every((p) => p.tereliminasi === false)).toBe(true);
      expect(v.pemain.every((p) => p.terhubung)).toBe(true);
      expect(JSON.stringify(v)).not.toContain("kata");
    }
  });
});

describe("roomView — matriks privasi fase petunjuk", () => {
  it("tiap pemain hanya melihat katanya sendiri; rahasia lain tidak muncul", () => {
    const s = main4();
    const p = s.permainan!;
    const kataWarga = p.kataWarga;
    const kataMataMata = p.kataMataMata;
    expect(kataWarga).not.toBe(kataMataMata);

    for (const pemain of s.pemain) {
      const v = roomView(s, pemain.id, T + 150);
      expect(v.fase).toBe("petunjuk");
      expect(v.permainan).not.toBeNull();
      const milikSendiri = pemain.id === "p2" ? kataMataMata : kataWarga;
      const milikLain = pemain.id === "p2" ? kataWarga : kataMataMata;
      expect(v.permainan!.kata).toBe(milikSendiri);
      const json = JSON.stringify(v);
      expect(json).not.toContain(milikLain);
      expect(json).not.toContain(pemain.tokenHash);
      expect(json).not.toContain("tokenHash");
      expect(json).not.toContain("token");
      expect(v.permainan!.hasil).toBeNull();
      expect(v.permainan!.giliranSekarang).toBe("p1");
      expect(v.permainan!.sudahBersuara).toEqual([]);
      expect(v.permainan!.suaraSaya).toBeNull();
    }

    const vWarga = roomView(s, "p1", T + 150);
    expect(JSON.stringify(vWarga)).not.toContain(kataMataMata);
    expect(JSON.stringify(vWarga)).not.toContain("kataMataMata");
    const vSpy = roomView(s, "p2", T + 150);
    expect(JSON.stringify(vSpy)).not.toContain(kataWarga);
    expect(JSON.stringify(vSpy)).not.toContain("kataWarga");

    // penonton (non-peserta) tidak menerima kata apa pun
    const denganPenonton: State = {
      ...s,
      pemain: [...s.pemain, pemainBaru("p9", "Nonton", "hash-rahasia-9")],
    };
    const vPenonton = roomView(denganPenonton, "p9", T + 150);
    expect(vPenonton.permainan!.kata).toBeNull();
    const jsonPenonton = JSON.stringify(vPenonton);
    expect(jsonPenonton).not.toContain(kataWarga);
    expect(jsonPenonton).not.toContain(kataMataMata);
  });

  it("petunjuk yang sudah masuk tersalin dan giliran mengikuti indeks", () => {
    const a = sukses(kirimPetunjuk(main4(), "p1", "satu", T + 200));
    const v = roomView(a, "p2", T + 210);
    expect(v.permainan!.petunjuk).toEqual([{ playerId: "p1", teks: "satu" }]);
    expect(v.permainan!.giliranSekarang).toBe("p2");
    expect(v.batasWaktu).toBe(a.batasWaktu);
  });
});

describe("roomView — fase voting", () => {
  function votingState(): State {
    let v = keVoting(main4());
    v = {
      ...v,
      pemain: [...v.pemain, pemainBaru("p9", "Nonton", "hash-rahasia-9")],
      permainan: { ...v.permainan!, tereliminasi: ["p4"] },
    };
    // pemain aktif: p1, p2, p3; p4 tereliminasi, p9 penonton
    v = sukses(kirimSuara(v, "p1", "p3", T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    return v;
  }

  it("hanya suara sendiri yang terlihat; yang belum memilih dan non-aktif null", () => {
    const v = votingState();
    expect(v.fase).toBe("voting");
    const kataWarga = v.permainan!.kataWarga;
    const kataMataMata = v.permainan!.kataMataMata;

    const p3 = roomView(v, "p3", T + 600);
    expect(p3.permainan!.hasil).toBeNull();
    expect(p3.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
    expect(p3.permainan!.suaraSaya).toBeNull();
    expect(p3.permainan!.giliranSekarang).toBeNull();
    expect(JSON.stringify(p3)).not.toContain("targetId");
    expect(JSON.stringify(p3)).not.toContain('"suaraSaya":"');
    expect(p3.permainan!.kata).toBe(kataWarga);

    const p1 = roomView(v, "p1", T + 600);
    expect(p1.permainan!.suaraSaya).toBe("p3");
    expect(p1.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
    expect(JSON.stringify(p1)).not.toContain('"suaraSaya":"p1"');

    const p2 = roomView(v, "p2", T + 600);
    expect(p2.permainan!.suaraSaya).toBe("p1");
    expect(JSON.stringify(p2)).not.toContain('"suaraSaya":"p3"');
    expect(p2.permainan!.kata).toBe(kataMataMata);

    const p4 = roomView(v, "p4", T + 600);
    expect(p4.permainan!.suaraSaya).toBeNull();
    expect(p4.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
    expect(p4.permainan!.kata).toBe(kataWarga); // peserta tereliminasi tetap dapat katanya
    expect(p4.pemain.find((x) => x.id === "p4")).toMatchObject({
      peserta: true,
      tereliminasi: true,
    });

    const p9 = roomView(v, "p9", T + 600);
    expect(p9.permainan!.suaraSaya).toBeNull();
    expect(p9.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
    expect(p9.permainan!.kata).toBeNull();
    expect(JSON.stringify(p9)).not.toContain("targetId");
    expect(p9.pemain.find((x) => x.id === "p9")).toMatchObject({
      peserta: false,
      tereliminasi: false,
    });
  });

  it("suara lanjut sendiri terlihat; suara lanjut orang lain tidak bocor ke pemain aktif, tereliminasi, atau penonton", () => {
    let v = keVoting(main4());
    v = {
      ...v,
      pemain: [...v.pemain, pemainBaru("p9", "Nonton", "hash-rahasia-9")],
      permainan: { ...v.permainan!, tereliminasi: ["p4"] },
    };
    v = sukses(kirimSuara(v, "p1", PILIHAN_LANJUT, T + 500));
    v = sukses(kirimSuara(v, "p2", "p1", T + 501));
    expect(v.fase).toBe("voting");

    const p1 = roomView(v, "p1", T + 600);
    expect(p1.permainan!.suaraSaya).toBe(PILIHAN_LANJUT);
    expect(p1.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
    expect(JSON.stringify(p1)).not.toContain('"suaraSaya":"p1"');
    expect(JSON.stringify(p1)).not.toContain("targetId");

    const p2 = roomView(v, "p2", T + 600);
    expect(p2.permainan!.suaraSaya).toBe("p1");
    expect(JSON.stringify(p2)).not.toContain('"suaraSaya":"lanjut"');
    expect(JSON.stringify(p2)).not.toContain(PILIHAN_LANJUT);

    for (const id of ["p3", "p4", "p9"]) {
      const vw = roomView(v, id, T + 600);
      expect(vw.permainan!.suaraSaya).toBeNull();
      expect(vw.permainan!.sudahBersuara).toEqual(["p1", "p2"]);
      expect(JSON.stringify(vw)).not.toContain(PILIHAN_LANJUT);
    }
  });
});

describe("roomView — fase hasil belum final", () => {
  it("papan lengkap, peran yang tereliminasi terbuka, identitas mata-mata tetap rahasia", () => {
    const s = hasilWargaTereliminasi();
    expect(s.fase).toBe("hasil");
    expect(s.permainan!.hasil!.pemenang).toBeNull();
    const kataWarga = s.permainan!.kataWarga;
    const kataMataMata = s.permainan!.kataMataMata;

    for (const pemain of s.pemain) {
      const v = roomView(s, pemain.id, T + 600);
      expect(v.fase).toBe("hasil");
      expect(v.batasWaktu).toBeNull();
      const m = v.permainan!;
      expect(m.giliranSekarang).toBeNull();
      expect(m.kata).toBe(pemain.id === "p2" ? kataMataMata : kataWarga);
      const h = m.hasil!;
      expect(h.papan).toEqual([
        { pemilihId: "p1", targetId: "p3" },
        { pemilihId: "p2", targetId: "p3" },
        { pemilihId: "p3", targetId: "p1" },
        { pemilihId: "p4", targetId: "p3" },
      ]);
      expect(h.tereliminasiId).toBe("p3");
      expect(h.seri).toBe(false);
      expect(h.peranTerbuka).toEqual({ playerId: "p3", peran: "warga" });
      expect(h.pemenang).toBeNull();
      expect(h.final).toBe(false);
      expect(h.mataMataId).toBeNull();
      expect(h.kataWarga).toBeNull();
      expect(h.kataMataMata).toBeNull();
      const json = JSON.stringify(v);
      expect(json).not.toContain('"peran":"mata-mata"');
      expect(json).not.toContain('"mataMataId":"p2"');
      expect(m.sudahBersuara).toEqual(["p1", "p2", "p4"]);
      const suaraSendiri = { p1: "p3", p2: "p3", p3: "p1", p4: "p3" } as Record<string, string>;
      expect(m.suaraSaya).toBe(suaraSendiri[pemain.id]);
    }
  });

  it("seri: papan lengkap, tanpa eliminasi, peran tidak terbuka", () => {
    const s = pilih(keVoting(main4()), [
      ["p1", "p2"],
      ["p2", "p1"],
      ["p3", "p2"],
      ["p4", "p1"],
    ]);
    const v = roomView(s, "p1", T + 600);
    const h = v.permainan!.hasil!;
    expect(h.seri).toBe(true);
    expect(h.tereliminasiId).toBeNull();
    expect(h.peranTerbuka).toBeNull();
    expect(h.pemenang).toBeNull();
    expect(h.final).toBe(false);
    expect(h.mataMataId).toBeNull();
    expect(h.kataWarga).toBeNull();
    expect(h.kataMataMata).toBeNull();
    expect(h.papan).toEqual([
      { pemilihId: "p1", targetId: "p2" },
      { pemilihId: "p2", targetId: "p1" },
      { pemilihId: "p3", targetId: "p2" },
      { pemilihId: "p4", targetId: "p1" },
    ]);
    expect(JSON.stringify(v)).not.toContain('"peran":');
  });

  it("lanjut menang: hasil.lanjut true, papan lengkap memuat target lanjut, peran dan kata lawan tetap rahasia", () => {
    const s = pilih(keVoting(main4()), [
      ["p1", PILIHAN_LANJUT],
      ["p2", PILIHAN_LANJUT],
      ["p3", PILIHAN_LANJUT],
      ["p4", "p1"],
    ]);
    expect(s.fase).toBe("hasil");
    const kataWarga = s.permainan!.kataWarga;
    const kataMataMata = s.permainan!.kataMataMata;
    const papan = [
      { pemilihId: "p1", targetId: PILIHAN_LANJUT },
      { pemilihId: "p2", targetId: PILIHAN_LANJUT },
      { pemilihId: "p3", targetId: PILIHAN_LANJUT },
      { pemilihId: "p4", targetId: "p1" },
    ];
    for (const pemain of s.pemain) {
      const v = roomView(s, pemain.id, T + 700);
      const m = v.permainan!;
      const h = m.hasil!;
      expect(h.lanjut).toBe(true);
      expect(h.seri).toBe(false);
      expect(h.tereliminasiId).toBeNull();
      expect(h.peranTerbuka).toBeNull();
      expect(h.pemenang).toBeNull();
      expect(h.final).toBe(false);
      expect(h.mataMataId).toBeNull();
      expect(h.kataWarga).toBeNull();
      expect(h.kataMataMata).toBeNull();
      expect(h.papan).toEqual(papan);
      expect(m.sudahBersuara).toEqual(["p1", "p2", "p3", "p4"]);
      expect(m.suaraSaya).toBe(s.permainan!.suara[pemain.id]);
      const json = JSON.stringify(v);
      expect(json).not.toContain('"peran":');
      expect(json).not.toContain('"mataMataId":"p2"');
      const kataLain = pemain.id === "p2" ? kataWarga : kataMataMata;
      expect(json).not.toContain(kataLain);
    }
  });
});

describe("roomView — fase hasil final", () => {
  it("warga menang: semua penerima melihat peran, kedua kata, dan papan; penonton tetap tanpa kata", () => {
    let final = hasilFinalWarga();
    expect(final.permainan!.hasil!.pemenang).toBe("warga");
    final = sukses(gabung(final, "Nonton", T + 600, identitas(9)));
    const p = final.permainan!;

    for (const id of ["p1", "p2", "p3", "p4", "p9"]) {
      const v = roomView(final, id, T + 700);
      expect(v.sekarang).toBe(T + 700);
      expect(v.fase).toBe("hasil");
      const m = v.permainan!;
      const h = m.hasil!;
      expect(h.final).toBe(true);
      expect(h.pemenang).toBe("warga");
      expect(h.mataMataId).toBe("p2");
      expect(h.kataWarga).toBe(p.kataWarga);
      expect(h.kataMataMata).toBe(p.kataMataMata);
      expect(h.tereliminasiId).toBe("p2");
      expect(h.peranTerbuka).toEqual({ playerId: "p2", peran: "mata-mata" });
      expect(h.papan).toEqual([
        { pemilihId: "p1", targetId: "p2" },
        { pemilihId: "p2", targetId: "p1" },
        { pemilihId: "p4", targetId: "p2" },
      ]);
      expect(m.giliranSekarang).toBeNull();
      const kataDiharapkan = id === "p9" ? null : id === "p2" ? p.kataMataMata : p.kataWarga;
      expect(m.kata).toBe(kataDiharapkan);
      const json = JSON.stringify(v);
      expect(json).toContain(p.kataWarga);
      expect(json).toContain(p.kataMataMata);
      expect(json).not.toContain("hash-rahasia");
      expect(json).not.toContain("tokenHash");
    }

    // p3 mantan tereliminasi tetap peserta dan tetap dapat katanya
    const v3 = roomView(final, "p3", T + 700);
    expect(v3.permainan!.kata).toBe(p.kataWarga);
    expect(v3.pemain.find((x) => x.id === "p3")).toMatchObject({
      peserta: true,
      tereliminasi: true,
    });
    // p9 penonton: bukan peserta, skor 0, tanpa kata
    const v9 = roomView(final, "p9", T + 700);
    expect(v9.permainan!.kata).toBeNull();
    expect(v9.pemain.find((x) => x.id === "p9")).toMatchObject({
      peserta: false,
      tereliminasi: false,
      skor: 0,
    });
    expect(v9.pemain.map((x) => x.skor)).toEqual([2, 0, 2, 2, 0]);
  });

  it("mata-mata menang: pemenang dan identitas terungkap di semua view", () => {
    let final = hasilFinalMataMata();
    expect(final.permainan!.hasil!.pemenang).toBe("mata-mata");
    final = sukses(gabung(final, "Nonton", T + 600, identitas(9)));
    const p = final.permainan!;

    for (const id of ["p1", "p2", "p3", "p4", "p9"]) {
      const v = roomView(final, id, T + 800);
      const h = v.permainan!.hasil!;
      expect(h.final).toBe(true);
      expect(h.pemenang).toBe("mata-mata");
      expect(h.mataMataId).toBe("p2");
      expect(h.kataWarga).toBe(p.kataWarga);
      expect(h.kataMataMata).toBe(p.kataMataMata);
      expect(h.seri).toBe(false);
      expect(h.tereliminasiId).toBe("p4");
      expect(h.peranTerbuka).toEqual({ playerId: "p4", peran: "warga" });
      expect(h.papan).toEqual([
        { pemilihId: "p1", targetId: "p4" },
        { pemilihId: "p2", targetId: "p4" },
        { pemilihId: "p4", targetId: "p1" },
      ]);
    }
    expect(roomView(final, "p2", T + 800).permainan!.kata).toBe(p.kataMataMata);
    expect(roomView(final, "p9", T + 800).permainan!.kata).toBeNull();
  });
});

describe("roomView — imutabilitas dan kemurnian", () => {
  it("tidak pernah mengembalikan referensi ke objek di dalam state", () => {
    let s = keVoting(main4());
    s = sukses(kirimSuara(s, "p1", "p2", T + 500));
    const v = roomView(s, "p2", T + 600);
    expect(v.pemain).not.toBe(s.pemain);
    expect(v.pemain[0]).not.toBe(s.pemain[0]);
    expect(v.permainan).not.toBe(s.permainan);
    expect(v.permainan!.urutanGiliran).not.toBe(s.permainan!.urutanGiliran);
    expect(v.permainan!.petunjuk).not.toBe(s.permainan!.petunjuk);
    expect(v.permainan!.petunjuk[0]).not.toBe(s.permainan!.petunjuk[0]);
    expect(v.permainan!.sudahBersuara).not.toBe(s.permainan!.suara);

    const hasil = hasilWargaTereliminasi();
    const vh = roomView(hasil, "p1", T + 600);
    const h = hasil.permainan!.hasil!;
    expect(vh.permainan!.hasil).not.toBe(h);
    expect(vh.permainan!.hasil!.papan).not.toBe(h.papan);
    expect(vh.permainan!.hasil!.papan[0]).not.toBe(h.papan[0]);
    expect(vh.permainan!.hasil!.peranTerbuka).not.toBe(h.peranTerbuka);

    const salinanS = structuredClone(s);
    const salinanHasil = structuredClone(hasil);
    v.pemain[0].nama = "Diubah";
    v.pemain[0].skor = 999;
    v.permainan!.urutanGiliran.push("palsu");
    v.permainan!.petunjuk[0].teks = "ubah";
    v.permainan!.sudahBersuara.push("palsu");
    vh.permainan!.hasil!.papan[0].targetId = "p1";
    vh.permainan!.hasil!.tereliminasiId = "p1";
    vh.permainan!.hasil!.peranTerbuka!.peran = "mata-mata";
    vh.permainan!.hasil!.papan.push({ pemilihId: "x", targetId: "y" });
    expect(s).toEqual(salinanS);
    expect(hasil).toEqual(salinanHasil);
  });

  it("sekarang diteruskan apa adanya", () => {
    const s = main4();
    expect(roomView(s, "p1", 123_456_789).sekarang).toBe(123_456_789);
  });
});
