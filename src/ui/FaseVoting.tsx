import { useEffect, useState, type ReactElement } from "react";
import { Check, Vote } from "lucide-react";
import type { PlayerView, RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";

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
        className="animate-naik space-y-3 rounded-2xl border border-beludru bg-latar-2 p-4 shadow-xl shadow-black/25 sm:p-5"
        aria-label="Fase voting"
      >
        <p className="text-sm leading-relaxed text-kelabu" role="status">
          {saya?.peserta
            ? "Kamu sudah tereliminasi. Tunggu pemain lain memilih."
            : "Kamu penonton di babak ini. Tunggu pemain lain memilih."}
        </p>
        <p className="text-sm text-kertas">
          <span className="tabular font-mono text-kuningan">{p.sudahBersuara.length}</span> dari{" "}
          <span className="tabular font-mono">{aktif.length}</span> pemain sudah memilih.
        </p>
      </section>
    );
  }

  const target = aktif.filter((x) => x.id !== view.playerId);
  const namaSuaraSaya = nama(suaraSaya);

  function kirimSuara() {
    if (!pilihan || nonaktif) return;
    kirim({ t: "suara", targetId: pilihan });
  }

  return (
    <section
      data-testid="fase-voting"
      className="animate-naik space-y-4 rounded-2xl border border-beludru bg-latar-2 p-4 shadow-xl shadow-black/25 sm:p-5"
      aria-label="Fase voting"
    >
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 font-judul text-xl font-semibold text-kertas">
          <Vote size={18} aria-hidden className="text-kuningan" />
          Siapa mata-matanya?
        </h2>
        <p className="text-sm leading-relaxed text-kelabu" role="status" aria-live="polite">
          {namaSuaraSaya
            ? `Suaramu terkirim untuk ${namaSuaraSaya}. Kamu masih bisa menggantinya.`
            : "Pilih satu pemain, lalu kirim suaramu."}
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {target.map((x) => {
          const dipilih = pilihan === x.id;
          const terkirim = suaraSaya === x.id;
          return (
            <button
              key={x.id}
              type="button"
              data-testid="pilihan-suara"
              aria-label={x.nama}
              aria-pressed={dipilih}
              disabled={nonaktif}
              onClick={() => setPilihan(x.id)}
              className={[
                "flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-base font-medium transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60",
                dipilih
                  ? "border-kuningan bg-kuningan/15 text-kertas"
                  : "border-beludru bg-latar text-kertas hover:border-kuningan/40",
              ].join(" ")}
            >
              <span className="truncate">{x.nama}</span>
              <span className="flex shrink-0 items-center gap-1">
                {terkirim && (
                  <span
                    className="rounded-full bg-kuningan/20 px-2 py-0.5 text-[11px] font-semibold text-kuningan"
                    aria-hidden
                  >
                    suaramu
                  </span>
                )}
                {dipilih && (
                  <span className="grid size-5 place-items-center rounded-full bg-kuningan text-latar">
                    <Check size={13} aria-hidden />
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
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-beludru disabled:text-kelabu"
      >
        <Vote size={17} aria-hidden />
        Kirim suara
      </button>

      <div className="space-y-1.5 border-t border-beludru/70 pt-3">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-kelabu">
          Pemilih
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {aktif.map((x) => {
            const sudah = p.sudahBersuara.includes(x.id);
            return (
              <li
                key={x.id}
                className={[
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  sudah ? "bg-kuningan/15 text-kuningan" : "bg-beludru/40 text-kelabu",
                ].join(" ")}
              >
                {x.nama} · {sudah ? "sudah memilih" : "belum memilih"}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
