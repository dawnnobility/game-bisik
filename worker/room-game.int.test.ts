import { describe, it, expect } from "vitest";
import { runInDurableObject } from "cloudflare:test";
import {
  KODE_TUTUP,
  PESAN_GALAT,
  type KodeGalat,
  type RoomView,
  type ServerMessage,
} from "../shared/protocol";
import { bukaSocket, env, type KlienUji } from "./test-client";
import type { Room } from "./room";
import type { State } from "./game/engine";

const HURUF = "ABCDEFGHJKLMNPQRSTUVWXYZ";
let nomorRoom = 0;

function kodeBaru(): string {
  const n = nomorRoom++;
  return "Y" + HURUF[Math.floor(n / 576) % 24] + HURUF[Math.floor(n / 24) % 24] + HURUF[n % 24];
}

function stubRoom(kode: string) {
  return env.ROOMS.get(env.ROOMS.idFromName(kode));
}

async function initRoom(kode: string, nama: string) {
  const res = await stubRoom(kode).fetch(`https://room/init?kode=${kode}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nama }),
  });
  return (await res.json()) as { playerId: string; token: string };
}

async function bacaState(kode: string): Promise<State> {
  return runInDurableObject(stubRoom(kode), async (_inst: Room, ctx) => {
    const s = await ctx.storage.get<State>("state");
    if (!s) throw new Error("state tidak ada");
    return s;
  });
}

async function ubahState(kode: string, ubah: (s: State) => State): Promise<void> {
  await runInDurableObject(stubRoom(kode), async (_inst: Room, ctx) => {
    const s = await ctx.storage.get<State>("state");
    if (!s) throw new Error("state tidak ada");
    await ctx.storage.put("state", ubah(s));
  });
}

async function tungguState(kode: string, cek: (s: State) => boolean, ms = 2000): Promise<State> {
  const batas = Date.now() + ms;
  for (;;) {
    const s = await bacaState(kode);
    if (cek(s)) return s;
    if (Date.now() > batas) throw new Error("Timeout menunggu state.");
    await new Promise((r) => setTimeout(r, 15));
  }
}

interface Pemain {
  nama: string;
  klien: KlienUji;
  playerId: string;
  token: string;
}

async function gabung(kode: string, nama: string): Promise<Pemain> {
  const klien = await bukaSocket(kode);
  klien.kirim({ t: "join", nama });
  const sesi = await klien.tunggu((m) => m.t === "sesi");
  if (sesi.t !== "sesi") throw new Error("bukan sesi");
  await klien.tunggu((m) => m.t === "snapshot" && m.view.playerId === sesi.playerId);
  return { nama, klien, playerId: sesi.playerId, token: sesi.token };
}

/** Host (lewat init + resume) dan tiga pemain lain yang sudah join. */
async function empatPemain(kode: string): Promise<Pemain[]> {
  const { playerId, token } = await initRoom(kode, "Host");
  const host = await bukaSocket(kode);
  host.kirim({ t: "resume", playerId, token });
  await host.tunggu((m) => m.t === "snapshot");
  const semua: Pemain[] = [{ nama: "Host", klien: host, playerId, token }];
  for (const nama of ["Budi", "Citra", "Dewi"]) semua.push(await gabung(kode, nama));
  return semua;
}

const snapshot = (m: ServerMessage) => m.t === "snapshot";
const fase = (f: string) => (m: ServerMessage) => m.t === "snapshot" && m.view.fase === f;
const galat = (kode: KodeGalat) => (m: ServerMessage) => m.t === "galat" && m.kode === kode;

function viewDari(m: ServerMessage): RoomView {
  if (m.t !== "snapshot") throw new Error("bukan snapshot");
  return m.view;
}

async function tungguSnapshotFase(klien: KlienUji, f: string): Promise<RoomView> {
  return viewDari(await klien.tunggu(fase(f)));
}

function pemainDenganId(semua: Pemain[], id: string): Pemain {
  const p = semua.find((x) => x.playerId === id);
  if (!p) throw new Error(`tidak ada pemain dengan id ${id}`);
  return p;
}

/** Host mengirim `mulai`; setiap pemain menunggu snapshot petunjuknya sendiri. */
async function mulaiDanAmbilView(semua: Pemain[]): Promise<RoomView[]> {
  semua[0].klien.kirim({ t: "mulai" });
  const hasil: RoomView[] = [];
  for (const p of semua) {
    const v = await tungguSnapshotFase(p.klien, "petunjuk");
    expect(v.playerId).toBe(p.playerId);
    hasil.push(v);
  }
  return hasil;
}

/**
 * Menyelesaikan fase petunjuk dengan klue sah sampai masuk voting.
 * Mengembalikan pemain yang mengirim petunjuk terakhir; klien pengirim itu
 * sudah mengonsumsi snapshot voting, klien lain belum tentu.
 */
async function selesaikanPetunjuk(kode: string, semua: Pemain[]): Promise<Pemain> {
  let terakhir: Pemain | null = null;
  for (;;) {
    const s = await bacaState(kode);
    if (s.fase !== "petunjuk") break;
    if (!s.permainan) throw new Error("permainan tidak ada");
    const jumlah = s.permainan.petunjuk.length + 1;
    const giliran = s.permainan.urutanGiliran[s.permainan.indeksGiliran];
    const pengirim = pemainDenganId(semua, giliran);
    pengirim.klien.kirim({ t: "petunjuk", teks: `klue${jumlah}` });
    const m = await pengirim.klien.tunggu(
      (x) =>
        x.t === "snapshot" &&
        (x.view.fase === "voting" || x.view.permainan?.petunjuk.length === jumlah),
    );
    const v = viewDari(m);
    expect(v.permainan!.petunjuk.at(-1)?.teks).toBe(`klue${jumlah}`);
    terakhir = pengirim;
  }
  if (!terakhir) throw new Error("tidak ada petunjuk yang dikirim");
  return terakhir;
}

/** Semua pemain (kecuali yang mungkin sudah mengonsumsi snapshot voting) menunggu fase voting. */
async function pastikanSnapshotVoting(semua: Pemain[], pengirimTerakhir: Pemain): Promise<void> {
  for (const p of semua) {
    if (p.playerId === pengirimTerakhir.playerId) continue;
    await tungguSnapshotFase(p.klien, "voting");
  }
}

/** Semua pemain aktif memilih; target `targetId` mendapat suara dari semua pemain lain. */
async function votingSampaiHasil(kode: string, semua: Pemain[], targetId: string): Promise<void> {
  const s = await bacaState(kode);
  expect(s.fase).toBe("voting");
  const aktif = s.permainan!.peserta.filter((id) => !s.permainan!.tereliminasi.includes(id));
  const lain = aktif.find((x) => x !== targetId)!;
  for (const id of aktif) {
    pemainDenganId(semua, id).klien.kirim({
      t: "suara",
      targetId: id === targetId ? lain : targetId,
    });
  }
  await tungguState(kode, (x) => x.fase === "hasil");
}

/** Main satu babak penuh sampai final dengan mengeliminasi mata-mata di voting. */
async function mainSampaiFinal(kode: string, semua: Pemain[]): Promise<void> {
  await mulaiDanAmbilView(semua);
  const s0 = await bacaState(kode);
  const spy = s0.permainan!.mataMataId;
  expect(spy).toBeTruthy();
  const terakhir = await selesaikanPetunjuk(kode, semua);
  await pastikanSnapshotVoting(semua, terakhir);
  await votingSampaiHasil(kode, semua, spy);
  for (const p of semua) {
    const v = await tungguSnapshotFase(p.klien, "hasil");
    expect(v.permainan!.hasil).toMatchObject({ final: true, pemenang: "warga" });
  }
}

describe("mulai lewat Durable Object", () => {
  it("host memulai: semua menerima snapshot petunjuk, 3 kata sama 1 beda, tak ada kata kedua bocor", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const views = await mulaiDanAmbilView(semua);

    for (const v of views) {
      expect(v.fase).toBe("petunjuk");
      expect(v.permainan!.babak).toBe(1);
      expect(typeof v.permainan!.kata).toBe("string");
      expect(v.permainan!.urutanGiliran).toHaveLength(4);
      expect(v.permainan!.giliranSekarang).toBe(v.permainan!.urutanGiliran[0]);
    }
    const kata = views.map((v) => v.permainan!.kata!);
    const hitung = new Map<string, number>();
    for (const k of kata) hitung.set(k, (hitung.get(k) ?? 0) + 1);
    expect([...hitung.values()].sort()).toEqual([1, 3]);
    const mayoritas = [...hitung.entries()].find(([, n]) => n === 3)![0];
    const minoritas = [...hitung.entries()].find(([, n]) => n === 1)![0];

    for (const v of views) {
      const json = JSON.stringify(v);
      if (v.permainan!.kata === mayoritas) expect(json).not.toContain(minoritas);
      else expect(json).not.toContain(mayoritas);
      expect(json).not.toContain("kataWarga");
      expect(json).not.toContain("kataMataMata");
      expect(json).not.toContain("mataMataId");
      expect(json).not.toContain("tokenHash");
    }
    expect(views.filter((v) => v.permainan!.kata === minoritas)).toHaveLength(1);
  });

  it("bukan host ditolak NOT_HOST tanpa snapshot baru; host mulai dua kali cepat: kedua NOT_ALLOWED_NOW", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const sebelum = await bacaState(kode);

    const jumlahPesan = semua.map((p) => p.klien.pesan.length);
    semua[1].klien.kirim({ t: "mulai" });
    expect(await semua[1].klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_HOST",
      pesan: PESAN_GALAT.NOT_HOST,
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(semua[0].klien.pesan.length).toBe(jumlahPesan[0]);
    expect(semua[2].klien.pesan.length).toBe(jumlahPesan[2]);
    expect(semua[3].klien.pesan.length).toBe(jumlahPesan[3]);
    expect(await bacaState(kode)).toEqual(sebelum);

    // host mulai dua kali beruntun tanpa menunggu snapshot
    semua[0].klien.kirim({ t: "mulai" });
    const snap = await tungguSnapshotFase(semua[0].klien, "petunjuk");
    expect(snap.fase).toBe("petunjuk");
    semua[0].klien.kirim({ t: "mulai" });
    expect(await semua[0].klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    await new Promise((r) => setTimeout(r, 30));
    const s = await bacaState(kode);
    expect(s.fase).toBe("petunjuk");
    expect(s.permainan!.petunjuk).toEqual([]);
    expect(s.permainan!.indeksGiliran).toBe(0);
    expect(s.batasWaktu).toBeGreaterThan(Date.now());
  });
});

describe("petunjuk lewat Durable Object", () => {
  it("hanya pemain giliran yang boleh; validasi bentuk di DO, validasi isi di engine; 4 petunjuk masuk → voting", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const views = await mulaiDanAmbilView(semua);
    const giliran = views[0].permainan!.giliranSekarang!;
    const pemainGiliran = pemainDenganId(semua, giliran);
    const lain = semua.find((p) => p.playerId !== giliran)!;

    // pemain lain mengirim lebih dulu → NOT_YOUR_TURN, tidak ada yang berubah
    const stateAwal = await bacaState(kode);
    const jumlahPesan = semua
      .filter((p) => p.playerId !== lain.playerId)
      .map((p) => p.klien.pesan.length);
    lain.klien.kirim({ t: "petunjuk", teks: "nyelak" });
    expect(await lain.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_YOUR_TURN",
      pesan: PESAN_GALAT.NOT_YOUR_TURN,
    });
    await new Promise((r) => setTimeout(r, 40));
    const lainnya = semua.filter((p) => p.playerId !== lain.playerId);
    lainnya.forEach((p, i) => expect(p.klien.pesan.length).toBe(jumlahPesan[i]));
    expect(await bacaState(kode)).toEqual(stateAwal);

    // bentuk tidak sah → INVALID_MESSAGE dari DO, bukan engine
    for (const pesan of [
      { t: "petunjuk", teks: 123 },
      { t: "suara" },
      { t: "resume", playerId: 1, token: "x" },
    ]) {
      pemainGiliran.klien.kirim(pesan);
      expect(await pemainGiliran.klien.tunggu((m) => m.t === "galat")).toEqual({
        t: "galat",
        kode: "INVALID_MESSAGE",
        pesan: PESAN_GALAT.INVALID_MESSAGE,
      });
    }

    // isi tidak sah → INVALID_CLUE
    for (const teks of ["dua kata", "", "kata!", "x".repeat(21)]) {
      pemainGiliran.klien.kirim({ t: "petunjuk", teks });
      expect(await pemainGiliran.klien.tunggu((m) => m.t === "galat")).toEqual({
        t: "galat",
        kode: "INVALID_CLUE",
        pesan: PESAN_GALAT.INVALID_CLUE,
      });
    }
    const kataGiliran = views.find((v) => v.playerId === giliran)!.permainan!.kata!;
    pemainGiliran.klien.kirim({ t: "petunjuk", teks: kataGiliran.toUpperCase() });
    expect(await pemainGiliran.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "INVALID_CLUE",
      pesan: PESAN_GALAT.INVALID_CLUE,
    });

    // valid → semua menerima snapshot berisi petunjuk dan giliran pindah
    pemainGiliran.klien.kirim({ t: "petunjuk", teks: " kode-1 " });
    for (const p of semua) {
      const v = viewDari(await p.klien.tunggu(snapshot));
      expect(v.permainan!.petunjuk).toEqual([{ playerId: giliran, teks: "kode-1" }]);
      expect(v.permainan!.giliranSekarang).toBe(v.permainan!.urutanGiliran[1]);
      expect(v.fase).toBe("petunjuk");
    }

    // sisa tiga petunjuk → voting
    const terakhir = await selesaikanPetunjuk(kode, semua);
    const s = await bacaState(kode);
    expect(s.fase).toBe("voting");
    expect(s.permainan!.petunjuk.map((x) => x.teks)).toEqual([
      "kode-1",
      "klue2",
      "klue3",
      "klue4",
    ]);
    // tiga klien lain menerima broadcast snapshot voting dengan giliran kosong
    for (const p of semua) {
      if (p.playerId === terakhir.playerId) continue;
      const v = await tungguSnapshotFase(p.klien, "voting");
      expect(v.permainan!.giliranSekarang).toBeNull();
      expect(v.permainan!.petunjuk).toHaveLength(4);
      expect(v.batasWaktu).not.toBeNull();
    }
  });
});

describe("suara dan hasil lewat Durable Object", () => {
  it("menolak suara ke diri sendiri dan target asing; suara sah menutup voting; suara setelah hasil ditolak", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mulaiDanAmbilView(semua);
    const terakhir = await selesaikanPetunjuk(kode, semua);
    await pastikanSnapshotVoting(semua, terakhir);
    const s0 = await bacaState(kode);
    const spy = s0.permainan!.mataMataId;
    const wargaTarget = s0.permainan!.peserta.find((id) => id !== spy)!;
    const pemilih = semua[1];

    pemilih.klien.kirim({ t: "suara", targetId: pemilih.playerId });
    expect(await pemilih.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "INVALID_VOTE",
      pesan: PESAN_GALAT.INVALID_VOTE,
    });
    pemilih.klien.kirim({ t: "suara", targetId: "asing" });
    expect(await pemilih.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "INVALID_VOTE",
      pesan: PESAN_GALAT.INVALID_VOTE,
    });
    expect((await bacaState(kode)).permainan!.suara).toEqual({});

    await votingSampaiHasil(kode, semua, wargaTarget);
    const s = await bacaState(kode);
    expect(s.fase).toBe("hasil");
    expect(s.permainan!.hasil!.tereliminasiId).toBe(wargaTarget);
    expect(s.permainan!.hasil!.pemenang).toBeNull();
    expect(s.permainan!.hasil!.seri).toBe(false);
    expect(s.permainan!.hasil!.peranTerbuka?.peran).toBe("warga");

    // semua menerima snapshot hasil; peran mata-mata belum terbuka
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.permainan!.hasil!.tereliminasiId).toBe(wargaTarget);
      expect(v.permainan!.hasil!.final).toBe(false);
      expect(v.permainan!.hasil!.mataMataId).toBeNull();
      expect(v.permainan!.hasil!.peranTerbuka).toEqual({
        playerId: wargaTarget,
        peran: "warga",
      });
      expect(JSON.stringify(v)).not.toContain('"peran":"mata-mata"');
      expect(v.pemain.every((x) => x.skor === 0)).toBe(true);
    }

    // suara setelah fase hasil → NOT_ALLOWED_NOW dan state tidak berubah
    const sebelum = await bacaState(kode);
    pemilih.klien.kirim({ t: "suara", targetId: wargaTarget });
    expect(await pemilih.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    expect(await bacaState(kode)).toEqual(sebelum);
  });
});

describe("lanjut, final, dan mainLagi lewat Durable Object", () => {
  it("suara lanjut lewat WS diterima: lanjut terbanyak menutup voting tanpa eliminasi; host lanjut ke babak 2 dengan kata dan peran sama", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mulaiDanAmbilView(semua);
    const terakhir = await selesaikanPetunjuk(kode, semua);
    await pastikanSnapshotVoting(semua, terakhir);
    const s0 = await bacaState(kode);
    const { kataWarga, kataMataMata, mataMataId: spy } = s0.permainan!;
    expect(spy).toBeTruthy();

    semua[0].klien.kirim({ t: "suara", targetId: "lanjut" });
    semua[1].klien.kirim({ t: "suara", targetId: "lanjut" });
    semua[2].klien.kirim({ t: "suara", targetId: semua[3].playerId });
    semua[3].klien.kirim({ t: "suara", targetId: semua[2].playerId });

    const sHasil = await tungguState(kode, (x) => x.fase === "hasil");
    expect(sHasil.permainan!.suara[semua[0].playerId]).toBe("lanjut");
    expect(sHasil.permainan!.suara[semua[1].playerId]).toBe("lanjut");
    expect(sHasil.permainan!.hasil).toMatchObject({
      lanjut: true,
      seri: false,
      tereliminasiId: null,
      peranTerbuka: null,
      pemenang: null,
    });
    expect(sHasil.permainan!.tereliminasi).toEqual([]);
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.permainan!.hasil!.lanjut).toBe(true);
      expect(v.permainan!.hasil!.papan).toHaveLength(4);
      expect(v.permainan!.hasil!.papan.every((b) => b.targetId !== null)).toBe(true);
      expect(v.pemain.every((x) => x.skor === 0)).toBe(true);
    }

    // host menekan Babak berikutnya → babak 2 dengan peserta, kata, dan peran sama
    semua[0].klien.kirim({ t: "lanjut" });
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "petunjuk");
      expect(v.permainan!.babak).toBe(2);
      expect(v.permainan!.petunjuk).toEqual([]);
      expect(v.permainan!.suaraSaya).toBeNull();
      expect(v.permainan!.urutanGiliran).toHaveLength(4);
      expect([...v.permainan!.urutanGiliran].sort()).toEqual(
        semua.map((x) => x.playerId).sort(),
      );
      expect(v.permainan!.kata).toBe(p.playerId === spy ? kataMataMata : kataWarga);
    }
    const sBabak2 = await bacaState(kode);
    expect(sBabak2.fase).toBe("petunjuk");
    expect(sBabak2.permainan).toMatchObject({
      babak: 2,
      peserta: s0.permainan!.peserta,
      tereliminasi: [],
      mataMataId: spy,
      kataWarga,
      kataMataMata,
      petunjuk: [],
      suara: {},
      rencanaSuaraBot: {},
      hasil: null,
    });
    expect(sBabak2.batasWaktu).toBeGreaterThan(Date.now());
  });

  it("lanjut non-host ditolak; host lanjut ke babak 2; mainLagi di non-final ditolak; setelah final mainLagi membawa skor", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mulaiDanAmbilView(semua);
    let terakhir = await selesaikanPetunjuk(kode, semua);
    await pastikanSnapshotVoting(semua, terakhir);
    const s0 = await bacaState(kode);
    const spy = s0.permainan!.mataMataId;
    const warga1 = s0.permainan!.peserta.find((id) => id !== spy)!;
    await votingSampaiHasil(kode, semua, warga1);
    for (const p of semua) await tungguSnapshotFase(p.klien, "hasil");

    const sHasil = await bacaState(kode);
    expect(sHasil.fase).toBe("hasil");
    expect(sHasil.permainan!.hasil!.pemenang).toBeNull();

    // non-host lanjut → NOT_HOST, tanpa snapshot; host mainLagi di non-final → NOT_ALLOWED_NOW
    const jumlahPesan = semua.map((p) => p.klien.pesan.length);
    semua[1].klien.kirim({ t: "lanjut" });
    expect(await semua[1].klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_HOST",
      pesan: PESAN_GALAT.NOT_HOST,
    });
    semua[0].klien.kirim({ t: "mainLagi" });
    expect(await semua[0].klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    await new Promise((r) => setTimeout(r, 40));
    expect(semua[2].klien.pesan.length).toBe(jumlahPesan[2]);
    expect(await bacaState(kode)).toEqual(sHasil);

    // host lanjut → babak 2, hanya 3 pemain aktif, kata & mata-mata sama
    semua[0].klien.kirim({ t: "lanjut" });
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "petunjuk");
      expect(v.permainan!.babak).toBe(2);
      expect(v.permainan!.urutanGiliran).not.toContain(warga1);
      expect(v.permainan!.urutanGiliran).toHaveLength(3);
      expect(v.permainan!.petunjuk).toEqual([]);
      expect(v.permainan!.kata).toBe(
        p.playerId === spy ? s0.permainan!.kataMataMata : s0.permainan!.kataWarga,
      );
    }

    // babak 2: eliminasi mata-mata → warga menang +2
    terakhir = await selesaikanPetunjuk(kode, semua);
    await pastikanSnapshotVoting(semua, terakhir);
    await votingSampaiHasil(kode, semua, spy);
    const sFinal = await bacaState(kode);
    expect(sFinal.fase).toBe("hasil");
    expect(sFinal.permainan!.hasil!.pemenang).toBe("warga");
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      const h = v.permainan!.hasil!;
      expect(h.final).toBe(true);
      expect(h.pemenang).toBe("warga");
      expect(h.mataMataId).toBe(spy);
      expect(h.kataWarga).toBe(s0.permainan!.kataWarga);
      expect(h.kataMataMata).toBe(s0.permainan!.kataMataMata);
      expect(v.pemain.map((x) => [x.id, x.skor])).toEqual(
        sFinal.pemain.map((x) => [x.id, x.skor]),
      );
    }
    expect(sFinal.pemain.filter((p) => p.id !== spy).map((p) => p.skor)).toEqual([2, 2, 2]);
    expect(sFinal.pemain.find((p) => p.id === spy)!.skor).toBe(0);

    // mainLagi non-host ditolak; host mainLagi → permainan baru, semua peserta terhubung, skor terbawa
    semua[2].klien.kirim({ t: "mainLagi" });
    expect(await semua[2].klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_HOST",
      pesan: PESAN_GALAT.NOT_HOST,
    });
    semua[0].klien.kirim({ t: "mainLagi" });
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "petunjuk");
      expect(v.permainan!.babak).toBe(1);
      expect(v.pemain.filter((x) => x.peserta)).toHaveLength(4);
      expect(v.pemain.every((x) => !x.tereliminasi)).toBe(true);
      expect(v.permainan!.petunjuk).toEqual([]);
      expect(v.pemain.map((x) => [x.id, x.skor])).toEqual(
        sFinal.pemain.map((x) => [x.id, x.skor]),
      );
      expect(v.permainan!.kata).not.toBe(
        p.playerId === spy ? s0.permainan!.kataMataMata : s0.permainan!.kataWarga,
      );
    }
    const pasangan = (await bacaState(kode)).pasanganTerpakai;
    expect(pasangan).toHaveLength(2);
    expect(new Set(pasangan).size).toBe(2);
  });
});

describe("keluar di hasil final lewat Durable Object", () => {
  it("peserta non-host keluar: kursi diarsipkan, papan dan nama tetap, host tidak bisa main lagi karena kurang satu", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mainSampaiFinal(kode, semua);
    const sFinal = await bacaState(kode);
    const keluarPemain = semua[1];

    const jumlahPesan = keluarPemain.klien.pesan.length;
    keluarPemain.klien.kirim({ t: "keluar" });
    expect((await keluarPemain.klien.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);

    const s = await tungguState(kode, (x) =>
      x.pemain.some((p) => p.id === keluarPemain.playerId && !p.terhubung),
    );
    const arsip = s.pemain.find((p) => p.id === keluarPemain.playerId)!;
    expect(arsip).toMatchObject({
      nama: "Budi",
      terhubung: false,
      hapusPada: null,
      tokenHash: "",
    });
    expect(arsip.skor).toBe(sFinal.pemain.find((p) => p.id === keluarPemain.playerId)!.skor);
    expect(s.pemain).toHaveLength(4);
    expect(s.hostId).toBe(semua[0].playerId);

    for (const p of [semua[0], semua[2], semua[3]]) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.hostId).toBe(semua[0].playerId);
      expect(v.pemain).toHaveLength(4);
      expect(v.pemain.find((x) => x.id === keluarPemain.playerId)).toMatchObject({
        nama: "Budi",
        terhubung: false,
        peserta: true,
      });
      expect(v.pemain.find((x) => x.id === p.playerId)?.terhubung).toBe(true);
      expect(v.permainan!.hasil).toMatchObject({
        final: true,
        pemenang: "warga",
        mataMataId: sFinal.permainan!.mataMataId,
        kataWarga: sFinal.permainan!.kataWarga,
        kataMataMata: sFinal.permainan!.kataMataMata,
      });
      expect(v.permainan!.hasil!.papan).toHaveLength(4);
    }

    // Yang keluar tidak menerima snapshot atau galat setelah pesan keluar.
    await new Promise((r) => setTimeout(r, 40));
    expect(
      keluarPemain.klien.pesan
        .slice(jumlahPesan)
        .filter((m) => m.t === "snapshot" || m.t === "galat"),
    ).toHaveLength(0);

    // Token lama sudah dicabut: resume dengan token itu ditolak dan kursi tetap terputus.
    const lama = await bukaSocket(kode);
    lama.kirim({
      t: "resume",
      playerId: keluarPemain.playerId,
      token: keluarPemain.token,
    });
    expect(await lama.tunggu(galat("UNKNOWN_SESSION"))).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    lama.tutup();
    expect((await bacaState(kode)).pemain.find((p) => p.id === keluarPemain.playerId)).toMatchObject({
      terhubung: false,
      tokenHash: "",
    });

    // Tersisa 3 pemain terhubung: main lagi ditolak dan kursi arsip tetap ada.
    const sebelumMainLagi = await bacaState(kode);
    semua[0].klien.kirim({ t: "mainLagi" });
    expect(await semua[0].klien.tunggu(galat("NOT_ENOUGH_PLAYERS"))).toEqual({
      t: "galat",
      kode: "NOT_ENOUGH_PLAYERS",
      pesan: PESAN_GALAT.NOT_ENOUGH_PLAYERS,
    });
    expect(await bacaState(kode)).toEqual(sebelumMainLagi);
  });

  it("host keluar di final: host pindah langsung; tamu baru bergabung lalu host baru bisa main lagi tanpa kursi arsip", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mainSampaiFinal(kode, semua);

    semua[0].klien.kirim({ t: "keluar" });
    expect((await semua[0].klien.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);

    const s = await tungguState(kode, (x) => x.hostId === semua[1].playerId);
    expect(s.hostPindahPada).toBeNull();
    expect(s.pemain).toHaveLength(4);
    expect(s.pemain.find((p) => p.id === semua[0].playerId)).toMatchObject({
      nama: "Host",
      terhubung: false,
      hapusPada: null,
    });

    for (const p of [semua[1], semua[2], semua[3]]) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.hostId).toBe(semua[1].playerId);
      expect(v.pemain.find((x) => x.id === semua[1].playerId)?.host).toBe(true);
      expect(v.pemain.find((x) => x.id === semua[0].playerId)).toMatchObject({
        nama: "Host",
        host: false,
        terhubung: false,
      });
    }

    // Tersisa 3 pemain terhubung: host baru belum bisa main lagi.
    semua[1].klien.kirim({ t: "mainLagi" });
    expect(await semua[1].klien.tunggu(galat("NOT_ENOUGH_PLAYERS"))).toEqual({
      t: "galat",
      kode: "NOT_ENOUGH_PLAYERS",
      pesan: PESAN_GALAT.NOT_ENOUGH_PLAYERS,
    });

    // Tamu bergabung di final sebagai penonton; jumlah terhubung menjadi 4.
    const tamu = await gabung(kode, "Tamu");
    const sDenganTamu = await bacaState(kode);
    expect(sDenganTamu.pemain).toHaveLength(5);
    expect(sDenganTamu.pemain.find((p) => p.id === tamu.playerId)).toMatchObject({
      nama: "Tamu",
      terhubung: true,
    });
    expect(sDenganTamu.permainan!.peserta).not.toContain(tamu.playerId);

    semua[1].klien.kirim({ t: "mainLagi" });
    for (const p of [semua[1], semua[2], semua[3], tamu]) {
      const v = await tungguSnapshotFase(p.klien, "petunjuk");
      expect(v.hostId).toBe(semua[1].playerId);
      expect(v.pemain.map((x) => x.id)).toEqual([
        semua[1].playerId,
        semua[2].playerId,
        semua[3].playerId,
        tamu.playerId,
      ]);
      expect(v.pemain.every((x) => x.terhubung && x.peserta)).toBe(true);
    }
    const sBaru = await bacaState(kode);
    expect(sBaru.fase).toBe("petunjuk");
    expect(sBaru.pemain.map((p) => p.id)).toEqual([
      semua[1].playerId,
      semua[2].playerId,
      semua[3].playerId,
      tamu.playerId,
    ]);
    expect(sBaru.permainan!.peserta).toEqual(sBaru.pemain.map((p) => p.id));
    expect(sBaru.pemain.some((p) => p.id === semua[0].playerId)).toBe(false);
  });

  it("penonton keluar di hasil final: kursinya langsung dihapus dan snapshot tersiar", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mainSampaiFinal(kode, semua);

    const tamu = await gabung(kode, "Nonton");
    expect((await bacaState(kode)).pemain).toHaveLength(5);
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.pemain).toHaveLength(5);
      expect(v.pemain.find((x) => x.id === tamu.playerId)?.peserta).toBe(false);
    }

    tamu.klien.kirim({ t: "keluar" });
    expect((await tamu.klien.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);
    const s = await tungguState(kode, (x) => !x.pemain.some((p) => p.id === tamu.playerId));
    expect(s.pemain).toHaveLength(4);
    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.pemain).toHaveLength(4);
      expect(v.pemain.some((x) => x.id === tamu.playerId)).toBe(false);
    }
  });
});

describe("sesi tidak dikenal dan aksi tanpa ikatan", () => {
  it("socket belum terikat mengirim aksi → UNKNOWN_SESSION", async () => {
    const kode = kodeBaru();
    await empatPemain(kode);
    const polos = await bukaSocket(kode);
    for (const pesan of [
      { t: "mulai" },
      { t: "petunjuk", teks: "satu" },
      { t: "suara", targetId: "x" },
      { t: "lanjut" },
      { t: "mainLagi" },
      { t: "keluar" },
    ]) {
      polos.kirim(pesan);
      expect(await polos.tunggu((m) => m.t === "galat")).toEqual({
        t: "galat",
        kode: "UNKNOWN_SESSION",
        pesan: PESAN_GALAT.UNKNOWN_SESSION,
      });
    }
    expect(polos.kodeTutup).toBeNull();
  });

  it("socket yang pemainnya sudah dihapus dari state mengirim aksi → UNKNOWN_SESSION", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const korban = semua[3];
    // Hapus kursi korban langsung di storage; socket-nya masih terbuka dan terikat.
    await ubahState(kode, (s) => ({
      ...s,
      pemain: s.pemain.filter((p) => p.id !== korban.playerId),
    }));
    korban.klien.kirim({ t: "mulai" });
    expect(await korban.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    korban.klien.kirim({ t: "petunjuk", teks: "satu" });
    expect(await korban.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    expect(korban.klien.kodeTutup).toBeNull();
  });

  it("socket yang kursinya terhapus lewat proses menerima snapshot terakhir lalu ditutup 4001", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const korban = semua[3];
    const lewat = Date.now() - 1;
    await ubahState(kode, (s) => ({
      ...s,
      pemain: s.pemain.map((p) =>
        p.id === korban.playerId
          ? { ...p, terhubung: false, terputusPada: lewat, hapusPada: lewat }
          : p,
      ),
    }));
    await runInDurableObject(stubRoom(kode), async (inst: Room) => {
      await inst.proses(Date.now());
    });
    expect((await korban.klien.tungguTutup()).kode).toBe(KODE_TUTUP.sesiTidakDikenal);
    expect((await bacaState(kode)).pemain.map((p) => p.id)).not.toContain(korban.playerId);
    expect(semua[0].klien.kodeTutup).toBeNull();
  });
});

describe("tenggat diterapkan sebelum aksi permainan", () => {
  it("petunjuk setelah tenggat giliran lewat: snapshot mencatat teks null dan giliran pindah, pengirim dapat NOT_YOUR_TURN", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    const views = await mulaiDanAmbilView(semua);
    const giliran = views[0].permainan!.giliranSekarang!;
    const pemainGiliran = pemainDenganId(semua, giliran);
    const urutan = views[0].permainan!.urutanGiliran;

    await ubahState(kode, (s) => ({ ...s, batasWaktu: Date.now() - 10 }));
    pemainGiliran.klien.kirim({ t: "petunjuk", teks: "telat" });

    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "petunjuk");
      expect(v.permainan!.petunjuk).toEqual([{ playerId: giliran, teks: null }]);
      expect(v.permainan!.giliranSekarang).toBe(urutan[1]);
      expect(v.batasWaktu).toBeGreaterThan(v.sekarang);
    }
    expect(await pemainGiliran.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_YOUR_TURN",
      pesan: PESAN_GALAT.NOT_YOUR_TURN,
    });
    const s = await bacaState(kode);
    expect(s.permainan!.petunjuk).toEqual([{ playerId: giliran, teks: null }]);
    expect(s.permainan!.indeksGiliran).toBe(1);
    expect(s.fase).toBe("petunjuk");
  });

  it("giliran terakhir lewat tenggat: snapshot voting tersimpan & tersiar, petunjuk telat ditolak NOT_ALLOWED_NOW", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mulaiDanAmbilView(semua);
    // kirim 3 petunjuk pertama secara normal
    for (let i = 0; i < 3; i++) {
      const s = await bacaState(kode);
      const giliran = s.permainan!.urutanGiliran[s.permainan!.indeksGiliran];
      const pengirim = pemainDenganId(semua, giliran);
      pengirim.klien.kirim({ t: "petunjuk", teks: `awal${i + 1}` });
      await pengirim.klien.tunggu(
        (m) => m.t === "snapshot" && m.view.permainan?.petunjuk.length === i + 1,
      );
    }
    const s3 = await bacaState(kode);
    const giliranTerakhir = s3.permainan!.urutanGiliran[s3.permainan!.indeksGiliran];
    const pengirimTerakhir = pemainDenganId(semua, giliranTerakhir);

    await ubahState(kode, (s) => ({ ...s, batasWaktu: Date.now() - 10 }));
    pengirimTerakhir.klien.kirim({ t: "petunjuk", teks: "telat" });

    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "voting");
      expect(v.fase).toBe("voting");
      expect(v.permainan!.petunjuk).toHaveLength(4);
      expect(v.permainan!.petunjuk[3]).toEqual({ playerId: giliranTerakhir, teks: null });
      expect(v.permainan!.giliranSekarang).toBeNull();
    }
    expect(await pengirimTerakhir.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    const sAkhir = await bacaState(kode);
    expect(sAkhir.fase).toBe("voting");
    expect(sAkhir.permainan!.suara).toEqual({});
  });

  it("voting lewat tenggat lalu ada suara masuk: snapshot hasil tersiar, pengirim dapat NOT_ALLOWED_NOW, state tersimpan hasil", async () => {
    const kode = kodeBaru();
    const semua = await empatPemain(kode);
    await mulaiDanAmbilView(semua);
    const terakhir = await selesaikanPetunjuk(kode, semua);
    await pastikanSnapshotVoting(semua, terakhir);

    const pengirim = semua[2];
    await ubahState(kode, (s) => ({ ...s, batasWaktu: Date.now() - 10 }));
    pengirim.klien.kirim({ t: "suara", targetId: semua[0].playerId });

    for (const p of semua) {
      const v = await tungguSnapshotFase(p.klien, "hasil");
      expect(v.fase).toBe("hasil");
      expect(v.permainan!.hasil).not.toBeNull();
      expect(v.permainan!.hasil!.seri).toBe(true);
      expect(v.permainan!.hasil!.tereliminasiId).toBeNull();
      expect(v.permainan!.hasil!.papan).toHaveLength(4);
      expect(v.permainan!.hasil!.papan.every((b) => b.targetId === null)).toBe(true);
    }
    expect(await pengirim.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    const s = await bacaState(kode);
    expect(s.fase).toBe("hasil");
    expect(s.batasWaktu).toBeNull();
    expect(s.permainan!.suara).toEqual({});
  });
});
