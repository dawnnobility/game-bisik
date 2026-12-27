import type { ReactElement } from "react";
import { Bot, X } from "lucide-react";
import { useRoom } from "../store/useRoom";
import { StatusKoneksi } from "./StatusKoneksi";
import { PitaFase } from "./PitaFase";
import { KartuKata } from "./KartuKata";
import { FasePetunjuk } from "./FasePetunjuk";
import { FaseVoting } from "./FaseVoting";
import { FaseHasil } from "./FaseHasil";
import { DaftarPemain } from "./DaftarPemain";

/** Layar permainan: pita fase, kartu kata, isi fase, dan daftar pemain. */
export default function Permainan(): ReactElement | null {
  const view = useRoom((s) => s.view);
  const galat = useRoom((s) => s.galat);
  const tutupGalat = useRoom((s) => s.tutupGalat);
  const status = useRoom((s) => s.status);

  if (!view || view.fase === "lobby") return null;
  const p = view.permainan;
  const final = p?.hasil?.final === true;
  const saya = view.pemain.find((x) => x.id === view.playerId);
  const penonton = saya?.tereliminasi === true && !final;
  const jumlahAi = view.pemain.filter((x) => x.bot).length;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-4 px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 lg:pt-6">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="stempel shrink-0 text-kuningan">
            Bisik
          </span>
          <span aria-hidden className="h-3.5 w-px bg-kuningan/25" />
          <strong className="font-mono text-[15px] font-semibold tracking-[0.2em] text-kertas">
            {view.kode}
          </strong>
          {jumlahAi > 0 && (
            <span className="lencana lencana-emas shrink-0">
              <Bot size={11} aria-hidden />
              {jumlahAi} AI
            </span>
          )}
          {penonton && <span className="lencana lencana-merah shrink-0">Mode penonton</span>}
        </div>
        <StatusKoneksi />
      </header>

      <PitaFase
        babak={p?.babak ?? 1}
        fase={view.fase}
        batasWaktu={view.batasWaktu}
        sekarang={view.sekarang}
      />

      {galat && (
        <div
          role="alert"
          data-testid="galat"
          className="animate-getar flex items-start justify-between gap-3 border border-segel/55 bg-segel/15 px-3.5 py-2.5 text-sm text-kertas [border-radius:4px_10px_4px_4px]"
        >
          <p className="leading-relaxed">{galat.pesan}</p>
          <button
            type="button"
            onClick={tutupGalat}
            aria-label="Tutup pesan"
            className="grid size-7 shrink-0 place-items-center rounded-md text-kertas/80 transition hover:bg-segel/25 hover:text-kertas"
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      )}

      {status !== "terhubung" && (
        <p className="text-center text-xs leading-relaxed text-kelabu">
          Aksi dikunci sampai koneksi kembali. Tampilan terakhir tetap bisa kamu lihat.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <KartuKata kata={p?.kata ?? null} selaluTerbuka={final} />
          <div key={`${view.fase}-${p?.babak ?? 0}`} className="min-w-0">
            {view.fase === "petunjuk" && <FasePetunjuk view={view} />}
            {view.fase === "voting" && <FaseVoting view={view} />}
            {view.fase === "hasil" && <FaseHasil view={view} />}
          </div>
        </div>
        <aside className="min-w-0 lg:sticky lg:top-5">
          <DaftarPemain view={view} />
        </aside>
      </div>
    </main>
  );
}
