import { useEffect, useState, type ReactElement } from "react";
import { Bot, Check, Vote } from "lucide-react";
import type { PlayerView, RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";
import { TokenNama } from "./Token";

/** Fase voting: pilih pemain yang dicurigai, suara bisa diubah selama fase masih dibuka. */
export function FaseVoting({ view }: { view: RoomView }): ReactElement | null {
  const kirim = useRoom((s) => s.kirim);
  const nonaktif = useRoom((s) => s.status !== "terhubung");
  const p = view.permainan;
  const suaraSaya = p?.suaraSaya ?? null;
  const babak = p?.babak ?? 0;
  const [pilihan, setPilihan] = useState<string | null>(suaraSaya);

  useEffect(() => {
    setPilihan(suaraSaya);
  }, [suaraSaya, babak, view.fase]);

  if (!p) return null;

  const pemainById = new Map(view.pemain.map((x) => [x.id, x]));
  const aktif = p.urutanGiliran
    .map((id) => pemainById.get(id))
    .filter((x): x is PlayerView => x !== undefined);
  const saya = pemainById.get(view.playerId);
  const sayaAktif = aktif.some((x) => x.id === view.playerId);
  const nama = (id: string | null) =>
    id ? (pemainById.get(id)?.nama ?? "Pemain") : null;

  if (!sayaAktif) {
    return (
      <section
        data-testid="fase-voting"
        className="berkas animate-naik space-y-3 p-4 sm:p-5"
        aria-label="Fase voting"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center border border-kuningan/25 bg-kuningan/10 text-kuningan [border-radius:4px_10px_4px_4px]"
          >
            <Vote size={18} />
          </span>
          <div>
            <p className="label-mono text-kuningan">Mode penonton</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-kelabu" role="status">
              {saya?.peserta
                ? "Kamu sudah tereliminasi. Tunggu pemain lain memilih."
                : "Kamu penonton di babak ini. Tunggu pemain lain memilih."}
            </p>
          </div>
        </div>
        <div className="border-t border-kuningan/10 pt-3">
          <p className="text-sm text-kertas">
            <span className="tabular font-mono text-lg font-bold text-kuningan-2">
              {p.sudahBersuara.length}
            </span>{" "}
            dari <span className="tabular font-mono">{aktif.length}</span> pemain sudah memilih.
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/35" aria-hidden>
            <div
              className="h-full rounded-full bg-gradient-to-r from-kuningan to-kuningan-2 transition-[width] duration-500"
              style={{
                width: `${aktif.length > 0 ? (p.sudahBersuara.length / aktif.length) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      </section>
    );
  }

  const target = aktif.filter((x) => x.id !== view.playerId);
  const namaSuaraSaya = nama(suaraSaya);
  const sudahPersen = aktif.length > 0 ? (p.sudahBersuara.length / aktif.length) * 100 : 0;

  function kirimSuara() {
    if (!pilihan || nonaktif) return;
    kirim({ t: "suara", targetId: pilihan });
  }

  return (
    <section
      data-testid="fase-voting"
      className="berkas animate-naik space-y-4 p-4 sm:p-5"
      aria-label="Fase voting"
    >
      <div className="space-y-1.5">
        <p className="label-mono text-kuningan">Berkas kecurigaan</p>
        <h2 className="flex items-center gap-2 font-judul text-[26px] font-semibold leading-none text-kertas">
          <Vote size={19} aria-hidden className="text-kuningan" />
          Siapa mata-matanya?
        </h2>
        <p
          className={[
            "flex items-start gap-2 text-sm leading-relaxed",
            namaSuaraSaya ? "text-kertas" : "text-kelabu",
          ].join(" ")}
          role="status"
          aria-live="polite"
        >
          {namaSuaraSaya && (
            <span
              aria-hidden
              className="mt-1.5 size-1.5 shrink-0 rounded-full bg-kuningan shadow-[0_0_0_3px_rgba(216,168,75,0.18)]"
            />
          )}
          <span>
            {namaSuaraSaya
              ? `Suaramu terkirim untuk ${namaSuaraSaya}. Kamu masih bisa menggantinya.`
              : "Pilih satu pemain, lalu kirim suaramu."}
          </span>
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {target.map((x, i) => {
          const dipilih = pilihan === x.id;
          const terkirim = suaraSaya === x.id;
          return (
            <button
              key={x.id}
              type="button"
              data-testid="pilihan-suara"
              data-dipilih={dipilih ? "true" : "false"}
              data-terkirim={terkirim ? "true" : "false"}
              aria-label={x.bot ? `${x.nama}, AI` : x.nama}
              aria-pressed={dipilih}
              disabled={nonaktif}
              onClick={() => setPilihan(x.id)}
              className="pilihan-suara animate-kiri"
              style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <TokenNama nama={x.nama} kecil bot={x.bot} />
                <span className="truncate text-[15px] font-semibold">{x.nama}</span>
                {x.bot && (
                  <span className="lencana lencana-emas shrink-0">
                    <Bot size={10} aria-hidden />
                    AI
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {terkirim && (
                  <span
                    className="lencana lencana-emas animate-pop"
                    aria-hidden
                  >
                    suaramu
                  </span>
                )}
                {dipilih && (
                  <span className="animate-pop grid size-5 place-items-center rounded-full bg-kuningan text-latar">
                    <Check size={13} strokeWidth={3} aria-hidden />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={kirimSuara}
        disabled={pilihan === null || nonaktif}
        className="tombol tombol-segel min-h-12 w-full text-base"
      >
        <Vote size={17} aria-hidden />
        Kirim suara
      </button>

      <div className="space-y-2 border-t border-kuningan/10 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="label-mono text-kelabu/80">Pemilih</p>
          <span className="tabular font-mono text-[11px] text-kelabu/80">
            {p.sudahBersuara.length} dari {aktif.length}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-black/35" aria-hidden>
          <div
            className="h-full rounded-full bg-gradient-to-r from-kuningan to-kuningan-2 transition-[width] duration-500"
            style={{ width: `${sudahPersen}%` }}
          />
        </div>
        <ul className="flex flex-wrap gap-1.5">
          {aktif.map((x) => {
            const sudah = p.sudahBersuara.includes(x.id);
            return (
              <li
                key={x.id}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  sudah
                    ? "border-kuningan/30 bg-kuningan/15 text-kuningan-2"
                    : "border-kelabu/15 bg-beludru/40 text-kelabu",
                ].join(" ")}
              >
                <span
                  aria-hidden
                  className={[
                    "size-1.5 rounded-full",
                    sudah ? "bg-kuningan" : "bg-kelabu/40",
                  ].join(" ")}
                />
                {x.nama} · {sudah ? "sudah memilih" : "belum memilih"}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
