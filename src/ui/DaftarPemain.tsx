import { Crown, Users } from "lucide-react";
import type { ReactElement } from "react";
import type { RoomView } from "../../shared/protocol";

/** Daftar semua pemain beserta skor dan statusnya. */
export function DaftarPemain({ view }: { view: RoomView }): ReactElement {
  const p = view.permainan;
  const sudahBersuara = new Set(p?.sudahBersuara ?? []);
  const giliran = view.fase === "petunjuk" ? p?.giliranSekarang : null;

  return (
    <section
      data-testid="daftar-pemain"
      className="rounded-2xl border border-beludru bg-latar-2/85 p-4"
      aria-label="Daftar pemain"
    >
      <h2 className="flex items-center gap-2 font-judul text-xl font-semibold text-kertas">
        <Users size={18} aria-hidden className="text-kuningan" />
        Pemain
      </h2>
      <ul className="mt-3 space-y-1.5">
        {view.pemain.map((x) => {
          const saya = x.id === view.playerId;
          const dapatGiliran = giliran === x.id;
          const sudahMemilih = sudahBersuara.has(x.id);
          return (
            <li
              key={x.id}
              data-testid="pemain-game"
              data-player-id={x.id}
              className={[
                "rounded-xl border px-3 py-2 transition-colors",
                dapatGiliran
                  ? "giliran-bernapas border-kuningan/60 bg-kuningan/10"
                  : "border-beludru/70 bg-beludru/20",
                !x.terhubung ? "opacity-70" : "",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  {dapatGiliran && (
                    <span
                      className="titik-giliran size-2 shrink-0 rounded-full bg-kuningan"
                      aria-hidden
                    />
                  )}
                  <span
                    data-testid="nama-pemain"
                    className={[
                      "truncate text-sm font-medium",
                      x.terhubung ? "text-kertas" : "text-kelabu",
                      x.tereliminasi ? "line-through decoration-kelabu/60" : "",
                    ].join(" ")}
                  >
                    {x.nama}
                  </span>
                  {saya && (
                    <span className="shrink-0 rounded-full bg-kertas/10 px-1.5 py-0.5 text-[10px] font-medium text-kertas">
                      Kamu
                    </span>
                  )}
                </div>
                <span
                  data-testid="skor-pemain"
                  className="tabular shrink-0 font-mono text-sm font-semibold text-kuningan"
                  aria-label={`Skor ${x.skor}`}
                >
                  {x.skor}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                {x.host && (
                  <span className="flex items-center gap-1 rounded-full bg-kuningan/15 px-1.5 py-0.5 font-semibold text-kuningan">
                    <Crown size={10} aria-hidden />
                    Host
                  </span>
                )}
                {!x.terhubung && (
                  <span className="rounded-full bg-latar/70 px-1.5 py-0.5 text-kelabu">
                    Terputus
                  </span>
                )}
                {x.tereliminasi && (
                  <span className="rounded-full bg-segel/20 px-1.5 py-0.5 font-medium text-kertas">
                    Tereliminasi
                  </span>
                )}
                {dapatGiliran && (
                  <span className="rounded-full bg-kuningan/20 px-1.5 py-0.5 font-medium text-kuningan">
                    Giliran sekarang
                  </span>
                )}
                {view.fase === "voting" && x.peserta && !x.tereliminasi && (
                  <span
                    className={
                      sudahMemilih
                        ? "rounded-full bg-kuningan/15 px-1.5 py-0.5 font-medium text-kuningan"
                        : "rounded-full bg-beludru/60 px-1.5 py-0.5 text-kelabu"
                    }
                  >
                    {sudahMemilih ? "sudah memilih" : "belum memilih"}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
