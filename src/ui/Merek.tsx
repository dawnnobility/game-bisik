import type { ReactElement, ReactNode } from "react";
import { Hash } from "lucide-react";

/** Segel lilin merah dengan huruf B, ikon merek Bisik. */
export function Segel({ besar = false }: { besar?: boolean }): ReactElement {
  return (
    <span className={`segel-merk ${besar ? "segel-besar" : ""}`} aria-hidden>
      B
    </span>
  );
}

/** Merek ringkas untuk bilah atas layar permainan dan lobby. */
export function Merek({
  kode,
  children,
}: {
  kode?: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-[9px_9px_9px_2px] border border-kuningan/50 bg-segel-2 text-[15px] font-black leading-none text-kertas-teks shadow-[0_2px_0_var(--color-segel-tua)]"
      >
        B
      </span>
      <span className="font-judul text-[20px] font-black italic leading-none tracking-tight text-kertas">
        Bisik
      </span>
      {kode && (
        <span className="chip-room ml-0.5">
          <Hash size={12} aria-hidden />
          {kode}
        </span>
      )}
      {children}
    </div>
  );
}
