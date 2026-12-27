import { useEffect, useRef, useState } from "react";
import { Bot, Check, Copy, Crown, Link2, LogOut, Play, UserPlus, Users, X } from "lucide-react";
import { MAKS_KURSI as KAPASITAS, MIN_PEMAIN, type RoomView } from "../../shared/protocol";
import { urlUndangan } from "../lib/format";
import { useRoom } from "../store/useRoom";
import { StatusKoneksi } from "./StatusKoneksi";
import { TokenNama } from "./Token";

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
  const jumlahAi = view.pemain.filter((p) => p.bot).length;
  const ruangTersisa = KAPASITAS - view.pemain.length;
  const bolehTambahAi = host && ruangTersisa > 0 && status === "terhubung";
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
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 px-5 pb-8 pt-6 sm:px-8 lg:py-10">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-baseline gap-2.5">
          <p className="label-mono text-kuningan">Lobby</p>
          <span aria-hidden className="h-px w-8 bg-kuningan/30" />
          <span className="whitespace-nowrap font-mono text-xs tracking-[0.2em] text-kelabu">
            ROOM {view.kode}
          </span>
        </div>
        <StatusKoneksi />
      </header>

      <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr] lg:items-start lg:gap-6">
        <section className="animate-masuk relative" aria-label="Undangan room">
          <div className="lembar relative overflow-hidden p-5 pb-6 sm:p-6">
            <span aria-hidden className="lubang-arsip" />
            <div className="flex items-start justify-between gap-3 pl-5">
              <div>
                <p className="label-mono text-tinta/50">Undangan rahasia</p>
                <p className="mt-1 font-judul text-2xl font-semibold leading-tight text-tinta">
                  Kode room
                </p>
              </div>
              <span
                aria-hidden
                className="segel-merk segel-kecil"
              >
                B
              </span>
            </div>

            <div className="relative mt-5 pl-5">
              <strong
                data-testid="kode-room"
                className="block font-mono text-[clamp(2.8rem,13vw,4.2rem)] font-bold leading-none tracking-[0.16em] text-tinta"
              >
                {view.kode}
              </strong>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => salin("kode")}
                  className="tombol tombol-kecil border-tinta/25 bg-tinta/5 text-tinta hover:border-tinta/45 hover:bg-tinta/10"
                >
                  {tersalin === "kode" ? (
                    <Check size={15} aria-hidden className="animate-pop text-segel-2" />
                  ) : (
                    <Copy size={15} aria-hidden />
                  )}
                  {tersalin === "kode" ? "Tersalin!" : "Salin kode"}
                </button>
                <button
                  type="button"
                  onClick={() => salin("link")}
                  className="tombol tombol-kecil border-tinta/25 bg-tinta/5 text-tinta hover:border-tinta/45 hover:bg-tinta/10"
                >
                  {tersalin === "link" ? (
                    <Check size={15} aria-hidden className="animate-pop text-segel-2" />
                  ) : (
                    <Link2 size={15} aria-hidden />
                  )}
                  {tersalin === "link" ? "Tersalin!" : "Salin link"}
                </button>
              </div>
            </div>

            <div className="my-5 h-px bg-[repeating-linear-gradient(90deg,rgba(35,31,26,0.28)_0_6px,transparent_6px_12px)]" />

            <div className="pl-5">
              <p className="text-sm leading-relaxed text-tinta/75">
                Bagikan tautan ini ke teman-teman. Mereka cukup buka di HP dan isi nama. Host bisa
                menambah pemain AI dari daftar pemain.
              </p>
              <p className="mt-2 break-all font-mono text-[11px] leading-relaxed text-tinta/55">
                {urlUndangan(view.kode, typeof window === "undefined" ? "" : window.location.origin)}
              </p>
            </div>

            <span
              aria-hidden
              className="stempel ml-5 mt-4 hidden text-segel-2/70 sm:inline-flex"
            >
              {kurang > 0 ? "Menunggu tamu" : "Siap dimulai"}
            </span>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section className="berkas animate-masuk p-5 sm:p-6" aria-label="Daftar pemain">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label-mono text-kuningan">Berkas peserta</p>
                <h2 className="mt-1 flex items-center gap-2 font-judul text-[26px] font-semibold leading-none text-kertas">
                  <Users size={19} aria-hidden className="text-kuningan" />
                  Pemain
                </h2>
              </div>
              <div className="text-right">
                <span
                  className="tabular block font-mono text-lg font-semibold text-kertas"
                  aria-label={`${terhubung} dari ${KAPASITAS} pemain terisi`}
                >
                  {view.pemain.length}/{KAPASITAS}
                </span>
                <div className="mt-1.5 flex gap-1" aria-hidden>
                  {Array.from({ length: KAPASITAS }, (_, i) => (
                    <span
                      key={i}
                      className={[
                        "h-1 w-2.5 rounded-full transition-colors duration-300",
                        i < view.pemain.length ? "bg-kuningan" : "bg-beludru-2",
                      ].join(" ")}
                    />
                  ))}
                </div>
              </div>
            </div>

            <ul className="mt-4 space-y-1.5">
              {view.pemain.map((p, i) => (
                <li
                  key={p.id}
                  data-testid="pemain"
                  data-bot={p.bot ? "true" : "false"}
                  className="baris-pemain animate-kiri flex items-center justify-between gap-2 px-3 py-2.5"
                  data-saya={p.id === view.playerId ? "true" : "false"}
                  data-redup={!p.terhubung ? "true" : "false"}
                  style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TokenNama nama={p.nama} redup={!p.terhubung} bot={p.bot} />
                    <span
                      className={
                        p.terhubung
                          ? "truncate text-[15px] font-semibold text-kertas"
                          : "truncate text-[15px] font-medium text-kelabu"
                      }
                    >
                      {p.nama}
                    </span>
                    {p.bot && (
                      <span className="lencana lencana-emas shrink-0">
                        <Bot size={11} aria-hidden />
                        AI
                      </span>
                    )}
                    {p.id === view.playerId && (
                      <span className="lencana lencana-kertas shrink-0">Kamu</span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className="tabular font-mono text-xs text-kelabu"
                      aria-label={`Skor ${p.skor}`}
                    >
                      {p.skor}
                    </span>
                    {!p.terhubung && (
                      <span className="lencana lencana-merah">Terputus</span>
                    )}
                    {p.host && (
                      <span className="lencana lencana-emas">
                        <Crown size={11} aria-hidden />
                        Host
                      </span>
                    )}
                    {host && p.bot && (
                      <button
                        type="button"
                        data-testid="hapus-bot"
                        onClick={() => kirim({ t: "hapusBot", playerId: p.id })}
                        disabled={status !== "terhubung"}
                        aria-label={`Hapus ${p.nama}`}
                        title="Hapus AI"
                        className="ml-1 inline-flex min-h-8 items-center gap-1 rounded-full border border-kelabu/20 px-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-kelabu transition-colors hover:border-segel/60 hover:bg-segel/20 hover:text-kertas disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <X size={12} aria-hidden />
                        Hapus
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {host && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-kuningan/10 pt-3.5">
                <button
                  type="button"
                  data-testid="tambah-bot"
                  onClick={() => kirim({ t: "tambahBot" })}
                  disabled={!bolehTambahAi}
                  className="tombol tombol-hantu min-h-10 border-kuningan/35 px-3.5 py-2 text-sm font-semibold text-kuningan-2 hover:border-kuningan hover:bg-kuningan/10"
                >
                  <UserPlus size={15} aria-hidden />
                  Tambah AI
                </button>
                <p className="text-xs leading-relaxed text-kelabu">
                  {ruangTersisa > 0
                    ? jumlahAi > 0
                      ? `${jumlahAi} AI di daftar. Bisa dicampur dengan teman.`
                      : "Kalau teman kurang, tambahkan AI."
                    : "Room sudah penuh."}
                </p>
              </div>
            )}

            {kurang > 0 && (
              <p className="mt-3 flex items-start gap-2 border-t border-kuningan/10 pt-3 text-sm leading-relaxed text-kelabu">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-kuningan/70" />
                Butuh minimal {MIN_PEMAIN} pemain. Ajak {kurang} orang lagi, ya.
              </p>
            )}
            {hostTerputus && (
              <p className="animate-naik mt-3 border border-kuningan/30 bg-kuningan/10 px-3 py-2 text-sm leading-relaxed text-kuningan-2 [border-radius:4px_10px_4px_4px]">
                Host sedang terputus. Kalau tidak kembali dalam 30 detik, host pindah ke pemain
                terhubung paling lama.
              </p>
            )}
          </section>

          {galat && (
            <p
              role="alert"
              data-testid="galat"
              className="animate-getar border border-segel/55 bg-segel/15 px-3 py-2.5 text-sm text-kertas [border-radius:4px_10px_4px_4px]"
            >
              {galat.pesan}
            </p>
          )}

          <section className="animate-masuk space-y-3" style={{ animationDelay: "120ms" }}>
            {host ? (
              <>
                <button
                  type="button"
                  onClick={() => kirim({ t: "mulai" })}
                  disabled={kurang > 0 || status !== "terhubung"}
                  className="tombol tombol-segel min-h-13 w-full text-base"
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
              <p
                className="berkas-garis flex items-center justify-center gap-2.5 px-4 py-3.5 text-center text-sm text-kelabu"
                role="status"
              >
                <span className="titik-menunggu text-kuningan" aria-hidden>
                  <span />
                  <span />
                  <span />
                </span>
                Menunggu host memulai…
              </p>
            )}

            <button
              type="button"
              onClick={keluar}
              className="tombol tombol-hantu mx-auto min-h-10 px-3 py-2 text-sm font-medium"
            >
              <LogOut size={15} aria-hidden />
              Keluar room
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
