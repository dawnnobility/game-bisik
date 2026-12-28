import { create } from "zustand";
import {
  PESAN_GALAT,
  type ClientMessage,
  type KodeGalat,
  type RoomView,
} from "../../shared/protocol";
import {
  SocketRoom,
  type AlasanTutup,
  type StatusKoneksi,
} from "../lib/koneksi";
import { bacaSesi, hapusSesi, simpanSesi } from "../lib/sesi";
import { ke } from "../lib/rute";

export interface GalatTampil {
  kode: KodeGalat;
  pesan: string;
}

interface RoomState {
  kode: string | null;
  view: RoomView | null;
  status: StatusKoneksi;
  menunggu: boolean;
  galat: GalatTampil | null;
  digantikan: boolean;
  pernah: boolean;
  masuk(kode: string): void;
  buatRoom(nama: string, bot?: number): Promise<void>;
  gabung(nama: string): void;
  kirim(pesan: ClientMessage): void;
  keluar(): void;
  sambungLagi(): void;
  lupakan(): void;
  tutupGalat(): void;
}

const AWAL = {
  kode: null as string | null,
  view: null as RoomView | null,
  status: "terputus" as StatusKoneksi,
  menunggu: false,
  galat: null as GalatTampil | null,
  digantikan: false,
  pernah: false,
};

let socket: SocketRoom | null = null;
let socketHidup = false;

function kodeGalatValid(nilai: unknown): nilai is KodeGalat {
  return typeof nilai === "string" && Object.hasOwn(PESAN_GALAT, nilai);
}

export const useRoom = create<RoomState>()((set, get) => {
  function hentikanSocket(): void {
    if (socket) {
      socket.hentikan();
      socket = null;
    }
    socketHidup = false;
  }

  function galatJaringan(): void {
    set({ galat: { kode: "NOT_ALLOWED_NOW", pesan: PESAN_GALAT.NOT_ALLOWED_NOW }, menunggu: false });
  }

  function bukaSocket(kode: string): void {
    hentikanSocket();
    socketHidup = true;

    const saatDitutup = (alasan: AlasanTutup) => {
      if (get().kode !== kode) return;
      socketHidup = false;
      if (alasan === "digantikan") {
        set({ digantikan: true, status: "terputus" });
        return;
      }
      if (alasan === "keluar") return;
      // sesiTidakDikenal: pemain sudah tidak ada di room, atau room-nya memang tidak ada.
      // Bila ada sesi basi, buang lalu buka socket baru yang siap menerima form gabung.
      if (bacaSesi(kode)) {
        hapusSesi(kode);
        set({ view: null, menunggu: false });
        bukaSocket(kode);
        return;
      }
      // Tanpa sesi, socket sudah tidak akan tersambung lagi. Kembalikan form gabung
      // tanpa indikator menyambung ulang supaya pemain tidak menunggu koneksi yang tidak ada.
      set({ view: null, menunggu: false, status: "berhenti" });
    };

    const sock = new SocketRoom(kode, {
      saatStatus(status) {
        if (socket !== sock) return;
        set({ status });
      },
      saatBuka() {
        if (socket !== sock) return;
        const sesi = bacaSesi(kode);
        if (sesi) sock.kirim({ t: "resume", playerId: sesi.playerId, token: sesi.token });
      },
      saatPesan(pesan) {
        if (socket !== sock) return;
        if (pesan.t === "sesi") {
          simpanSesi(kode, { playerId: pesan.playerId, token: pesan.token });
          return;
        }
        if (pesan.t === "snapshot") {
          set({ view: pesan.view, menunggu: false, pernah: true });
          return;
        }
        if (pesan.t === "galat") {
          set({ galat: { kode: pesan.kode, pesan: pesan.pesan }, menunggu: false });
          if (pesan.kode === "UNKNOWN_SESSION" && get().view === null) hapusSesi(kode);
        }
      },
      saatDitutup,
    });
    socket = sock;
    sock.mulai();
  }

  async function buatRoom(nama: string, bot = 0): Promise<void> {
    if (get().menunggu) return;
    set({ menunggu: true, galat: null });
    let res: Response;
    try {
      res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bot > 0 ? { nama, bot } : { nama }),
      });
    } catch {
      galatJaringan();
      return;
    }

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    const isi = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;

    if (
      res.ok &&
      typeof isi.kode === "string" &&
      typeof isi.playerId === "string" &&
      typeof isi.token === "string"
    ) {
      simpanSesi(isi.kode, { playerId: isi.playerId, token: isi.token });
      ke(`/r/${isi.kode}`);
      return;
    }

    const kode = kodeGalatValid(isi.kode) ? isi.kode : "NOT_ALLOWED_NOW";
    const pesan = typeof isi.pesan === "string" && isi.pesan.length > 0 ? isi.pesan : PESAN_GALAT[kode];
    set({ galat: { kode, pesan }, menunggu: false });
  }

  return {
    ...AWAL,

    masuk(kode) {
      if (get().kode === kode && socket && socketHidup) return;
      hentikanSocket();
      set({
        kode,
        view: null,
        galat: null,
        digantikan: false,
        pernah: false,
        status: "menyambung",
        menunggu: bacaSesi(kode) !== null,
      });
      bukaSocket(kode);
    },

    buatRoom,

    gabung(nama) {
      const kode = get().kode;
      if (!kode) return;
      // Selalu buka socket baru: socket lama bisa saja sudah ditutup server (mis. room
      // tidak ada) tetapi event close-nya belum tiba di browser.
      set({ menunggu: true, galat: null, status: "menyambung" });
      bukaSocket(kode);
      get().kirim({ t: "join", nama });
    },

    kirim(pesan) {
      socket?.kirim(pesan);
    },

    keluar() {
      const kode = get().kode;
      const sock = socket;
      if (kode) {
        const sesi = bacaSesi(kode);
        if (sock?.terbuka()) {
          sock.kirim({ t: "keluar" });
        } else if (sesi) {
          // Socket sedang menyambung ulang atau offline: pesan lewat WS akan ikut
          // terhapus saat socket dihentikan, jadi kirim lewat HTTP.
          void fetch("/api/keluar", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ kode, playerId: sesi.playerId, token: sesi.token }),
            keepalive: true,
          }).catch(() => {});
        }
        hapusSesi(kode);
      }
      hentikanSocket();
      set({ ...AWAL });
      ke("/");
    },

    sambungLagi() {
      const kode = get().kode;
      if (!kode) return;
      set({ digantikan: false, status: "menyambung", menunggu: bacaSesi(kode) !== null });
      bukaSocket(kode);
    },

    lupakan() {
      hentikanSocket();
      set({ ...AWAL });
    },

    tutupGalat() {
      set({ galat: null });
    },
  };
});
