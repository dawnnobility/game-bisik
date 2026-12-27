import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ShieldAlert } from "lucide-react";
import { kodeDariPath, ke } from "./lib/rute";
import { useRoom } from "./store/useRoom";
import Beranda from "./ui/Beranda";
import Lobby from "./ui/Lobby";
import Permainan from "./ui/Permainan";
import { Segel } from "./ui/Merek";
import { StatusKoneksi } from "./ui/StatusKoneksi";

interface Rute {
  kode: string | null;
  kodeTidakValid: boolean;
}

function bacaRute(): Rute {
  const path = window.location.pathname;
  if (path === "/" || path === "") return { kode: null, kodeTidakValid: false };
  const kode = kodeDariPath(path);
  if (kode) return { kode, kodeTidakValid: false };
  return { kode: null, kodeTidakValid: true };
}

function LayarGabung({ kode }: { kode: string }) {
  const [nama, setNama] = useState("");
  const [galatLokal, setGalatLokal] = useState<string | null>(null);
  const inputNama = useRef<HTMLInputElement>(null);
  const gabung = useRoom((s) => s.gabung);
  const menunggu = useRoom((s) => s.menunggu);
  const galat = useRoom((s) => s.galat);
  const tutupGalat = useRoom((s) => s.tutupGalat);
  const status = useRoom((s) => s.status);

  useEffect(() => {
    if (!menunggu) inputNama.current?.focus();
  }, [menunggu]);

  function kirim(e: FormEvent) {
    e.preventDefault();
    setGalatLokal(null);
    tutupGalat();
    if (!nama.trim()) {
      setGalatLokal("Isi nama dulu, ya.");
      inputNama.current?.focus();
      return;
    }
    gabung(nama);
  }

  if (menunggu) {
    return (
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <StatusKoneksi />
        <section className="panel animate-masuk relative space-y-3 overflow-hidden p-6 text-center">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full border-[16px] border-kuningan/8"
          />
          <div className="relative flex justify-center">
            <Segel />
          </div>
          <p className="eyebrow relative text-kuningan">Room {kode}</p>
          <h1 className="relative font-judul text-[32px] font-black leading-tight tracking-tight text-kertas">
            Menyambung ke room
          </h1>
          <p className="relative flex items-center justify-center gap-2 text-sm text-kelabu">
            <span className="titik-menunggu text-kuningan" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            Sebentar, ya.
          </p>
        </section>
        <button
          type="button"
          onClick={() => ke("/")}
          className="btn btn-garis btn-tipis mx-auto text-kelabu hover:text-kertas"
        >
          <ArrowLeft size={16} aria-hidden />
          Batal
        </button>
      </main>
    );
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-[31rem] flex-col justify-center gap-3 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
      <StatusKoneksi />

      <section className="paper animate-masuk relative overflow-hidden p-5 pb-24 sm:p-7 sm:pb-24">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-14 -top-14 size-40 rounded-full border-[18px] border-segel/8"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow eyebrow-kertas">Undangan rahasia</p>
            <h1 className="mt-2 font-judul text-[2.1rem] font-black leading-[0.96] tracking-tight text-tinta sm:text-[2.45rem]">
              Gabung ke room
            </h1>
          </div>
          <Segel />
        </div>

        <div className="relative mt-6">
          <label htmlFor="kode-room" className="eyebrow eyebrow-kertas block">
            Kode room
          </label>
          <input
            id="kode-room"
            type="text"
            readOnly
            value={kode}
            aria-label={`Kode room ${kode}`}
            className="kode-room mt-2 block w-full border-0 bg-transparent p-0 text-[clamp(2.8rem,14vw,4.1rem)] outline-none"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-tinta">
              Sudah terisi dari tautan
            </span>
            <span aria-hidden className="stempel text-segel-3">
              Khusus tamu
            </span>
          </div>
        </div>

        <span aria-hidden className="garis-putus relative mt-5 block" />
      </section>

      <form
        onSubmit={kirim}
        noValidate
        className="panel panel-gelap relative z-10 -mt-16 space-y-4 p-5 sm:p-6"
      >
        <div>
          <label htmlFor="nama" className="eyebrow block text-kelabu">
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
            aria-describedby={galatLokal ? "galat-gabung" : undefined}
            value={nama}
            onChange={(e) => {
              setNama(e.target.value);
              if (galatLokal) setGalatLokal(null);
            }}
            className="masukan mt-2"
          />
          <p className="mt-2 text-xs leading-relaxed text-kelabu">
            2–16 karakter, cukup satu nama panggilan.
          </p>
        </div>

        {(galatLokal ?? galat?.pesan ?? null) && (
          <p
            id="galat-gabung"
            role="alert"
            data-testid="galat"
            className="animate-getar flex items-start gap-2 rounded-[11px_11px_11px_3px] border border-segel/55 bg-segel/15 px-4 py-3 text-sm leading-snug text-kertas"
          >
            <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-segel-lembut" />
            <span>{galatLokal ?? galat?.pesan}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={status === "menyambung"}
          className="btn btn-segel min-h-12 w-full text-base"
        >
          Gabung
          <ArrowRight size={16} aria-hidden />
        </button>
      </form>

      <button
        type="button"
        onClick={() => ke("/")}
        className="btn btn-garis btn-tipis mx-auto text-kelabu hover:text-kertas"
      >
        <ArrowLeft size={16} aria-hidden />
        Batal
      </button>
    </main>
  );
}

function LayarDigantikan({ kode }: { kode: string }) {
  const sambungLagi = useRoom((s) => s.sambungLagi);
  const lupakan = useRoom((s) => s.lupakan);
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
      <section className="paper animate-masuk relative overflow-hidden p-6 text-center">
        <span
          aria-hidden
          className="pointer-events-none absolute -left-12 -top-12 size-36 rounded-full border-[16px] border-segel/8"
        />
        <span className="relative mx-auto grid size-14 place-items-center rounded-full border-2 border-segel/45 bg-segel/10 text-segel-2">
          <ShieldAlert size={24} aria-hidden />
        </span>
        <p className="eyebrow eyebrow-kertas relative mt-4">Room {kode}</p>
        <h1 className="relative mt-2 font-judul text-[2rem] font-black leading-[1.02] tracking-tight text-tinta">
          Sesi ini dipakai di tab atau perangkat lain.
        </h1>
        <p className="relative mx-auto mt-3 max-w-xs text-sm leading-relaxed text-tinta">
          Satu pemain cuma bisa memakai satu layar. Sambung lagi di sini kalau mau lanjut dari
          perangkat ini.
        </p>
        <span aria-hidden className="stempel relative mt-5 inline-flex text-segel-3">
          Sesi ganda
        </span>
      </section>

      <button
        type="button"
        onClick={sambungLagi}
        className="btn btn-segel min-h-12 w-full text-base"
      >
        Sambung lagi
      </button>
      <button
        type="button"
        onClick={() => {
          lupakan();
          ke("/");
        }}
        className="btn btn-garis btn-tipis mx-auto text-kelabu hover:text-kertas"
      >
        <ArrowLeft size={16} aria-hidden />
        Kembali ke beranda
      </button>
    </main>
  );
}

export default function App() {
  const [rute, setRute] = useState<Rute>(() => bacaRute());
  const kode = rute.kode;
  const view = useRoom((s) => s.view);
  const kodeStore = useRoom((s) => s.kode);
  const digantikan = useRoom((s) => s.digantikan);

  useEffect(() => {
    const saatPop = () => setRute(bacaRute());
    window.addEventListener("popstate", saatPop);
    return () => window.removeEventListener("popstate", saatPop);
  }, []);

  useEffect(() => {
    if (kode) {
      useRoom.getState().masuk(kode);
    } else if (useRoom.getState().kode !== null) {
      useRoom.getState().lupakan();
    }
  }, [kode]);

  if (!kode) {
    return <Beranda kodeTidakValid={rute.kodeTidakValid} />;
  }

  if (kodeStore !== kode) {
    // Transisi rute: socket untuk kode baru belum dimulai.
    return (
      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]">
        <StatusKoneksi />
        <section className="panel animate-pudar space-y-2 p-6 text-center">
          <div className="flex justify-center">
            <Segel />
          </div>
          <p className="eyebrow text-kuningan">Room {kode}</p>
          <p className="font-judul text-lg font-bold text-kertas">Menyambung…</p>
        </section>
      </main>
    );
  }

  if (digantikan) return <LayarDigantikan kode={kode} />;
  if (!view) return <LayarGabung kode={kode} />;
  if (view.fase === "lobby") return <Lobby view={view} />;
  return <Permainan />;
}
