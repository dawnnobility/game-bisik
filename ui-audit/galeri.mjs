import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DIR_OUT = path.join(DIR, "output");
const BERKAS_ENTRI = path.join(DIR_OUT, "entri.json");
const BERKAS_GALERI = path.join(DIR_OUT, "index.html");

const GRUP = {
  A: {
    judul: "A. Beranda dan gabung",
    ringkas: "Layar depan, validasi nama dan kode, tautan undangan, serta penolakan dari server.",
  },
  B: {
    judul: "B. Lobby",
    ringkas: "Room sebelum mulai: kode, salin, daftar pemain, tombol mulai, pemain terputus, offline, room penuh.",
  },
  C: {
    judul: "C. Satu babak penuh",
    ringkas: "Petunjuk, kartu rahasia, voting termasuk pilihan Lanjut, dan hasil final saat warga menang.",
  },
  D: {
    judul: "D. Babak lanjut",
    ringkas: "Warga tereliminasi, babak 2 dengan pemain tereliminasi menonton, mata-mata menang, lalu Main lagi.",
  },
  E: {
    judul: "E. Kasus koneksi dan hasil seri",
    ringkas: "Hasil seri, offline di tengah giliran, koneksi pulih, sesi digantikan tab lain, muat ulang, host terputus di lobby.",
  },
  F: {
    judul: "F. Tampilan desktop",
    ringkas: "Layar utama pada viewport 1280×860.",
  },
  G: {
    judul: "G. Lawan AI",
    ringkas:
      "Room otomatis berisi pemain AI: lobby dengan label AI, atur jumlah AI, lobby campuran, babak petunjuk dan voting melawan bot, sampai hasil akhir.",
  },
};

let entri = [];
try {
  entri = JSON.parse(fs.readFileSync(BERKAS_ENTRI, "utf8"));
} catch {
  entri = [];
}

if (entri.length === 0) {
  console.error("Belum ada screenshot di ui-audit/output. Jalankan dulu: npm run audit:ui");
  process.exit(1);
}

const lolos = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const urut = [...entri].sort((a, b) => a.langkah - b.langkah);
const grupAda = Object.keys(GRUP).filter((g) => urut.some((e) => e.grup === g));

const nav = grupAda
  .map((g) => {
    const jumlah = urut.filter((e) => e.grup === g).length;
    return `<a href="#grup-${g}"><span class="kode">${g}</span><span>${lolos(GRUP[g].judul.replace(/^[A-Z]\.\s*/, ""))}</span><em>${jumlah}</em></a>`;
  })
  .join("\n");

const bagian = grupAda
  .map((g) => {
    const isi = urut.filter((e) => e.grup === g);
    const kartu = isi
      .map((e) => {
        const id = `e-${e.langkah}`;
        return `
<article class="kartu" id="${id}" data-id="${id}">
  <header class="kartu-kepala">
    <span class="nomor">${String(e.langkah).padStart(2, "0")}</span>
    <div class="kartu-judul">
      <h3>${lolos(e.judul)}</h3>
      <p>${lolos(e.deskripsi)}</p>
    </div>
  </header>
  <a class="bingkai" href="${lolos(e.file)}" target="_blank" rel="noopener" title="Buka ukuran penuh">
    <img loading="lazy" src="${lolos(e.file)}" alt="${lolos(e.judul)}" width="390">
  </a>
  <footer class="nilai">
    <span class="layar">${lolos(e.layar)}</span>
    <div class="tombol-nilai" role="group" aria-label="Penilaian untuk langkah ${e.langkah}">
      <button type="button" data-nilai="lolos" data-id="${id}">Lolos</button>
      <button type="button" data-nilai="revisi" data-id="${id}">Perlu diperbaiki</button>
    </div>
    <input type="text" class="catatan" data-id="${id}" placeholder="Catatan untuk langkah ini…" aria-label="Catatan langkah ${e.langkah}">
  </footer>
</article>`;
      })
      .join("\n");

    return `
<section class="grup" id="grup-${g}">
  <div class="grup-kepala">
    <h2>${lolos(GRUP[g].judul)}</h2>
    <p>${lolos(GRUP[g].ringkas)}</p>
  </div>
  <div class="daftar-kartu">${kartu}
  </div>
</section>`;
  })
  .join("\n");

const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Audit UI Bisik</title>
<style>
  :root {
    --malam: #0B1714; --latar: #12261F; --latar2: #17352B; --kertas: #F4ECD9;
    --tinta: #231F1A; --segel: #C43D2B; --kuningan: #D8A84B; --kelabu: #a9b8ae; --garis: #2a4a3e;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; background: var(--malam); color: var(--kertas); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; line-height: 1.5; }
  .tirai { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: .75rem 1.25rem; padding: .75rem 1.25rem; background: rgba(11, 23, 20, .94); border-bottom: 1px solid var(--garis); backdrop-filter: blur(8px); }
  .tirai strong { font-family: Georgia, "Times New Roman", serif; font-size: 1.1rem; }
  .tirai input[type="search"] { flex: 1 1 14rem; max-width: 24rem; padding: .45rem .7rem; border-radius: .6rem; border: 1px solid var(--garis); background: var(--latar); color: var(--kertas); }
  .tirai button { padding: .45rem .8rem; border-radius: .6rem; border: 1px solid var(--kuningan); background: transparent; color: var(--kuningan); font-weight: 600; cursor: pointer; }
  .tirai button:hover { background: rgba(216, 168, 75, .12); }
  .hitung { margin-left: auto; font-size: .85rem; color: var(--kelabu); white-space: nowrap; }
  .bungkus { display: grid; grid-template-columns: 16rem minmax(0, 1fr); gap: 2rem; max-width: 92rem; margin: 0 auto; padding: 2rem 1.25rem 4rem; }
  nav { position: sticky; top: 4.5rem; align-self: start; display: grid; gap: .35rem; }
  nav a { display: flex; align-items: center; gap: .6rem; padding: .55rem .7rem; border-radius: .7rem; color: var(--kertas); text-decoration: none; font-size: .92rem; border: 1px solid transparent; }
  nav a:hover { background: var(--latar); border-color: var(--garis); }
  nav .kode { display: grid; place-items: center; width: 1.6rem; height: 1.6rem; border-radius: .45rem; background: var(--latar2); color: var(--kuningan); font-weight: 700; font-size: .8rem; flex: none; }
  nav em { margin-left: auto; font-style: normal; color: var(--kelabu); font-size: .8rem; }
  .pengantar { margin-bottom: 1.5rem; color: var(--kelabu); max-width: 52rem; }
  .pengantar h1 { margin: 0 0 .5rem; color: var(--kertas); font-family: Georgia, "Times New Roman", serif; font-size: 2rem; line-height: 1.15; }
  .grup { margin-bottom: 3.5rem; scroll-margin-top: 5rem; }
  .grup-kepala { margin-bottom: 1rem; padding-bottom: .8rem; border-bottom: 1px solid var(--garis); }
  .grup-kepala h2 { margin: 0 0 .25rem; font-family: Georgia, "Times New Roman", serif; font-size: 1.5rem; }
  .grup-kepala p { margin: 0; color: var(--kelabu); font-size: .92rem; }
  .daftar-kartu { display: grid; grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr)); gap: 1.25rem; align-items: start; }
  .kartu { display: flex; flex-direction: column; gap: .75rem; padding: 1rem; border-radius: 1rem; background: var(--latar); border: 1px solid var(--garis); }
  .kartu[data-nilai="lolos"] { border-color: #4f9b78; }
  .kartu[data-nilai="revisi"] { border-color: var(--segel); }
  .kartu-kepala { display: flex; gap: .7rem; align-items: flex-start; }
  .nomor { flex: none; display: grid; place-items: center; min-width: 2.2rem; height: 2.2rem; padding: 0 .4rem; border-radius: .6rem; background: var(--latar2); color: var(--kuningan); font-weight: 700; font-size: .9rem; }
  .kartu-judul h3 { margin: 0 0 .2rem; font-size: 1rem; line-height: 1.3; }
  .kartu-judul p { margin: 0; color: var(--kelabu); font-size: .84rem; line-height: 1.45; }
  .bingkai { display: block; border-radius: .75rem; overflow: hidden; border: 1px solid var(--garis); background: var(--malam); }
  .bingkai img { display: block; width: 100%; height: auto; }
  .nilai { display: grid; gap: .25rem; margin-top: auto; }
  .layar { justify-self: start; padding: .1rem .5rem; border-radius: 999px; background: var(--latar2); color: var(--kelabu); font-size: .72rem; }
  .tombol-nilai { display: flex; gap: .4rem; margin-top: .35rem; }
  .tombol-nilai button { flex: 1; padding: .4rem .5rem; border-radius: .55rem; border: 1px solid var(--garis); background: transparent; color: var(--kertas); font-size: .8rem; cursor: pointer; }
  .tombol-nilai button[aria-pressed="true"][data-nilai="lolos"] { background: #1f4d3a; border-color: #4f9b78; color: #d9f5e6; }
  .tombol-nilai button[aria-pressed="true"][data-nilai="revisi"] { background: rgba(196, 61, 43, .25); border-color: var(--segel); color: #ffe3dd; }
  .catatan { width: 100%; padding: .4rem .6rem; border-radius: .55rem; border: 1px solid var(--garis); background: var(--malam); color: var(--kertas); font-size: .82rem; }
  .kosong { padding: 2rem; border-radius: 1rem; border: 1px dashed var(--garis); color: var(--kelabu); text-align: center; }
  @media (max-width: 860px) {
    .bungkus { grid-template-columns: 1fr; }
    nav { position: static; display: flex; flex-wrap: wrap; }
    .hitung { margin-left: 0; width: 100%; }
  }
</style>
</head>
<body>
<div class="tirai">
  <strong>Audit UI Bisik</strong>
  <input id="cari" type="search" placeholder="Cari judul atau deskripsi langkah…" aria-label="Cari langkah">
  <button id="salin" type="button">Salin catatan</button>
  <span class="hitung" id="hitung"></span>
</div>
<div class="bungkus">
  <nav aria-label="Kelompok langkah">
    <a href="#atas"><span class="kode">⌂</span><span>Pengantar</span></a>
    ${nav}
  </nav>
  <main id="atas">
    <div class="pengantar">
      <h1>${urut.length} tangkapan layar, satu per satu keadaan</h1>
      <p>Setiap kartu adalah satu keadaan yang direkam dari aplikasi yang berjalan. Klik gambar untuk membuka ukuran penuh di tab baru. Tandai Lolos atau Perlu diperbaiki dan tulis catatan; pilihanmu tersimpan di browser ini dan bisa disalin lewat tombol Salin catatan.</p>
    </div>
    ${bagian}
  </main>
</div>
<script>
  const KUNCI = "bisik:audit-ui:v1";
  const simpan = JSON.parse(localStorage.getItem(KUNCI) || "{}");
  const kartu = [...document.querySelectorAll(".kartu")];
  const hitung = document.getElementById("hitung");

  function segarkan() {
    let lolos = 0, revisi = 0;
    for (const k of kartu) {
      const data = simpan[k.dataset.id] || {};
      if (data.nilai === "lolos") lolos++;
      if (data.nilai === "revisi") revisi++;
      k.dataset.nilai = data.nilai || "";
      for (const b of k.querySelectorAll(".tombol-nilai button")) {
        b.setAttribute("aria-pressed", String(data.nilai === b.dataset.nilai));
      }
    }
    hitung.textContent = kartu.length + " langkah · " + lolos + " lolos · " + revisi + " perlu diperbaiki";
  }

  for (const k of kartu) {
    const catatan = k.querySelector(".catatan");
    catatan.value = (simpan[k.dataset.id] || {}).catatan || "";
    catatan.addEventListener("input", () => {
      simpan[k.dataset.id] = { ...(simpan[k.dataset.id] || {}), catatan: catatan.value };
      localStorage.setItem(KUNCI, JSON.stringify(simpan));
    });
    for (const b of k.querySelectorAll(".tombol-nilai button")) {
      b.addEventListener("click", () => {
        const lama = (simpan[k.dataset.id] || {}).nilai;
        const baru = lama === b.dataset.nilai ? "" : b.dataset.nilai;
        simpan[k.dataset.id] = { ...(simpan[k.dataset.id] || {}), nilai: baru };
        localStorage.setItem(KUNCI, JSON.stringify(simpan));
        segarkan();
      });
    }
  }

  document.getElementById("cari").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    for (const k of kartu) {
      const cocok = !q || k.textContent.toLowerCase().includes(q);
      k.style.display = cocok ? "" : "none";
    }
    for (const g of document.querySelectorAll(".grup")) {
      g.style.display = [...g.querySelectorAll(".kartu")].some((k) => k.style.display !== "none") ? "" : "none";
    }
  });

  document.getElementById("salin").addEventListener("click", async () => {
    const baris = kartu.map((k) => {
      const d = simpan[k.dataset.id] || {};
      const judul = k.querySelector("h3").textContent;
      const nomor = k.querySelector(".nomor").textContent;
      const tanda = d.nilai === "lolos" ? "LOLOS" : d.nilai === "revisi" ? "PERLU DIPERBAIKI" : "belum dinilai";
      return nomor + " " + judul + " — " + tanda + (d.catatan ? " — catatan: " + d.catatan : "");
    });
    const teks = "Catatan audit UI Bisik\\n" + baris.join("\\n");
    try {
      await navigator.clipboard.writeText(teks);
      const tombol = document.getElementById("salin");
      const asal = tombol.textContent;
      tombol.textContent = "Tersalin!";
      setTimeout(() => (tombol.textContent = asal), 1600);
    } catch {
      prompt("Salin catatan di bawah ini:", teks);
    }
  });

  segarkan();
</script>
</body>
</html>
`;

fs.writeFileSync(BERKAS_GALERI, html);
console.log(`Galeri ditulis: ${BERKAS_GALERI} (${urut.length} langkah)`);
