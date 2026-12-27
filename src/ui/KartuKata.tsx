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
      data-tetap={selaluTerbuka ? "true" : "false"}
      tabIndex={selaluTerbuka ? -1 : 0}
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
        <div className="kartu-depan relative flex h-full min-h-[214px] flex-col justify-between px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex items-center justify-between gap-3">
            <span className="eyebrow eyebrow-kertas">Kata rahasiamu</span>
            <span className="stempel text-segel-3" aria-hidden>
              {selaluTerbuka ? "Terbuka" : "Terlihat"}
            </span>
          </div>

          <div className="py-4 text-center">
            <p
              data-testid="kata"
              className="display break-words text-[clamp(2.9rem,12vw,4.6rem)] text-tinta"
            >
              {kata}
            </p>
          </div>

          <p className="text-center text-[13px] leading-snug text-tinta">
            {selaluTerbuka
              ? "Kata rahasiamu terbuka setelah permainan selesai."
              : "Tahan terus untuk mengintip. Lepas untuk menutup lagi."}
          </p>
        </div>
      ) : (
        <div className="kartu-belakang relative flex min-h-[214px] flex-col justify-between overflow-hidden px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <span className="stempel text-kuningan-2/90">Rahasia</span>
            <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-kertas/65">
              Bisik
            </span>
          </div>

          <div className="relative py-4 text-center">
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 size-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-kuningan/25 sm:size-36"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-kuningan/25 sm:size-28"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-judul text-[6.5rem] font-black italic leading-none text-kuningan/12"
            >
              B
            </span>
            <p className="relative font-judul text-[1.75rem] font-black italic leading-none text-kertas sm:text-[2rem]">
              Tahan untuk mengintip
            </p>
            <p className="relative mt-2 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-kertas/70">
              Cuma untuk matamu
            </p>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-kertas/65">
              Jangan diperlihatkan
            </span>
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-kertas/65">
              Tahan
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
