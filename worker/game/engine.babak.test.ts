import { describe, it, expect } from "vitest";
import { BANK_KATA } from "./kata";
import { BATAS_GILIRAN_MS, BATAS_VOTING_MS } from "../../shared/protocol";
import {
  buatRoom,
  gabung,
  kirimPetunjuk,
  kirimSuara,
  lanjut,
  mainLagi,
  mulai,
  putuskan,
  type State,
} from "./engine";
import type { Acak } from "./rng";

const T = 3_000_000;
const nol: Acak = () => 0;

function sukses(h: { ok: true; state: State } | { ok: false; kode: string }): State {
  if (!h.ok) throw new Error(`gagal: ${h.kode}`);
  return h.state;
}

function state4(): State {
  let s = buatRoom("ABCD");
  for (let i = 1; i <= 4; i++) {
    const r = gabung(s, `Pemain ${i}`, T + i, { id: `p${i}`, tokenHash: `h${i}` });
    if (!r.ok) throw new Error(r.kode);
    s = r.state;
  }
  return s;
}

/** Mulai permainan 4 pemain dengan mata-mata p2 dan giliran p1→p2→p3→p4. */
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

/** Hasil seri 2–2: tidak ada eliminasi, pemenang null. */
function hasilSeri(): State {
  return pilih(keVoting(main4()), [
    ["p1", "p2"],
    ["p2", "p1"],
    ["p3", "p2"],
    ["p4", "p1"],
  ]);
}

/** Hasil dengan p3 (warga) tereliminasi; permainan lanjut, pemenang null. */
function hasilEliminasi(): State {
  return pilih(keVoting(main4()), [
    ["p1", "p3"],
    ["p2", "p3"],
    ["p3", "p1"],
    ["p4", "p3"],
  ]);
}

/** Hasil non-final dengan suara terbanyak "lanjut": tidak ada eliminasi, siap babak 2. */
function hasilLanjut(): State {
  return pilih(keVoting(main4()), [
    ["p1", "lanjut"],
    ["p2", "lanjut"],
    ["p3", "lanjut"],
    ["p4", "p1"],
  ]);
}

/** Hasil non-final dengan p3 tereliminasi, siap masuk babak 2. */
function babak2TigaPemain(): State {
  const s = hasilEliminasi();
  let b = sukses(lanjut(s, "p1", T + 400, nol));
  b = {
    ...b,
    permainan: {
      ...b.permainan!,
      urutanGiliran: ["p1", "p2", "p4"],
      indeksGiliran: 0,
    },
  };
  return b;
}

/** Hasil final warga menang: babak 2 mengeliminasi p2 (mata-mata); p3 mantan tereliminasi. */
function hasilFinalWarga(): State {
  let b = babak2TigaPemain();
  b = sukses(kirimPetunjuk(b, "p1", "satu", T + 500));
  b = sukses(kirimPetunjuk(b, "p2", "dua", T + 501));
  b = sukses(kirimPetunjuk(b, "p4", "tiga", T + 502));
  return pilih(b, [
    ["p1", "p2"],
    ["p2", "p1"],
    ["p4", "p2"],
  ]);
}

/** Hasil final mata-mata menang: babak 2 mengeliminasi p4; aktif tinggal p1, p2. */
function hasilFinalMataMata(): State {
  let b = babak2TigaPemain();
  b = sukses(kirimPetunjuk(b, "p1", "satu", T + 500));
  b = sukses(kirimPetunjuk(b, "p2", "dua", T + 501));
  b = sukses(kirimPetunjuk(b, "p4", "tiga", T + 502));
  return pilih(b, [
    ["p1", "p4"],
    ["p2", "p4"],
    ["p4", "p1"],
  ]);
}

describe("lanjut", () => {
  it("pada hasil seri: babak naik, kata dan mata-mata tetap, tenggat giliran baru 45 dtk", () => {
    const s = hasilSeri();
    expect(s.permainan!.hasil).toMatchObject({ seri: true, pemenang: null });
    const r = sukses(lanjut(s, "p1", T + 1_000, nol));
    expect(r.fase).toBe("petunjuk");
    expect(r.batasWaktu).toBe(T + 1_000 + BATAS_GILIRAN_MS);
    expect(r.permainan).toMatchObject({
      babak: 2,
      kataWarga: s.permainan!.kataWarga,
      kataMataMata: s.permainan!.kataMataMata,
      mataMataId: "p2",
      peserta: ["p1", "p2", "p3", "p4"],
      tereliminasi: [],
      indeksGiliran: 0,
      petunjuk: [],
      suara: {},
      hasil: null,
    });
    expect([...r.permainan!.urutanGiliran].sort()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(r.pemain.every((p) => p.skor === 0)).toBe(true);
  });

  it("pada hasil dengan suara terbanyak lanjut: babak naik, semua aktif tetap, kata dan peran sama, rencana bot kosong", () => {
    const s = hasilLanjut();
    expect(s.permainan!.hasil).toMatchObject({
      lanjut: true,
      seri: false,
      tereliminasiId: null,
      peranTerbuka: null,
      pemenang: null,
    });
    const denganRencana: State = {
      ...s,
      permainan: { ...s.permainan!, rencanaSuaraBot: { p2: "p1", p4: "p1" } },
    };
    const r = sukses(lanjut(denganRencana, "p1", T + 1_000, nol));
    expect(r.fase).toBe("petunjuk");
    expect(r.batasWaktu).toBe(T + 1_000 + BATAS_GILIRAN_MS);
    expect(r.permainan).toMatchObject({
      babak: 2,
      kataWarga: s.permainan!.kataWarga,
      kataMataMata: s.permainan!.kataMataMata,
      mataMataId: "p2",
      peserta: ["p1", "p2", "p3", "p4"],
      tereliminasi: [],
      indeksGiliran: 0,
      petunjuk: [],
      suara: {},
      rencanaSuaraBot: {},
      hasil: null,
    });
    expect([...r.permainan!.urutanGiliran].sort()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(r.permainan!.urutanGiliran).not.toEqual(s.permainan!.urutanGiliran);
    expect(r.pasanganTerpakai).toEqual(s.pasanganTerpakai);
    expect(r.pemain).toEqual(s.pemain);
  });

  it("pada hasil dengan eliminasi: yang tereliminasi tidak dapat giliran, tereliminasi tetap, tanpa skor baru", () => {
    const s = hasilEliminasi();
    expect(s.permainan!.tereliminasi).toEqual(["p3"]);
    const r = sukses(lanjut(s, "p1", T + 1_000, nol));
    expect(r.permainan!.babak).toBe(2);
    expect(r.permainan!.tereliminasi).toEqual(["p3"]);
    expect(r.permainan!.urutanGiliran).not.toContain("p3");
    expect([...r.permainan!.urutanGiliran].sort()).toEqual(["p1", "p2", "p4"]);
    expect(r.pemain.every((p) => p.skor === 0)).toBe(true);
    expect(r.permainan!.kataWarga).toBe(s.permainan!.kataWarga);
    expect(r.permainan!.mataMataId).toBe("p2");
  });

  it("ditolak untuk bukan host, fase salah, hasil final, dan panggilan kedua", () => {
    const seri = hasilSeri();
    expect(lanjut(seri, "p2", T + 1_000, nol)).toEqual({ ok: false, kode: "NOT_HOST" });

    const berjalan = main4();
    expect(lanjut(berjalan, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });

    const finalWarga = hasilFinalWarga();
    expect(finalWarga.permainan!.hasil!.pemenang).toBe("warga");
    const salinanFinal = structuredClone(finalWarga);
    expect(lanjut(finalWarga, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
    expect(finalWarga).toEqual(salinanFinal);

    const finalMataMata = hasilFinalMataMata();
    expect(finalMataMata.permainan!.hasil!.pemenang).toBe("mata-mata");
    expect(lanjut(finalMataMata, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });

    const lanjut1 = sukses(lanjut(seri, "p1", T + 1_000, nol));
    const salinan = structuredClone(lanjut1);
    expect(lanjut(lanjut1, "p1", T + 1_001, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
    expect(lanjut1).toEqual(salinan);
    expect(seri.fase).toBe("hasil");
    expect(lanjut(seri, "p1", T + 1_002, nol).ok).toBe(true);
  });
});

describe("mainLagi", () => {
  it("hanya host dan hanya di hasil final", () => {
    const seri = hasilSeri();
    expect(mainLagi(seri, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
    expect(mainLagi(seri, "p2", T + 1_000, nol)).toEqual({ ok: false, kode: "NOT_HOST" });

    const final = hasilFinalWarga();
    const salinan = structuredClone(final);
    expect(mainLagi(final, "p2", T + 1_000, nol)).toEqual({ ok: false, kode: "NOT_HOST" });
    expect(final).toEqual(salinan);

    const berjalan = main4();
    expect(mainLagi(berjalan, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
  });

  it("membuang pemain terputus beserta skornya dan menolak bila terhubung kurang dari 4", () => {
    let s = hasilFinalWarga();
    s = sukses(gabung(s, "Nonton", T + 50, { id: "p5", tokenHash: "h5" }));
    // beri skor lama pada p2 dan p4 untuk menguji pembawaan skor
    s = { ...s, pemain: s.pemain.map((p) => (p.id === "p2" ? { ...p, skor: 7 } : p)) };
    s = sukses(putuskan(s, "p4", T + 100));

    // tinggal 4 terhubung: p1, p2, p3, p5 → sukses, p4 terbuang
    const suksesLagi = sukses(mainLagi(s, "p1", T + 1_000, nol));
    expect(suksesLagi.pemain.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p5"]);
    expect(suksesLagi.pemain.map((p) => [p.id, p.skor])).toEqual([
      ["p1", 2],
      ["p2", 7],
      ["p3", 2],
      ["p5", 0],
    ]);
    expect(suksesLagi.fase).toBe("petunjuk");
    expect(suksesLagi.permainan).toMatchObject({
      babak: 1,
      peserta: ["p1", "p2", "p3", "p5"],
      tereliminasi: [],
      mataMataId: "p1",
      kataWarga: BANK_KATA[1][0],
      kataMataMata: BANK_KATA[1][1],
      indeksGiliran: 0,
      petunjuk: [],
      suara: {},
      hasil: null,
    });
    expect(suksesLagi.pasanganTerpakai).toEqual([0, 1]);
    expect(suksesLagi.batasWaktu).toBe(T + 1_000 + BATAS_GILIRAN_MS);
    expect([...suksesLagi.permainan!.urutanGiliran].sort()).toEqual(["p1", "p2", "p3", "p5"]);

    // putuskan satu lagi → tersisa 3 terhubung → ditolak, state asli tidak berubah
    let kurang = sukses(putuskan(s, "p5", T + 200));
    kurang = sukses(putuskan(kurang, "p3", T + 201));
    const salinan = structuredClone(kurang);
    expect(mainLagi(kurang, "p1", T + 1_000, nol)).toEqual({
      ok: false,
      kode: "NOT_ENOUGH_PLAYERS",
    });
    expect(kurang).toEqual(salinan);
    // p3 mantan tereliminasi dan p5 penonton ikut sebagai peserta bila terhubung
    expect(suksesLagi.permainan!.peserta).toContain("p3");
    expect(suksesLagi.permainan!.peserta).toContain("p5");
  });

  it("membaca pasangan yang belum terpakai dan menambah pasanganTerpakai", () => {
    const s = hasilFinalWarga();
    // pemain di room ini sudah memakai pasangan 0 (mulai pertama dengan acak nol)
    expect(s.pasanganTerpakai).toEqual([0]);
    const r = sukses(mainLagi(s, "p1", T + 1_000, nol));
    expect(r.pasanganTerpakai).toEqual([0, 1]);
    expect(r.permainan!.kataWarga).toBe(BANK_KATA[1][0]);
    for (let i = 0; i < 10; i++) {
      const x = sukses(mainLagi(hasilFinalWarga(), "p1", T + 1_000, nol));
      expect(x.pasanganTerpakai).toEqual([0, 1]);
    }
  });

  it("bank habis: kosongkan pasanganTerpakai lalu pilih satu indeks baru", () => {
    const semua = BANK_KATA.map((_, i) => i);
    let s = hasilFinalWarga();
    s = { ...s, pasanganTerpakai: [...semua] };
    const r = sukses(mainLagi(s, "p1", T + 1_000, nol));
    expect(r.pasanganTerpakai).toEqual([0]);
    expect(r.permainan!.kataWarga).toBe(BANK_KATA[0][0]);
    expect(r.permainan!.kataMataMata).toBe(BANK_KATA[0][1]);
  });

  it("dipanggil dua kali pada state yang sama: panggilan kedua NOT_ALLOWED_NOW dan state sama", () => {
    const s = hasilFinalMataMata();
    expect(s.permainan!.hasil!.pemenang).toBe("mata-mata");
    const pertama = sukses(mainLagi(s, "p1", T + 1_000, nol));
    expect(pertama.fase).toBe("petunjuk");
    const salinan = structuredClone(pertama);
    expect(mainLagi(pertama, "p1", T + 1_001, nol)).toEqual({
      ok: false,
      kode: "NOT_ALLOWED_NOW",
    });
    expect(pertama).toEqual(salinan);
    expect(s.fase).toBe("hasil");
  });
});

describe("konsistensi tenggat babak", () => {
  it("lanjut menyetel fase petunjuk dengan tenggat 45 dtk walau sebelumnya voting 60 dtk", () => {
    const s = hasilEliminasi();
    expect(s.batasWaktu).toBeNull();
    const r = sukses(lanjut(s, "p1", T + 55_000, nol));
    expect(r.batasWaktu).toBe(T + 55_000 + BATAS_GILIRAN_MS);
    expect(BATAS_VOTING_MS).toBeGreaterThan(BATAS_GILIRAN_MS);
  });
});
