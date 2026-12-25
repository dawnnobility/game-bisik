import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, Plus } from "lucide-react";
import { KODE_PANJANG, KODE_POLA } from "../../shared/protocol";
import { ke } from "../lib/rute";
import { useRoom } from "../store/useRoom";

function PeringatanGalat({ pesan }: { pesan: string | null }) {
  if (!pesan) return null;
  return (
    <p
      role="alert"
      data-testid="galat"
      className="rounded-xl border border-segel/50 bg-segel/15 px-3 py-2 text-sm text-kertas"
    >
      {pesan}
    </p>
  );
}

function Judul() {
  return (
    <header className="space-y-2 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.32em] text-kuningan">Game kata rahasia</p>
      <h1 className="font-judul text-6xl font-semibold leading-none tracking-tight text-kertas sm:text-7xl">
        Bisik
      </h1>
      <p className="mx-auto max-w-xs text-pretty text-sm leading-relaxed text-kelabu">
        Satu kata rahasia dibagikan ke semua pemain, kecuali satu orang. Temukan siapa yang
        menyamar sebelum suaranya habis.
      </p>
    </header>
  );
}

interface Props {
  kodeAwal: string | null;
  kodeTidakValid?: boolean;
}

/** Layar depan: buat room, atau gabung lewat tautan /r/<KODE>. */
export default function Beranda({ kodeAwal, kodeTidakValid = false }: Props) {
  const [nama, setNama] = useState("");
  const [kode, setKode] = useState("");
  const [galatLokal, setGalatLokal] = useState<string | null>(null);
  const [galatCari, setGalatCari] = useState<string | null>(null);
  const inputNama = useRef<HTMLInputElement>(null);

  const buatRoom = useRoom((s) => s.buatRoom);
  const gabungRoom = useRoom((s) => s.gabungRoom);
  const menunggu = useRoom((s) => s.menunggu);
  const galat = useRoom((s) => s.galat);
  const tutupGalat = useRoom((s) => s.tutupGalat);

  useEffect(() => {
    if (kodeAwal) inputNama.current?.focus();
  }, [kodeAwal]);

  function kirimBuat(e: FormEvent) {
    e.preventDefault();
    setGalatLokal(null);
    tutupGalat();
    if (!nama.trim()) {
      setGalatLokal("Isi nama dulu, ya.");
      inputNama.current?.focus();
      return;
    }
    void buatRoom(nama);
  }

  function kirimGabungTautan(e: FormEvent) {
    e.preventDefault();
    setGalatLokal(null);
    tutupGalat();
    if (!nama.trim()) {
      setGalatLokal("Isi nama dulu, ya.");
      inputNama.current?.focus();
      return;
    }
    void gabungRoom(kodeAwal!, nama);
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

  if (kodeAwal) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
        <Judul />
        <section className="space-y-4 rounded-2xl border border-beludru bg-latar-2 p-5 shadow-xl shadow-black/30">
          <h2 className="font-judul text-2xl font-semibold text-kertas">Gabung ke room</h2>
          <div className="space-y-1.5">
            <label htmlFor="kode-room" className="block text-sm font-medium text-kelabu">
              Kode room
            </label>
            <input
              id="kode-room"
              type="text"
              readOnly
              value={kodeAwal}
              className="w-full rounded-xl border border-beludru bg-beludru/50 px-3 py-2.5 font-mono text-xl font-semibold uppercase tracking-[0.35em] text-kuningan"
            />
          </div>
          <form onSubmit={kirimGabungTautan} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="nama" className="block text-sm font-medium text-kelabu">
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
                onChange={(e) => setNama(e.target.value)}
                className="w-full rounded-xl border border-beludru bg-latar px-3 py-2.5 text-base text-kertas placeholder:text-kelabu/50"
              />
              <p className="text-xs text-kelabu">2–16 karakter, cukup satu nama panggilan.</p>
            </div>
            <PeringatanGalat pesan={galatLokal ?? galat?.pesan ?? null} />
            <button
              type="submit"
              disabled={menunggu}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
            >
              {menunggu ? "Menyambung…" : "Gabung"}
              {!menunggu && <ArrowRight size={18} aria-hidden />}
            </button>
          </form>
        </section>
        <button
          type="button"
          onClick={() => ke("/")}
          className="mx-auto text-sm text-kelabu underline decoration-kelabu/40 underline-offset-4 hover:text-kertas"
        >
          Buat room baru
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-10">
      <Judul />
      {kodeTidakValid && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-segel/50 bg-segel/15 px-3 py-3 text-center text-sm text-kertas"
        >
          <p>Room tidak ditemukan.</p>
          <p className="text-xs text-kelabu">
            Periksa lagi tautannya, atau buat room baru di bawah.
          </p>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              ke("/");
            }}
            className="inline-block text-kuningan underline underline-offset-4"
          >
            Kembali ke beranda
          </a>
        </div>
      )}

      <form
        onSubmit={kirimBuat}
        noValidate
        className="space-y-4 rounded-2xl border border-beludru bg-latar-2 p-5 shadow-xl shadow-black/30"
      >
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-kuningan/15 text-kuningan">
            <Plus size={18} aria-hidden />
          </span>
          <h2 className="font-judul text-2xl font-semibold text-kertas">Buat room</h2>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="nama" className="block text-sm font-medium text-kelabu">
            Nama
          </label>
          <input
            id="nama"
            name="nama"
            type="text"
            autoComplete="nickname"
            autoCapitalize="words"
            enterKeyHint="go"
            placeholder="Misalnya Ani"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            className="w-full rounded-xl border border-beludru bg-latar px-3 py-2.5 text-base text-kertas placeholder:text-kelabu/50"
          />
          <p className="text-xs text-kelabu">Kamu jadi host. Bagikan tautannya ke teman-teman.</p>
        </div>
        <PeringatanGalat pesan={galatLokal ?? galat?.pesan ?? null} />
        <button
          type="submit"
          disabled={menunggu}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
        >
          {menunggu ? "Membuat room…" : "Buat room"}
          {!menunggu && <ArrowRight size={18} aria-hidden />}
        </button>
      </form>

      <form
        onSubmit={cariRoom}
        noValidate
        className="space-y-3 rounded-2xl border border-beludru bg-latar-2/70 p-5"
      >
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-lg bg-kuningan/15 text-kuningan">
            <KeyRound size={17} aria-hidden />
          </span>
          <h2 className="font-judul text-xl font-semibold text-kertas">Sudah punya kode?</h2>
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
              onChange={(e) => setKode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))}
              className="w-full rounded-xl border border-beludru bg-latar px-3 py-2.5 text-center font-mono text-lg font-semibold uppercase tracking-[0.3em] text-kertas placeholder:text-kelabu/40"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-xl border border-kuningan/60 bg-kuningan/10 px-4 py-2.5 text-sm font-semibold text-kuningan transition hover:bg-kuningan/20 active:scale-[0.98]"
          >
            Gabung
          </button>
        </div>
        <PeringatanGalat pesan={galatCari} />
      </form>
    </main>
  );
}
