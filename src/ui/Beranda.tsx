import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, Bot, KeyRound, Plus, ShieldCheck } from "lucide-react";
import { BOT_BAWAAN, KODE_PANJANG, KODE_POLA } from "../../shared/protocol";
import { ke } from "../lib/rute";
import { useRoom } from "../store/useRoom";
import { Merek, Segel } from "./Merek";

function PeringatanGalat({
  pesan,
  kertas = false,
  id,
}: {
  pesan: string | null;
  kertas?: boolean;
  id?: string;
}) {
  if (!pesan) return null;
  return (
    <p
      id={id}
      role="alert"
      data-testid="galat"
      className={[
        "animate-getar flex items-start gap-2 rounded-[10px_10px_10px_3px] border px-4 py-3 text-sm font-medium leading-snug",
        kertas
          ? "border-segel-2/50 bg-segel/10 text-segel-3"
          : "border-segel/60 bg-segel/15 text-segel-pucat",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={`mt-2 size-1.5 shrink-0 rounded-full ${kertas ? "bg-segel-2" : "bg-segel-lembut"}`}
      />
      <span>{pesan}</span>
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
    <header className="relative min-w-0">
      <div className="flex items-center gap-3">
        <Segel />
        <p className="eyebrow text-kuningan">Berkas rahasia · 4–10 pemain</p>
      </div>

      <div className="relative mt-5 inline-block">
        <h1 className="display text-[clamp(5.4rem,22vw,8.8rem)] text-kertas">
          Bisik
        </h1>
        <span
          aria-hidden
          className="absolute -right-5 bottom-2 size-4 rounded-full bg-segel shadow-[0_0_0_5px_color-mix(in_srgb,var(--color-segel)_22%,transparent)] sm:size-5"
        />
        <span
          aria-hidden
          className="absolute -bottom-3 left-1 h-1.5 w-28 -rotate-2 rounded-full bg-kuningan sm:w-36"
        />
      </div>

      <p className="mt-7 max-w-[34rem] text-[1.06rem] leading-relaxed text-kertas/88 sm:text-lg">
        Satu kata rahasia dibagikan ke semua pemain, kecuali satu orang yang menyamar.
        Cari penyusupnya lewat petunjuk satu kata dan voting sebelum suaranya habis.
      </p>

      <ol className="mt-8 grid gap-2 sm:grid-cols-3">
        {LANGKAH.map((l, i) => (
          <li
            key={l.nomor}
            className="relative overflow-hidden rounded-[14px_14px_14px_3px] border border-kertas/10 bg-latar-2/60 px-4 py-3 backdrop-blur-sm"
          >
            <span aria-hidden className="absolute right-2.5 top-2 font-judul text-3xl font-black italic text-kuningan/20">
              {l.nomor}
            </span>
            <span className="eyebrow relative block text-kuningan">{l.nomor}</span>
            <span className="relative mt-2 block font-judul text-[1.05rem] font-bold leading-tight text-kertas">
              {l.judul}
            </span>
            <span className="relative mt-1 block text-xs leading-snug text-kelabu">
              {l.isi}
            </span>
          </li>
        ))}
      </ol>

      <div aria-hidden className="pointer-events-none relative mt-9 hidden h-40 lg:block">
        <div className="paper absolute left-2 top-2 h-[8.6rem] w-[17rem] -rotate-[5deg] p-5">
          <p className="eyebrow eyebrow-kertas">Kartu rahasia</p>
          <p className="mt-2 font-judul text-[2.7rem] font-black leading-none text-tinta/85">
            rahasia
          </p>
          <div className="garis-putus mt-3" />
          <p className="mt-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-tinta">
            Jangan diperlihatkan
          </p>
        </div>
        <div className="paper absolute left-[15.5rem] top-6 h-[8.2rem] w-[11.5rem] rotate-[4deg] p-5">
          <span className="stempel ml-auto flex w-fit text-segel-3">Rahasia</span>
          <p className="mt-4 font-judul text-[1.5rem] font-black leading-[0.95] text-tinta">
            Ada satu
            <br />
            penyusup.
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
  const inputKode = useRef<HTMLInputElement>(null);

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
      inputKode.current?.focus();
      return;
    }
    ke(`/r/${rapi}`);
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-7 lg:justify-center lg:pb-[max(3rem,env(safe-area-inset-bottom))] lg:pt-[max(3rem,env(safe-area-inset-top))]">
      <div className="mb-6 flex items-center justify-between lg:hidden">
        <Merek />
        <span className="tag tag-emas">4–10 pemain</span>
      </div>

      <div className="grid items-center gap-9 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14">
        <Judul />

        <section className="animate-masuk min-w-0 space-y-4" aria-label="Mulai bermain">
          {kodeTidakValid && (
            <div
              role="alert"
              className="animate-getar space-y-2 rounded-[12px_12px_12px_3px] border border-segel/60 bg-segel/15 px-4 py-3 text-sm text-kertas"
            >
              <p className="font-bold">Room tidak ditemukan.</p>
              <p className="text-xs leading-relaxed text-kelabu">
                Periksa lagi tautannya, atau buat room baru di bawah.
              </p>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  ke("/");
                }}
                className="inline-block text-xs font-bold text-kuningan-2 underline underline-offset-4"
              >
                Kembali ke beranda
              </a>
            </div>
          )}

          <PeringatanGalat pesan={galat?.pesan ?? null} />

          <div className="relative">
            <span className="relative z-10 ml-5 inline-flex items-center gap-2 rounded-t-[10px] border border-b-0 border-tinta/20 bg-kertas px-3 py-2 font-mono text-xs font-extrabold uppercase tracking-[0.08em] text-tinta">
              <Plus size={12} aria-hidden />
              Mulai sebagai host
            </span>
            <form
              onSubmit={kirimBuat}
              noValidate
              className="paper relative -mt-px space-y-4 p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="display text-[2rem] text-tinta">Buat room</h2>
                  <p className="mt-2 text-sm leading-relaxed text-tinta">
                    Kamu jadi host. Bagikan tautannya ke teman-teman.
                  </p>
                </div>
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-[11px_11px_11px_3px] border border-tinta/20 bg-tinta/5 text-segel-2 shadow-[2px_2px_0_color-mix(in_srgb,var(--color-tinta)_12%,transparent)]"
                >
                  <ShieldCheck size={24} />
                </span>
              </div>

              <div className="space-y-2">
                <label htmlFor="nama" className="eyebrow eyebrow-kertas block">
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
                  required
                  aria-invalid={galatLokal ? true : undefined}
                  aria-describedby={galatLokal ? "galat-buat" : undefined}
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    if (galatLokal) setGalatLokal(null);
                  }}
                  className="masukan-kertas"
                />
              </div>

              <PeringatanGalat pesan={galatLokal} kertas id="galat-buat" />

              <button type="submit" disabled={menunggu} className="btn btn-segel w-full">
                {menunggu && !sibukAi ? "Membuat room…" : "Buat room"}
                {!(menunggu && !sibukAi) && <ArrowRight size={16} aria-hidden />}
              </button>

              <div className="flex items-center gap-3 pt-0.5">
                <span aria-hidden className="garis-putus flex-1" />
                <span className="eyebrow eyebrow-kertas">atau langsung main</span>
                <span aria-hidden className="garis-putus flex-1" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={buatDenganAi}
                  disabled={menunggu}
                  className="btn btn-kertas w-full text-tinta"
                >
                  <Bot size={16} aria-hidden />
                  {menunggu && sibukAi ? "Menyiapkan room AI…" : "Coba vs AI"}
                  {!(menunggu && sibukAi) && (
                    <span className="tag tag-kertas tag-emas ml-1">3 AI</span>
                  )}
                </button>
                <p className="text-center text-xs leading-relaxed text-tinta">
                  Langsung dapat {BOT_BAWAAN} pemain AI. Jumlahnya masih bisa diatur di lobby.
                </p>
              </div>
            </form>
          </div>

          <div className="panel panel-tanpa-tanda p-4 sm:p-5">
            <form onSubmit={cariRoom} noValidate className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound size={16} aria-hidden className="text-kuningan" />
                  <h2 className="font-judul text-[1.25rem] font-bold leading-none text-kertas">
                    Sudah punya kode?
                  </h2>
                </div>
                <span className="eyebrow hidden text-kelabu/80 sm:block">Masuk sebagai tamu</span>
              </div>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor="kode" className="sr-only">
                    Kode room
                  </label>
                  <input
                    ref={inputKode}
                    id="kode"
                    name="kode"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="ABCD"
                    maxLength={KODE_PANJANG}
                    required
                    aria-invalid={galatCari ? true : undefined}
                    aria-describedby={galatCari ? "galat-cari" : undefined}
                    value={kode}
                    onChange={(e) => {
                      setKode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
                      if (galatCari) setGalatCari(null);
                    }}
                    className="masukan text-center font-mono text-lg font-bold uppercase tracking-[0.3em]"
                  />
                </div>
                <button type="submit" className="btn btn-emas shrink-0 px-5">
                  Gabung
                </button>
              </div>
              <PeringatanGalat pesan={galatCari} id="galat-cari" />
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
