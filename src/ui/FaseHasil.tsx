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
  const menangSpy = h.pemenang === "mata-mata";

  return (
    <section
      data-testid="fase-hasil"
      className="panel animate-naik relative space-y-5 overflow-hidden p-4 sm:p-5"
      aria-label="Fase hasil"
    >
      {h.final && <span aria-hidden className="percik-menang" />}

      <div aria-live="polite" role="status" className="relative space-y-3">
        {h.final && (
          <div
            className={[
              "pengumuman animate-hempas",
              menangSpy ? "pengumuman-spy" : "pengumuman-warga",
            ].join(" ")}
          >
            <span
              aria-hidden
              className={[
                "stempel absolute left-4 top-4 sm:left-5 sm:top-5",
                menangSpy ? "text-[#ffc4b8]" : "text-kuningan-2",
              ].join(" ")}
            >
              Selesai
            </span>
            <p
              className={[
                "eyebrow mt-6",
                menangSpy ? "text-[#ffb3a4]" : "text-kuningan",
              ].join(" ")}
            >
              Pengumuman akhir
            </p>
            <h2
              data-testid="pemenang"
              className="display animate-hempas mt-3 text-[clamp(2.7rem,12vw,4.2rem)] text-kertas"
            >
              {menangSpy ? "Mata-mata menang" : "Warga menang"}
            </h2>
            {namaMataMata && (
              <p
                data-testid="nama-mata-mata"
                className="relative mt-3.5 inline-flex items-center gap-2 rounded-full border border-kertas/20 bg-black/25 px-3.5 py-1.5 text-sm text-kertas/90"
              >
                <span
                  aria-hidden
                  className={[
                    "size-2 rounded-full",
                    menangSpy ? "bg-segel" : "bg-kuningan",
                  ].join(" ")}
                />
                Mata-mata: <span className="font-bold text-kertas">{namaMataMata}</span>
              </p>
            )}
          </div>
        )}

        {h.seri ? (
          <div className="flex items-start gap-3 rounded-[14px_14px_14px_4px] border border-kuningan/25 bg-black/25 px-4 py-3.5">
            <span className="segel-merk segel-kecil mt-0.5" aria-hidden>
              =
            </span>
            <div>
              <p className="eyebrow text-kuningan">Hasil putaran</p>
              <p className="mt-1.5 font-judul text-[23px] font-black leading-[1.08] text-kertas">
                Seri — tidak ada yang tereliminasi.
              </p>
              <p className="mt-1.5 text-sm text-kelabu">
                Suara terbagi rata. Lanjut ke babak baru.
              </p>
            </div>
          </div>
        ) : namaTereliminasi ? (
          <div
            className={[
              "animate-hempas relative overflow-hidden rounded-[16px_16px_16px_4px] border border-segel/35 bg-gradient-to-br from-[#3b1712] via-[#261411] to-black/40",
              h.final ? "px-4 py-3.5" : "px-4 py-4 sm:px-5 sm:py-5",
            ].join(" ")}
          >
            <span
              aria-hidden
              className="stempel absolute right-3 top-3 border-segel/70 text-[#f08b79] sm:right-4 sm:top-4"
            >
              Tersingkir
            </span>
            <p className="eyebrow text-[#f0a394]">Hasil putaran</p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 pr-24 sm:pr-28">
              <p
                data-testid="eliminasi"
                className={[
                  "font-judul font-black leading-none tracking-tight text-kertas",
                  h.final ? "text-[24px] sm:text-[28px]" : "text-[28px] sm:text-[36px]",
                ].join(" ")}
              >
                {namaTereliminasi} tereliminasi
              </p>
              {h.peranTerbuka && (
                <span
                  data-testid="peran-terbuka"
                  className={[
                    "tag shrink-0",
                    h.peranTerbuka.peran === "mata-mata"
                      ? "tag-merah"
                      : "tag-emas",
                  ].join(" ")}
                >
                  {labelPeran(h.peranTerbuka.peran)}
                </span>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <h3 className="eyebrow shrink-0 text-kelabu/85">Papan suara</h3>
          <span aria-hidden className="h-px flex-1 bg-kuningan/20" />
        </div>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {h.papan.map((b) => (
            <li key={b.pemilihId} data-testid="baris-suara" className="baris-suara">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-kertas">
                  {nama(b.pemilihId)}
                </span>
                {pemainById.get(b.pemilihId)?.bot && (
                  <Bot size={11} className="shrink-0 text-kuningan" aria-label="AI" />
                )}
              </span>
              <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 text-kelabu">
                <ArrowRight size={13} className="shrink-0 text-kuningan/60" aria-hidden />
                <span
                  className={[
                    "min-w-0 truncate text-sm",
                    b.targetId ? "font-semibold text-kertas" : "italic text-kelabu",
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
              <h3 className="eyebrow shrink-0 text-kelabu/85">Kata rahasia</h3>
              <span aria-hidden className="h-px flex-1 bg-kuningan/20" />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="papan-kata papan-kata-warga">
                <p className="eyebrow eyebrow-kertas">Kata warga</p>
                <p
                  data-testid="kata-warga"
                  className="display mt-2 break-words text-[2.35rem] text-tinta"
                >
                  {h.kataWarga}
                </p>
              </div>
              <div className="papan-kata papan-kata-spy">
                <p className="eyebrow text-[#ffe0d8]/75">Kata mata-mata</p>
                <p
                  data-testid="kata-mata-mata"
                  className="display mt-2 break-words text-[2.35rem] text-[#fff6e4]"
                >
                  {h.kataMataMata}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <h3 className="eyebrow flex shrink-0 items-center gap-1.5 text-kelabu/85">
                <Trophy size={13} aria-hidden className="text-kuningan" />
                Peringkat
              </h3>
              <span aria-hidden className="h-px flex-1 bg-kuningan/20" />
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
                      "nomor-juara tabular",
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
                  {x.id === h.mataMataId && (
                    <span className="tag tag-merah shrink-0">Mata-mata</span>
                  )}
                  {x.bot && (
                    <span className="tag tag-ai shrink-0">
                      <Bot size={10} aria-hidden />
                      AI
                    </span>
                  )}
                  {idx === 0 && (
                    <Crown size={14} aria-hidden className="shrink-0 text-kuningan" />
                  )}
                  <span
                    data-testid="skor-peringkat"
                    className="tabular shrink-0 font-mono text-base font-extrabold text-kertas"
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
              className="btn btn-segel min-h-12 w-full text-base"
            >
              Babak berikutnya
              <ArrowRight size={18} aria-hidden />
            </button>
          ) : (
            <p
              className="flex items-center justify-center gap-2.5 rounded-[12px_12px_12px_4px] border border-dashed border-kuningan/20 px-4 py-3.5 text-center text-sm text-kelabu"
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
              className="btn btn-segel min-h-12 w-full text-base"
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
            className="flex items-center justify-center gap-2.5 rounded-[12px_12px_12px_4px] border border-dashed border-kuningan/20 px-4 py-3.5 text-center text-sm text-kelabu"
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
