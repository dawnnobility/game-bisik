import type { ReactElement } from "react";
import { X } from "lucide-react";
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

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-kelabu">
            Room
          </span>
          <strong className="font-mono text-lg font-semibold tracking-[0.18em] text-kertas">
            {view.kode}
          </strong>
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
          className="flex items-start justify-between gap-3 rounded-xl border border-segel/50 bg-segel/15 px-3 py-2 text-sm text-kertas"
        >
          <p>{galat.pesan}</p>
          <button
            type="button"
            onClick={tutupGalat}
            aria-label="Tutup pesan"
            className="grid size-7 shrink-0 place-items-center rounded-lg text-kertas/80 transition hover:bg-segel/25 hover:text-kertas"
          >
            <X size={15} aria-hidden />
          </button>
        </div>
      )}

      {status !== "terhubung" && (
        <p className="text-center text-xs text-kelabu">
          Aksi dikunci sampai koneksi kembali. Tampilan terakhir tetap bisa kamu lihat.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-4">
          <KartuKata kata={p?.kata ?? null} selaluTerbuka={final} />
          <div key={`${view.fase}-${p?.babak ?? 0}`} className="min-w-0">
            {view.fase === "petunjuk" && <FasePetunjuk view={view} />}
            {view.fase === "voting" && <FaseVoting view={view} />}
            {view.fase === "hasil" && <FaseHasil view={view} />}
          </div>
        </div>
        <aside className="min-w-0">
          <DaftarPemain view={view} />
        </aside>
      </div>
    </main>
  );
}
