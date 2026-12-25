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

  return (
    <section
      data-testid="pita-fase"
      className="rounded-2xl border border-beludru bg-latar-2/85 px-4 py-3 shadow-lg shadow-black/20 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <p
          aria-live="polite"
          aria-atomic="true"
          className="font-judul text-lg font-semibold text-kertas sm:text-xl"
        >
          {`Babak ${babak} · ${LABEL_FASE[fase]}`}
        </p>
        {batasWaktu !== null && (
          <span
            role="timer"
            aria-label="Sisa waktu"
            className={[
              "tabular min-w-[3.2rem] text-right font-mono text-base font-semibold sm:text-lg",
              mendesak ? "text-segel" : "text-kuningan",
            ].join(" ")}
          >
            {sisaTampil !== null && sisaTampil > 0 ? teksTampil : "menunggu…"}
          </span>
        )}
      </div>
      {batasWaktu !== null && (
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-beludru" aria-hidden>
          <div
            className={[
              "h-full rounded-full transition-[width] duration-300 ease-linear",
              mendesak ? "bg-segel" : "bg-kuningan",
            ].join(" ")}
            style={{ width: `${persen}%` }}
          />
        </div>
      )}
    </section>
  );
}
