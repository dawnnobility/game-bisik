import { Wifi, WifiOff } from "lucide-react";
import { useRoom } from "../store/useRoom";

/** Pita status koneksi: offline, menyambung ulang, atau indikator kecil saat terhubung. */
export function StatusKoneksi() {
  const status = useRoom((s) => s.status);
  const pernah = useRoom((s) => s.pernah);

  if (status === "offline") {
    return (
      <div role="alert" className="pita-koneksi" data-jenis="offline">
        <WifiOff size={16} aria-hidden className="shrink-0 text-segel-lembut" />
        <span>Kamu sedang offline — sambungkan lagi untuk lanjut main</span>
      </div>
    );
  }

  if (status === "berhenti") return null;

  if (status === "terputus" || (status === "menyambung" && pernah)) {
    return (
      <div role="status" className="pita-koneksi" data-jenis="sambung">
        <span className="titik-koneksi" data-jenis="sambung" aria-hidden />
        <span>Menyambung ulang…</span>
      </div>
    );
  }

  if (status === "menyambung") {
    return (
      <div role="status" className="pita-koneksi" data-jenis="sambung">
        <span className="titik-koneksi" data-jenis="sambung" aria-hidden />
        <span>Menyambung…</span>
      </div>
    );
  }

  return (
    <div
      className="pita-koneksi"
      data-jenis="terhubung"
      aria-label="Status koneksi: terhubung"
      title="Terhubung"
    >
      <Wifi size={12} aria-hidden className="text-kuningan" />
      <span>Terhubung</span>
    </div>
  );
}
