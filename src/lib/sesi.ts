export interface Sesi {
  playerId: string;
  token: string;
}

export type Penyimpanan = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function kunciSesi(kode: string): string {
  return `bisik:sesi:${kode}`;
}

function penyimpananBawaan(): Penyimpanan | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function bacaSesi(kode: string, storage: Penyimpanan | null = penyimpananBawaan()): Sesi | null {
  if (!storage) return null;
  let isi: string | null;
  try {
    isi = storage.getItem(kunciSesi(kode));
  } catch {
    return null;
  }
  if (!isi) return null;
  let data: unknown;
  try {
    data = JSON.parse(isi);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const { playerId, token } = data as { playerId?: unknown; token?: unknown };
  if (typeof playerId !== "string" || playerId.length === 0) return null;
  if (typeof token !== "string" || token.length === 0) return null;
  return { playerId, token };
}

export function simpanSesi(
  kode: string,
  sesi: Sesi,
  storage: Penyimpanan | null = penyimpananBawaan(),
): void {
  if (!storage) return;
  try {
    storage.setItem(kunciSesi(kode), JSON.stringify({ playerId: sesi.playerId, token: sesi.token }));
  } catch {
    // penyimpanan penuh atau diblokir: sesi tetap hidup selama tab terbuka
  }
}

export function hapusSesi(
  kode: string,
  storage: Penyimpanan | null = penyimpananBawaan(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(kunciSesi(kode));
  } catch {
    // abaikan
  }
}
