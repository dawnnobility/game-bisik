import { spawnSync } from "node:child_process";

// Jalankan penangkapan screenshot lewat Playwright, lalu susun galeri HTML
// walaupun ada langkah yang gagal, supaya hasil parsial tetap bisa diaudit.
const argumen = process.argv.slice(2);
const perintah = ["playwright", "test", "--config", "playwright.audit.config.ts", ...argumen].join(
  " ",
);
const uji = spawnSync(perintah, { stdio: "inherit", shell: true });
const galeri = spawnSync(process.execPath, ["ui-audit/galeri.mjs"], { stdio: "inherit" });
process.exit(uji.status ?? galeri.status ?? 1);
