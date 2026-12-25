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
        <div className="kartu-depan flex h-full min-h-[190px] flex-col items-center justify-center gap-2 px-5 py-8 text-tinta sm:min-h-[230px]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-tinta/55">
            Kata rahasiamu
          </span>
          <strong
            data-testid="kata"
            className="break-words text-center font-judul text-5xl font-semibold leading-tight tracking-tight sm:text-6xl"
          >
            {kata}
          </strong>
          <span className="text-xs text-tinta/60">
            {selaluTerbuka ? "Permainan selesai — kartu terbuka" : "Tahan terus untuk mengintip"}
          </span>
        </div>
      ) : (
        <div className="kartu-belakang flex h-full min-h-[190px] flex-col items-center justify-center gap-3 px-5 py-8 sm:min-h-[230px]">
          <span className="segel-merk font-judul text-3xl font-semibold" aria-hidden>
            B
          </span>
          <span className="font-judul text-lg font-medium text-kertas/90">Kartu rahasia</span>
          <span className="flex items-center gap-2 text-sm text-kertas/65">
            <span className="inline-block h-px w-6 bg-kuningan/50" aria-hidden />
            Tahan untuk mengintip
            <span className="inline-block h-px w-6 bg-kuningan/50" aria-hidden />
          </span>
        </div>
      )}
    </div>
  );
}
