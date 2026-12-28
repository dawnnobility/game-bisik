export const KODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const KODE_PANJANG = 4;
export const KODE_POLA = /^[A-HJ-NP-Z]{4}$/;
export const NAMA_MIN = 2;
export const NAMA_MAKS = 16;
export const PETUNJUK_MAKS = 20;
export const PETUNJUK_POLA = /^[A-Za-z0-9-]+$/;
export const MIN_PEMAIN = 4;
export const MAKS_KURSI = 10;
export const BOT_BAWAAN = 3;
export const SKOR_WARGA = 2;
export const SKOR_MATA_MATA = 5;
export const BATAS_GILIRAN_MS = 45_000;
export const BATAS_VOTING_MS = 60_000;
export const BATAS_TANPA_PESAN_MS = 90_000;
export const BATAS_TENGGANG_HOST_MS = 30_000;
export const BATAS_HAPUS_TERPUTUS_MS = 60_000;
export const BATAS_SEPI_ROOM_MS = 86_400_000;
export const JARAK_PING_MS = 10_000;
export const MAKS_PESAN_BYTE = 2048;
export const PILIHAN_LANJUT = "lanjut";
export const KODE_TUTUP = { digantikan: 4000, sesiTidakDikenal: 4001, keluar: 4002 } as const;

export type Fase = "lobby" | "petunjuk" | "voting" | "hasil";
export type Peran = "warga" | "mata-mata";
export type Pemenang = "warga" | "mata-mata";

export type KodeGalat =
  | "ROOM_NOT_FOUND"
  | "ROOM_FULL"
  | "NAME_TAKEN"
  | "INVALID_NAME"
  | "GAME_IN_PROGRESS"
  | "NOT_HOST"
  | "NOT_YOUR_TURN"
  | "INVALID_CLUE"
  | "INVALID_VOTE"
  | "UNKNOWN_SESSION"
  | "NOT_ALLOWED_NOW"
  | "NOT_ENOUGH_PLAYERS"
  | "NOT_BOT"
  | "INVALID_MESSAGE";

export const PESAN_GALAT: Record<KodeGalat, string> = {
  ROOM_NOT_FOUND: "Room tidak ditemukan.",
  ROOM_FULL: "Room sudah penuh (10 pemain).",
  NAME_TAKEN: "Nama itu sudah dipakai di room ini.",
  INVALID_NAME: "Nama harus 2–16 karakter.",
  GAME_IN_PROGRESS: "Permainan sedang berjalan. Tunggu sampai selesai untuk gabung.",
  NOT_HOST: "Hanya host yang bisa melakukan itu.",
  NOT_YOUR_TURN: "Belum giliranmu.",
  INVALID_CLUE:
    "Petunjuk harus satu kata 1–20 karakter: huruf, angka, atau tanda hubung; tidak boleh sama dengan kata di kartumu.",
  INVALID_VOTE: "Pilihan suara tidak sah.",
  UNKNOWN_SESSION: "Sesi tidak dikenali. Silakan gabung lagi.",
  NOT_ALLOWED_NOW: "Aksi itu tidak bisa dilakukan sekarang.",
  NOT_ENOUGH_PLAYERS: "Butuh minimal 4 pemain terhubung.",
  NOT_BOT: "Itu bukan pemain AI.",
  INVALID_MESSAGE: "Pesan tidak dikenali.",
};

export type ClientMessage =
  | { t: "join"; nama: string }
  | { t: "resume"; playerId: string; token: string }
  | { t: "mulai" }
  | { t: "petunjuk"; teks: string }
  | { t: "suara"; targetId: string }
  | { t: "lanjut" }
  | { t: "mainLagi" }
  | { t: "tambahBot" }
  | { t: "hapusBot"; playerId: string }
  | { t: "keluar" }
  | { t: "ping" };

export interface PlayerView {
  id: string;
  nama: string;
  skor: number;
  terhubung: boolean;
  peserta: boolean;
  tereliminasi: boolean;
  host: boolean;
  bot: boolean;
}

export interface PetunjukView {
  playerId: string;
  teks: string | null;
}

export interface SuaraView {
  pemilihId: string;
  targetId: string | null;
}

export interface HasilView {
  papan: SuaraView[];
  tereliminasiId: string | null;
  seri: boolean;
  lanjut: boolean;
  peranTerbuka: { playerId: string; peran: Peran } | null;
  pemenang: Pemenang | null;
  final: boolean;
  mataMataId: string | null;
  kataWarga: string | null;
  kataMataMata: string | null;
}

export interface PermainanView {
  babak: number;
  kata: string | null;
  urutanGiliran: string[];
  giliranSekarang: string | null;
  petunjuk: PetunjukView[];
  sudahBersuara: string[];
  suaraSaya: string | null;
  hasil: HasilView | null;
}

export interface RoomView {
  kode: string;
  playerId: string;
  fase: Fase;
  sekarang: number;
  hostId: string | null;
  batasWaktu: number | null;
  pemain: PlayerView[];
  permainan: PermainanView | null;
}

export type ServerMessage =
  | { t: "sesi"; playerId: string; token: string }
  | { t: "snapshot"; view: RoomView }
  | { t: "galat"; kode: KodeGalat; pesan: string };
