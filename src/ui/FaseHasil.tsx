import type { ReactElement } from "react";
import { ArrowRight, RotateCcw, Trophy } from "lucide-react";
import { MIN_PEMAIN, type Peran, type RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";

function labelPeran(peran: Peran): string {
  return peran === "mata-mata" ? "Mata-mata" : "Warga";
}

/** Fase hasil: papan suara, eliminasi atau seri, pengumuman pemenang, peringkat, dan tombol host. */
export function FaseHasil({ view }: { view: RoomView }): ReactElement | null {
  const kirim = useRoom((s) => s.kirim);
  const nonaktif = useRoom((s) => s.status !== "terhubung");
  const p = view.permainan;
  const h = p?.hasil;
  if (!p || !h) return null;

  const pemainById = new Map(view.pemain.map((x) => [x.id, x]));
  const nama = (id: string | null) => (id ? (pemainById.get(id)?.nama ?? "Pemain") : null);
  const host = view.playerId === view.hostId;
  const terhubung = view.pemain.filter((x) => x.terhubung).length;
  const kurang = Math.max(0, MIN_PEMAIN - terhubung);

  const peringkat = view.pemain
    .map((x, i) => ({ x, i }))
    .sort((a, b) => b.x.skor - a.x.skor || a.i - b.i);

  const namaTereliminasi = nama(h.tereliminasiId);
  const namaMataMata = nama(h.mataMataId);

  return (
    <section
      data-testid="fase-hasil"
      className="animate-naik space-y-4 rounded-2xl border border-beludru bg-latar-2 p-4 shadow-xl shadow-black/25 sm:p-5"
      aria-label="Fase hasil"
    >
      <div aria-live="polite" role="status" className="space-y-1.5">
        {h.seri ? (
          <p className="font-judul text-xl font-semibold text-kertas">
            Seri — tidak ada yang tereliminasi.
          </p>
        ) : namaTereliminasi ? (
          <div className="flex flex-wrap items-center gap-2">
            <p data-testid="eliminasi" className="font-judul text-xl font-semibold text-kertas">
              {namaTereliminasi} tereliminasi
            </p>
            {h.peranTerbuka && (
              <span
                data-testid="peran-terbuka"
                className={[
                  "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  h.peranTerbuka.peran === "mata-mata"
                    ? "bg-segel/25 text-kertas"
                    : "bg-kuningan/15 text-kuningan",
                ].join(" ")}
              >
                {labelPeran(h.peranTerbuka.peran)}
              </span>
            )}
          </div>
        ) : null}

        {h.final && (
          <div className="space-y-1 pt-1">
            <h2
              data-testid="pemenang"
              className="font-judul text-3xl font-semibold leading-tight text-kertas"
            >
              {h.pemenang === "mata-mata" ? "Mata-mata menang" : "Warga menang"}
            </h2>
            {namaMataMata && (
              <p data-testid="nama-mata-mata" className="text-sm text-kertas">
                Mata-mata: <span className="font-semibold">{namaMataMata}</span>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-kelabu">
          Papan suara
        </h3>
        <ul className="space-y-1.5">
          {h.papan.map((b) => (
            <li
              key={b.pemilihId}
              data-testid="baris-suara"
              className="flex items-center justify-between gap-3 rounded-xl border border-beludru/70 bg-beludru/20 px-3 py-2 text-sm"
            >
              <span className="truncate font-medium text-kertas">{nama(b.pemilihId)}</span>
              <span className="flex min-w-0 items-center gap-1.5 text-kelabu" aria-hidden>
                <ArrowRight size={13} className="shrink-0" />
              </span>
              <span
                className={[
                  "min-w-0 flex-1 truncate text-right",
                  b.targetId ? "font-medium text-kertas" : "italic text-kelabu",
                ].join(" ")}
              >
                {b.targetId ? nama(b.targetId) : "tidak memilih"}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {h.final && (
        <>
          <div className="space-y-2">
            <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-kelabu">
              Kata rahasia
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-kuningan/30 bg-latar p-3 text-center">
                <p className="text-xs text-kelabu">Kata warga</p>
                <p
                  data-testid="kata-warga"
                  className="mt-1 break-words font-judul text-2xl font-semibold text-kertas"
                >
                  {h.kataWarga}
                </p>
              </div>
              <div className="rounded-xl border border-segel/45 bg-latar p-3 text-center">
                <p className="text-xs text-kelabu">Kata mata-mata</p>
                <p
                  data-testid="kata-mata-mata"
                  className="mt-1 break-words font-judul text-2xl font-semibold text-kertas"
                >
                  {h.kataMataMata}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-kelabu">
              <Trophy size={14} aria-hidden className="text-kuningan" />
              Peringkat
            </h3>
            <ol className="space-y-1.5">
              {peringkat.map(({ x }, idx) => (
                <li
                  key={x.id}
                  data-testid="peringkat"
                  data-player-id={x.id}
                  className="flex items-center gap-3 rounded-xl border border-beludru/70 bg-beludru/20 px-3 py-2"
                >
                  <span className="tabular w-5 shrink-0 text-center font-mono text-sm font-semibold text-kuningan">
                    {idx + 1}
                  </span>
                  <span
                    data-testid="peringkat-nama"
                    className="min-w-0 flex-1 truncate text-sm font-medium text-kertas"
                  >
                    {x.nama}
                    {x.id === view.playerId ? " (Kamu)" : ""}
                  </span>
                  <span
                    data-testid="skor-peringkat"
                    className="tabular shrink-0 font-mono text-base font-semibold text-kertas"
                    aria-label={`Skor ${x.skor}`}
                  >
                    {x.skor}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      <div className="space-y-2 border-t border-beludru/70 pt-4">
        {!h.final ? (
          host ? (
            <button
              type="button"
              onClick={() => kirim({ t: "lanjut" })}
              disabled={nonaktif}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Babak berikutnya
              <ArrowRight size={18} aria-hidden />
            </button>
          ) : (
            <p className="text-center text-sm text-kelabu" role="status">
              Menunggu host melanjutkan…
            </p>
          )
        ) : host ? (
          <>
            <button
              type="button"
              onClick={() => kirim({ t: "mainLagi" })}
              disabled={nonaktif || kurang > 0}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-beludru disabled:text-kelabu"
            >
              <RotateCcw size={17} aria-hidden />
              Main lagi
            </button>
            {kurang > 0 && (
              <p className="text-center text-sm text-kelabu" role="status">
                Butuh {kurang} pemain terhubung lagi untuk main lagi.
              </p>
            )}
          </>
        ) : (
          <p className="text-center text-sm text-kelabu" role="status">
            Menunggu host memulai lagi…
          </p>
        )}
      </div>
    </section>
  );
}
