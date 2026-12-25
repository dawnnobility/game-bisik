import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { kodeDariPath, ke } from "./lib/rute";
import { useRoom } from "./store/useRoom";
import Beranda from "./ui/Beranda";
import Lobby from "./ui/Lobby";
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
  const keluar = useRoom((s) => s.keluar);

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
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
        <StatusKoneksi />
        <section className="space-y-2 rounded-2xl border border-beludru bg-latar-2 p-5 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Room {kode}</p>
          <h1 className="font-judul text-3xl font-semibold text-kertas">Kembali ke room</h1>
          <p className="text-sm text-kelabu">Menyambungkan sesi lamamu…</p>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
      <StatusKoneksi />
      <section className="space-y-4 rounded-2xl border border-beludru bg-latar-2 p-5 shadow-xl shadow-black/30">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Kamu diundang</p>
          <h1 className="font-judul text-3xl font-semibold text-kertas">Gabung ke room</h1>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="kode-room" className="block text-sm font-medium text-kelabu">
            Kode room
          </label>
          <input
            id="kode-room"
            type="text"
            readOnly
            value={kode}
            className="w-full rounded-xl border border-beludru bg-beludru/50 px-3 py-2.5 font-mono text-xl font-semibold uppercase tracking-[0.35em] text-kuningan"
          />
        </div>
        <form onSubmit={kirim} className="space-y-4" noValidate>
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
          {(galatLokal ?? galat?.pesan ?? null) && (
            <p
              role="alert"
              data-testid="galat"
              className="rounded-xl border border-segel/50 bg-segel/15 px-3 py-2 text-sm text-kertas"
            >
              {galatLokal ?? galat?.pesan}
            </p>
          )}
          <button
            type="submit"
            disabled={status === "menyambung"}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
          >
            Gabung
            <ArrowRight size={18} aria-hidden />
          </button>
        </form>
      </section>
      <button
        type="button"
        onClick={() => ke("/")}
        className="mx-auto text-sm text-kelabu underline decoration-kelabu/40 underline-offset-4 hover:text-kertas"
      >
        Batal
      </button>
    </main>
  );
}

function LayarDigantikan({ kode }: { kode: string }) {
  const sambungLagi = useRoom((s) => s.sambungLagi);
  const lupakan = useRoom((s) => s.lupakan);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-10 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Room {kode}</p>
      <h1 className="font-judul text-3xl font-semibold text-kertas">
        Sesi ini dipakai di tab atau perangkat lain.
      </h1>
      <p className="text-sm leading-relaxed text-kelabu">
        Satu pemain cuma bisa memakai satu layar. Sambung lagi di sini kalau mau lanjut dari
        perangkat ini.
      </p>
      <button
        type="button"
        onClick={sambungLagi}
        className="mx-auto min-h-12 rounded-xl bg-segel px-5 py-3 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99]"
      >
        Sambung lagi
      </button>
      <button
        type="button"
        onClick={() => {
          lupakan();
          ke("/");
        }}
        className="mx-auto text-sm text-kelabu underline decoration-kelabu/40 underline-offset-4 hover:text-kertas"
      >
        Kembali ke beranda
      </button>
    </main>
  );
}

function LayarSementara({ kode }: { kode: string }) {
  // Layar permainan sungguhan dipasang di Tugas 9.
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-3 px-5 py-10 text-center">
      <StatusKoneksi />
      <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Room {kode}</p>
      <h1 className="font-judul text-3xl font-semibold text-kertas">Permainan sedang berjalan</h1>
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
    return <Beranda kodeAwal={null} kodeTidakValid={rute.kodeTidakValid} />;
  }

  if (kodeStore !== kode) {
    // Transisi rute: socket untuk kode baru belum dimulai.
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-5 py-10 text-center">
        <StatusKoneksi />
        <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Room {kode}</p>
        <p className="text-sm text-kelabu">Menyambung…</p>
      </main>
    );
  }

  if (digantikan) return <LayarDigantikan kode={kode} />;
  if (!view) return <LayarGabung kode={kode} />;
  if (view.fase === "lobby") return <Lobby view={view} />;
  return <LayarSementara kode={kode} />;
}
