import { describe, it, expect } from "vitest";
import { runInDurableObject, SELF } from "cloudflare:test";
import {
  BOT_BAWAAN,
  KODE_POLA,
  KODE_TUTUP,
  PESAN_GALAT,
  type ServerMessage,
} from "../shared/protocol";
import { bukaSocket, env } from "./test-client";
import type { Room } from "./room";
import type { State } from "./game/engine";

const BASIS = "https://bisik.test";

async function json(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

describe("POST /api/rooms", () => {
  it("membuat room dan mengembalikan kode, playerId, token", async () => {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani" }),
    });
    expect(res.status).toBe(200);
    const data = await json(res);
    expect(data.kode).toMatch(KODE_POLA);
    expect(typeof data.playerId).toBe("string");
    expect((data.playerId as string).length).toBeGreaterThan(0);
    expect(typeof data.token).toBe("string");
    expect((data.token as string).length).toBeGreaterThanOrEqual(32);
  });

  it("membuat room dengan pemain AI bawaan sesuai jumlah bot yang diminta", async () => {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani", bot: BOT_BAWAAN }),
    });
    expect(res.status).toBe(200);
    const data = await json(res);
    const stub = env.ROOMS.get(env.ROOMS.idFromName(data.kode as string));
    const state = await runInDurableObject(stub, async (_inst: Room, ctx) => {
      return await ctx.storage.get<State>("state");
    });
    expect(state?.hostId).toBe(data.playerId);
    expect(state?.pemain).toHaveLength(1 + BOT_BAWAAN);
    expect(state?.pemain[0]).toMatchObject({ nama: "Ani", bot: false });
    expect(state?.pemain.slice(1).map((p) => [p.nama, p.bot, p.terhubung])).toEqual([
      ["AI-1", true, true],
      ["AI-2", true, true],
      ["AI-3", true, true],
    ]);
  });

  it("menolak jumlah bot di luar 0..BOT_BAWAAN atau bukan bilangan bulat", async () => {
    for (const bot of [BOT_BAWAAN + 1, -1, 1.5, "3", true]) {
      const res = await SELF.fetch(`${BASIS}/api/rooms`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nama: "Ani", bot }),
      });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({
        kode: "INVALID_MESSAGE",
        pesan: PESAN_GALAT.INVALID_MESSAGE,
      });
    }
  });

  it("menolak nama tidak valid dengan 400 INVALID_NAME", async () => {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "A" }),
    });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({
      kode: "INVALID_NAME",
      pesan: PESAN_GALAT.INVALID_NAME,
    });
  });

  it("menolak body bukan JSON atau nama bukan string dengan 400 INVALID_MESSAGE", async () => {
    for (const body of [
      "{",
      "null",
      "[]",
      JSON.stringify({ nama: 123 }),
      JSON.stringify({}),
      JSON.stringify({ nama: null }),
    ]) {
      const res = await SELF.fetch(`${BASIS}/api/rooms`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({
        kode: "INVALID_MESSAGE",
        pesan: PESAN_GALAT.INVALID_MESSAGE,
      });
    }
  });

  it("menolak body lebih dari 2 KB dengan 400 INVALID_MESSAGE", async () => {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani", sampah: "x".repeat(5000) }),
    });
    expect(res.status).toBe(400);
    expect(await json(res)).toEqual({
      kode: "INVALID_MESSAGE",
      pesan: PESAN_GALAT.INVALID_MESSAGE,
    });
  });

  it("menerima body sah yang mendekati batas 2 KB", async () => {
    const body = JSON.stringify({ nama: "Ani", catatan: "x".repeat(1900) });
    expect(body.length).toBeLessThanOrEqual(2048);
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    expect(res.status).toBe(200);
  });

  it("permintaan /api dari satu alamat melewati 120 kali per menit ditolak 429", async () => {
    const ip = "203.0.113.77";
    const kirim = () =>
      SELF.fetch(`${BASIS}/api/tidak-ada`, { headers: { "cf-connecting-ip": ip } });
    for (let i = 0; i < 120; i++) {
      const res = await kirim();
      expect(res.status).toBe(404);
    }
    const lebih = await kirim();
    expect(lebih.status).toBe(429);
    expect(await json(lebih)).toEqual({
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
  });

  it("POST kedua ke /init untuk kode yang sama ditolak 409", async () => {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani" }),
    });
    const { kode } = await json(res);
    // panggil langsung Durable Object milik kode itu untuk membuktikan init kedua ditolak
    const stub = env.ROOMS.get(env.ROOMS.idFromName(kode as string));
    const res2 = await stub.fetch(`https://room/init?kode=${kode as string}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Budi" }),
    });
    expect(res2.status).toBe(409);
  });
});

describe("POST /api/keluar", () => {
  async function buatRoomBaru(): Promise<{ kode: string; playerId: string; token: string }> {
    const res = await SELF.fetch(`${BASIS}/api/rooms`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani" }),
    });
    expect(res.status).toBe(200);
    const data = await json(res);
    return data as { kode: string; playerId: string; token: string };
  }

  async function bacaState(kode: string): Promise<State | undefined> {
    const stub = env.ROOMS.get(env.ROOMS.idFromName(kode));
    return runInDurableObject(stub, async (_inst: Room, ctx) => {
      return await ctx.storage.get<State>("state");
    });
  }

  it("mengeluarkan pemain lobby lewat HTTP, menutup socketnya, dan menghapus kursinya", async () => {
    const { kode, playerId, token } = await buatRoomBaru();
    const klien = await bukaSocket(kode);
    klien.kirim({ t: "resume", playerId, token });
    await klien.tunggu((m) => m.t === "snapshot");

    const res = await SELF.fetch(`${BASIS}/api/keluar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kode, playerId, token }),
    });
    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ ok: true });
    expect((await klien.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);

    const state = await bacaState(kode);
    expect(state?.pemain).toEqual([]);
    expect(state?.hostId).toBeNull();
  });

  it("menolak token salah dengan 404 UNKNOWN_SESSION tanpa mengubah state", async () => {
    const { kode, playerId, token } = await buatRoomBaru();
    const sebelum = await bacaState(kode);
    const res = await SELF.fetch(`${BASIS}/api/keluar`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kode, playerId, token: token + "x" }),
    });
    expect(res.status).toBe(404);
    expect(await json(res)).toEqual({
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    const sesudah = await bacaState(kode);
    expect(sesudah).toEqual(sebelum);
    expect(sesudah?.pemain).toHaveLength(1);
    expect(sesudah?.pemain[0]?.id).toBe(playerId);
  });

  it("menolak body tidak valid atau lebih dari 2 KB dengan 400 INVALID_MESSAGE", async () => {
    const bodies = [
      "{",
      "null",
      "[]",
      JSON.stringify({ kode: "XXX", playerId: "p", token: "t" }),
      JSON.stringify({ kode: "ABCD", playerId: 1, token: "t" }),
      JSON.stringify({ kode: "ABCD", playerId: "p" }),
      JSON.stringify({ kode: "ABCD", playerId: "p", token: "t", sampah: "x".repeat(5000) }),
    ];
    for (const body of bodies) {
      const res = await SELF.fetch(`${BASIS}/api/keluar`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({
        kode: "INVALID_MESSAGE",
        pesan: PESAN_GALAT.INVALID_MESSAGE,
      });
    }
  });
});

describe("rute lain", () => {
  it("GET /api/rooms dan rute /api tak dikenal mengembalikan 404 JSON", async () => {
    const a = await SELF.fetch(`${BASIS}/api/rooms`);
    expect(a.status).toBe(404);
    expect(await json(a)).toEqual({ pesan: "Tidak ditemukan." });

    const b = await SELF.fetch(`${BASIS}/api/entah`);
    expect(b.status).toBe(404);
    expect(await json(b)).toEqual({ pesan: "Tidak ditemukan." });
  });

  it("GET /api/ws dengan kode tidak sah mengembalikan 400 JSON ROOM_NOT_FOUND", async () => {
    for (const kode of ["", "XX", "ABC", "ABCDE", "A1CD", "IABC", "OABC", "abcd"]) {
      const res = await SELF.fetch(`${BASIS}/api/ws?kode=${encodeURIComponent(kode)}`);
      expect(res.status).toBe(400);
      expect(await json(res)).toEqual({
        kode: "ROOM_NOT_FOUND",
        pesan: PESAN_GALAT.ROOM_NOT_FOUND,
      });
    }
  });

  it("GET /api/ws ke room yang belum ada: upgrade lalu galat ROOM_NOT_FOUND dan tutup 4001", async () => {
    const res = await SELF.fetch(`${BASIS}/api/ws?kode=ZZZZ`, {
      headers: { Upgrade: "websocket" },
    });
    expect(res.status).toBe(101);
    const ws = res.webSocket!;
    ws.accept();
    const pesan: ServerMessage[] = [];
    const tutup = await new Promise<{ kode: number }>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout menunggu close")), 2000);
      ws.addEventListener("message", (ev) => {
        pesan.push(JSON.parse(String(ev.data)) as ServerMessage);
      });
      ws.addEventListener("close", (ev) => {
        clearTimeout(timer);
        resolve({ kode: ev.code });
      });
    });
    expect(pesan[0]).toEqual({
      t: "galat",
      kode: "ROOM_NOT_FOUND",
      pesan: PESAN_GALAT.ROOM_NOT_FOUND,
    });
    expect(tutup.kode).toBe(4001);
  });
});
