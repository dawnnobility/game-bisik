import { describe, it, expect } from "vitest";
import { runInDurableObject } from "cloudflare:test";
import {
  BOT_BAWAAN,
  PESAN_GALAT,
  type RoomView,
  type ServerMessage,
} from "../shared/protocol";
import { bukaSocket, env, type KlienUji } from "./test-client";
import type { Room } from "./room";
import type { State } from "./game/engine";
import { jadwalBotBerikut } from "./game/bot";

const HURUF = "ABCDEFGHJKLMNPQRSTUVWXYZ";
let nomorRoom = 0;

function kodeBaru(): string {
  const n = nomorRoom++;
  return "X" + HURUF[Math.floor(n / 576) % 24] + HURUF[Math.floor(n / 24) % 24] + HURUF[n % 24];
}

function stubRoom(kode: string) {
  return env.ROOMS.get(env.ROOMS.idFromName(kode));
}

async function initRoom(kode: string, nama: string, bot = 0) {
  const res = await stubRoom(kode).fetch(`https://room/init?kode=${kode}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nama, bot }),
  });
  return { status: res.status, ...((await res.json()) as { playerId?: string; token?: string }) };
}

async function bacaState(kode: string): Promise<State> {
  return runInDurableObject(stubRoom(kode), async (inst: Room, ctx) => {
    const s = await ctx.storage.get<State>("state");
    if (!s) throw new Error("state tidak ada");
    return s;
  });
}

/** Jalankan `Room.proses` di dalam Durable Object pada waktu `sekarang`. */
async function proses(kode: string, sekarang: number): Promise<void> {
  await runInDurableObject(stubRoom(kode), async (inst: Room) => {
    await inst.proses(sekarang);
  });
}

async function tungguState(kode: string, cek: (s: State) => boolean, ms = 3000): Promise<State> {
  const batas = Date.now() + ms;
  for (;;) {
    const s = await bacaState(kode);
    if (cek(s)) return s;
    if (Date.now() > batas) throw new Error("Timeout menunggu state.");
    await new Promise((r) => setTimeout(r, 10));
  }
}

const snapshot = (m: ServerMessage) => m.t === "snapshot";
const galat = (kode: keyof typeof PESAN_GALAT) => (m: ServerMessage) =>
  m.t === "galat" && m.kode === kode;

function viewDari(m: ServerMessage): RoomView {
  if (m.t !== "snapshot") throw new Error("bukan snapshot");
  return m.view;
}

async function hostDenganBot(kode: string, nama: string, bot: number) {
  const dibuat = await initRoom(kode, nama, bot);
  expect(dibuat.status).toBe(200);
  const host = await bukaSocket(kode);
  host.kirim({ t: "resume", playerId: dibuat.playerId!, token: dibuat.token! });
  const view = viewDari(await host.tunggu(snapshot));
  return { host, playerId: dibuat.playerId!, view };
}

async function pemainGabung(kode: string, nama: string) {
  const klien = await bukaSocket(kode);
  klien.kirim({ t: "join", nama });
  const sesi = await klien.tunggu((m) => m.t === "sesi");
  if (sesi.t !== "sesi") throw new Error("bukan sesi");
  const view = viewDari(
    await klien.tunggu((m) => m.t === "snapshot" && m.view.playerId === sesi.playerId),
  );
  return { klien, playerId: sesi.playerId, view };
}

describe("room dengan pemain AI", () => {
  it("init dengan bot mengisi kursi AI, host melihat label bot, dan bot tak bisa di-resume", async () => {
    const kode = kodeBaru();
    const { host, view } = await hostDenganBot(kode, "Ani", BOT_BAWAAN);
    expect(view.fase).toBe("lobby");
    expect(view.pemain).toHaveLength(1 + BOT_BAWAAN);
    expect(view.pemain[0]).toMatchObject({ nama: "Ani", bot: false, host: true });
    expect(view.pemain.slice(1).map((p) => [p.nama, p.bot, p.host])).toEqual([
      ["AI-1", true, false],
      ["AI-2", true, false],
      ["AI-3", true, false],
    ]);
    const botId = view.pemain[1].id;
    const penyusup = await bukaSocket(kode);
    penyusup.kirim({ t: "resume", playerId: botId, token: "" });
    expect(await penyusup.tunggu(galat("UNKNOWN_SESSION"))).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    host.tutup();
  });

  it("hanya host di lobby yang bisa menambah dan menghapus bot; target non-bot ditolak NOT_BOT", async () => {
    const kode = kodeBaru();
    const { host, playerId: hostId } = await hostDenganBot(kode, "Ani", 0);
    const budi = await pemainGabung(kode, "Budi");

    host.kirim({ t: "tambahBot" });
    const vTambah = viewDari(
      await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 3),
    );
    expect(vTambah.pemain.at(-1)).toMatchObject({ nama: "AI-1", bot: true, host: false });
    const botId = vTambah.pemain.at(-1)!.id;
    await budi.klien.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 3);

    budi.klien.kirim({ t: "tambahBot" });
    expect(await budi.klien.tunggu(galat("NOT_HOST"))).toEqual({
      t: "galat",
      kode: "NOT_HOST",
      pesan: PESAN_GALAT.NOT_HOST,
    });
    budi.klien.kirim({ t: "hapusBot", playerId: botId });
    expect(await budi.klien.tunggu(galat("NOT_HOST"))).toEqual({
      t: "galat",
      kode: "NOT_HOST",
      pesan: PESAN_GALAT.NOT_HOST,
    });

    host.kirim({ t: "hapusBot", playerId: budi.playerId });
    expect(await host.tunggu(galat("NOT_BOT"))).toEqual({
      t: "galat",
      kode: "NOT_BOT",
      pesan: PESAN_GALAT.NOT_BOT,
    });
    host.kirim({ t: "hapusBot", playerId: hostId });
    expect(await host.tunggu(galat("NOT_BOT"))).toEqual({
      t: "galat",
      kode: "NOT_BOT",
      pesan: PESAN_GALAT.NOT_BOT,
    });

    const sebelum = host.pesan.length;
    host.kirim({ t: "hapusBot", playerId: botId });
    const vHapus = viewDari(
      await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 2),
    );
    expect(host.pesan.slice(sebelum).some((m) => m.t === "galat")).toBe(false);
    expect(vHapus.pemain.map((p) => p.nama)).toEqual(["Ani", "Budi"]);
    expect(vHapus.hostId).toBe(hostId);
  });

  it("satu host + tiga bot bisa main satu putaran penuh sampai hasil, lalu main lagi", async () => {
    const kode = kodeBaru();
    const { host, playerId: hostId } = await hostDenganBot(kode, "Ani", BOT_BAWAAN);
    host.kirim({ t: "mulai" });
    const awal = viewDari(
      await host.tunggu((m) => m.t === "snapshot" && m.view.fase === "petunjuk"),
    );
    expect(awal.permainan!.urutanGiliran).toHaveLength(4);

    // tambah bot saat permainan berjalan ditolak
    host.kirim({ t: "tambahBot" });
    expect(await host.tunggu(galat("NOT_ALLOWED_NOW"))).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });

    /** Jalankan bot yang jatuh tempo lewat Room.proses pada waktu jadwalnya. */
    async function majukanBot(): Promise<void> {
      const s = await bacaState(kode);
      const jadwal = jadwalBotBerikut(s);
      if (!jadwal) throw new Error(`tidak ada jadwal bot di fase ${s.fase}`);
      await proses(kode, jadwal.pada + 25);
    }

    let putaran = 0;
    for (;;) {
      putaran += 1;
      if (putaran > 80) throw new Error("terlalu banyak langkah");

      const s = await bacaState(kode);
      if (s.fase === "petunjuk") {
        const p = s.permainan!;
        const giliran = p.urutanGiliran[p.indeksGiliran];
        if (giliran === hostId) {
          const jumlah = p.petunjuk.length + 1;
          host.kirim({ t: "petunjuk", teks: `petunjuk${jumlah}` });
          await host.tunggu(
            (m) =>
              m.t === "snapshot" &&
              (m.view.fase === "voting" || m.view.permainan!.petunjuk.length >= jumlah),
          );
        } else {
          await majukanBot();
        }
        continue;
      }

      if (s.fase === "voting") {
        const p = s.permainan!;
        const aktif = p.peserta.filter((id) => !p.tereliminasi.includes(id));
        if (!Object.hasOwn(p.suara, hostId) && aktif.includes(hostId)) {
          const target = aktif.find((id) => id !== hostId)!;
          host.kirim({ t: "suara", targetId: target });
          await host.tunggu(
            (m) =>
              m.t === "snapshot" &&
              (m.view.fase === "hasil" ||
                (m.view.permainan?.sudahBersuara.includes(hostId) ?? false)),
          );
          continue;
        }
        if (jadwalBotBerikut(s) !== null) {
          await majukanBot();
          continue;
        }
        throw new Error("voting macet: tidak ada bot yang menunggu");
      }

      if (s.fase === "hasil") {
        const hasil = s.permainan!.hasil!;
        if (hasil.pemenang !== null) {
          const akhir = viewDari(
            await host.tunggu(
              (m) =>
                m.t === "snapshot" &&
                m.view.fase === "hasil" &&
                m.view.permainan?.hasil?.pemenang !== null,
            ),
          );
          expect(["warga", "mata-mata"]).toContain(akhir.permainan!.hasil!.pemenang);
          expect(akhir.pemain.filter((p) => p.bot)).toHaveLength(BOT_BAWAAN);
          // main lagi tetap membawa bot dan memulai dari babak 1
          host.kirim({ t: "mainLagi" });
          const ulang = viewDari(
            await host.tunggu(
              (m) =>
                m.t === "snapshot" &&
                m.view.fase === "petunjuk" &&
                m.view.permainan?.babak === 1,
            ),
          );
          expect(ulang.permainan!.urutanGiliran).toHaveLength(4);
          break;
        }
        // babak belum final: host menekan lanjut
        host.kirim({ t: "lanjut" });
        await host.tunggu(
          (m) =>
            m.t === "snapshot" &&
            (m.view.fase === "petunjuk" || m.view.fase === "voting"),
        );
        continue;
      }

      throw new Error(`fase tak terduga ${s.fase}`);
    }

    expect(putaran).toBeLessThan(80);
    const akhirState = await bacaState(kode);
    expect(akhirState.pemain.filter((p) => p.bot)).toHaveLength(BOT_BAWAAN);
    expect(akhirState.hostId).toBe(hostId);
  }, 20_000);
});
