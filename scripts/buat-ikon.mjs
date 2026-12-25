// Merender ikon PWA dari SVG sumber. Jalankan sekali: npm run ikon
import sharp from "sharp";

const tugas = [
  { sumber: "public/ikon.svg", keluar: "public/ikon-192.png", ukuran: 192 },
  { sumber: "public/ikon.svg", keluar: "public/ikon-512.png", ukuran: 512 },
  { sumber: "public/ikon.svg", keluar: "public/apple-touch-icon.png", ukuran: 180 },
  { sumber: "public/ikon-maskable.svg", keluar: "public/ikon-maskable-512.png", ukuran: 512 },
];

for (const { sumber, keluar, ukuran } of tugas) {
  await sharp(sumber, { density: 384 })
    .resize(ukuran, ukuran)
    .png({ compressionLevel: 9 })
    .toFile(keluar);
  console.log(`${keluar} ← ${sumber} (${ukuran}×${ukuran})`);
}
