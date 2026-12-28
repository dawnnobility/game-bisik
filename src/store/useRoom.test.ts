import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bacaSesi, simpanSesi } from "../lib/sesi";
import { useRoom } from "./useRoom";

type Pendengar = (ev: unknown) => void;

class WebSocketPalsu {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static semua: WebSocketPalsu[] = [];

  readyState = WebSocketPalsu.CONNECTING;
  terkirim: string[] = [];
  ditutup = false;
  private pendengar = new Map<string, Pendengar[]>();

  constructor() {
    WebSocketPalsu.semua.push(this);
  }

  addEventListener(jenis: string, fn: Pendengar): void {
    const daftar = this.pendengar.get(jenis) ?? [];
    daftar.push(fn);
    this.pendengar.set(jenis, daftar);
  }

  send(data: string): void {
    if (this.readyState !== WebSocketPalsu.OPEN) throw new Error("socket belum terbuka");
    this.terkirim.push(data);
  }

  close(code = 1000): void {
    if (this.readyState === WebSocketPalsu.CLOSED) return;
    this.readyState = WebSocketPalsu.CLOSED;
    this.ditutup = true;
    this.picu("close", { code });
  }

  buka(): void {
    this.readyState = WebSocketPalsu.OPEN;
    this.picu("open");
  }

  putus(code = 1006): void {
    this.readyState = WebSocketPalsu.CLOSED;
    this.picu("close", { code });
  }

  private picu(jenis: string, ev: unknown = {}): void {
    for (const fn of this.pendengar.get(jenis) ?? []) fn(ev);
  }
}

interface PanggilanFetch {
  url: string;
  init?: RequestInit;
}

let panggilanFetch: PanggilanFetch[];

function pasangLingkungan(): void {
  const isiSesi = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem(kunci: string) {
      return isiSesi.has(kunci) ? isiSesi.get(kunci)! : null;
    },
    setItem(kunci: string, nilai: string) {
      isiSesi.set(kunci, nilai);
    },
    removeItem(kunci: string) {
      isiSesi.delete(kunci);
    },
  });

  panggilanFetch = [];
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    panggilanFetch.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
  });

  const pendengarWindow = new Map<string, Set<Pendengar>>();
  const pendengarDocument = new Map<string, Set<Pendengar>>();
  const tambah = (peta: Map<string, Set<Pendengar>>, jenis: string, fn: Pendengar) => {
    const kumpulan = peta.get(jenis) ?? new Set<Pendengar>();
    kumpulan.add(fn);
    peta.set(jenis, kumpulan);
  };
  const kurang = (peta: Map<string, Set<Pendengar>>, jenis: string, fn: Pendengar) => {
    peta.get(jenis)?.delete(fn);
  };
  const lokasi = { protocol: "https:", host: "bisik.test", pathname: "/" };

  vi.stubGlobal("window", {
    location: lokasi,
    history: {
      pushState(_data: unknown, _judul: string, url: string) {
        lokasi.pathname = url;
      },
    },
    addEventListener: (jenis: string, fn: Pendengar) => tambah(pendengarWindow, jenis, fn),
    removeEventListener: (jenis: string, fn: Pendengar) => kurang(pendengarWindow, jenis, fn),
    dispatchEvent: () => true,
  });
  vi.stubGlobal("PopStateEvent", class {});
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: (jenis: string, fn: Pendengar) => tambah(pendengarDocument, jenis, fn),
    removeEventListener: (jenis: string, fn: Pendengar) => kurang(pendengarDocument, jenis, fn),
  });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("WebSocket", WebSocketPalsu);
}

beforeEach(() => {
  vi.useFakeTimers();
  WebSocketPalsu.semua = [];
  pasangLingkungan();
  useRoom.getState().lupakan();
});

afterEach(() => {
  useRoom.getState().lupakan();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useRoom.keluar", () => {
  it("mengirim keluar lewat HTTP saat socket belum terbuka", () => {
    simpanSesi("ABCD", { playerId: "p1", token: "rahasia" });
    useRoom.getState().masuk("ABCD");
    expect(WebSocketPalsu.semua).toHaveLength(1);
    const ws = WebSocketPalsu.semua[0];

    useRoom.getState().keluar();

    expect(ws.terkirim).toEqual([]);
    expect(panggilanFetch).toHaveLength(1);
    const { url, init } = panggilanFetch[0];
    expect(url).toBe("/api/keluar");
    expect(init?.method).toBe("POST");
    expect(init?.keepalive).toBe(true);
    expect(init?.headers).toEqual({ "content-type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({
      kode: "ABCD",
      playerId: "p1",
      token: "rahasia",
    });
    expect(bacaSesi("ABCD")).toBeNull();
    expect(ws.ditutup).toBe(true);
    expect(useRoom.getState()).toMatchObject({
      kode: null,
      view: null,
      status: "terputus",
      menunggu: false,
    });
  });

  it("mengirim keluar lewat HTTP saat socket terputus dan menunggu sambung ulang", () => {
    simpanSesi("ABCD", { playerId: "p1", token: "rahasia" });
    useRoom.getState().masuk("ABCD");
    const ws = WebSocketPalsu.semua[0];
    ws.putus(1006);
    expect(useRoom.getState().status).toBe("terputus");

    useRoom.getState().keluar();

    expect(panggilanFetch).toHaveLength(1);
    const { url, init } = panggilanFetch[0];
    expect(url).toBe("/api/keluar");
    expect(JSON.parse(String(init?.body))).toEqual({
      kode: "ABCD",
      playerId: "p1",
      token: "rahasia",
    });
    expect(bacaSesi("ABCD")).toBeNull();

    // Timer sambung ulang sudah dibatalkan: tidak ada socket baru setelah keluar.
    vi.advanceTimersByTime(10_000);
    expect(WebSocketPalsu.semua).toHaveLength(1);
    expect(useRoom.getState().kode).toBeNull();
  });

  it("mengirim keluar lewat WebSocket saat socket terbuka tanpa memanggil HTTP", () => {
    simpanSesi("ABCD", { playerId: "p1", token: "rahasia" });
    useRoom.getState().masuk("ABCD");
    const ws = WebSocketPalsu.semua[0];
    ws.buka();
    expect(ws.terkirim).toEqual([
      JSON.stringify({ t: "resume", playerId: "p1", token: "rahasia" }),
    ]);
    ws.terkirim.length = 0;

    useRoom.getState().keluar();

    expect(panggilanFetch).toEqual([]);
    expect(ws.terkirim).toEqual([JSON.stringify({ t: "keluar" })]);
    expect(ws.ditutup).toBe(true);
    expect(bacaSesi("ABCD")).toBeNull();
    expect(useRoom.getState().kode).toBeNull();
  });
});
