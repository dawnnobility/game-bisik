import type {
  HasilView,
  PermainanView,
  PetunjukView,
  PlayerView,
  RoomView,
} from "../../shared/protocol";
import { kataPemain, pemainAktif, type State } from "./engine";

/**
 * Satu-satunya gerbang rahasia keluar dari server.
 * Setiap pemain menerima RoomView yang dihitung khusus untuknya: kata sendiri,
 * suara sendiri, dan identitas mata-mata hanya saat hasil final.
 */
export function roomView(state: State, playerId: string, sekarang: number): RoomView {
  const p = state.permainan;
  const peserta = new Set(p?.peserta ?? []);
  const tereliminasi = new Set(p?.tereliminasi ?? []);

  const pemain: PlayerView[] = state.pemain.map((x) => ({
    id: x.id,
    nama: x.nama,
    skor: x.skor,
    terhubung: x.terhubung,
    peserta: peserta.has(x.id),
    tereliminasi: tereliminasi.has(x.id),
    host: x.id === state.hostId,
    bot: x.bot,
  }));

  let permainan: PermainanView | null = null;
  if (p) {
    const aktif = pemainAktif(p);
    const giliranSekarang =
      state.fase === "petunjuk" ? (p.urutanGiliran[p.indeksGiliran] ?? null) : null;
    const petunjuk: PetunjukView[] = p.petunjuk.map((x) => ({
      playerId: x.playerId,
      teks: x.teks,
    }));
    const sudahBersuara = aktif.filter((id) => Object.hasOwn(p.suara, id));
    const suaraSaya = Object.hasOwn(p.suara, playerId) ? p.suara[playerId] : null;

    let hasil: HasilView | null = null;
    if (p.hasil) {
      const h = p.hasil;
      const final = h.pemenang !== null;
      hasil = {
        papan: h.papan.map((b) => ({ pemilihId: b.pemilihId, targetId: b.targetId })),
        tereliminasiId: h.tereliminasiId,
        seri: h.seri,
        lanjut: h.lanjut,
        peranTerbuka: h.peranTerbuka
          ? { playerId: h.peranTerbuka.playerId, peran: h.peranTerbuka.peran }
          : null,
        pemenang: h.pemenang,
        final,
        mataMataId: final ? p.mataMataId : null,
        kataWarga: final ? p.kataWarga : null,
        kataMataMata: final ? p.kataMataMata : null,
      };
    }

    permainan = {
      babak: p.babak,
      kata: kataPemain(p, playerId),
      urutanGiliran: [...p.urutanGiliran],
      giliranSekarang,
      petunjuk,
      sudahBersuara,
      suaraSaya,
      hasil,
    };
  }

  return {
    kode: state.kode,
    playerId,
    fase: state.fase,
    sekarang,
    hostId: state.hostId,
    batasWaktu: state.batasWaktu,
    pemain,
    permainan,
  };
}
