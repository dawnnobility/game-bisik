import { BATAS_GILIRAN_MS, BATAS_VOTING_MS, PETUNJUK_POLA, PETUNJUK_MAKS } from "../../shared/protocol";
import { kataPemain, kirimPetunjuk, kirimSuara, pemainAktif, type Permainan, type State } from "./engine";
import { KAMUS_BOT } from "./kamus-bot";
import { BANK_KATA } from "./kata";

// Jeda buatan supaya bot tidak bergerak serentak dan pemain manusia sempat mengikuti jalannya babak.
export const JEDA_BOT_PETUNJUK_MS = 1_600;
export const JEDA_BOT_SUARA_MS = 4_200;

// Bobot kecurigaan bot saat membaca petunjuk pemain lain.
const BOBOT_COCOK_SENDIRI = 0;
const BOBOT_TAK_DIKENAL = 0.25;
const BOBOT_COCOK_LAWAN = 2;
const RENTANG_ACAK = 1.1;

const PETA_KATA = new Map<string, readonly [string, string]>();
for (const pasangan of BANK_KATA) {
  PETA_KATA.set(pasangan[0], pasangan);
  PETA_KATA.set(pasangan[1], pasangan);
}

function acakDeterministik(benih: string): number {
  let h = 2166136261;
  for (let i = 0; i < benih.length; i++) {
    h ^= benih.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  return (h >>> 0) / 0x1_0000_0000;
}

function botDari(state: State, id: string): boolean {
  return state.pemain.find((p) => p.id === id)?.bot === true;
}

/** Petunjuk pertama di kamus kata itu yang belum dipakai, dipilih dengan urutan tetap. */
export function pilihPetunjuk(
  kata: string | null,
  riwayat: readonly (string | null)[],
  benih: string,
): string {
  const daftar = kata ? (KAMUS_BOT[kata] ?? []) : [];
  const terpakai = new Set(
    riwayat
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.toLowerCase()),
  );
  const sah = daftar.filter((x) => {
    const low = x.toLowerCase();
    return (
      low !== (kata ?? "").toLowerCase() &&
      low.length >= 1 &&
      low.length <= PETUNJUK_MAKS &&
      PETUNJUK_POLA.test(low)
    );
  });
  const bebas = sah.filter((x) => !terpakai.has(x.toLowerCase()));
  const kolam = bebas.length > 0 ? bebas : sah;
  if (kolam.length === 0) return "rahasia";
  const mulai = Math.floor(acakDeterministik(`${benih}|${kata ?? ""}`) * kolam.length);
  return kolam[mulai % kolam.length];
}

/** Kapan bot berikutnya perlu bergerak, atau null bila tidak ada bot yang menunggu. */
export function jadwalBotBerikut(
  state: State,
): { pada: number; jenis: "petunjuk" | "suara"; playerId: string } | null {
  const p = state.permainan;
  if (!p || state.batasWaktu === null) return null;

  if (state.fase === "petunjuk") {
    const giliran = p.urutanGiliran[p.indeksGiliran];
    if (!giliran || !botDari(state, giliran)) return null;
    const mulai = state.batasWaktu - BATAS_GILIRAN_MS;
    return { pada: mulai + JEDA_BOT_PETUNJUK_MS, jenis: "petunjuk", playerId: giliran };
  }

  if (state.fase === "voting") {
    const aktif = new Set(pemainAktif(p));
    const antrean = p.urutanGiliran.filter((id) => aktif.has(id));
    let botSudahSuara = 0;
    for (const id of antrean) {
      if (!botDari(state, id)) continue;
      if (Object.hasOwn(p.suara, id)) {
        botSudahSuara += 1;
        continue;
      }
      const mulai = state.batasWaktu - BATAS_VOTING_MS;
      return {
        pada: mulai + JEDA_BOT_SUARA_MS * (botSudahSuara + 1),
        jenis: "suara",
        playerId: id,
      };
    }
  }

  return null;
}

interface NilaiTarget {
  targetId: string;
  skor: number;
  pengurut: number;
}

function nilaiTarget(
  state: State,
  p: Permainan,
  botId: string,
  aktif: readonly string[],
): NilaiTarget[] {
  const kataSendiri = kataPemain(p, botId);
  const pasangan = kataSendiri ? PETA_KATA.get(kataSendiri) : undefined;
  const kataLawan = pasangan
    ? pasangan[0] === kataSendiri
      ? pasangan[1]
      : pasangan[0]
    : null;
  const kamusSendiri = new Set((kataSendiri ? (KAMUS_BOT[kataSendiri] ?? []) : []).map((x) => x.toLowerCase()));
  const kamusLawan = new Set((kataLawan ? (KAMUS_BOT[kataLawan] ?? []) : []).map((x) => x.toLowerCase()));

  const hasil: NilaiTarget[] = [];
  for (const targetId of aktif) {
    if (targetId === botId) continue;
    const petunjuk = p.petunjuk
      .filter((x) => x.playerId === targetId && typeof x.teks === "string")
      .map((x) => (x.teks as string).toLowerCase());

    let cocokSendiri = 0;
    let cocokLawan = 0;
    for (const teks of petunjuk) {
      const sendiri = kamusSendiri.has(teks);
      const lawan = kamusLawan.has(teks);
      if (sendiri && !lawan) cocokSendiri += 1;
      else if (lawan && !sendiri) cocokLawan += 1;
    }

    let dasar = BOBOT_TAK_DIKENAL;
    if (cocokSendiri > 0 && cocokLawan === 0) dasar = BOBOT_COCOK_SENDIRI;
    else if (cocokLawan > 0 && cocokSendiri === 0) dasar = BOBOT_COCOK_LAWAN;
    else if (cocokSendiri > 0 && cocokLawan > 0) dasar = BOBOT_TAK_DIKENAL;

    const benih = `${state.kode}|${p.babak}|${botId}|${targetId}`;
    const skor = dasar + acakDeterministik(benih) * RENTANG_ACAK;
    hasil.push({ targetId, skor, pengurut: acakDeterministik(`urut|${benih}`) });
  }
  return hasil;
}

/** Target suara bot: cocok dengan kamus kartunya sendiri dianggap warga, cocok dengan kamus pasangannya dicurigai. */
export function pilihTargetSuara(state: State, botId: string): string | null {
  const p = state.permainan;
  if (!p) return null;
  const aktif = new Set(pemainAktif(p));
  if (!aktif.has(botId)) return null;
  const antrean = p.urutanGiliran.filter((id) => aktif.has(id));
  const nilai = nilaiTarget(state, p, botId, antrean);
  nilai.sort((a, b) => b.skor - a.skor || b.pengurut - a.pengurut || a.targetId.localeCompare(b.targetId));
  return nilai[0]?.targetId ?? null;
}

/** Jalankan semua aksi bot yang sudah jatuh tempo pada `sekarang`. State masukan tidak diubah. */
export function jalankanBot(state: State, sekarang: number): State {
  let kerja = state;

  for (let langkah = 0; langkah < 40; langkah++) {
    const jadwal = jadwalBotBerikut(kerja);
    if (!jadwal || jadwal.pada > sekarang) break;
    const p = kerja.permainan;
    if (!p) break;

    if (jadwal.jenis === "petunjuk") {
      const riwayat = p.petunjuk.map((x) => x.teks);
      const teks = pilihPetunjuk(
        kataPemain(p, jadwal.playerId),
        riwayat,
        `${kerja.kode}|${p.babak}|${jadwal.playerId}|${p.petunjuk.length}`,
      );
      const h = kirimPetunjuk(kerja, jadwal.playerId, teks, sekarang);
      if (!h.ok) break;
      kerja = h.state;
      continue;
    }

    const aktif = pemainAktif(p);
    const rencana = p.rencanaSuaraBot?.[jadwal.playerId];
    let target: string | null =
      typeof rencana === "string" &&
      rencana !== jadwal.playerId &&
      aktif.includes(rencana)
        ? rencana
        : null;
    if (target === null) {
      target = pilihTargetSuara(kerja, jadwal.playerId);
      if (target === null) break;
      const salinan = structuredClone(kerja);
      salinan.permainan!.rencanaSuaraBot = {
        ...(salinan.permainan!.rencanaSuaraBot ?? {}),
        [jadwal.playerId]: target,
      };
      kerja = salinan;
    }
    const h = kirimSuara(kerja, jadwal.playerId, target, sekarang);
    if (!h.ok) break;
    kerja = h.state;
  }

  return kerja;
}
