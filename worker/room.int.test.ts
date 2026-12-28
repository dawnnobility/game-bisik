import { describe, it, expect } from "vitest";
import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import {
  BATAS_HAPUS_TERPUTUS_MS,
  BATAS_SEPI_ROOM_MS,
  BATAS_TANPA_PESAN_MS,
  BATAS_TENGGANG_HOST_MS,
  KODE_TUTUP,
  PESAN_GALAT,
  type RoomView,
  type ServerMessage,
} from "../shared/protocol";
import { bukaSocket, env } from "./test-client";
import type { Room } from "./room";
import type { State } from "./game/engine";

const HURUF = "ABCDEFGHJKLMNPQRSTUVWXYZ";
let nomorRoom = 0;

/** Kode room unik per pemanggilan supaya storage Durable Object tidak saling bocor antar tes. */
function kodeBaru(): string {
  const n = nomorRoom++;
  return "Z" + HURUF[Math.floor(n / 576) % 24] + HURUF[Math.floor(n / 24) % 24] + HURUF[n % 24];
}

function stubRoom(kode: string) {
  return env.ROOMS.get(env.ROOMS.idFromName(kode));
}

async function initRoom(kode: string, nama = "Host") {
  const res = await stubRoom(kode).fetch(`https://room/init?kode=${kode}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nama }),
  });
  const data = (await res.json()) as {
    kode?: string;
    playerId?: string;
    token?: string;
  };
  return { status: res.status, ...data };
}

async function bacaState(kode: string): Promise<State | undefined> {
  return runInDurableObject(stubRoom(kode), async (_inst: Room, ctx) => {
    return await ctx.storage.get<State>("state");
  });
}

async function ubahState(kode: string, ubah: (s: State) => State): Promise<void> {
  await runInDurableObject(stubRoom(kode), async (_inst: Room, ctx) => {
    const s = await ctx.storage.get<State>("state");
    if (!s) throw new Error("state tidak ada");
    await ctx.storage.put("state", ubah(s));
  });
}

async function bacaAlarm(kode: string) {
  return runInDurableObject(stubRoom(kode), async (_inst: Room, ctx) => await ctx.storage.getAlarm());
}

/** Membuat room dan membuka socket yang sudah ter-resume sebagai host. */
async function roomDenganHost(kode = kodeBaru()) {
  const dibuat = await initRoom(kode, "Host");
  expect(dibuat.status).toBe(200);
  if (!dibuat.playerId || !dibuat.token) throw new Error("init tidak mengembalikan sesi");
  const host = await bukaSocket(kode);
  host.kirim({ t: "resume", playerId: dibuat.playerId, token: dibuat.token });
  const snap = await host.tunggu((m) => m.t === "snapshot");
  if (snap.t !== "snapshot") throw new Error("bukan snapshot");
  return { status: dibuat.status, kode, playerId: dibuat.playerId, token: dibuat.token, host, view: snap.view as RoomView };
}

async function pemainGabung(kode: string, nama: string) {
  const klien = await bukaSocket(kode);
  klien.kirim({ t: "join", nama });
  const sesi = await klien.tunggu((m) => m.t === "sesi");
  if (sesi.t !== "sesi") throw new Error("bukan sesi");
  const snap = await klien.tunggu(
    (m) => m.t === "snapshot" && m.view.playerId === sesi.playerId,
  );
  if (snap.t !== "snapshot") throw new Error("bukan snapshot");
  return { klien, playerId: sesi.playerId, token: sesi.token, view: snap.view as RoomView };
}

/** Membaca state mentah sampai kondisi terpenuhi (untuk event close async). */
async function tungguState(
  kode: string,
  cek: (s: State) => boolean,
  ms = 2000,
): Promise<State> {
  const batas = Date.now() + ms;
  for (;;) {
    const s = await bacaState(kode);
    if (s && cek(s)) return s;
    if (Date.now() > batas) throw new Error("Timeout menunggu state.");
    await new Promise((r) => setTimeout(r, 15));
  }
}

describe("POST /init di Durable Object", () => {
  it("membuat room, host jadi pemain pertama yang terputus dengan tenggat lengkap", async () => {
    const K = kodeBaru();
    const sebelum = Date.now();
    const r = await initRoom(K, "Ani");
    expect(r.status).toBe(200);
    expect(r.kode).toBe(K);

    const s = (await bacaState(K))!;
    expect(s.hostId).toBe(r.playerId);
    expect(s.pemain).toHaveLength(1);
    const host = s.pemain[0];
    expect(host).toMatchObject({
      id: r.playerId,
      nama: "Ani",
      skor: 0,
      terhubung: false,
      hapusPada: (host.terputusPada ?? 0) + BATAS_HAPUS_TERPUTUS_MS,
    });
    expect(s.hostPindahPada).toBe((host.terputusPada ?? 0) + BATAS_TENGGANG_HOST_MS);
    expect(s.sepiSejak).toBe(host.terputusPada);
    expect(host.terputusPada).toBeGreaterThanOrEqual(sebelum);
    expect(host.tokenHash).not.toBe(r.token);
    expect(host.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    const alarm = await bacaAlarm(K);
    expect(alarm).toBe(s.hostPindahPada);
  });

  it("menolak kode tidak sah, nama tidak sah, dan init kedua", async () => {
    const K = kodeBaru();
    const kodeSalah = await stubRoom(K).fetch("https://room/init?kode=abc", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "Ani" }),
    });
    expect(kodeSalah.status).toBe(400);
    expect(await kodeSalah.json()).toEqual({
      kode: "INVALID_MESSAGE",
      pesan: PESAN_GALAT.INVALID_MESSAGE,
    });
    expect(await bacaState(K)).toBeUndefined();

    const namaSalah = await stubRoom(K).fetch(`https://room/init?kode=${K}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nama: "A" }),
    });
    expect(namaSalah.status).toBe(400);
    expect(await namaSalah.json()).toEqual({
      kode: "INVALID_NAME",
      pesan: PESAN_GALAT.INVALID_NAME,
    });
    expect(await bacaState(K)).toBeUndefined();

    const pertama = await initRoom(K, "Ani");
    expect(pertama.status).toBe(200);
    const kedua = await initRoom(K, "Budi");
    expect(kedua.status).toBe(409);
    expect((await bacaState(K))!.pemain).toHaveLength(1);
  });
});

describe("upgrade WebSocket dan resume", () => {
  it("socket belum terikat tidak membersihkan sepiSejak; setelah resume snapshot terkirim dan host kembali terhubung", async () => {
    const K = kodeBaru();
    const dibuat = await initRoom(K, "Ani");
    const sepi = (await bacaState(K))!.sepiSejak;
    expect(sepi).not.toBeNull();

    const ws = await bukaSocket(K);
    expect((await bacaState(K))!.sepiSejak).toBe(sepi);

    ws.kirim({ t: "resume", playerId: dibuat.playerId!, token: dibuat.token! });
    const snap = await ws.tunggu((m) => m.t === "snapshot");
    if (snap.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snap.view.playerId).toBe(dibuat.playerId);
    expect(snap.view.pemain).toHaveLength(1);
    expect(snap.view.pemain[0]).toMatchObject({
      id: dibuat.playerId,
      nama: "Ani",
      terhubung: true,
      host: true,
    });
    expect(snap.view.hostId).toBe(dibuat.playerId);

    const s = (await bacaState(K))!;
    expect(s.pemain[0].terhubung).toBe(true);
    expect(s.pemain[0].terputusPada).toBeNull();
    expect(s.pemain[0].hapusPada).toBeNull();
    expect(s.hostPindahPada).toBeNull();
    expect(s.sepiSejak).toBeNull();

    const alarm = await bacaAlarm(K);
    expect(alarm).not.toBeNull();
    expect(alarm!).toBeGreaterThan(Date.now() + BATAS_TANPA_PESAN_MS - 2000);
    expect(alarm!).toBeLessThanOrEqual(Date.now() + BATAS_TANPA_PESAN_MS + 100);
  });

  it("resume token salah ditolak UNKNOWN_SESSION tanpa mengubah state dan socket tetap bebas", async () => {
    const K = kodeBaru();
    const dibuat = await initRoom(K, "Ani");
    const ws = await bukaSocket(K);
    ws.kirim({ t: "resume", playerId: dibuat.playerId!, token: "token-palsu" });
    expect(await ws.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    expect((await bacaState(K))!.pemain[0].terhubung).toBe(false);

    // socket belum terikat → masih boleh join
    ws.kirim({ t: "join", nama: "Budi" });
    const sesi = await ws.tunggu((m) => m.t === "sesi");
    expect(sesi.t).toBe("sesi");
    expect((await bacaState(K))!.pemain).toHaveLength(2);
  });

  it("resume kedua menggantikan socket lama: socket lama ditutup 4000 dan tidak lagi menerima snapshot", async () => {
    const K = kodeBaru();
    const dibuat = await initRoom(K, "Ani");
    const a = await bukaSocket(K);
    a.kirim({ t: "resume", playerId: dibuat.playerId!, token: dibuat.token! });
    await a.tunggu((m) => m.t === "snapshot");

    const b = await bukaSocket(K);
    b.kirim({ t: "resume", playerId: dibuat.playerId!, token: dibuat.token! });
    const snapB = await b.tunggu((m) => m.t === "snapshot");
    if (snapB.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapB.view.pemain[0].terhubung).toBe(true);

    expect((await a.tungguTutup()).kode).toBe(KODE_TUTUP.digantikan);

    // pemain lain bergabung → hanya socket baru yang menerima snapshot
    const c = await pemainGabung(K, "Budi");
    await b.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 2);
    expect(c.view.pemain).toHaveLength(2);
    expect(a.pesan.some((m) => m.t === "snapshot" && m.view.pemain.length === 2)).toBe(false);
    // host tetap pemain yang sama
    expect((await bacaState(K))!.hostId).toBe(dibuat.playerId);
  });

  it("socket terikat tidak bisa join atau resume lagi", async () => {
    const { kode, host } = await roomDenganHost();
    host.kirim({ t: "join", nama: "Penyusup" });
    expect(await host.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    host.kirim({ t: "resume", playerId: "x", token: "y" });
    expect(await host.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NOT_ALLOWED_NOW",
      pesan: PESAN_GALAT.NOT_ALLOWED_NOW,
    });
    expect((await bacaState(kode))!.pemain).toHaveLength(1);
  });
});

describe("join dan keluar", () => {
  it("join mengirim sesi lalu snapshot pribadi, dan menyiarkan snapshot ke semua socket terikat", async () => {
    const { kode, host } = await roomDenganHost();
    const budi = await bukaSocket(kode);
    budi.kirim({ t: "join", nama: "  Budi   Santoso " });

    const sesi = await budi.tunggu((m) => m.t === "sesi");
    if (sesi.t !== "sesi") throw new Error("bukan sesi");
    expect(sesi.token.length).toBeGreaterThanOrEqual(32);

    const snapBudi = await budi.tunggu((m) => m.t === "snapshot");
    if (snapBudi.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapBudi.view.playerId).toBe(sesi.playerId);
    expect(snapBudi.view.pemain.map((p) => p.nama)).toEqual(["Host", "Budi Santoso"]);
    expect(snapBudi.view.pemain.filter((p) => p.host).map((p) => p.id)).toEqual([
      snapBudi.view.hostId,
    ]);
    expect(snapBudi.view.pemain.find((p) => p.id === sesi.playerId)?.terhubung).toBe(true);

    const snapHost = await host.tunggu((m) => m.t === "snapshot");
    if (snapHost.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapHost.view.pemain).toHaveLength(2);
    expect(snapHost.view.playerId).not.toBe(snapBudi.view.playerId);
    expect(JSON.stringify(snapHost)).not.toContain(sesi.token);

    const s = (await bacaState(kode))!;
    expect(s.pemain[1].tokenHash).not.toBe(sesi.token);
  });

  it("join ditolak: nama tidak sah, nama sama (tanpa peduli kapitalisasi dan spasi), room penuh 10 kursi", async () => {
    const { kode } = await roomDenganHost();
    const ws = await bukaSocket(kode);
    ws.kirim({ t: "join", nama: "A" });
    expect(await ws.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "INVALID_NAME",
      pesan: PESAN_GALAT.INVALID_NAME,
    });
    ws.kirim({ t: "join", nama: "  host  " });
    expect(await ws.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "NAME_TAKEN",
      pesan: PESAN_GALAT.NAME_TAKEN,
    });

    const lain: Array<Awaited<ReturnType<typeof pemainGabung>>> = [];
    for (let i = 2; i <= 10; i++) lain.push(await pemainGabung(kode, `Pemain ${i}`));
    ws.kirim({ t: "join", nama: "Orang Kesebelas" });
    expect(await ws.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "ROOM_FULL",
      pesan: PESAN_GALAT.ROOM_FULL,
    });
    const s = (await bacaState(kode))!;
    expect(s.pemain).toHaveLength(10);
    expect(ws.kodeTutup).toBeNull();
    for (const p of lain) p.klien.tutup();
  });

  it("keluar: socket ditutup 4002, pemain hilang, host pindah ke pemain terhubung tertua, snapshot tersiar", async () => {
    const { kode, host, playerId: hostId } = await roomDenganHost();
    const budi = await pemainGabung(kode, "Budi");
    const citra = await pemainGabung(kode, "Citra");
    await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 3);
    await budi.klien.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 3);

    const jumlahPesanSebelumKeluar = host.pesan.length;
    host.kirim({ t: "keluar" });
    expect((await host.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);
    const snapBudi = await budi.klien.tunggu((m) => m.t === "snapshot");
    if (snapBudi.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapBudi.view.pemain.map((p) => p.id)).toEqual([budi.playerId, citra.playerId]);
    expect(snapBudi.view.hostId).toBe(budi.playerId);
    expect(snapBudi.view.pemain.find((p) => p.id === budi.playerId)?.host).toBe(true);
    const snapCitra = await citra.klien.tunggu((m) => m.t === "snapshot");
    if (snapCitra.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapCitra.view.hostId).toBe(budi.playerId);

    const s = (await bacaState(kode))!;
    expect(s.pemain.map((p) => p.nama)).toEqual(["Budi", "Citra"]);
    expect(s.hostId).toBe(budi.playerId);
    expect(s.pemain.some((p) => p.id === hostId)).toBe(false);
    expect(
      host.pesan
        .slice(jumlahPesanSebelumKeluar)
        .filter((m) => m.t === "snapshot" || m.t === "galat"),
    ).toHaveLength(0);
  });

  it("socket tak terikat yang mengirim keluar ditolak UNKNOWN_SESSION", async () => {
    const { kode } = await roomDenganHost();
    const tamu = await bukaSocket(kode);
    tamu.kirim({ t: "keluar" });
    expect(await tamu.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    expect(tamu.kodeTutup).toBeNull();
  });
});

describe("pesan rusak, ping, dan heartbeat", () => {
  it("pesan rusak, terpotong, kepanjangan, biner, atau bentuk salah dijawab INVALID_MESSAGE tanpa mengubah state", async () => {
    const { kode, host } = await roomDenganHost();
    const sebelum = await bacaState(kode);

    const rusak: unknown[] = [
      "bukan json",
      "null",
      "[]",
      "{}",
      JSON.stringify({ t: "entah" }),
      JSON.stringify({ t: "join" }),
      JSON.stringify({ t: "join", nama: 5 }),
      JSON.stringify({ t: "resume", playerId: "x" }),
      JSON.stringify({ t: "resume", playerId: 1, token: "y" }),
      JSON.stringify({ t: "petunjuk" }),
      JSON.stringify({ t: "petunjuk", teks: 5 }),
      JSON.stringify({ t: "suara" }),
      JSON.stringify({ t: "suara", targetId: null }),
      JSON.stringify({ t: "join", nama: "x".repeat(2100) }),
      " ".repeat(3000),
    ];
    for (const m of rusak) {
      host.kirim(m as string);
      expect(await host.tunggu((x) => x.t === "galat")).toEqual({
        t: "galat",
        kode: "INVALID_MESSAGE",
        pesan: PESAN_GALAT.INVALID_MESSAGE,
      });
    }
    host.ws.send(new Uint8Array([123, 125]));
    expect(await host.tunggu((x) => x.t === "galat")).toEqual({
      t: "galat",
      kode: "INVALID_MESSAGE",
      pesan: PESAN_GALAT.INVALID_MESSAGE,
    });

    // ping tetap diterima dan tidak dibalas galat
    host.kirim({ t: "ping" });
    host.kirim({ t: "ping" });
    host.kirim({ t: "keluar" });
    expect((await host.tungguTutup()).kode).toBe(KODE_TUTUP.keluar);

    const s = (await bacaState(kode))!;
    expect(s.pemain).toHaveLength(0);
    expect(JSON.stringify(sebelum)).toContain('"pemain":[{');
  });

  it("ping tidak dibalas, tetapi memperbarui lastSeen pada lampiran", async () => {
    const { kode, host } = await roomDenganHost();
    const ambilLastSeen = () =>
      runInDurableObject(stubRoom(kode), async (_i, ctx) => {
        const ws = ctx.getWebSockets()[0];
        return (ws.deserializeAttachment() as { lastSeen: number }).lastSeen;
      });
    const sebelum = await ambilLastSeen();
    await new Promise((r) => setTimeout(r, 15));
    host.kirim({ t: "ping" });
    await new Promise((r) => setTimeout(r, 30));
    expect(await ambilLastSeen()).toBeGreaterThan(sebelum);
    expect(host.pesan.filter((m) => m.t === "galat")).toHaveLength(0);
    expect(host.pesan.filter((m) => m.t === "snapshot")).toHaveLength(1);
  });

  it("socket basi ditutup tepat 90 dtk lewat alarm dan pemain ditandai terputus (hapus 60 dtk di lobby)", async () => {
    const { kode, host, playerId: hostId } = await roomDenganHost();
    const budi = await pemainGabung(kode, "Budi");
    await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 2);

    const ambilLastSeen = (playerId: string) =>
      runInDurableObject(stubRoom(kode), async (_i, ctx) => {
        const ws = ctx.getWebSockets().find((w) => {
          const a = w.deserializeAttachment() as { playerId: string | null };
          return a.playerId === playerId;
        });
        return ws ? (ws.deserializeAttachment() as { lastSeen: number }).lastSeen : null;
      });
    const segarkan = async (klien: typeof host, playerId: string, minimal: number) => {
      klien.kirim({ t: "ping" });
      klien.kirim({ t: "ping" });
      const batas = Date.now() + 1000;
      for (;;) {
        const ls = await ambilLastSeen(playerId);
        if (ls !== null && ls > minimal) return ls;
        if (Date.now() > batas) throw new Error("host tidak pernah segar");
        await new Promise((r) => setTimeout(r, 10));
      }
    };

    const lastSeenBudi = (await ambilLastSeen(budi.playerId))!;

    // 1 ms sebelum 90 dtk: belum ada yang ditutup (segarkan host dulu agar tidak ikut basi)
    await segarkan(host, hostId, lastSeenBudi);
    const jumlahSnapshot = host.pesan.filter((m) => m.t === "snapshot").length;
    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(lastSeenBudi + BATAS_TANPA_PESAN_MS - 1);
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(host.pesan.filter((m) => m.t === "snapshot")).toHaveLength(jumlahSnapshot);
    expect((await bacaState(kode))!.pemain.every((p) => p.terhubung)).toBe(true);
    expect(budi.klien.kodeTutup).toBeNull();

    // tepat 90 dtk: socket budi ditutup, host menerima snapshot budi terputus
    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(lastSeenBudi + BATAS_TANPA_PESAN_MS);
    });
    expect((await budi.klien.tungguTutup()).kode).toBe(1001);
    const snap = await host.tunggu((m) => m.t === "snapshot");
    if (snap.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snap.view.pemain.find((p) => p.id === budi.playerId)?.terhubung).toBe(false);
    expect(snap.view.pemain.find((p) => p.id === hostId)?.terhubung).toBe(true);

    const s = (await bacaState(kode))!;
    const p = s.pemain.find((x) => x.id === budi.playerId)!;
    const hapusPada = lastSeenBudi + BATAS_TANPA_PESAN_MS + BATAS_HAPUS_TERPUTUS_MS;
    expect(p.terhubung).toBe(false);
    expect(p.terputusPada).toBe(lastSeenBudi + BATAS_TANPA_PESAN_MS);
    expect(p.hapusPada).toBe(hapusPada);

    // 60 dtk kemudian: kursi budi dihapus. Host ikut basi pada titik ini (tak ada ping 60 dtk),
    // jadi host dicatat terputus dan dijadwalkan hapus 60 dtk dari sekarang.
    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(hapusPada);
    });
    const akhir = (await bacaState(kode))!;
    expect(akhir.pemain.map((x) => x.id)).toEqual([hostId]);
    expect(akhir.pemain[0].terhubung).toBe(false);
    expect(akhir.pemain[0].hapusPada).toBe(hapusPada + BATAS_HAPUS_TERPUTUS_MS);
    expect((await host.tungguTutup()).kode).toBe(1001);
  });

  it("socket hidup yang terus ping tidak ditutup alarm", async () => {
    const { kode, host } = await roomDenganHost();
    const lastSeen = await runInDurableObject(stubRoom(kode), async (_i, ctx) => {
      return (ctx.getWebSockets()[0].deserializeAttachment() as { lastSeen: number }).lastSeen;
    });
    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(lastSeen + BATAS_TANPA_PESAN_MS - 5);
    });
    await new Promise((r) => setTimeout(r, 20));
    host.kirim({ t: "ping" });
    host.kirim({ t: "ping" });
    await new Promise((r) => setTimeout(r, 30));
    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(lastSeen + BATAS_TANPA_PESAN_MS);
    });
    expect(host.kodeTutup).toBeNull();
    expect((await bacaState(kode))!.pemain[0].terhubung).toBe(true);
  });

  it("menutup socket biasa (close event) menandai pemain terputus dan menyiarkan snapshot", async () => {
    const { kode, host } = await roomDenganHost();
    const budi = await pemainGabung(kode, "Budi");
    await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 2);

    const sebelum = Date.now();
    budi.klien.tutup();
    const s = await tungguState(kode, (x) =>
      x.pemain.some((p) => p.id === budi.playerId && !p.terhubung),
    );
    const p = s.pemain.find((x) => x.id === budi.playerId)!;
    expect(p.terputusPada).toBeGreaterThanOrEqual(sebelum);
    expect(p.hapusPada).toBe((p.terputusPada ?? 0) + BATAS_HAPUS_TERPUTUS_MS);

    const snap = await host.tunggu((m) => m.t === "snapshot");
    if (snap.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snap.view.pemain.find((x) => x.id === budi.playerId)?.terhubung).toBe(false);
    expect(s.hostPindahPada).toBeNull();
  });

  it("room sepi: socket anonim tidak mengubah sepiSejak; resume membersihkannya; alarm 24 jam menghapus room", async () => {
    const { kode, host, playerId, token } = await roomDenganHost();
    host.tutup();
    const s = await tungguState(kode, (x) => x.sepiSejak !== null);
    const sepi = s.sepiSejak!;
    const alarm = await bacaAlarm(kode);

    // socket anonim dibuka lalu ditutup: sepiSejak dan alarm tidak berubah
    const anonim = await bukaSocket(kode);
    expect((await bacaState(kode))!.sepiSejak).toBe(sepi);
    expect(await bacaAlarm(kode)).toBe(alarm);
    anonim.tutup();
    await new Promise((r) => setTimeout(r, 40));
    expect((await bacaState(kode))!.sepiSejak).toBe(sepi);
    expect(await bacaAlarm(kode)).toBe(alarm);

    // resume pemain sebelum 24 jam → sepiSejak dibersihkan
    const lagi = await bukaSocket(kode);
    lagi.kirim({ t: "resume", playerId, token });
    await lagi.tunggu((m) => m.t === "snapshot");
    expect((await bacaState(kode))!.sepiSejak).toBeNull();
    lagi.tutup();
    const s2 = await tungguState(kode, (x) => x.sepiSejak !== null && x.sepiSejak !== sepi);
    const sepi2 = s2.sepiSejak!;

    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(sepi2 + BATAS_SEPI_ROOM_MS - 1);
    });
    expect((await bacaState(kode))!.sepiSejak).toBe(sepi2);

    await runInDurableObject(stubRoom(kode), async (inst) => {
      await inst.proses(sepi2 + BATAS_SEPI_ROOM_MS);
    });
    expect(await bacaState(kode)).toBeUndefined();
    expect(await bacaAlarm(kode)).toBeNull();
  });
});

describe("tenggat diterapkan sebelum aksi", () => {
  it("keluar yang dikirim setelah tenggat kursinya lewat: tenggat dulu disimpan & disiarkan, lalu aksi ditolak", async () => {
    const { kode, host, playerId: hostId } = await roomDenganHost();
    const budi = await pemainGabung(kode, "Budi");
    await host.tunggu((m) => m.t === "snapshot" && m.view.pemain.length === 2);

    const lewat = Date.now() - 5;
    await ubahState(kode, (s) => ({
      ...s,
      pemain: s.pemain.map((p) =>
        p.id === budi.playerId
          ? { ...p, terhubung: false, terputusPada: lewat, hapusPada: lewat }
          : p,
      ),
    }));

    budi.klien.kirim({ t: "keluar" });
    const snapHost = await host.tunggu((m) => m.t === "snapshot");
    if (snapHost.t !== "snapshot") throw new Error("bukan snapshot");
    expect(snapHost.view.pemain.map((p) => p.id)).toEqual([hostId]);
    expect(snapHost.view.pemain).toHaveLength(1);
    expect(await budi.klien.tunggu((m) => m.t === "galat")).toEqual({
      t: "galat",
      kode: "UNKNOWN_SESSION",
      pesan: PESAN_GALAT.UNKNOWN_SESSION,
    });
    expect(budi.klien.kodeTutup).toBeNull();
    expect((await bacaState(kode))!.pemain).toHaveLength(1);
  });

  it("alarm() nyata berjalan lewat runDurableObjectAlarm dan menjadwalkan alarm berikutnya", async () => {
    const { kode, host } = await roomDenganHost();
    const alarm = await bacaAlarm(kode);
    expect(alarm).not.toBeNull();
    const dijalankan = await runDurableObjectAlarm(stubRoom(kode));
    expect(typeof dijalankan).toBe("boolean");
    expect(await bacaAlarm(kode)).not.toBeNull();
    expect(host.kodeTutup).toBeNull();
    host.tutup();
  });
});
