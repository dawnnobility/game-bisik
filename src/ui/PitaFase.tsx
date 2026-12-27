import { useEffect, useState, type ReactElement } from "react";
import {
  BATAS_GILIRAN_MS,
  BATAS_VOTING_MS,
  type Fase,
} from "../../shared/protocol";
import { formatSisa, hitungSisaMs } from "../lib/format";

interface Props {
  babak: number;
  fase: Fase;
  batasWaktu: number | null;
  sekarang: number;
}

const LABEL_FASE: Record<Fase, string> = {
  lobby: "Lobby",
  petunjuk: "Petunjuk",
  voting: "Voting",
  hasil: "Hasil",
};

const URUTAN: Fase[] = ["petunjuk", "voting", "hasil"];

interface Detik {
  identitas: string;
  teks: string;
  sisa: number;
}

/**
 * Pita fase: nama babak & fase, garis waktu tipis, dan hitung mundur.
 * Hitung mundur hanya tampilan — fase tidak pernah dimajukan dari klien.
 */
export function PitaFase({ babak, fase, batasWaktu, sekarang }: Props): ReactElement {
  const identitas = `${batasWaktu ?? "null"}|${sekarang}`;
  const [detik, setDetik] = useState<Detik | null>(null);

  useEffect(() => {
    if (batasWaktu === null) {
      setDetik(null);
      return;
    }
    const mulaiPerformance = performance.now();
    const hitung = () => {
      const sisa = hitungSisaMs(batasWaktu, sekarang, performance.now() - mulaiPerformance);
      const teks = formatSisa(sisa);
      setDetik((lama) =>
        lama && lama.identitas === identitas && lama.sisa === sisa && lama.teks === teks
          ? lama
          : { identitas, teks, sisa },
      );
    };
    hitung();
    const id = setInterval(hitung, 250);
    return () => clearInterval(id);
  }, [batasWaktu, sekarang, identitas]);

  let sisaTampil: number | null = null;
  let teksTampil = "";
  if (batasWaktu !== null) {
    if (detik && detik.identitas === identitas) {
      sisaTampil = detik.sisa;
      teksTampil = detik.teks;
    } else {
      sisaTampil = hitungSisaMs(batasWaktu, sekarang, 0);
      teksTampil = formatSisa(sisaTampil);
    }
  }

  const totalMs = fase === "voting" ? BATAS_VOTING_MS : BATAS_GILIRAN_MS;
  const persen =
    sisaTampil === null ? 0 : Math.min(100, Math.max(0, (sisaTampil / totalMs) * 100));
  const mendesak = sisaTampil !== null && sisaTampil <= 10_000;
  const indeksFase = URUTAN.indexOf(fase);

  return (
    <section
      data-testid="pita-fase"
      data-fase={fase}
      className="pita-fase px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-kelabu/75">Fase sekarang</p>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="mt-1 truncate font-judul text-[24px] font-black leading-none tracking-tight text-kertas sm:text-[27px]"
          >
            {`Babak ${babak} · ${LABEL_FASE[fase]}`}
          </p>
        </div>

        {batasWaktu !== null && (
          <span
            role="timer"
            aria-label="Sisa waktu"
            className={[
              "tabular inline-flex min-w-[4.6rem] shrink-0 items-center justify-center rounded-[10px_10px_10px_3px] border px-2.5 py-2 font-mono text-base font-extrabold leading-none sm:text-lg",
              mendesak
                ? "mendesak border-segel/60 bg-segel/20 text-[#ffc4b8]"
                : "border-kuningan/35 bg-kuningan/12 text-kuningan-2",
            ].join(" ")}
          >
            {sisaTampil !== null && sisaTampil > 0 ? teksTampil : "menunggu…"}
          </span>
        )}
      </div>

      {batasWaktu !== null && (
        <div
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/35 ring-1 ring-inset ring-white/5"
          aria-hidden
        >
          <div
            className={[
              "h-full rounded-full transition-[width] duration-300 ease-linear",
              mendesak ? "garis-waktu bg-segel" : "garis-waktu bg-gradient-to-r from-kuningan to-kuningan-2",
            ].join(" ")}
            style={{ width: `${persen}%` }}
          />
        </div>
      )}

      <div className="langkah-fase mt-3.5" aria-hidden>
        {URUTAN.map((f, i) => (
          <div key={f} className="flex flex-1 flex-col gap-1.5">
            <span
              className="langkah-titik"
              data-aktif={f === fase ? "true" : "false"}
              data-lewat={indeksFase > i ? "true" : "false"}
            />
            <span
              data-label={`${String(i + 1).padStart(2, "0")} ${LABEL_FASE[f]}`}
              className={[
                "langkah-nama font-mono text-[9px] font-bold uppercase tracking-[0.16em]",
                f === fase ? "text-kuningan-2" : "text-kelabu/50",
              ].join(" ")}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
