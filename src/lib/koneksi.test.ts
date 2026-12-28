import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JARAK_PING_MS } from "../../shared/protocol";
import { SocketRoom, type PenanganKoneksi, type StatusKoneksi } from "./koneksi";

type Pendengar = (ev: unknown) => void;

class WebSocketPalsu {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static semua: WebSocketPalsu[] = [];

  readyState = WebSocketPalsu.CONNECTING;
  url: string;
  terkirim: string[] = [];
  ditutup = false;
  private pendengar = new Map<string, Pendengar[]>();

  constructor(url: string) {
    this.url = url;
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

let pendengarWindow: Map<string, Set<Pendengar>>;
let pendengarDocument: Map<string, Set<Pendengar>>;
let dok: { visibilityState: "visible" | "hidden" };
let socketAktif: SocketRoom[];

function pasangLingkungan(): void {
  pendengarWindow = new Map();
  pendengarDocument = new Map();
  dok = { visibilityState: "visible" };

  const tambah = (peta: Map<string, Set<Pendengar>>, jenis: string, fn: Pendengar) => {
    const kumpulan = peta.get(jenis) ?? new Set<Pendengar>();
    kumpulan.add(fn);
    peta.set(jenis, kumpulan);
  };
  const kurang = (peta: Map<string, Set<Pendengar>>, jenis: string, fn: Pendengar) => {
    peta.get(jenis)?.delete(fn);
  };

  vi.stubGlobal("window", {
    location: { protocol: "https:", host: "bisik.test" },
    addEventListener: (jenis: string, fn: Pendengar) => tambah(pendengarWindow, jenis, fn),
    removeEventListener: (jenis: string, fn: Pendengar) => kurang(pendengarWindow, jenis, fn),
  });
  vi.stubGlobal("document", {
    get visibilityState() {
      return dok.visibilityState;
    },
    addEventListener: (jenis: string, fn: Pendengar) => tambah(pendengarDocument, jenis, fn),
    removeEventListener: (jenis: string, fn: Pendengar) => kurang(pendengarDocument, jenis, fn),
  });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("WebSocket", WebSocketPalsu);
}

function aturTerlihat(nilai: "visible" | "hidden"): void {
  dok.visibilityState = nilai;
  for (const fn of pendengarDocument.get("visibilitychange") ?? []) fn({});
}

function buatSock(): {
  sock: SocketRoom;
  catatan: {
    status: StatusKoneksi[];
    buka: number;
    pesan: unknown[];
    tutup: string[];
  };
} {
  const catatan = {
    status: [] as StatusKoneksi[],
    buka: 0,
    pesan: [] as unknown[],
    tutup: [] as string[],
  };
  const penangan: PenanganKoneksi = {
    saatStatus(status) {
      catatan.status.push(status);
    },
    saatBuka() {
      catatan.buka += 1;
    },
    saatPesan(pesan) {
      catatan.pesan.push(pesan);
    },
    saatDitutup(alasan) {
      catatan.tutup.push(alasan);
    },
  };
  const sock = new SocketRoom("ABCD", penangan);
  socketAktif.push(sock);
  return { sock, catatan };
}

beforeEach(() => {
  vi.useFakeTimers();
  pasangLingkungan();
  WebSocketPalsu.semua = [];
  socketAktif = [];
});

afterEach(() => {
  for (const sock of socketAktif) sock.hentikan();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SocketRoom", () => {
  it("menampung pesan saat socket belum terbuka lalu mengirimnya berurutan saat terbuka", () => {
    const { sock } = buatSock();
    sock.mulai();
    const ws = WebSocketPalsu.semua[0];
    expect(WebSocketPalsu.semua).toHaveLength(1);

    sock.kirim({ t: "ping" });
    sock.kirim({ t: "mulai" });
    expect(ws.terkirim).toEqual([]);

    ws.buka();
    expect(ws.terkirim).toEqual([
      JSON.stringify({ t: "ping" }),
      JSON.stringify({ t: "mulai" }),
    ]);
  });

  it("mengirim ping berkala selama socket terbuka", () => {
    const { sock } = buatSock();
    sock.mulai();
    const ws = WebSocketPalsu.semua[0];
    ws.buka();

    vi.advanceTimersByTime(JARAK_PING_MS - 1);
    expect(ws.terkirim).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(ws.terkirim).toEqual([JSON.stringify({ t: "ping" })]);
  });

  it("langsung menyambung ulang saat tab kembali terlihat dan socket sedang menunggu jeda", () => {
    const { sock, catatan } = buatSock();
    sock.mulai();
    const pertama = WebSocketPalsu.semua[0];
    pertama.buka();
    expect(catatan.status).toEqual(["terhubung"]);

    pertama.putus(1006);
    expect(catatan.status).toEqual(["terhubung", "terputus"]);
    expect(WebSocketPalsu.semua).toHaveLength(1);

    aturTerlihat("hidden");
    expect(WebSocketPalsu.semua).toHaveLength(1);

    aturTerlihat("visible");
    expect(WebSocketPalsu.semua).toHaveLength(2);
    const kedua = WebSocketPalsu.semua[1];
    expect(kedua.readyState).toBe(WebSocketPalsu.CONNECTING);

    // Timer sambung ulang yang lama sudah dibatalkan; tidak ada socket ketiga.
    vi.advanceTimersByTime(10_000);
    expect(WebSocketPalsu.semua).toHaveLength(2);

    kedua.buka();
    expect(catatan.buka).toBe(2);
    expect(catatan.status).toEqual(["terhubung", "terputus", "terhubung"]);
  });

  it("tidak menggandakan socket saat tab terlihat ketika socket masih menyambung", () => {
    const { sock } = buatSock();
    sock.mulai();
    expect(WebSocketPalsu.semua[0].readyState).toBe(WebSocketPalsu.CONNECTING);

    aturTerlihat("visible");
    expect(WebSocketPalsu.semua).toHaveLength(1);
  });

  it("saat tab terlihat dengan socket terbuka, langsung mengirim ping", () => {
    const { sock } = buatSock();
    sock.mulai();
    const ws = WebSocketPalsu.semua[0];
    ws.buka();
    ws.terkirim.length = 0;

    aturTerlihat("visible");
    expect(ws.terkirim).toEqual([JSON.stringify({ t: "ping" })]);
    expect(WebSocketPalsu.semua).toHaveLength(1);
  });
});
