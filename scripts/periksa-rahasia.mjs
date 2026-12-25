// Memastikan tidak satu pun kata dari bank kata muncul di bundel klien (dist/).
// Pemakaian: node scripts/periksa-rahasia.mjs [direktori=dist]
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const akar = process.argv[2] ?? "dist";
const bank = JSON.parse(readFileSync("worker/game/kata.json", "utf8"));
const kata = [...new Set(bank.flat())];

if (!existsSync(akar)) {
  console.error(`Direktori ${akar} tidak ada. Jalankan vite build dulu.`);
  process.exit(1);
}

function berkas(dir) {
  const hasil = [];
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) hasil.push(...berkas(p));
    else hasil.push(p);
  }
  return hasil;
}

const bocor = [];
for (const p of berkas(akar)) {
  const isi = readFileSync(p, "utf8").toLowerCase();
  for (const k of kata) {
    const pola = new RegExp(`\\b${k}\\b`);
    if (pola.test(isi)) bocor.push(`${relative(akar, p)}: ${k}`);
  }
}

if (bocor.length > 0) {
  console.error(`Kata dari bank kata bocor ke bundel klien:\n${bocor.join("\n")}`);
  process.exit(1);
}
console.log(`Bersih: 0 dari ${kata.length} kata muncul di ${akar}.`);
