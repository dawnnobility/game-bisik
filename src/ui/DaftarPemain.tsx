import { Bot, Crown, Users } from "lucide-react";
import type { ReactElement } from "react";
import type { RoomView } from "../../shared/protocol";
import { TokenNama } from "./Token";

/** Daftar semua pemain beserta skor dan statusnya. */
export function DaftarPemain({ view }: { view: RoomView }): ReactElement {
  const p = view.permainan;
  const sudahBersuara = new Set(p?.sudahBersuara ?? []);
  const giliran = view.fase === "petunjuk" ? p?.giliranSekarang : null;
  const terhubung = view.pemain.filter((x) => x.terhubung).length;

  return (
    <section
      data-testid="daftar-pemain"
      className="panel p-4 sm:p-5"
      aria-label="Daftar pemain"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow text-kuningan">Berkas peserta</p>
          <h2 className="mt-1.5 flex items-center gap-2 font-judul text-[26px] font-black leading-none text-kertas">
            <Users size={18} aria-hidden className="text-kuningan" />
            Pemain
          </h2>
        </div>
        <span
          className="tabular rounded-full border border-kuningan/20 bg-kuningan/8 px-2.5 py-1 font-mono text-[11px] font-bold text-kuningan-2"
          aria-label={`${terhubung} dari ${view.pemain.length} pemain terhubung`}
        >
          {terhubung}/{view.pemain.length}
        </span>
      </div>

      <ul className="mt-4 space-y-1.5">
        {view.pemain.map((x) => {
          const saya = x.id === view.playerId;
          const dapatGiliran = giliran === x.id;
          const sudahMemilih = sudahBersuara.has(x.id);
          return (
            <li
              key={x.id}
              data-testid="pemain-game"
              data-player-id={x.id}
              className="baris-pemain baris-pemain-kolom animate-kiri"
              data-saya={saya ? "true" : "false"}
              data-giliran={dapatGiliran ? "true" : "false"}
              data-tereliminasi={x.tereliminasi ? "true" : "false"}
              data-redup={!x.terhubung ? "true" : "false"}
              data-bot={x.bot ? "true" : "false"}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {dapatGiliran && (
                    <span className="titik-giliran size-2 shrink-0 rounded-full bg-kuningan" aria-hidden />
                  )}
                  <TokenNama nama={x.nama} kecil redup={!x.terhubung || x.tereliminasi} bot={x.bot} />
                  <span
                    data-testid="nama-pemain"
                    className={[
                      "truncate text-sm font-semibold",
                      x.terhubung ? "text-kertas" : "text-kelabu",
                      x.tereliminasi ? "line-through decoration-kelabu/60" : "",
                    ].join(" ")}
                  >
                    {x.nama}
                  </span>
                  {x.bot && (
                    <span className="tag tag-ai shrink-0">
                      <Bot size={10} aria-hidden />
                      AI
                    </span>
                  )}
                  {saya && <span className="tag tag-emas shrink-0">Kamu</span>}
                </div>
                <span
                  key={x.skor}
                  data-testid="skor-pemain"
                  className="tabular animate-pop shrink-0 font-mono text-base font-extrabold text-kuningan-2"
                  aria-label={`Skor ${x.skor}`}
                >
                  {x.skor}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-[36px]">
                {x.host && (
                  <span className="tag tag-emas">
                    <Crown size={10} aria-hidden />
                    Host
                  </span>
                )}
                {dapatGiliran && <span className="tag tag-emas">Giliran sekarang</span>}
                {view.fase === "voting" && !x.tereliminasi && (
                  <span className={sudahMemilih ? "tag tag-emas" : "tag"}>
                    {sudahMemilih ? "sudah memilih" : "belum memilih"}
                  </span>
                )}
                {x.tereliminasi && <span className="tag tag-merah">Tereliminasi</span>}
                {!x.terhubung && <span className="tag tag-merah">Terputus</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
