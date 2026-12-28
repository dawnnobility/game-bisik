import { DurableObject } from "cloudflare:workers";
import {
  BATAS_SEPI_ROOM_MS,
  BATAS_TANPA_PESAN_MS,
  BOT_BAWAAN,
  KODE_POLA,
  KODE_TUTUP,
  MAKS_PESAN_BYTE,
  PESAN_GALAT,
  type ClientMessage,
  type KodeGalat,
  type ServerMessage,
} from "../shared/protocol";
import type { Env } from "./env";
import {
  buatRoom,
  gabung,
  hapusBot,
  hubungkan,
  keluar,
  kirimPetunjuk,
  kirimSuara,
  lanjut,
  mainLagi,
  mulai,
  normalisasiNama,
  putuskan,
  tambahBot,
  terapkanTenggat,
  type Hasil,
  type Pemain,
  type State,
} from "./game/engine";
import { jadwalBotBerikut, jalankanBot } from "./game/bot";
import { acakSistem } from "./game/rng";
import { roomView } from "./game/view";

type HasilAksi = Hasil;
const SIAP = 1; // WebSocket.OPEN
const encoder = new TextEncoder();

interface Lampiran {
  playerId: string | null;
  lastSeen: number;
}

function acakToken(): string {
  const buf = new Uint8Array(32);
  crypto.getRandomValues(buf);
  const alfabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let keluar = "";
  for (let i = 0; i < buf.length; i += 3) {
    const sisa = buf.length - i;
    const a = buf[i];
    const b = sisa > 1 ? buf[i + 1] : 0;
    const c = sisa > 2 ? buf[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    keluar += alfabet[(n >> 18) & 63] + alfabet[(n >> 12) & 63];
    if (sisa > 1) keluar += alfabet[(n >> 6) & 63];
    if (sisa > 2) keluar += alfabet[n & 63];
  }
  return keluar;
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function parsePesan(masukan: unknown): ClientMessage | null {
  if (typeof masukan !== "string") return null;
  if (encoder.encode(masukan).byteLength > MAKS_PESAN_BYTE) return null;
  let data: unknown;
  try {
    data = JSON.parse(masukan);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  switch (o.t) {
    case "join":
      return typeof o.nama === "string" ? { t: "join", nama: o.nama } : null;
    case "resume":
      return typeof o.playerId === "string" && typeof o.token === "string"
        ? { t: "resume", playerId: o.playerId, token: o.token }
        : null;
    case "petunjuk":
      return typeof o.teks === "string" ? { t: "petunjuk", teks: o.teks } : null;
    case "suara":
      return typeof o.targetId === "string" ? { t: "suara", targetId: o.targetId } : null;
    case "mulai":
      return { t: "mulai" };
    case "lanjut":
      return { t: "lanjut" };
    case "mainLagi":
      return { t: "mainLagi" };
    case "tambahBot":
      return { t: "tambahBot" };
    case "hapusBot":
      return typeof o.playerId === "string" ? { t: "hapusBot", playerId: o.playerId } : null;
    case "keluar":
      return { t: "keluar" };
    case "ping":
      return { t: "ping" };
    default:
      return null;
  }
}

export class Room extends DurableObject<Env> {
  // ---------- penyimpanan & lampiran ----------

  private async muat(): Promise<State | null> {
    return (await this.ctx.storage.get<State>("state")) ?? null;
  }

  private async simpan(state: State): Promise<void> {
    await this.ctx.storage.put("state", state);
  }

  private lampiran(ws: WebSocket): Lampiran {
    const isi = ws.deserializeAttachment() as Partial<Lampiran> | null;
    if (isi && typeof isi.lastSeen === "number" && (typeof isi.playerId === "string" || isi.playerId === null)) {
      return { playerId: isi.playerId, lastSeen: isi.lastSeen };
    }
    return { playerId: null, lastSeen: 0 };
  }

  private setLampiran(ws: WebSocket, lampiran: Lampiran): void {
    ws.serializeAttachment(lampiran);
  }

  private kirim(ws: WebSocket, pesan: ServerMessage): void {
    try {
      ws.send(JSON.stringify(pesan));
    } catch {
      // socket sudah tertutup
    }
  }

  private kirimGalat(ws: WebSocket, kode: KodeGalat): void {
    this.kirim(ws, { t: "galat", kode, pesan: PESAN_GALAT[kode] });
  }

  private async siarkan(state: State): Promise<void> {
    const sekarang = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== SIAP) continue;
      const { playerId } = this.lampiran(ws);
      if (playerId === null) continue;
      if (!state.pemain.some((p) => p.id === playerId)) continue;
      const view = roomView(state, playerId, sekarang);
      this.kirim(ws, { t: "snapshot", view });
    }
  }

  private async commit(state: State): Promise<void> {
    await this.simpan(state);
    await this.siarkan(state);
    await this.jadwalkanAlarm();
  }

  private async jadwalkanAlarm(): Promise<void> {
    const state = await this.muat();
    if (!state) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const kandidat: number[] = [];
    if (state.batasWaktu !== null) kandidat.push(state.batasWaktu);
    const jadwalBot = jadwalBotBerikut(state);
    if (jadwalBot !== null) kandidat.push(jadwalBot.pada);
    if (state.hostPindahPada !== null) kandidat.push(state.hostPindahPada);
    for (const p of state.pemain) {
      if (p.hapusPada !== null) kandidat.push(p.hapusPada);
    }
    if (state.sepiSejak !== null) kandidat.push(state.sepiSejak + BATAS_SEPI_ROOM_MS);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== SIAP) continue;
      const { playerId, lastSeen } = this.lampiran(ws);
      if (playerId === null) continue;
      kandidat.push(lastSeen + BATAS_TANPA_PESAN_MS);
    }
    if (kandidat.length === 0) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    await this.ctx.storage.setAlarm(Math.min(...kandidat));
  }

  // ---------- HTTP di dalam DO ----------

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/init") {
      return this.tanganiInit(request, url);
    }
    if (request.method === "POST" && url.pathname === "/keluar") {
      return this.tanganiKeluarHttp(request);
    }
    if ((request.headers.get("Upgrade") ?? "").toLowerCase() === "websocket") {
      return this.tanganiUpgrade();
    }
    return Response.json({ pesan: "Tidak ditemukan." }, { status: 404 });
  }

  private async tanganiInit(request: Request, url: URL): Promise<Response> {
    const galat = (kode: KodeGalat, status: number) =>
      Response.json({ kode, pesan: PESAN_GALAT[kode] }, { status });

    const kode = url.searchParams.get("kode") ?? "";
    if (!KODE_POLA.test(kode)) return galat("INVALID_MESSAGE", 400);

    const ada = await this.muat();
    if (ada) return Response.json({ pesan: "Room sudah ada." }, { status: 409 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return galat("INVALID_MESSAGE", 400);
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return galat("INVALID_MESSAGE", 400);
    }
    const nama = (body as { nama?: unknown }).nama;
    if (typeof nama !== "string") return galat("INVALID_MESSAGE", 400);
    if (normalisasiNama(nama) === null) return galat("INVALID_NAME", 400);
    const bot = (body as { bot?: unknown }).bot ?? 0;
    if (typeof bot !== "number" || !Number.isInteger(bot) || bot < 0 || bot > BOT_BAWAAN) {
      return galat("INVALID_MESSAGE", 400);
    }

    const sekarang = Date.now();
    const playerId = crypto.randomUUID();
    const token = acakToken();
    const tokenHash = await hashToken(token);

    let state = buatRoom(kode);
    const g = gabung(state, nama, sekarang, { id: playerId, tokenHash });
    if (!g.ok) return galat(g.kode, 400);
    state = g.state;
    const p = putuskan(state, playerId, sekarang);
    if (!p.ok) return galat(p.kode, 400);
    state = p.state;
    for (let i = 0; i < bot; i++) {
      const b = tambahBot(state, playerId, sekarang + i, crypto.randomUUID());
      if (!b.ok) return galat(b.kode, 400);
      state = b.state;
    }
    state.sepiSejak = sekarang;

    await this.simpan(state);
    await this.jadwalkanAlarm();
    return Response.json({ kode, playerId, token });
  }

  /** Keluar lewat HTTP untuk klien yang socket-nya sedang tidak terbuka. */
  private async tanganiKeluarHttp(request: Request): Promise<Response> {
    const galat = (kode: KodeGalat, status: number) =>
      Response.json({ kode, pesan: PESAN_GALAT[kode] }, { status });

    let mentah: string;
    try {
      mentah = await request.text();
    } catch {
      return galat("INVALID_MESSAGE", 400);
    }
    if (encoder.encode(mentah).byteLength > MAKS_PESAN_BYTE) {
      return galat("INVALID_MESSAGE", 400);
    }
    let body: unknown;
    try {
      body = JSON.parse(mentah);
    } catch {
      return galat("INVALID_MESSAGE", 400);
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return galat("INVALID_MESSAGE", 400);
    }
    const { playerId, token } = body as { playerId?: unknown; token?: unknown };
    if (typeof playerId !== "string" || typeof token !== "string") {
      return galat("INVALID_MESSAGE", 400);
    }

    const state0 = await this.muat();
    if (state0 === null) return galat("UNKNOWN_SESSION", 404);

    const tokenHash = await hashToken(token);
    const pemain = state0.pemain.find((p) => p.id === playerId);
    if (!pemain || pemain.tokenHash !== tokenHash) {
      return galat("UNKNOWN_SESSION", 404);
    }

    const h = keluar(state0, playerId);
    if (!h.ok) return galat(h.kode, 409);

    for (const lain of this.ctx.getWebSockets()) {
      const a = this.lampiran(lain);
      if (a.playerId !== playerId) continue;
      try {
        this.setLampiran(lain, { ...a, playerId: null });
      } catch {
        // lanjut saja
      }
      try {
        lain.close(KODE_TUTUP.keluar, "keluar");
      } catch {
        // sudah tertutup
      }
    }

    await this.commit(h.state);
    return Response.json({ ok: true });
  }

  private async tanganiUpgrade(): Promise<Response> {
    const pasangan = new WebSocketPair();
    const klien = pasangan[0];
    const server = pasangan[1];
    this.ctx.acceptWebSocket(server);

    const sekarang = Date.now();
    this.setLampiran(server, { playerId: null, lastSeen: sekarang });

    const state = await this.muat();
    if (!state) {
      this.kirimGalat(server, "ROOM_NOT_FOUND");
      try {
        server.close(KODE_TUTUP.sesiTidakDikenal, "room tidak ditemukan");
      } catch {
        // sudah tertutup
      }
      return new Response(null, { status: 101, webSocket: klien });
    }

    return new Response(null, { status: 101, webSocket: klien });
  }

  // ---------- WebSocket hibernatable ----------

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const sekarang = Date.now();
    const awal = this.lampiran(ws);
    this.setLampiran(ws, { ...awal, lastSeen: sekarang });

    const pesan = parsePesan(message);
    if (pesan === null) {
      this.kirimGalat(ws, "INVALID_MESSAGE");
      return;
    }
    if (pesan.t === "ping") return;

    const state0 = await this.muat();
    if (state0 === null) {
      this.kirimGalat(ws, "ROOM_NOT_FOUND");
      return;
    }

    const stateTenggat = jalankanBot(terapkanTenggat(state0, sekarang), sekarang);
    let state = state0;
    if (JSON.stringify(stateTenggat) !== JSON.stringify(state0)) {
      state = stateTenggat;
      await this.simpan(state);
      await this.siarkan(state);
      await this.jadwalkanAlarm();
    }

    const playerId = awal.playerId;
    if (playerId !== null && !state.pemain.some((p) => p.id === playerId)) {
      this.kirimGalat(ws, "UNKNOWN_SESSION");
      return;
    }

    switch (pesan.t) {
      case "join": {
        if (playerId !== null) {
          this.kirimGalat(ws, "NOT_ALLOWED_NOW");
          return;
        }
        await this.tanganiJoin(ws, state, pesan.nama, sekarang);
        return;
      }
      case "resume": {
        if (playerId !== null) {
          this.kirimGalat(ws, "NOT_ALLOWED_NOW");
          return;
        }
        await this.tanganiResume(ws, state, pesan.playerId, pesan.token, sekarang);
        return;
      }
      case "keluar": {
        if (playerId === null) {
          this.kirimGalat(ws, "UNKNOWN_SESSION");
          return;
        }
        const h = keluar(state, playerId);
        if (!h.ok) {
          this.kirimGalat(ws, h.kode);
          return;
        }
        this.setLampiran(ws, { playerId: null, lastSeen: sekarang });
        try {
          ws.close(KODE_TUTUP.keluar, "keluar");
        } catch {
          // sudah tertutup
        }
        await this.commit(h.state);
        return;
      }
      case "mulai":
      case "petunjuk":
      case "suara":
      case "lanjut":
      case "mainLagi":
      case "tambahBot":
      case "hapusBot": {
        if (playerId === null) {
          this.kirimGalat(ws, "UNKNOWN_SESSION");
          return;
        }
        let hasil: HasilAksi;
        switch (pesan.t) {
          case "tambahBot":
            hasil = tambahBot(state, playerId, sekarang, crypto.randomUUID());
            break;
          case "hapusBot":
            hasil = hapusBot(state, playerId, pesan.playerId);
            break;
          case "mulai":
            hasil = mulai(state, playerId, sekarang, acakSistem);
            break;
          case "petunjuk":
            hasil = kirimPetunjuk(state, playerId, pesan.teks, sekarang);
            break;
          case "suara":
            hasil = kirimSuara(state, playerId, pesan.targetId, sekarang);
            break;
          case "lanjut":
            hasil = lanjut(state, playerId, sekarang, acakSistem);
            break;
          case "mainLagi":
            hasil = mainLagi(state, playerId, sekarang, acakSistem);
            break;
        }
        if (!hasil.ok) {
          this.kirimGalat(ws, hasil.kode);
          return;
        }
        await this.commit(hasil.state);
        return;
      }
    }
  }

  private async tanganiJoin(
    ws: WebSocket,
    state: State,
    nama: string,
    sekarang: number,
  ): Promise<void> {
    const playerId = crypto.randomUUID();
    const token = acakToken();
    const tokenHash = await hashToken(token);
    const h = gabung(state, nama, sekarang, { id: playerId, tokenHash });
    if (!h.ok) {
      this.kirimGalat(ws, h.kode);
      return;
    }
    this.setLampiran(ws, { playerId, lastSeen: sekarang });
    this.kirim(ws, { t: "sesi", playerId, token });
    await this.commit({ ...h.state, sepiSejak: null });
  }

  private async tanganiResume(
    ws: WebSocket,
    state: State,
    playerId: string,
    token: string,
    sekarang: number,
  ): Promise<void> {
    const tokenHash = await hashToken(token);
    const pemain: Pemain | undefined = state.pemain.find((p) => p.id === playerId);
    if (!pemain || pemain.tokenHash !== tokenHash) {
      this.kirimGalat(ws, "UNKNOWN_SESSION");
      return;
    }

    for (const lain of this.ctx.getWebSockets()) {
      if (lain === ws) continue;
      const a = this.lampiran(lain);
      if (a.playerId === playerId) {
        try {
          this.setLampiran(lain, { ...a, playerId: null });
        } catch {
          // lanjut saja
        }
        try {
          lain.close(KODE_TUTUP.digantikan, "digantikan");
        } catch {
          // sudah tertutup
        }
      }
    }

    this.setLampiran(ws, { playerId, lastSeen: sekarang });
    const h = hubungkan(state, playerId);
    if (!h.ok) {
      this.kirimGalat(ws, h.kode);
      return;
    }
    await this.commit({ ...h.state, sepiSejak: null });
  }

  private async tanganiPutus(ws: WebSocket, sekarang: number): Promise<void> {
    const state0 = await this.muat();
    if (!state0) return;

    const lampiran = this.lampiran(ws);
    const playerId = lampiran.playerId;
    const socketLain = this.ctx
      .getWebSockets()
      .filter((s) => s !== ws && s.readyState === SIAP && this.lampiran(s).playerId !== null);

    let state = state0;
    if (playerId !== null) {
      const masihAda = socketLain.some((s) => this.lampiran(s).playerId === playerId);
      if (!masihAda && state.pemain.some((p) => p.id === playerId)) {
        state = terapkanTenggat(state, sekarang);
        const h = putuskan(state, playerId, sekarang);
        if (h.ok) state = h.state;
      }
    }

    if (socketLain.length === 0 && state.sepiSejak === null) {
      state = { ...state, sepiSejak: sekarang };
    }

    if (JSON.stringify(state) !== JSON.stringify(state0)) {
      await this.commit(state);
    }
  }

  async webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    wasClean: boolean,
  ): Promise<void> {
    void wasClean;
    try {
      ws.close(code, reason);
    } catch {
      // sudah tertutup
    }
    await this.tanganiPutus(ws, Date.now());
  }

  async webSocketError(ws: WebSocket, error: unknown): Promise<void> {
    void error;
    try {
      ws.close();
    } catch {
      // sudah tertutup
    }
    await this.tanganiPutus(ws, Date.now());
  }

  // ---------- alarm & tenggat ----------

  async alarm(): Promise<void> {
    await this.proses(Date.now());
  }

  /**
   * Menjalankan semua tenggat yang jatuh tempo pada `sekarang`:
   * heartbeat basi, pemain terputus, perpindahan host, penghapusan kursi,
   * tenggat giliran/voting, dan pembersihan room sepi 24 jam.
   */
  async proses(sekarang: number): Promise<void> {
    let state = await this.muat();
    if (!state) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const stateAwal = state;

    const basi: WebSocket[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== SIAP) continue;
      const a = this.lampiran(ws);
      if (a.lastSeen + BATAS_TANPA_PESAN_MS <= sekarang) basi.push(ws);
    }
    const basiSet = new Set(basi);
    const terdampak = new Set<string>();
    for (const ws of basi) {
      const a = this.lampiran(ws);
      if (a.playerId !== null) {
        terdampak.add(a.playerId);
        try {
          this.setLampiran(ws, { ...a, playerId: null });
        } catch {
          // lanjut saja
        }
      }
      try {
        ws.close(1001, "heartbeat habis");
      } catch {
        // sudah tertutup
      }
    }

    const hidup = () =>
      this.ctx
        .getWebSockets()
        .filter(
          (s) =>
            !basiSet.has(s) &&
            s.readyState === SIAP &&
            this.lampiran(s).playerId !== null,
        );

    for (const playerId of terdampak) {
      if (hidup().some((s) => this.lampiran(s).playerId === playerId)) continue;
      if (!state.pemain.some((p) => p.id === playerId)) continue;
      const h = putuskan(state, playerId, sekarang);
      if (h.ok) state = h.state;
    }

    if (hidup().length === 0 && state.sepiSejak === null) {
      state = { ...state, sepiSejak: sekarang };
    }

    state = terapkanTenggat(state, sekarang);
    state = jalankanBot(state, sekarang);

    if (state.sepiSejak !== null && hidup().length > 0) {
      state = { ...state, sepiSejak: null };
    }

    if (state.sepiSejak !== null && sekarang - state.sepiSejak >= BATAS_SEPI_ROOM_MS) {
      await this.ctx.storage.deleteAll();
      await this.ctx.storage.deleteAlarm();
      return;
    }

    if (JSON.stringify(state) !== JSON.stringify(stateAwal)) {
      await this.simpan(state);
      await this.siarkan(state);
    }

    // Kursi yang sudah tidak ada (mis. terhapus karena terputus di lobby) ditutup
    // setelah snapshot terakhir terkirim.
    for (const ws of this.ctx.getWebSockets()) {
      if (basiSet.has(ws)) continue;
      const playerId = this.lampiran(ws).playerId;
      if (playerId === null) continue;
      if (state.pemain.some((p) => p.id === playerId)) continue;
      try {
        ws.close(KODE_TUTUP.sesiTidakDikenal, "sesi tidak dikenali");
      } catch {
        // sudah tertutup
      }
    }

    await this.jadwalkanAlarm();
  }
}
