import {
  BATAS_GILIRAN_MS,
  BATAS_HAPUS_TERPUTUS_MS,
  BATAS_TENGGANG_HOST_MS,
  BATAS_VOTING_MS,
  MAKS_KURSI,
  MIN_PEMAIN,
  NAMA_MAKS,
  NAMA_MIN,
  PETUNJUK_MAKS,
  PETUNJUK_POLA,
  PILIHAN_LANJUT,
  SKOR_MATA_MATA,
  SKOR_WARGA,
  type Fase,
  type KodeGalat,
  type Pemenang,
  type Peran,
  type PetunjukView,
  type SuaraView,
} from "../../shared/protocol";
import { BANK_KATA } from "./kata";
import type { Acak } from "./rng";

export interface Pemain {
  id: string;
  nama: string;
  tokenHash: string;
  skor: number;
  terhubung: boolean;
  bergabungPada: number;
  terputusPada: number | null;
  hapusPada: number | null;
  bot: boolean;
}

export interface HasilBabak {
  papan: SuaraView[];
  tereliminasiId: string | null;
  seri: boolean;
  lanjut: boolean;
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
  /** Rencana suara bot per babak dan pemain, supaya voting bot tidak berubah-ubah. */
  rencanaSuaraBot?: Record<string, string>;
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

function pindahkanHostKeTerhubung(salinan: State): void {
  const kandidat = salinan.pemain
    .filter((p) => p.terhubung && !p.bot)
    .sort((a, b) => a.bergabungPada - b.bergabungPada)[0];
  salinan.hostId = kandidat ? kandidat.id : null;
  salinan.hostPindahPada = null;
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
    bot: false,
  });
  if (salinan.hostId === null) salinan.hostId = identitas.id;
  return { ok: true, state: salinan, playerId: identitas.id };
}

export function tambahBot(state: State, playerId: string, sekarang: number, id: string): Hasil {
  if (playerId !== state.hostId) return { ok: false, kode: "NOT_HOST" };
  if (state.fase !== "lobby") return { ok: false, kode: "NOT_ALLOWED_NOW" };
  if (state.pemain.length >= MAKS_KURSI) return { ok: false, kode: "ROOM_FULL" };

  const terpakai = new Set(state.pemain.map((p) => kunciNama(p.nama)));
  let nomor = 1;
  while (terpakai.has(kunciNama(`AI-${nomor}`))) nomor += 1;

  const salinan = structuredClone(state);
  salinan.pemain.push({
    id,
    nama: `AI-${nomor}`,
    tokenHash: "",
    skor: 0,
    terhubung: true,
    bergabungPada: sekarang,
    terputusPada: null,
    hapusPada: null,
    bot: true,
  });
  return { ok: true, state: salinan };
}

export function hapusBot(state: State, playerId: string, botId: string): Hasil {
  if (playerId !== state.hostId) return { ok: false, kode: "NOT_HOST" };
  if (state.fase !== "lobby") return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const target = state.pemain.find((p) => p.id === botId);
  if (!target || !target.bot) return { ok: false, kode: "NOT_BOT" };
  const salinan = structuredClone(state);
  salinan.pemain = salinan.pemain.filter((p) => p.id !== botId);
  return { ok: true, state: salinan };
}

export function hubungkan(state: State, playerId: string): Hasil {
  const salinan = structuredClone(state);
  const pemain = salinan.pemain.find((p) => p.id === playerId);
  if (!pemain || pemain.bot) return { ok: false, kode: "UNKNOWN_SESSION" };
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
  if (!pemain || pemain.bot) return { ok: false, kode: "UNKNOWN_SESSION" };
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
  const final = hasilFinal(state);
  if (state.fase !== "lobby" && !final) return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const salinan = structuredClone(state);
  const pemain = salinan.pemain.find((p) => p.id === playerId);
  if (!pemain || pemain.bot) return { ok: false, kode: "UNKNOWN_SESSION" };
  if (final && salinan.permainan!.peserta.includes(playerId)) {
    // Kursi peserta di hasil final tetap disimpan sebagai arsip supaya papan suara
    // dan peringkat tidak kehilangan nama; ia terputus dan tidak ikut "Main lagi".
    // Token dikosongkan supaya sesi lama tidak bisa dipakai untuk masuk kembali.
    pemain.terhubung = false;
    pemain.tokenHash = "";
    pemain.hapusPada = null;
  } else {
    salinan.pemain = salinan.pemain.filter((p) => p.id !== playerId);
  }
  if (salinan.hostId === playerId) pindahkanHostKeTerhubung(salinan);
  return { ok: true, state: salinan };
}

// ---------- Aturan inti permainan ----------

export function pemainAktif(p: Permainan): string[] {
  return p.peserta.filter((id) => !p.tereliminasi.includes(id));
}

export function kataPemain(p: Permainan, playerId: string): string | null {
  if (!p.peserta.includes(playerId)) return null;
  return playerId === p.mataMataId ? p.kataMataMata : p.kataWarga;
}

function kocok<T>(asli: readonly T[], acak: Acak): T[] {
  const arr = [...asli];
  for (let i = arr.length - 1; i >= 1; i--) {
    const j = Math.min(i, Math.floor(acak() * (i + 1)));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function mulaiPermainanBaru(salinan: State, peserta: string[], acak: Acak): void {
  const semua = BANK_KATA.length;
  const belum = Array.from({ length: semua }, (_, i) => i).filter(
    (i) => !salinan.pasanganTerpakai.includes(i),
  );
  if (belum.length === 0) salinan.pasanganTerpakai = [];
  const kolam = belum.length > 0 ? belum : Array.from({ length: semua }, (_, i) => i);
  const idx = kolam[Math.min(kolam.length - 1, Math.floor(acak() * kolam.length))];
  salinan.pasanganTerpakai.push(idx);
  const [kataWarga, kataMataMata] = BANK_KATA[idx];

  const mIdx = Math.min(peserta.length - 1, Math.floor(acak() * peserta.length));
  const mataMataId = peserta[mIdx];
  const urutanGiliran = kocok(peserta, acak);

  salinan.permainan = {
    babak: 1,
    peserta: [...peserta],
    tereliminasi: [],
    mataMataId,
    kataWarga,
    kataMataMata,
    urutanGiliran,
    indeksGiliran: 0,
    petunjuk: [],
    suara: {},
    hasil: null,
  };
  salinan.fase = "petunjuk";
  salinan.hostPindahPada = null;
}

export function mulai(state: State, playerId: string, sekarang: number, acak: Acak): Hasil {
  if (playerId !== state.hostId) return { ok: false, kode: "NOT_HOST" };
  if (state.fase !== "lobby") return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const salinan = structuredClone(state);
  salinan.pemain = salinan.pemain.filter((p) => p.terhubung);
  if (salinan.pemain.length < MIN_PEMAIN) return { ok: false, kode: "NOT_ENOUGH_PLAYERS" };
  const peserta = salinan.pemain.map((p) => p.id);
  mulaiPermainanBaru(salinan, peserta, acak);
  salinan.batasWaktu = sekarang + BATAS_GILIRAN_MS;
  return { ok: true, state: salinan };
}

export function kirimPetunjuk(
  state: State,
  playerId: string,
  teks: unknown,
  sekarang: number,
): Hasil {
  if (state.fase !== "petunjuk" || !state.permainan) return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const p = state.permainan;
  if (p.urutanGiliran[p.indeksGiliran] !== playerId) return { ok: false, kode: "NOT_YOUR_TURN" };
  if (typeof teks !== "string") return { ok: false, kode: "INVALID_CLUE" };
  const rapi = teks.trim();
  const panjang = [...rapi].length;
  if (panjang < 1 || panjang > PETUNJUK_MAKS || !PETUNJUK_POLA.test(rapi)) {
    return { ok: false, kode: "INVALID_CLUE" };
  }
  const kataSendiri = kataPemain(p, playerId);
  if (kataSendiri !== null && rapi.toLowerCase() === kataSendiri.toLowerCase()) {
    return { ok: false, kode: "INVALID_CLUE" };
  }

  const salinan = structuredClone(state);
  const sp = salinan.permainan!;
  sp.petunjuk.push({ playerId, teks: rapi });
  sp.indeksGiliran += 1;
  if (sp.indeksGiliran >= sp.urutanGiliran.length) {
    salinan.fase = "voting";
    sp.suara = {};
    salinan.batasWaktu = sekarang + BATAS_VOTING_MS;
  } else {
    salinan.batasWaktu = sekarang + BATAS_GILIRAN_MS;
  }
  return { ok: true, state: salinan };
}

function selesaikanVoting(salinan: State): void {
  const p = salinan.permainan!;
  const aktif = pemainAktif(p);
  const papan: SuaraView[] = aktif.map((id) => ({
    pemilihId: id,
    targetId: p.suara[id] ?? null,
  }));

  const hitung = new Map<string, number>();
  for (const baris of papan) {
    if (baris.targetId !== null) hitung.set(baris.targetId, (hitung.get(baris.targetId) ?? 0) + 1);
  }
  let terbanyak = 0;
  for (const n of hitung.values()) if (n > terbanyak) terbanyak = n;
  const juara = [...hitung.entries()].filter(([, n]) => n === terbanyak && terbanyak > 0);

  let tereliminasiId: string | null = null;
  let seri = false;
  let lanjut = false;
  let peranTerbuka: HasilBabak["peranTerbuka"] = null;
  if (juara.length === 1) {
    if (juara[0][0] === PILIHAN_LANJUT) {
      lanjut = true;
    } else {
      tereliminasiId = juara[0][0];
      if (!p.tereliminasi.includes(tereliminasiId)) p.tereliminasi.push(tereliminasiId);
      peranTerbuka = {
        playerId: tereliminasiId,
        peran: tereliminasiId === p.mataMataId ? "mata-mata" : "warga",
      };
    }
  } else {
    seri = true;
  }

  let pemenang: Pemenang | null = null;
  if (tereliminasiId !== null && tereliminasiId === p.mataMataId) {
    pemenang = "warga";
  } else if (pemainAktif(p).length <= 2) {
    pemenang = "mata-mata";
  }

  if (pemenang === "warga") {
    for (const id of p.peserta) {
      if (id === p.mataMataId) continue;
      const pemain = salinan.pemain.find((x) => x.id === id);
      if (pemain) pemain.skor += SKOR_WARGA;
    }
  } else if (pemenang === "mata-mata") {
    const pemain = salinan.pemain.find((x) => x.id === p.mataMataId);
    if (pemain) pemain.skor += SKOR_MATA_MATA;
  }

  p.hasil = { papan, tereliminasiId, seri, lanjut, peranTerbuka, pemenang };
  salinan.fase = "hasil";
  salinan.batasWaktu = null;
}

export function kirimSuara(
  state: State,
  playerId: string,
  targetId: unknown,
  sekarang: number,
): Hasil {
  void sekarang;
  if (state.fase !== "voting" || !state.permainan) return { ok: false, kode: "NOT_ALLOWED_NOW" };
  const p = state.permainan;
  const aktif = pemainAktif(p);
  if (!aktif.includes(playerId)) return { ok: false, kode: "NOT_ALLOWED_NOW" };
  if (
    typeof targetId !== "string" ||
    (targetId !== PILIHAN_LANJUT && (targetId === playerId || !aktif.includes(targetId)))
  ) {
    return { ok: false, kode: "INVALID_VOTE" };
  }

  const salinan = structuredClone(state);
  const sp = salinan.permainan!;
  sp.suara[playerId] = targetId;
  if (aktif.every((id) => id in sp.suara)) selesaikanVoting(salinan);
  return { ok: true, state: salinan };
}

export function lanjut(state: State, playerId: string, sekarang: number, acak: Acak): Hasil {
  if (playerId !== state.hostId) return { ok: false, kode: "NOT_HOST" };
  const p = state.permainan;
  if (state.fase !== "hasil" || !p || !p.hasil || p.hasil.pemenang !== null) {
    return { ok: false, kode: "NOT_ALLOWED_NOW" };
  }
  const salinan = structuredClone(state);
  const sp = salinan.permainan!;
  sp.babak += 1;
  sp.urutanGiliran = kocok(pemainAktif(sp), acak);
  sp.indeksGiliran = 0;
  sp.petunjuk = [];
  sp.suara = {};
  sp.rencanaSuaraBot = {};
  sp.hasil = null;
  salinan.fase = "petunjuk";
  salinan.batasWaktu = sekarang + BATAS_GILIRAN_MS;
  return { ok: true, state: salinan };
}

export function mainLagi(state: State, playerId: string, sekarang: number, acak: Acak): Hasil {
  if (playerId !== state.hostId) return { ok: false, kode: "NOT_HOST" };
  const p = state.permainan;
  if (state.fase !== "hasil" || !p || !p.hasil || p.hasil.pemenang === null) {
    return { ok: false, kode: "NOT_ALLOWED_NOW" };
  }
  const salinan = structuredClone(state);
  salinan.pemain = salinan.pemain.filter((x) => x.terhubung);
  if (salinan.pemain.length < MIN_PEMAIN) return { ok: false, kode: "NOT_ENOUGH_PLAYERS" };
  const peserta = salinan.pemain.map((x) => x.id);
  mulaiPermainanBaru(salinan, peserta, acak);
  salinan.batasWaktu = sekarang + BATAS_GILIRAN_MS;
  return { ok: true, state: salinan };
}

// ---------- Tenggat ----------

export function terapkanTenggat(state: State, sekarang: number): State {
  const salinan = structuredClone(state);

  if (salinan.hostPindahPada !== null && salinan.hostPindahPada <= sekarang) {
    const host = salinan.pemain.find((p) => p.id === salinan.hostId);
    if (host && host.terhubung) {
      salinan.hostPindahPada = null;
    } else {
      pindahkanHostKeTerhubung(salinan);
    }
  }

  const terhapus = salinan.pemain.filter((p) => p.hapusPada !== null && p.hapusPada <= sekarang);
  for (const p of terhapus) {
    const hostTerhapus = salinan.hostId === p.id;
    salinan.pemain = salinan.pemain.filter((x) => x.id !== p.id);
    if (hostTerhapus) pindahkanHostKeTerhubung(salinan);
  }

  if (salinan.batasWaktu !== null && salinan.batasWaktu <= sekarang && salinan.permainan) {
    if (salinan.fase === "petunjuk") {
      const sp = salinan.permainan;
      const giliran = sp.urutanGiliran[sp.indeksGiliran];
      sp.petunjuk.push({ playerId: giliran, teks: null });
      sp.indeksGiliran += 1;
      if (sp.indeksGiliran >= sp.urutanGiliran.length) {
        salinan.fase = "voting";
        sp.suara = {};
        salinan.batasWaktu = sekarang + BATAS_VOTING_MS;
      } else {
        salinan.batasWaktu = sekarang + BATAS_GILIRAN_MS;
      }
    } else if (salinan.fase === "voting") {
      selesaikanVoting(salinan);
    }
  }

  return salinan;
}
