import { describe, it, expect } from "vitest";
import {
  BATAS_GILIRAN_MS,
  BATAS_VOTING_MS,
  MIN_PEMAIN,
  PETUNJUK_MAKS,
  PETUNJUK_POLA,
  PILIHAN_LANJUT,
} from "../../shared/protocol";
import {
  buatRoom,
  gabung,
  hapusBot,
  keluar,
  kirimPetunjuk,
  kirimSuara,
  lanjut,
  mainLagi,
  mulai,
  putuskan,
  tambahBot,
  terapkanTenggat,
  type State,
} from "./engine";
import {
  JEDA_BOT_PETUNJUK_MS,
  jadwalBotBerikut,
  jalankanBot,
  pilihPetunjuk,
  pilihTargetSuara,
} from "./bot";
import { BANK_KATA } from "./kata";
import { KAMUS_BOT } from "./kamus-bot";
import type { Acak } from "./rng";

const T = 5_000_000;
const nol: Acak = () => 0;

function sukses(h: { ok: true; state: State } | { ok: false; kode: string }): State {
  if (!h.ok) throw new Error(`gagal: ${h.kode}`);
  return h.state;
}

function stateSoloDenganBot(jumlahBot = 3): State {
  let s = buatRoom("BOT1");
  s = sukses(gabung(s, "Ani", T, { id: "p1", tokenHash: "h1" }));
  for (let i = 0; i < jumlahBot; i++) {
    s = sukses(tambahBot(s, "p1", T + i + 1, `b${i + 1}`));
  }
  return s;
}

/** Permainan 4 pemain: p1 manusia, b1..b3 bot. b1 mata-mata, urutan p1→b1→b2→b3. */
function mainBot(pasangan = 0): State {
  let s = sukses(mulai(stateSoloDenganBot(), "p1", T + 100, nol));
  const [kataWarga, kataMataMata] = BANK_KATA[pasangan];
  s = {
    ...s,
    permainan: {
      ...s.permainan!,
      mataMataId: "b1",
      kataWarga,
      kataMataMata,
      urutanGiliran: ["p1", "b1", "b2", "b3"],
      indeksGiliran: 0,
      petunjuk: [],
      suara: {},
      rencanaSuaraBot: {},
    },
  };
  return s;
}

/** Jalankan semua bot yang sedang jatuh tempo satu per satu sampai giliran petunjuk habis. */
function selesaikanPetunjuk(awal: State): State {
  let state = awal;
  for (let langkah = 0; langkah < 30 && state.fase === "petunjuk"; langkah++) {
    const jadwal = jadwalBotBerikut(state);
    if (!jadwal) break;
    state = jalankanBot(state, jadwal.pada);
  }
  return state;
}

/** p1 sudah memberi petunjuk, lalu giliran bot sampai voting dimulai. */
function keVoting(s: State): State {
  const x = kirimPetunjuk(s, "p1", "bulat", T + 300);
  if (!x.ok) throw new Error(`gagal: ${x.kode}`);
  return selesaikanPetunjuk(x.state);
}

/** Jalankan babak petunjuk sampai voting; p1 (manusia) mengisi gilirannya saat tiba. */
function sampaiVoting(state: State): State {
  let x = state;
  for (let langkah = 0; langkah < 40 && x.fase === "petunjuk"; langkah++) {
    const p = x.permainan!;
    const giliran = p.urutanGiliran[p.indeksGiliran];
    if (giliran === "p1") {
      const waktu = x.batasWaktu! - BATAS_GILIRAN_MS + 500;
      x = sukses(kirimPetunjuk(x, "p1", "bulat", waktu));
      continue;
    }
    const jadwal = jadwalBotBerikut(x);
    if (!jadwal) break;
    x = jalankanBot(x, jadwal.pada);
  }
  return x;
}

describe("kamus petunjuk bot", () => {
  it("mencakup semua kata dan setiap kata punya minimal empat petunjuk sah", () => {
    const semua = BANK_KATA.flat();
    expect(Object.keys(KAMUS_BOT).sort()).toEqual([...semua].sort());
    for (const kata of semua) {
      const daftar = KAMUS_BOT[kata]!;
      expect(daftar.length).toBeGreaterThanOrEqual(4);
      for (const petunjuk of daftar) {
        expect(petunjuk.length).toBeGreaterThanOrEqual(1);
        expect(petunjuk.length).toBeLessThanOrEqual(PETUNJUK_MAKS);
        expect(petunjuk).toMatch(PETUNJUK_POLA);
      }
    }
  });

  it("tidak memakai kata sendiri atau kata pasangannya, dan tidak tumpang tindih dalam satu pasangan", () => {
    for (const [a, b] of BANK_KATA) {
      for (const [kata, lawan] of [
        [a, b],
        [b, a],
      ] as const) {
        const daftar = KAMUS_BOT[kata]!.map((x) => x.toLowerCase());
        expect(daftar).not.toContain(kata);
        expect(daftar).not.toContain(lawan);
        for (const teks of daftar) {
          expect(KAMUS_BOT[lawan]!.map((x) => x.toLowerCase())).not.toContain(teks);
        }
      }
    }
  });
});

describe("pilihPetunjuk", () => {
  it("selalu mengembalikan petunjuk sah dan menghindari yang sudah dipakai", () => {
    const daftar = KAMUS_BOT.kucing!;
    for (let i = 0; i < daftar.length; i++) {
      const terpakai = daftar.slice(0, i);
      const hasil = pilihPetunjuk("kucing", terpakai, "benih");
      expect(hasil).not.toBe("kucing");
      expect(terpakai.map((x) => x.toLowerCase())).not.toContain(hasil.toLowerCase());
      expect(daftar.map((x) => x.toLowerCase())).toContain(hasil.toLowerCase());
    }
  });

  it("jatuh ke petunjuk cadangan saat semua sudah terpakai, dan tetap sah untuk kata tak dikenal", () => {
    const semua = KAMUS_BOT.kucing!;
    const hasil = pilihPetunjuk("kucing", [...semua, null], "benih");
    expect(semua).toContain(hasil);
    const asing = pilihPetunjuk(null, [], "benih");
    expect(asing).toMatch(PETUNJUK_POLA);
  });
});

describe("tambahBot dan hapusBot", () => {
  it("hanya host yang bisa, hanya di lobby, dan bot tidak pernah jadi host", () => {
    let s = buatRoom("BOT2");
    s = sukses(gabung(s, "Ani", T, { id: "p1", tokenHash: "h1" }));
    s = sukses(gabung(s, "Budi", T + 5, { id: "p2", tokenHash: "h2" }));
    expect(tambahBot(s, "p2", T + 6, "b1")).toEqual({ ok: false, kode: "NOT_HOST" });
    s = sukses(tambahBot(s, "p1", T + 6, "b1"));
    expect(s.pemain.find((p) => p.id === "b1")).toMatchObject({
      nama: "AI-1",
      bot: true,
      terhubung: true,
    });
    expect(s.hostId).toBe("p1");
    expect(tambahBot(s, "b1", T + 7, "b2")).toEqual({ ok: false, kode: "NOT_HOST" });
    expect(hapusBot(s, "p2", "b1")).toEqual({ ok: false, kode: "NOT_HOST" });
    expect(hapusBot(s, "p1", "p2")).toEqual({ ok: false, kode: "NOT_BOT" });
    expect(sukses(hapusBot(s, "p1", "b1")).pemain.map((p) => p.id)).toEqual(["p1", "p2"]);
  });

  it("memberi nama berurutan yang melewati nama yang sudah dipakai", () => {
    let s = buatRoom("BOT3");
    s = sukses(gabung(s, "Ani", T, { id: "p1", tokenHash: "h1" }));
    s = sukses(gabung(s, "AI-1", T + 2, { id: "p2", tokenHash: "h2" }));
    s = sukses(tambahBot(s, "p1", T + 3, "b1"));
    expect(s.pemain.find((p) => p.id === "b1")?.nama).toBe("AI-2");
    s = sukses(hapusBot(s, "p1", "b1"));
    s = sukses(tambahBot(s, "p1", T + 4, "b2"));
    expect(s.pemain.find((p) => p.id === "b2")?.nama).toBe("AI-2");
  });

  it("menolak bot saat room penuh atau permainan berjalan", () => {
    const s = stateSoloDenganBot(9);
    expect(s.pemain).toHaveLength(10);
    expect(tambahBot(s, "p1", T + 20, "b10")).toEqual({ ok: false, kode: "ROOM_FULL" });
    const berjalan = { ...s, fase: "petunjuk" as const };
    expect(tambahBot(berjalan, "p1", T + 21, "b10")).toEqual({ ok: false, kode: "NOT_ALLOWED_NOW" });
  });

  it("host pindah ke manusia terhubung berikutnya, bukan ke bot", () => {
    let s = buatRoom("BOT4");
    s = sukses(gabung(s, "Ani", T, { id: "p1", tokenHash: "h1" }));
    s = sukses(tambahBot(s, "p1", T + 1, "b1"));
    s = sukses(gabung(s, "Budi", T + 2, { id: "p2", tokenHash: "h2" }));
    const putus = putuskan(s, "p1", T + 100);
    if (!putus.ok) throw new Error(putus.kode);
    const pindah = terapkanTenggat(putus.state, T + 100 + 30_000);
    expect(pindah.hostId).toBe("p2");
    const keluarHost = sukses(keluar(s, "p1"));
    expect(keluarHost.hostId).toBe("p2");
    const tanpaManusia = sukses(keluar({ ...keluarHost, hostId: "p2" }, "p2"));
    expect(tanpaManusia.hostId).toBeNull();
  });

  it("mulai dan main lagi menghitung bot sebagai pemain terhubung", () => {
    const s = stateSoloDenganBot(3);
    const berjalan = sukses(mulai(s, "p1", T + 100, nol));
    expect(berjalan.permainan!.peserta).toHaveLength(MIN_PEMAIN);
    // Urutan giliran acak: p1 bisa muncul di posisi mana pun.
    const selesai = sampaiVoting(berjalan);
    expect(selesai.fase).toBe("voting");
    // Semua giliran terisi, baik oleh bot maupun p1.
    expect(selesai.permainan!.petunjuk.map((x) => x.playerId).sort()).toEqual(
      [...selesai.permainan!.peserta].sort(),
    );
    const final: State = {
      ...selesai,
      fase: "hasil",
      permainan: {
        ...selesai.permainan!,
        hasil: { papan: [], tereliminasiId: null, seri: true, lanjut: false, peranTerbuka: null, pemenang: "warga" },
      },
    };
    const ulang = sukses(mainLagi(final, "p1", T + 200, nol));
    expect(ulang.permainan!.peserta).toContain("b1");
  });
});

describe("jalankanBot", () => {
  it("bot menyusun petunjuk sesuai urutan dan waktunya, lalu babak masuk voting", () => {
    let s = mainBot();
    s = sukses(kirimPetunjuk(s, "p1", "bulat", T + 200));
    const jadwal = jadwalBotBerikut(s);
    expect(jadwal).toEqual({
      pada: s.batasWaktu! - BATAS_GILIRAN_MS + JEDA_BOT_PETUNJUK_MS,
      jenis: "petunjuk",
      playerId: "b1",
    });

    const belum = jalankanBot(s, jadwal!.pada - 1);
    expect(belum).toEqual(s);

    const setelahB1 = jalankanBot(s, jadwal!.pada);
    expect(setelahB1.permainan!.petunjuk.map((x) => x.playerId)).toEqual(["p1", "b1"]);
    const teksB1 = setelahB1.permainan!.petunjuk[1].teks!;
    expect(KAMUS_BOT.harimau).toContain(teksB1);
    expect(teksB1).not.toBe("harimau");
    const jadwal2 = jadwalBotBerikut(setelahB1);
    expect(jadwal2?.playerId).toBe("b2");
    expect(jadwal2!.pada).toBeGreaterThan(jadwal!.pada);

    const jadwal3 = jadwalBotBerikut(setelahB1);
    const setelahB2 = jalankanBot(setelahB1, jadwal3!.pada);
    expect(setelahB2.permainan!.petunjuk.map((x) => x.playerId)).toEqual(["p1", "b1", "b2"]);
    expect(jadwalBotBerikut(setelahB2)?.playerId).toBe("b3");
    const setelahB3 = jalankanBot(setelahB2, jadwalBotBerikut(setelahB2)!.pada);
    expect(setelahB3.fase).toBe("voting");
    expect(setelahB3.permainan!.petunjuk.map((x) => x.playerId)).toEqual(["p1", "b1", "b2", "b3"]);
    expect(setelahB3.permainan!.petunjuk[3].teks).not.toBeNull();
    expect(setelahB3.batasWaktu).toBe(T + 5000 + BATAS_VOTING_MS);
  });

  it("petunjuk bot yang dikirim lewat engine diterima dan mengubah fase", () => {
    const s = mainBot();
    let x = sukses(kirimPetunjuk(s, "p1", "bulat", T + 200));
    const teks = pilihPetunjuk("harimau", ["bulat"], "uji");
    x = sukses(kirimPetunjuk(x, "b1", teks, T + 300));
    expect(x.permainan!.petunjuk[1]).toEqual({ playerId: "b1", teks });
  });

  it("bot tidak pernah memilih lanjut; target suara selalu pemain aktif lain", () => {
    const v = keVoting(mainBot());
    expect(v.fase).toBe("voting");
    for (const bot of v.pemain.filter((x) => x.bot)) {
      const target = pilihTargetSuara(v, bot.id);
      expect(target).not.toBeNull();
      expect(target).not.toBe(PILIHAN_LANJUT);
      expect(target).not.toBe(bot.id);
      expect(v.permainan!.peserta).toContain(target);
    }
  });

  it("bot warga memilih yang cocok dengan kamus kartunya sendiri, bukan bot mata-mata", () => {
    const v = keVoting(mainBot());
    expect(v.fase).toBe("voting");
    const teksPetunjuk = v.permainan!.petunjuk.map((x) => x.teks!);
    expect(teksPetunjuk[0]).toBe("bulat");
    expect(KAMUS_BOT.harimau).toContain(teksPetunjuk[1]);
    expect(KAMUS_BOT.kucing).toContain(teksPetunjuk[2]);
    expect(KAMUS_BOT.kucing).toContain(teksPetunjuk[3]);
    expect(teksPetunjuk[2]).not.toBe(teksPetunjuk[3]);
    expect(pilihTargetSuara(v, "b2")).toBe("b1");
    expect(pilihTargetSuara(v, "b3")).toBe("b1");
  });

  it("bot mata-mata mencurigai petunjuk yang cocok dengan kamus kata lawannya", () => {
    const v = keVoting(mainBot());
    // b1 mata-mata memegang harimau, kucing adalah kata lawannya. b2 dan b3 sama-sama
    // memberi petunjuk kucing, jadi keduanya mencurigakan. Ganti petunjuk b2 menjadi
    // petunjuk harimau supaya b2 terlihat seperti pemegang kata yang sama dengan b1.
    const diubah: State = {
      ...v,
      permainan: {
        ...v.permainan!,
        petunjuk: v.permainan!.petunjuk.map((x) =>
          x.playerId === "b2" ? { ...x, teks: KAMUS_BOT.harimau![3] } : x,
        ),
      },
    };
    expect(pilihTargetSuara(diubah, "b1")).toBe("b3");
  });

  it("voting bot berjalan bertahap, target tidak berubah, dan hasil akhirnya terhitung", () => {
    const v = keVoting(mainBot());
    const jadwal1 = jadwalBotBerikut(v);
    expect(jadwal1).not.toBeNull();
    const targetB1 = pilihTargetSuara(v, "b1")!;
    expect(jadwal1!.jenis).toBe("suara");
    expect(jadwal1!.playerId).toBe("b1");

    const satu = jalankanBot(v, jadwal1!.pada);
    expect(satu.permainan!.suara.b1).toBe(targetB1);
    expect(satu.permainan!.rencanaSuaraBot!.b1).toBe(targetB1);
    expect(satu.fase).toBe("voting");
    expect(satu.permainan!.suara.p1).toBeUndefined();

    const jadwal2 = jadwalBotBerikut(satu);
    expect(jadwal2!.playerId).toBe("b2");
    expect(jadwal2!.pada).toBeGreaterThan(jadwal1!.pada);
    const dua = jalankanBot(satu, jadwal2!.pada);
    expect(dua.permainan!.suara.b2).toBe(pilihTargetSuara(v, "b2"));
    expect(dua.fase).toBe("voting");

    // p1 ikut memilih b1 sebelum bot terakhir bergerak
    const denganP1 = sukses(kirimSuara(dua, "p1", "b1", T + 900));
    const akhir = jalankanBot(denganP1, T + 1_000_000);
    expect(akhir.fase).toBe("hasil");
    expect(akhir.permainan!.hasil!.tereliminasiId).toBe("b1");
    expect(akhir.permainan!.hasil!.pemenang).toBe("warga");
    expect(akhir.permainan!.suara.p1).toBe("b1");
    expect(jadwalBotBerikut(akhir)).toBeNull();
  });

  it("babak lanjut setelah warga tereliminasi berjalan otomatis sampai mata-mata tertangkap", () => {
    const v = keVoting(mainBot());
    // b1, b2, b3 kompak memilih p1; p1 memilih b1. p1 (warga) tersingkir, aktif tinggal 3.
    let x = v;
    x = sukses(kirimSuara(x, "b1", "p1", T + 500));
    x = sukses(kirimSuara(x, "b2", "p1", T + 501));
    x = sukses(kirimSuara(x, "b3", "p1", T + 502));
    x = sukses(kirimSuara(x, "p1", "b1", T + 503));
    expect(x.fase).toBe("hasil");
    expect(x.permainan!.hasil).toMatchObject({ tereliminasiId: "p1", pemenang: null });

    const babak2 = sukses(lanjut(x, "p1", T + 600, nol));
    expect(babak2.fase).toBe("petunjuk");
    expect(babak2.permainan!.babak).toBe(2);
    expect([...babak2.permainan!.urutanGiliran].sort()).toEqual(["b1", "b2", "b3"]);

    const setelahPetunjuk = selesaikanPetunjuk(babak2);
    expect(setelahPetunjuk.fase).toBe("voting");
    const selesai = jalankanBot(setelahPetunjuk, T + 3_000_000);
    expect(selesai.fase).toBe("hasil");
    expect(selesai.permainan!.hasil).toMatchObject({ tereliminasiId: "b1", pemenang: "warga" });
  });
});
