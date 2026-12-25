/** Format sisa waktu dalam milidetik menjadi "m:ss"; nol atau negatif menjadi "0:00". */
export function formatSisa(ms: number): string {
  if (!(ms > 0)) return "0:00";
  const totalDetik = Math.ceil(ms / 1000);
  const menit = Math.floor(totalDetik / 60);
  const detik = totalDetik % 60;
  return `${menit}:${detik.toString().padStart(2, "0")}`;
}

/** Sisa waktu saat ini: batas waktu server dikurangi jam server saat snapshot dan waktu yang berlalu di klien. */
export function hitungSisaMs(batasWaktu: number, sekarangServer: number, berlaluMs: number): number {
  return Math.max(0, batasWaktu - sekarangServer - berlaluMs);
}

/** Tautan undangan room untuk dibagikan. */
export function urlUndangan(kode: string, origin: string): string {
  return `${origin}/r/${kode}`;
}
