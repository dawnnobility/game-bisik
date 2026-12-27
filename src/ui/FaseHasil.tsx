import type { ReactElement } from "react";
import { ArrowRight, Bot, Crown, RotateCcw, Trophy } from "lucide-react";
import { MIN_PEMAIN, type Peran, type RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";
import { TokenNama } from "./Token";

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
      className="berkas animate-naik relative space-y-5 overflow-hidden p-4 sm:p-5"
      aria-label="Fase hasil"
    >
      {h.final && <span aria-hidden className="percik-menang" />}

      <div aria-live="polite" role="status">
        {h.seri ? (
          <div className="flex items-start gap-3 border border-kuningan/20 bg-black/20 px-4 py-3.5 [border-radius:4px_12px_4px_4px]">
            <span className="segel-merk segel-kecil mt-0.5" aria-hidden>
              =
            </span>
            <div>
              <p className="label-mono text-kuningan">Hasil putaran</p>
              <p className="mt-1 font-judul text-[22px] font-semibold leading-tight text-kertas">
                Seri — tidak ada yang tereliminasi.
              </p>
              <p className="mt-1 text-sm text-kelabu">Suara terbagi rata. Lanjut ke babak baru.</p>
            </div>
          </div>
        ) : namaTereliminasi ? (
          <div className="animate-hempas relative overflow-hidden border border-segel/30 bg-gradient-to-br from-[#341612] via-[#241411] to-black/40 px-4 py-4 [border-radius:4px_14px_4px_4px] sm:px-5 sm:py-5">
            <span
              aria-hidden
              className="stempel animate-stempel absolute right-3 top-3 border-segel/80 text-[#f08b79] sm:right-5 sm:top-4"
            >
              Tersingkir
            </span>
            <p className="label-mono text-[#f0a394]">Hasil putaran</p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 pr-20 sm:pr-28">
              <p
                data-testid="eliminasi"
                className="font-judul text-[28px] font-semibold leading-none tracking-tight text-kertas sm:text-[34px]"
              >
                {namaTereliminasi} tereliminasi
              </p>
              {h.peranTerbuka && (
                <span
                  data-testid="peran-terbuka"
                  className={[
                    "lencana",
                    h.peranTerbuka.peran === "mata-mata"
                      ? "lencana-merah"
                      : "lencana-emas",
                  ].join(" ")}
                >
                  {labelPeran(h.peranTerbuka.peran)}
                </span>
              )}
            </div>
          </div>
        ) : null}

        {h.final && (
          <div
            className={[
              "relative mt-3 overflow-hidden border px-4 py-5 text-center [border-radius:4px_16px_4px_4px] sm:px-6 sm:py-6",
              h.pemenang === "mata-mata"
                ? "border-segel/45 bg-gradient-to-b from-segel/25 via-[#28130f] to-black/30"
                : "border-kuningan/45 bg-gradient-to-b from-kuningan/20 via-[#1b3328] to-black/30",
            ].join(" ")}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-8 -top-8 size-36 rounded-full border border-current opacity-10"
            />
            <p className="label-mono text-kuningan-2">Pengumuman akhir</p>
            <h2
              data-testid="pemenang"
              className="animate-hempas mt-2 font-judul text-[clamp(2.1rem,9vw,3rem)] font-semibold leading-[0.95] tracking-tight text-kertas"
            >
              {h.pemenang === "mata-mata" ? "Mata-mata menang" : "Warga menang"}
            </h2>
            {namaMataMata && (
              <p data-testid="nama-mata-mata" className="mt-2.5 text-sm text-kertas/85">
                Mata-mata: <span className="font-semibold text-kertas">{namaMataMata}</span>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <h3 className="label-mono shrink-0 text-kelabu/85">Papan suara</h3>
          <span aria-hidden className="garis-emas w-full" />
        </div>
        <ul className="border border-kuningan/10 bg-black/20 px-3 [border-radius:4px_12px_4px_4px]">
          {h.papan.map((b) => (
            <li key={b.pemilihId} data-testid="baris-suara" className="baris-suara">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-medium text-kertas">{nama(b.pemilihId)}</span>
                {pemainById.get(b.pemilihId)?.bot && (
                  <Bot size={11} className="shrink-0 text-kuningan" aria-label="AI" />
                )}
              </span>
              <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-kelabu">
                <ArrowRight size={13} className="shrink-0 text-kuningan/60" aria-hidden />
                <span
                  className={[
                    "min-w-0 truncate",
                    b.targetId ? "font-medium text-kertas" : "italic text-kelabu",
                  ].join(" ")}
                >
                  {b.targetId ? nama(b.targetId) : "tidak memilih"}
                </span>
                {b.targetId && pemainById.get(b.targetId)?.bot && (
                  <Bot size={11} className="shrink-0 text-kuningan" aria-label="AI" />
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {h.final && (
        <>
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <h3 className="label-mono shrink-0 text-kelabu/85">Kata rahasia</h3>
              <span aria-hidden className="garis-emas w-full" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="relative overflow-hidden border border-kuningan/35 bg-gradient-to-br from-kuningan/10 to-black/25 px-3 py-3.5 text-center [border-radius:4px_12px_4px_4px]">
                <p className="label-mono text-kuningan-2">Kata warga</p>
                <p
                  data-testid="kata-warga"
                  className="mt-1.5 break-words font-judul text-[28px] font-semibold leading-none text-kertas"
                >
                  {h.kataWarga}
                </p>
              </div>
              <div className="relative overflow-hidden border border-segel/40 bg-gradient-to-br from-segel/15 to-black/25 px-3 py-3.5 text-center [border-radius:4px_12px_4px_4px]">
                <p className="label-mono text-[#f0a394]">Kata mata-mata</p>
                <p
                  data-testid="kata-mata-mata"
                  className="mt-1.5 break-words font-judul text-[28px] font-semibold leading-none text-kertas"
                >
                  {h.kataMataMata}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <h3 className="label-mono flex shrink-0 items-center gap-1.5 text-kelabu/85">
                <Trophy size={13} aria-hidden className="text-kuningan" />
                Peringkat
              </h3>
              <span aria-hidden className="garis-emas w-full" />
            </div>
            <ol className="space-y-1.5">
              {peringkat.map(({ x }, idx) => (
                <li
                  key={x.id}
                  data-testid="peringkat"
                  data-player-id={x.id}
                  data-saya={x.id === view.playerId ? "true" : "false"}
                  data-juara={idx === 0 ? "true" : "false"}
                  data-bot={x.bot ? "true" : "false"}
                  className="baris-peringkat animate-kiri"
                  style={{ animationDelay: `${Math.min(idx, 9) * 45}ms` }}
                >
                  <span
                    className={[
                      "tabular grid size-6 shrink-0 place-items-center rounded-md font-mono text-xs font-bold",
                      idx === 0 ? "bg-kuningan text-latar" : "bg-kertas/8 text-kelabu",
                    ].join(" ")}
                    aria-hidden
                  >
                    {idx + 1}
                  </span>
                  <TokenNama nama={x.nama} kecil redup={idx > 0} bot={x.bot} />
                  <span
                    data-testid="peringkat-nama"
                    className="min-w-0 flex-1 truncate text-sm font-semibold text-kertas"
                  >
                    {x.nama}
                    {x.id === view.playerId ? " (Kamu)" : ""}
                  </span>
                  {x.bot && (
                    <span className="lencana lencana-emas shrink-0">
                      <Bot size={10} aria-hidden />
                      AI
                    </span>
                  )}
                  {idx === 0 && (
                    <Crown size={14} aria-hidden className="shrink-0 text-kuningan" />
                  )}
                  <span
                    data-testid="skor-peringkat"
                    className="tabular shrink-0 font-mono text-base font-bold text-kertas"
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

      <div className="space-y-2 border-t border-kuningan/12 pt-4">
        {!h.final ? (
          host ? (
            <button
              type="button"
              onClick={() => kirim({ t: "lanjut" })}
              disabled={nonaktif}
              className="tombol tombol-segel min-h-12 w-full text-base"
            >
              Babak berikutnya
              <ArrowRight size={18} aria-hidden />
            </button>
          ) : (
            <p
              className="berkas-garis flex items-center justify-center gap-2.5 px-4 py-3.5 text-center text-sm text-kelabu"
              role="status"
            >
              <span className="titik-menunggu text-kuningan" aria-hidden>
                <span />
                <span />
                <span />
              </span>
              Menunggu host melanjutkan…
            </p>
          )
        ) : host ? (
          <>
            <button
              type="button"
              onClick={() => kirim({ t: "mainLagi" })}
              disabled={nonaktif || kurang > 0}
              className="tombol tombol-segel min-h-12 w-full text-base"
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
          <p
            className="berkas-garis flex items-center justify-center gap-2.5 px-4 py-3.5 text-center text-sm text-kelabu"
            role="status"
          >
            <span className="titik-menunggu text-kuningan" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            Menunggu host memulai lagi…
          </p>
        )}
      </div>
    </section>
  );
}
