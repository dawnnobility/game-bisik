import { Wifi, WifiOff } from "lucide-react";
import { useRoom } from "../store/useRoom";

/** Pita status koneksi: offline, menyambung ulang, atau indikator kecil saat terhubung. */
export function StatusKoneksi() {
  const status = useRoom((s) => s.status);
  const pernah = useRoom((s) => s.pernah);

  if (status === "offline") {
    return (
      <div
        role="alert"
        className="flex items-center gap-2 rounded-xl border border-segel/50 bg-segel/15 px-3 py-2 text-sm font-medium text-kertas"
      >
        <WifiOff size={16} aria-hidden className="shrink-0 text-segel" />
        <span>Kamu sedang offline — sambungkan lagi untuk lanjut main</span>
      </div>
    );
  }

  if (status === "berhenti") return null;

  if (status === "terputus" || (status === "menyambung" && pernah)) {
    return (
      <div
        role="status"
        className="flex items-center gap-2 rounded-xl border border-kuningan/40 bg-kuningan/10 px-3 py-2 text-sm font-medium text-kuningan"
      >
        <span
          aria-hidden
          className="size-2 animate-pulse rounded-full bg-kuningan motion-reduce:animate-none"
        />
        <span>Menyambung ulang…</span>
      </div>
    );
  }

  if (status === "menyambung") {
    return (
      <div role="status" className="flex items-center gap-2 text-sm text-kelabu">
        <span
          aria-hidden
          className="size-2 animate-pulse rounded-full bg-kelabu motion-reduce:animate-none"
        />
        <span>Menyambung…</span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 text-xs text-kelabu"
      aria-label="Status koneksi: terhubung"
      title="Terhubung"
    >
      <Wifi size={13} aria-hidden className="text-kuningan" />
      <span>Terhubung</span>
    </div>
  );
}
