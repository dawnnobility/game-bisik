import {
  JARAK_PING_MS,
  KODE_TUTUP,
  type ClientMessage,
  type ServerMessage,
} from "../../shared/protocol";

export type StatusKoneksi =
  | "menyambung"
  | "terhubung"
  | "terputus"
  | "offline"
  | "berhenti";
export type AlasanTutup = "digantikan" | "sesiTidakDikenal" | "keluar";

export interface PenanganKoneksi {
  saatStatus(status: StatusKoneksi): void;
  saatBuka(): void;
  saatPesan(pesan: ServerMessage): void;
  saatDitutup(alasan: AlasanTutup): void;
}

const JEDA_SAMBUNG_ULANG_MS = [500, 1000, 2000, 4000, 5000];

/**
 * Satu koneksi WebSocket ke room. Menyambung ulang otomatis dengan jeda bertahap
 * selama penutupan bukan karena alasan permanen (digantikan, sesi tidak dikenal, keluar).
 */
export class SocketRoom {
  private ws: WebSocket | null = null;
  private antrean: ClientMessage[] = [];
  private dihentikan = false;
  private bolehSambungUlang = true;
  private percobaan = 0;
  private timerSambung: ReturnType<typeof setTimeout> | null = null;
  private intervalPing: ReturnType<typeof setInterval> | null = null;
  private url: string;

  constructor(
    kode: string,
    private penangan: PenanganKoneksi,
  ) {
    const protokol = window.location.protocol === "https:" ? "wss:" : "ws:";
    this.url = `${protokol}//${window.location.host}/api/ws?kode=${encodeURIComponent(kode)}`;
    window.addEventListener("online", this.saatOnline);
    window.addEventListener("offline", this.saatOffline);
    document.addEventListener("visibilitychange", this.saatTerlihat);
  }

  mulai(): void {
    if (this.dihentikan) return;
    this.buka();
  }

  /** Apakah socket sedang terbuka dan siap mengirim pesan sekarang. */
  terbuka(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  kirim(pesan: ClientMessage): void {
    if (this.dihentikan) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(pesan));
    } else {
      this.antrean.push(pesan);
    }
  }

  hentikan(): void {
    this.dihentikan = true;
    this.bolehSambungUlang = false;
    this.bersihkanTimer();
    this.antrean = [];
    window.removeEventListener("online", this.saatOnline);
    window.removeEventListener("offline", this.saatOffline);
    document.removeEventListener("visibilitychange", this.saatTerlihat);
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close();
      } catch {
        // sudah tertutup
      }
    }
  }

  private bersihkanTimer(): void {
    if (this.timerSambung !== null) {
      clearTimeout(this.timerSambung);
      this.timerSambung = null;
    }
    if (this.intervalPing !== null) {
      clearInterval(this.intervalPing);
      this.intervalPing = null;
    }
  }

  private buka(): void {
    if (this.dihentikan) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.bersihkanTimer();
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.gagalTersambung();
      return;
    }
    this.ws = ws;

    ws.addEventListener("open", () => {
      if (this.ws !== ws || this.dihentikan) {
        try {
          ws.close();
        } catch {
          // abaikan
        }
        return;
      }
      this.percobaan = 0;
      this.penangan.saatStatus("terhubung");
      this.penangan.saatBuka();
      const tertunda = this.antrean;
      this.antrean = [];
      for (const pesan of tertunda) {
        try {
          ws.send(JSON.stringify(pesan));
        } catch {
          this.antrean.push(pesan);
        }
      }
      this.intervalPing = setInterval(() => {
        if (this.ws === ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ t: "ping" }));
        }
      }, JARAK_PING_MS);
    });

    ws.addEventListener("message", (ev: MessageEvent) => {
      if (this.ws !== ws || this.dihentikan) return;
      if (typeof ev.data !== "string") return;
      let data: unknown;
      try {
        data = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (typeof data === "object" && data !== null && "t" in data) {
        this.penangan.saatPesan(data as ServerMessage);
      }
    });

    ws.addEventListener("close", (ev: CloseEvent) => {
      if (this.ws !== ws) return;
      this.bersihkanTimer();
      this.ws = null;
      if (this.dihentikan) return;

      if (ev.code === KODE_TUTUP.digantikan) {
        this.bolehSambungUlang = false;
        this.antrean = [];
        this.penangan.saatDitutup("digantikan");
        return;
      }
      if (ev.code === KODE_TUTUP.sesiTidakDikenal) {
        this.bolehSambungUlang = false;
        this.antrean = [];
        this.penangan.saatDitutup("sesiTidakDikenal");
        return;
      }
      if (ev.code === KODE_TUTUP.keluar) {
        this.bolehSambungUlang = false;
        this.antrean = [];
        this.penangan.saatDitutup("keluar");
        return;
      }
      this.gagalTersambung();
    });

    ws.addEventListener("error", () => {
      // event close menyusul dan menangani sambung ulang
    });
  }

  private gagalTersambung(): void {
    if (this.dihentikan) return;
    this.penangan.saatStatus(navigator.onLine === false ? "offline" : "terputus");
    if (!this.bolehSambungUlang) return;
    const jeda =
      JEDA_SAMBUNG_ULANG_MS[Math.min(this.percobaan, JEDA_SAMBUNG_ULANG_MS.length - 1)];
    this.percobaan += 1;
    this.timerSambung = setTimeout(() => {
      this.timerSambung = null;
      this.buka();
    }, jeda);
  }

  private saatOnline = (): void => {
    if (this.dihentikan || !this.bolehSambungUlang) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.penangan.saatStatus("terhubung");
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) return;
    this.percobaan = 0;
    this.buka();
  };

  private saatOffline = (): void => {
    if (this.dihentikan) return;
    this.penangan.saatStatus("offline");
  };

  private saatTerlihat = (): void => {
    if (this.dihentikan) return;
    if (document.visibilityState !== "visible") return;
    const ws = this.ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ t: "ping" }));
      return;
    }
    if (ws && ws.readyState === WebSocket.CONNECTING) return;
    if (!this.bolehSambungUlang) return;
    this.percobaan = 0;
    this.buka();
  };
}
