import { useEffect, useRef, useState } from "react";
import { Check, Copy, Crown, Link2, LogOut, Play, Users } from "lucide-react";
import { MAKS_KURSI, MIN_PEMAIN, type RoomView } from "../../shared/protocol";
import { urlUndangan } from "../lib/format";
import { useRoom } from "../store/useRoom";
import { StatusKoneksi } from "./StatusKoneksi";

type JenisSalin = "kode" | "link";

function salinTeks(teks: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(teks)
      .then(() => true)
      .catch(() => false);
  }
  return Promise.resolve(false);
}

export default function Lobby({ view }: { view: RoomView }) {
  const kirim = useRoom((s) => s.kirim);
  const keluar = useRoom((s) => s.keluar);
  const galat = useRoom((s) => s.galat);
  const status = useRoom((s) => s.status);
  const [tersalin, setTersalin] = useState<JenisSalin | null>(null);
  const timerSalin = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerSalin.current) clearTimeout(timerSalin.current);
    };
  }, []);

  const host = view.playerId === view.hostId;
  const terhubung = view.pemain.filter((p) => p.terhubung).length;
  const kurang = Math.max(0, MIN_PEMAIN - terhubung);
  const hostTerputus =
    view.hostId !== null && !view.pemain.find((p) => p.id === view.hostId)?.terhubung;

  function salin(jenis: JenisSalin) {
    const teks = jenis === "kode" ? view.kode : urlUndangan(view.kode, window.location.origin);
    void salinTeks(teks).then((ok) => {
      if (!ok) return;
      setTersalin(jenis);
      if (timerSalin.current) clearTimeout(timerSalin.current);
      timerSalin.current = setTimeout(() => setTersalin(null), 2000);
    });
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-5 px-5 py-8">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-xs uppercase tracking-[0.28em] text-kuningan">Lobby</p>
        <StatusKoneksi />
      </div>

      <section className="rounded-2xl border border-beludru bg-latar-2 p-5 shadow-xl shadow-black/30">
        <p className="text-xs font-medium text-kelabu">Kode room</p>
        <strong
          data-testid="kode-room"
          className="mt-1 block font-mono text-4xl font-semibold tracking-[0.22em] text-kertas"
        >
          {view.kode}
        </strong>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => salin("kode")}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-kuningan/50 bg-kuningan/10 px-3 py-2 text-sm font-semibold text-kuningan transition hover:bg-kuningan/20 active:scale-[0.98]"
          >
            {tersalin === "kode" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
            {tersalin === "kode" ? "Tersalin!" : "Salin kode"}
          </button>
          <button
            type="button"
            onClick={() => salin("link")}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-kuningan/50 bg-kuningan/10 px-3 py-2 text-sm font-semibold text-kuningan transition hover:bg-kuningan/20 active:scale-[0.98]"
          >
            {tersalin === "link" ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
            {tersalin === "link" ? "Tersalin!" : "Salin link"}
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-kelabu">
          Bagikan tautan ini ke teman-teman. Mereka cukup buka di HP dan isi nama.
        </p>
        <p className="mt-1 break-all font-mono text-xs text-kelabu/80">
          {urlUndangan(view.kode, typeof window === "undefined" ? "" : window.location.origin)}
        </p>
      </section>

      <section className="rounded-2xl border border-beludru bg-latar-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-judul text-2xl font-semibold text-kertas">
            <Users size={20} aria-hidden className="text-kuningan" />
            Pemain
          </h2>
          <span
            className="font-mono text-sm text-kelabu"
            aria-label={`${terhubung} dari ${MAKS_KURSI} pemain terisi`}
          >
            {view.pemain.length}/{MAKS_KURSI}
          </span>
        </div>

        <ul className="mt-4 space-y-2">
          {view.pemain.map((p) => (
            <li
              key={p.id}
              data-testid="pemain"
              className={[
                "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5",
                p.terhubung
                  ? "border-beludru bg-beludru/35"
                  : "border-beludru/50 bg-latar/40 text-kelabu",
              ].join(" ")}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={[
                    "grid size-8 shrink-0 place-items-center rounded-full font-mono text-sm font-semibold",
                    p.terhubung ? "bg-kuningan/15 text-kuningan" : "bg-beludru/50 text-kelabu",
                  ].join(" ")}
                  aria-hidden
                >
                  {[...p.nama][0]?.toUpperCase() ?? "?"}
                </span>
                <span
                  className={
                    p.terhubung ? "truncate font-medium text-kertas" : "truncate text-kelabu"
                  }
                >
                  {p.nama}
                </span>
                {p.id === view.playerId && (
                  <span className="shrink-0 rounded-full bg-kertas/10 px-2 py-0.5 text-[11px] font-medium text-kertas">
                    Kamu
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-xs text-kelabu" aria-label={`Skor ${p.skor}`}>
                  {p.skor}
                </span>
                {!p.terhubung && (
                  <span className="rounded-full bg-latar/70 px-2 py-0.5 text-[11px] font-medium text-kelabu">
                    Terputus
                  </span>
                )}
                {p.host && (
                  <span className="flex items-center gap-1 rounded-full bg-kuningan/15 px-2 py-0.5 text-[11px] font-semibold text-kuningan">
                    <Crown size={11} aria-hidden />
                    Host
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>

        {kurang > 0 && (
          <p className="mt-4 text-sm text-kelabu">
            Butuh minimal {MIN_PEMAIN} pemain. Ajak {kurang} orang lagi, ya.
          </p>
        )}
        {hostTerputus && (
          <p className="mt-3 text-sm text-kuningan">
            Host sedang terputus. Kalau tidak kembali dalam 30 detik, host pindah ke pemain
            terhubung paling lama.
          </p>
        )}
      </section>

      {galat && (
        <p
          role="alert"
          data-testid="galat"
          className="rounded-xl border border-segel/50 bg-segel/15 px-3 py-2 text-sm text-kertas"
        >
          {galat.pesan}
        </p>
      )}

      <section className="space-y-3">
        {host ? (
          <>
            <button
              type="button"
              onClick={() => kirim({ t: "mulai" })}
              disabled={kurang > 0 || status !== "terhubung"}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-segel px-4 py-3.5 text-base font-semibold text-kertas transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-beludru disabled:text-kelabu"
            >
              <Play size={18} aria-hidden />
              Mulai permainan
            </button>
            {kurang > 0 && (
              <p className="text-center text-sm text-kelabu" role="status">
                Butuh {kurang} pemain lagi
              </p>
            )}
          </>
        ) : (
          <p className="rounded-xl border border-beludru bg-latar-2 px-4 py-3 text-center text-sm text-kelabu">
            Menunggu host memulai…
          </p>
        )}

        <button
          type="button"
          onClick={keluar}
          className="mx-auto flex min-h-11 items-center gap-1.5 px-3 py-2 text-sm text-kelabu transition hover:text-kertas"
        >
          <LogOut size={15} aria-hidden />
          Keluar room
        </button>
      </section>
    </main>
  );
}
