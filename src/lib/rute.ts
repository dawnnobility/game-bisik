import { KODE_POLA } from "../../shared/protocol";

/** "/r/abcd" → "ABCD" bila berupa kode room yang sah; path lain → null. */
export function kodeDariPath(pathname: string): string | null {
  const cocok = /^\/r\/([^/]+)\/?$/.exec(pathname);
  if (!cocok) return null;
  const kode = cocok[1].toUpperCase();
  return KODE_POLA.test(kode) ? kode : null;
}

/** Navigasi sisi klien tanpa memuat ulang halaman. */
export function ke(path: string): void {
  if (window.location.pathname === path) return;
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
