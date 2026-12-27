import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Bot, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { BOT_BAWAAN, KODE_PANJANG, KODE_POLA } from "../../shared/protocol";
import { ke } from "../lib/rute";
import { useRoom } from "../store/useRoom";

function PeringatanGalat({ pesan }: { pesan: string | null }) {
  if (!pesan) return null;
  return (
    <p
      role="alert"
      data-testid="galat"
      className="animate-getar flex items-start gap-2 border border-segel/55 bg-segel/15 px-3 py-2.5 text-sm leading-snug text-kertas [border-radius:4px_10px_4px_4px]"
    >
      <span aria-hidden className="mt-0.5 size-1.5 shrink-0 rounded-full bg-[#ef7a66]" />
      {pesan}
    </p>
  );
}

const LANGKAH = [
  { nomor: "01", judul: "Pegang kartu", isi: "Kata rahasia cuma untukmu." },
  { nomor: "02", judul: "Tulis petunjuk", isi: "Satu kata, jangan bocorkan." },
  { nomor: "03", judul: "Tebak penyusup", isi: "Suara terbanyak tersingkir." },
];

function Judul() {
  return (
    <header className="relative">
      <p className="label-mono text-kuningan">Berkas rahasia · 4–10 pemain</p>

      <div className="relative mt-7 sm:mt-9">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h1 className="font-judul text-[clamp(4.6rem,17vw,8.5rem)] font-semibold leading-[0.8] tracking-[-0.045em] text-kertas">
            Bisik
          </h1>
          <span
            aria-hidden
            className="stempel animate-stempel hidden text-segel sm:inline-flex"
          >
            Rahasia
          </span>
        </div>
        <span
          aria-hidden
          className="absolute -bottom-2 left-1 h-[3px] w-24 bg-gradient-to-r from-kuningan to-transparent sm:w-36"
        />
      </div>

      <p className="mt-6 max-w-md text-pretty text-[15px] leading-relaxed text-kelabu sm:text-base">
        Satu kata rahasia dibagikan ke semua pemain, kecuali satu orang. Temukan siapa yang
        menyamar sebelum suaranya habis.
      </p>

      <ol className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
        {LANGKAH.map((l, i) => (
          <li
            key={l.nomor}
            className="animate-kiri relative border-l border-kuningan/25 pl-2.5 sm:pl-3"
            style={{ animationDelay: `${120 + i * 70}ms` }}
          >
            <span className="tabular block font-mono text-[10px] font-semibold tracking-[0.18em] text-kuningan">
              {l.nomor}
            </span>
            <span className="mt-1 block font-judul text-[15px] font-semibold leading-tight text-kertas sm:text-lg">
              {l.judul}
            </span>
            <span className="mt-1 hidden text-xs leading-snug text-kelabu sm:block">{l.isi}</span>
          </li>
        ))}
      </ol>

      <div aria-hidden className="relative mt-9 hidden h-32 max-w-md lg:block">
        <div className="lembar absolute left-1 top-1 h-[104px] w-[270px] -rotate-3 px-5 py-4">
          <p className="label-mono text-tinta/45">Kartu rahasia</p>
          <div className="mt-3 space-y-2">
            <span className="block h-2 w-28 rounded-sm bg-tinta/70" />
            <span className="block h-2 w-20 rounded-sm bg-tinta/25" />
          </div>
          <span className="absolute bottom-3 right-4 font-mono text-[9px] uppercase tracking-[0.2em] text-tinta/40">
            Jangan diperlihatkan
          </span>
        </div>
        <div className="segel-merk absolute left-[248px] top-5 size-14 text-2xl">B</div>
        <div className="absolute left-[310px] top-9 hidden xl:block">
          <p className="font-judul text-lg italic leading-snug text-kertas/75">
            “Satu kata. Satu penyusup.”
          </p>
        </div>
      </div>
    </header>
  );
}

interface Props {
  kodeTidakValid?: boolean;
}

/** Layar depan: buat room atau masuk lewat kode room. */
export default function Beranda({ kodeTidakValid = false }: Props) {
  const [nama, setNama] = useState("");
  const [kode, setKode] = useState("");
  const [galatLokal, setGalatLokal] = useState<string | null>(null);
  const [galatCari, setGalatCari] = useState<string | null>(null);
  const [sibukAi, setSibukAi] = useState(false);
  const inputNama = useRef<HTMLInputElement>(null);

  const buatRoom = useRoom((s) => s.buatRoom);
  const menunggu = useRoom((s) => s.menunggu);
  const galat = useRoom((s) => s.galat);
  const tutupGalat = useRoom((s) => s.tutupGalat);

  function siapkanNama(): boolean {
    setGalatLokal(null);
    tutupGalat();
    if (!nama.trim()) {
      setGalatLokal("Isi nama dulu, ya.");
      inputNama.current?.focus();
      return false;
    }
    return true;
  }

  function kirimBuat(e: FormEvent) {
    e.preventDefault();
    setSibukAi(false);
    if (!siapkanNama()) return;
    void buatRoom(nama);
  }

  function buatDenganAi() {
    setSibukAi(true);
    if (!siapkanNama()) {
      setSibukAi(false);
      return;
    }
    void buatRoom(nama, BOT_BAWAAN);
  }

  function cariRoom(e: FormEvent) {
    e.preventDefault();
    setGalatCari(null);
    const rapi = kode.trim().toUpperCase();
    if (!KODE_POLA.test(rapi)) {
      setGalatCari(`Kode room harus ${KODE_PANJANG} huruf, tanpa angka.`);
      return;
    }
    ke(`/r/${rapi}`);
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col justify-center px-5 pb-10 pt-6 sm:px-8 lg:py-12">
      <div className="grid items-center gap-8 lg:grid-cols-[1.06fr_0.94fr] lg:gap-14">
        <Judul />

        <section className="animate-masuk min-w-0 space-y-4" aria-label="Mulai bermain">
          {kodeTidakValid && (
            <div
              role="alert"
              className="animate-getar space-y-1.5 border border-segel/55 bg-segel/15 px-4 py-3 text-sm text-kertas [border-radius:4px_12px_4px_4px]"
            >
              <p className="font-semibold">Room tidak ditemukan.</p>
              <p className="text-xs leading-relaxed text-kelabu">
                Periksa lagi tautannya, atau buat room baru di bawah.
              </p>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  ke("/");
                }}
                className="inline-block text-xs font-semibold text-kuningan underline underline-offset-4"
              >
                Kembali ke beranda
              </a>
            </div>
          )}

          <div className="relative">
            <span className="tab-berkas relative z-10 ml-4">
              <Plus size={12} aria-hidden />
              Mulai sebagai host
            </span>
            <form
              onSubmit={kirimBuat}
              noValidate
              className="berkas relative space-y-4 p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-judul text-[28px] font-semibold leading-none tracking-tight text-kertas">
                    Buat room
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-kelabu">
                    Kamu jadi host. Bagikan tautannya ke teman-teman.
                  </p>
                </div>
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center border border-kuningan/30 bg-kuningan/10 text-kuningan [border-radius:4px_10px_4px_4px]"
                >
                  <ShieldCheck size={19} />
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="nama"
                  className="label-mono block text-kelabu"
                >
                  Nama
                </label>
                <input
                  ref={inputNama}
                  id="nama"
                  name="nama"
                  type="text"
                  autoComplete="nickname"
                  autoCapitalize="words"
                  enterKeyHint="go"
                  placeholder="Misalnya Ani"
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    if (galatLokal) setGalatLokal(null);
                  }}
                  className="masukan"
                />
              </div>

              <PeringatanGalat pesan={galatLokal ?? galat?.pesan ?? null} />

              <button
                type="submit"
                disabled={menunggu}
                className="tombol tombol-segel w-full"
              >
                {menunggu && !sibukAi ? "Membuat room…" : "Buat room"}
                {!(menunggu && !sibukAi) && <ArrowRight size={18} aria-hidden />}
              </button>

              <div className="flex items-center gap-3 pt-1">
                <span aria-hidden className="h-px flex-1 bg-kelabu/15" />
                <span className="label-mono text-kelabu/75">atau langsung main</span>
                <span aria-hidden className="h-px flex-1 bg-kelabu/15" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={buatDenganAi}
                  disabled={menunggu}
                  className="tombol tombol-kuningan w-full"
                >
                  <Bot size={18} aria-hidden />
                  {menunggu && sibukAi ? "Menyiapkan room AI…" : "Coba vs AI"}
                </button>
                <p className="text-center text-xs leading-relaxed text-kelabu">
                  Langsung dapat {BOT_BAWAAN} pemain AI. Jumlahnya masih bisa diatur di lobby.
                </p>
              </div>
            </form>
          </div>

          <div className="berkas-garis relative p-5">
            <form onSubmit={cariRoom} noValidate className="space-y-3">
              <div className="flex items-center gap-2">
                <KeyRound size={15} aria-hidden className="text-kuningan" />
                <h2 className="font-judul text-xl font-semibold text-kertas">
                  Sudah punya kode?
                </h2>
              </div>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor="kode" className="sr-only">
                    Kode room
                  </label>
                  <input
                    id="kode"
                    name="kode"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="ABCD"
                    maxLength={KODE_PANJANG}
                    value={kode}
                    onChange={(e) => {
                      setKode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
                      if (galatCari) setGalatCari(null);
                    }}
                    className="masukan text-center font-mono text-lg font-semibold uppercase tracking-[0.32em] placeholder:text-kelabu/35"
                  />
                </div>
                <button type="submit" className="tombol tombol-kuningan shrink-0 px-5">
                  Gabung
                </button>
              </div>
              <PeringatanGalat pesan={galatCari} />
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
