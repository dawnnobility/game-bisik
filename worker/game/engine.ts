import {
  BATAS_HAPUS_TERPUTUS_MS,
  BATAS_TENGGANG_HOST_MS,
  MAKS_KURSI,
  NAMA_MAKS,
  NAMA_MIN,
  type Fase,
  type KodeGalat,
  type Pemenang,
  type Peran,
  type PetunjukView,
  type SuaraView,
} from "../../shared/protocol";

export interface Pemain {
  id: string;
  nama: string;
  tokenHash: string;
  skor: number;
  terhubung: boolean;
  bergabungPada: number;
  terputusPada: number | null;
  hapusPada: number | null;
}

export interface HasilBabak {
  papan: SuaraView[];
  tereliminasiId: string | null;
  seri: boolean;
  peranTerbuka: { playerId: string; peran: Peran } | null;
  pemenang: Pemenang | null;
}

export interface Permainan {
  babak: number;
  peserta: string[];
  tereliminasi: string[];
  mataMataId: string;
  kataWarga: string;
  kataMataMata: string;
  urutanGiliran: string[];
  indeksGiliran: number;
  petunjuk: PetunjukView[];
  suara: Record<string, string>;
  hasil: HasilBabak | null;
}

export interface State {
  kode: string;
  fase: Fase;
  hostId: string | null;
  pemain: Pemain[];
  permainan: Permainan | null;
  pasanganTerpakai: number[];
  batasWaktu: number | null;
  hostPindahPada: number | null;
  sepiSejak: number | null;
}

export type Hasil = { ok: true; state: State } | { ok: false; kode: KodeGalat };

export function buatRoom(kode: string): State {
  return {
    kode,
    fase: "lobby",
    hostId: null,
    pemain: [],
    permainan: null,
    pasanganTerpakai: [],
    batasWaktu: null,
    hostPindahPada: null,
    sepiSejak: null,
  };
}

export function normalisasiNama(masukan: unknown): string | null {
  if (typeof masukan !== "string") return null;
  if (/[\u0000-\u001F\u007F]/.test(masukan)) return null;
  const rapi = masukan.replace(/\p{White_Space}+/gu, " ").trim();
  const panjang = [...rapi].length;
  if (panjang < NAMA_MIN || panjang > NAMA_MAKS) return null;
  return rapi;
}

function kunciNama(nama: string): string {
  return nama.normalize("NFC").toLowerCase();
}

function pindahkanHostKeTerhubung(salinan: State, sekarang: number): void {
  const kandidat = salinan.pemain
    .filter((p) => p.terhubung)
    .sort((a, b) => a.bergabungPada - b.bergabungPada)[0];
  salinan.hostId = kandidat ? kandidat.id : null;
  salinan.hostPindahPada = null;
  void sekarang;
}

export function gabung(
  state: State,
  nama: unknown,
  sekarang: number,
  identitas: { id: string; tokenHash: string },
): { ok: true; state: State; playerId: string } | { ok: false; kode: KodeGalat } {
  const rapi = normalisasiNama(nama);
  if (rapi === null) return { ok: false, kode: "INVALID_NAME" };
  const final = state.fase === "hasil" && state.permainan?.hasil?.pemenang != null;
  if (state.fase !== "lobby" && !final) return { ok: false, kode: "GAME_IN_PROGRESS" };
  if (state.pemain.length >= MAKS_KURSI) return { ok: false, kode: "ROOM_FULL" };
  const kunci = kunciNama(rapi);
  if (state.pemain.some((p) => kunciNama(p.nama) === kunci)) return { ok: false, kode: "NAME_TAKEN" };

  const salinan = structuredClone(state);
  salinan.pemain.push({
    id: identitas.id,
    nama: rapi,
    tokenHash: identitas.tokenHash,
    skor: 0,
    terhubung: true,
    bergabungPada: sekarang,
    terputusPada: null,
    hapusPada: null,
  });
  if (salinan.hostId === null) salinan.hostId = identitas.id;
  return { ok: true, state: salinan, playerId: identitas.id };
}

export function hubungkan(state: State, playerId: string): Hasil {
  const salinan = structuredClone(state);
  const pemain = salinan.pemain.find((p) => p.id === playerId);
  if (!pemain) return { ok: false, kode: "UNKNOWN_SESSION" };
  pemain.terhubung = true;
  pemain.terputusPada = null;
  pemain.hapusPada = null;
  if (salinan.hostId === playerId) salinan.hostPindahPada = null;
  if (salinan.hostId === null) salinan.hostId = playerId;
  return { ok: true, state: salinan };
}

function hasilFinal(state: State): boolean {
  return state.fase === "hasil" && state.permainan?.hasil?.pemenang != null;
}

export function putuskan(state: State, playerId: string, sekarang: number): Hasil {
  const salinan = structuredClone(state);
  const pemain = salinan.pemain.find((p) => p.id === playerId);
  if (!pemain) return { ok: false, kode: "UNKNOWN_SESSION" };
  pemain.terhubung = false;
  pemain.terputusPada = sekarang;
  const peserta = salinan.permainan?.peserta ?? [];
  const penontonDiFinal = hasilFinal(salinan) && !peserta.includes(playerId);
  pemain.hapusPada =
    salinan.fase === "lobby" || penontonDiFinal ? sekarang + BATAS_HAPUS_TERPUTUS_MS : null;
  if (salinan.hostId === playerId) salinan.hostPindahPada = sekarang + BATAS_TENGGANG_HOST_MS;
  return { ok: true, state: salinan };
}

export function keluar(state: State, playerId: string): Hasil {
  if (state.fase !== "lobby") return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const salinan = structuredClone(state);
  const ada = salinan.pemain.some((p) => p.id === playerId);
  if (!ada) return { ok: false, kode: "UNKNOWN_SESSION" };
  salinan.pemain = salinan.pemain.filter((p) => p.id !== playerId);
  if (salinan.hostId === playerId) pindahkanHostKeTerhubung(salinan, 0);
  return { ok: true, state: salinan };
}

export function terapkanTenggat(state: State, sekarang: number): State {
  const salinan = structuredClone(state);

  if (salinan.hostPindahPada !== null && salinan.hostPindahPada <= sekarang) {
    const host = salinan.pemain.find((p) => p.id === salinan.hostId);
    if (host && host.terhubung) {
      salinan.hostPindahPada = null;
    } else {
      pindahkanHostKeTerhubung(salinan, sekarang);
    }
  }

  const terhapus = salinan.pemain.filter((p) => p.hapusPada !== null && p.hapusPada <= sekarang);
  if (terhapus.length > 0) {
    for (const p of terhapus) {
      const hostTerhapus = salinan.hostId === p.id;
      salinan.pemain = salinan.pemain.filter((x) => x.id !== p.id);
      if (hostTerhapus) pindahkanHostKeTerhubung(salinan, sekarang);
    }
  }

  return salinan;
}
