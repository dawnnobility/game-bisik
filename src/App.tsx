import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ShieldAlert } from "lucide-react";
import { kodeDariPath, ke } from "./lib/rute";
import { useRoom } from "./store/useRoom";
import Beranda from "./ui/Beranda";
import Lobby from "./ui/Lobby";
import Permainan from "./ui/Permainan";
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
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
        <StatusKoneksi />
        <section className="berkas animate-masuk relative space-y-3 p-6 text-center">
          <span className="segel-merk mx-auto" aria-hidden>
            B
          </span>
          <p className="label-mono text-kuningan">Room {kode}</p>
          <h1 className="font-judul text-[32px] font-semibold leading-tight text-kertas">
            Menyambung ke room
          </h1>
          <p className="flex items-center justify-center gap-2 text-sm text-kelabu">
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
          className="tombol tombol-hantu mx-auto text-sm font-medium"
        >
          Batal
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-5 py-8">
      <StatusKoneksi />

      <section className="lembar animate-masuk relative overflow-hidden p-5 pb-20 sm:p-6 sm:pb-20">
        <span aria-hidden className="lubang-arsip" />
        <div className="flex items-start justify-between gap-3 pl-5">
          <div>
            <p className="label-mono text-tinta/50">Undangan rahasia</p>
            <h1 className="mt-1 font-judul text-[32px] font-semibold leading-none tracking-tight text-tinta">
              Gabung ke room
            </h1>
          </div>
          <span aria-hidden className="segel-merk segel-kecil">
            B
          </span>
        </div>

        <div className="mt-5 pl-5">
          <label
            htmlFor="kode-room"
            className="label-mono block text-tinta/50"
          >
            Kode room
          </label>
          <input
            id="kode-room"
            type="text"
            readOnly
            value={kode}
            className="mt-1.5 w-full border border-tinta/20 bg-tinta/5 px-3 py-2.5 font-mono text-2xl font-bold uppercase tracking-[0.35em] text-tinta [border-radius:3px_10px_3px_3px]"
          />
        </div>

        <span
          aria-hidden
          className="stempel absolute bottom-11 right-5 text-segel-2/70"
        >
          Khusus tamu
        </span>
      </section>

      <form
        onSubmit={kirim}
        noValidate
        className="berkas relative z-10 mx-1 -mt-8 animate-naik space-y-4 p-5 sm:p-6"
      >
        <div className="space-y-1.5">
          <label htmlFor="nama" className="label-mono block text-kelabu">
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
          <p className="text-xs leading-relaxed text-kelabu">
            2–16 karakter, cukup satu nama panggilan.
          </p>
        </div>

        {(galatLokal ?? galat?.pesan ?? null) && (
          <p
            role="alert"
            data-testid="galat"
            className="animate-getar border border-segel/55 bg-segel/15 px-3 py-2.5 text-sm text-kertas [border-radius:4px_10px_4px_4px]"
          >
            {galatLokal ?? galat?.pesan}
          </p>
        )}

        <button
          type="submit"
          disabled={status === "menyambung"}
          className="tombol tombol-segel w-full"
        >
          Gabung
          <ArrowRight size={18} aria-hidden />
        </button>
      </form>

      <button
        type="button"
        onClick={() => ke("/")}
        className="tombol tombol-hantu mx-auto min-h-10 px-3 text-sm font-medium"
      >
        <ArrowLeft size={14} aria-hidden />
        Batal
      </button>
    </main>
  );
}

function LayarDigantikan({ kode }: { kode: string }) {
  const sambungLagi = useRoom((s) => s.sambungLagi);
  const lupakan = useRoom((s) => s.lupakan);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
      <section className="lembar animate-masuk relative overflow-hidden p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-segel/40 bg-segel/10 text-segel-2">
          <ShieldAlert size={22} aria-hidden />
        </span>
        <p className="label-mono mt-4 text-tinta/50">Room {kode}</p>
        <h1 className="mt-1.5 font-judul text-[30px] font-semibold leading-[1.05] tracking-tight text-tinta">
          Sesi ini dipakai di tab atau perangkat lain.
        </h1>
        <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-tinta/70">
          Satu pemain cuma bisa memakai satu layar. Sambung lagi di sini kalau mau lanjut dari
          perangkat ini.
        </p>
        <span
          aria-hidden
          className="stempel mx-auto mt-5 inline-flex text-segel-2/70"
        >
          Sesi ganda
        </span>
      </section>

      <button
        type="button"
        onClick={sambungLagi}
        className="tombol tombol-segel min-h-12 w-full text-base"
      >
        Sambung lagi
      </button>
      <button
        type="button"
        onClick={() => {
          lupakan();
          ke("/");
        }}
        className="tombol tombol-hantu mx-auto min-h-10 px-3 text-sm font-medium"
      >
        <ArrowLeft size={14} aria-hidden />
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
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-10">
        <StatusKoneksi />
        <section className="berkas animate-pudar space-y-1.5 p-5 text-center">
          <p className="label-mono text-kuningan">Room {kode}</p>
          <p className="text-sm text-kelabu">Menyambung…</p>
        </section>
      </main>
    );
  }

  if (digantikan) return <LayarDigantikan kode={kode} />;
  if (!view) return <LayarGabung kode={kode} />;
  if (view.fase === "lobby") return <Lobby view={view} />;
  return <Permainan />;
}
