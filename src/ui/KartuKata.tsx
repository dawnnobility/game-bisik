import { useState, type KeyboardEvent, type ReactElement } from "react";

interface Props {
  kata: string | null;
  selaluTerbuka: boolean;
}

/**
 * Kartu kata rahasia. Tertutup menampilkan punggung kartu; tahan dengan pointer
 * atau keyboard (Space/Enter) untuk mengintip, lepas untuk menutup lagi.
 * Saat hasil final (`selaluTerbuka`), kata tampil permanen.
 */
export function KartuKata({ kata, selaluTerbuka }: Props): ReactElement | null {
  const [ditekan, setDitekan] = useState(false);
  if (kata === null) return null;

  const terbuka = selaluTerbuka || ditekan;

  function tekan(): void {
    if (!selaluTerbuka) setDitekan(true);
  }

  function lepas(): void {
    if (!selaluTerbuka) setDitekan(false);
  }

  function saatTombolTurun(e: KeyboardEvent<HTMLDivElement>): void {
    if (selaluTerbuka) return;
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    if (e.repeat) return;
    setDitekan(true);
  }

  function saatTombolNaik(e: KeyboardEvent<HTMLDivElement>): void {
    if (selaluTerbuka) return;
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    setDitekan(false);
  }

  return (
    <div
      data-testid="kartu-kata"
      data-terbuka={terbuka ? "true" : "false"}
      tabIndex={0}
      role={selaluTerbuka ? "group" : "button"}
      aria-pressed={selaluTerbuka ? undefined : terbuka}
      aria-label={
        selaluTerbuka
          ? `Kata rahasiamu: ${kata}`
          : terbuka
            ? `Kata rahasiamu: ${kata}`
            : "Kartu kata tertutup. Tahan untuk mengintip."
      }
      className="kartu-kata select-none"
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        tekan();
      }}
      onPointerUp={lepas}
      onPointerCancel={lepas}
      onPointerLeave={lepas}
      onKeyDown={saatTombolTurun}
      onKeyUp={saatTombolNaik}
      onBlur={lepas}
      onContextMenu={(e) => e.preventDefault()}
    >
      {terbuka ? (
        <div className="kartu-depan flex h-full min-h-[204px] flex-col items-center justify-center gap-2.5 px-6 py-8 text-tinta sm:min-h-[236px]">
          <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-tinta/50">
            <span aria-hidden className="h-px w-5 bg-tinta/25" />
            Kata rahasiamu
            <span aria-hidden className="h-px w-5 bg-tinta/25" />
          </span>
          <strong
            data-testid="kata"
            className="break-words text-center font-judul text-[clamp(2.9rem,13vw,4.4rem)] font-semibold leading-[0.95] tracking-tight"
          >
            {kata}
          </strong>
          <span className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-tinta/45">
            {selaluTerbuka ? "Permainan selesai — kartu terbuka" : "Tahan terus untuk mengintip"}
          </span>
        </div>
      ) : (
        <div className="kartu-belakang flex h-full min-h-[204px] flex-col items-center justify-center gap-3 px-6 py-8 sm:min-h-[236px]">
          <span className="segel-merk" aria-hidden>
            B
          </span>
          <span className="mt-1 font-judul text-xl font-semibold tracking-tight text-kertas/95">
            Kartu rahasia
          </span>
          <span className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-kertas/60">
            <span className="inline-block h-px w-5 bg-kuningan/50" aria-hidden />
            Tahan untuk mengintip
            <span className="inline-block h-px w-5 bg-kuningan/50" aria-hidden />
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-4 left-5 font-mono text-[9px] uppercase tracking-[0.2em] text-kertas/30"
          >
            Jangan diperlihatkan
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-4 right-5 font-mono text-[9px] uppercase tracking-[0.2em] text-kertas/30"
          >
            Bisik
          </span>
        </div>
      )}
    </div>
  );
}
