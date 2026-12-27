import { useEffect, useRef, useState } from "react";
import { Bot, Check, Copy, Crown, Link2, LogOut, Play, UserPlus, Users, X } from "lucide-react";
import { MAKS_KURSI as KAPASITAS, MIN_PEMAIN, type RoomView } from "../../shared/protocol";
import { urlUndangan } from "../lib/format";
import { useRoom } from "../store/useRoom";
import { Merek, Segel } from "./Merek";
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

  const tautan = urlUndangan(view.kode, typeof window === "undefined" ? "" : window.location.origin);

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-5 px-4 pb-10 pt-5 sm:px-7 lg:py-10">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Merek kode={view.kode}>
          <span className="tag tag-emas hidden shrink-0 sm:inline-flex">
            <Users size={10} aria-hidden />
            Lobby
          </span>
        </Merek>
        <StatusKoneksi />
      </header>

      <div className="grid gap-5 lg:grid-cols-[0.92fr_1.08fr] lg:items-start lg:gap-7">
        <section className="animate-masuk relative" aria-label="Undangan room">
          <div className="paper relative overflow-hidden p-5 sm:p-7">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-14 -top-14 size-40 rounded-full border-[18px] border-segel/8"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow eyebrow-kertas">Undangan rahasia</p>
                <h1 className="mt-2 font-judul text-[2rem] font-black leading-[0.96] tracking-tight text-tinta sm:text-[2.35rem]">
                  Ajak teman
                  <br />
                  <span className="italic text-segel-2">biar ramai.</span>
                </h1>
              </div>
              <Segel />
            </div>

            <div className="relative mt-6 rounded-[14px_14px_14px_4px] border border-tinta/15 bg-tinta/[0.045] px-4 py-4 sm:px-5 sm:py-5">
              <p className="eyebrow eyebrow-kertas text-center">Kode room</p>
              <strong
                data-testid="kode-room"
                className="kode-room mt-2 block text-center"
                aria-label={`Kode room ${view.kode}`}
              >
                {view.kode}
              </strong>
            </div>

            <div className="relative mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => salin("kode")}
                className="btn btn-kertas btn-tipis"
              >
                {tersalin === "kode" ? (
                  <>
                    <Check size={15} aria-hidden />
                    Tersalin!
                  </>
                ) : (
                  <>
                    <Copy size={15} aria-hidden />
                    Salin kode
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => salin("link")}
                className="btn btn-kertas btn-tipis"
              >
                {tersalin === "link" ? (
                  <>
                    <Check size={15} aria-hidden />
                    Tersalin!
                  </>
                ) : (
                  <>
                    <Link2 size={15} aria-hidden />
                    Salin link
                  </>
                )}
              </button>
            </div>

            <span aria-hidden className="garis-putus mt-5 block" />

            <div className="relative mt-4">
              <p className="eyebrow eyebrow-kertas">Tautan undangan</p>
              <p className="mt-1.5 break-all font-mono text-[11px] leading-relaxed text-tinta/60">
                {tautan}
              </p>
            </div>

            <div className="relative mt-5 flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-tinta/45">
                4–10 pemain · satu layar
              </span>
              <span
                aria-hidden
                className="stempel shrink-0 text-segel-2/75"
              >
                {kurang > 0 ? "Menunggu tamu" : "Siap dimulai"}
              </span>
            </div>
          </div>
        </section>

        <div className="min-w-0 space-y-4">
          <section
            className="panel animate-masuk p-4 sm:p-6"
            aria-label="Daftar pemain"
            style={{ animationDelay: "70ms" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow text-kuningan">Berkas peserta</p>
                <h2 className="mt-1.5 flex items-center gap-2 font-judul text-[28px] font-black leading-none text-kertas">
                  <Users size={19} aria-hidden className="text-kuningan" />
                  Pemain
                </h2>
              </div>
              <div className="text-right">
                <span
                  className="tabular block font-mono text-xl font-extrabold text-kertas"
                  aria-label={`${terhubung} dari ${KAPASITAS} pemain terisi`}
                >
                  {view.pemain.length}/{KAPASITAS}
                </span>
                <div className="mt-2 flex justify-end gap-1" aria-hidden>
                  {Array.from({ length: KAPASITAS }, (_, i) => (
                    <span
                      key={i}
                      className={[
                        "h-1.5 w-2 rounded-full transition-colors duration-300",
                        i < view.pemain.length
                          ? i < terhubung
                            ? "bg-kuningan"
                            : "bg-kuningan/35"
                          : "bg-white/10",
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
                  data-saya={p.id === view.playerId ? "true" : "false"}
                  data-redup={!p.terhubung ? "true" : "false"}
                  className="baris-pemain baris-pemain-kolom animate-kiri"
                  style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TokenNama nama={p.nama} redup={!p.terhubung} bot={p.bot} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={
                              p.terhubung
                                ? "truncate text-[15px] font-bold text-kertas"
                                : "truncate text-[15px] font-medium text-kelabu"
                            }
                          >
                            {p.nama}
                          </span>
                          {p.id === view.playerId && (
                            <span className="tag tag-emas shrink-0">Kamu</span>
                          )}
                          {p.bot && (
                            <span className="tag tag-ai shrink-0">
                              <Bot size={10} aria-hidden />
                              AI
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {p.host && (
                            <span className="tag tag-emas">
                              <Crown size={10} aria-hidden />
                              Host
                            </span>
                          )}
                          {!p.terhubung && <span className="tag tag-merah">Terputus</span>}
                          {p.bot && (
                            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-kelabu/50">
                              {p.terhubung ? "siap main" : "menunggu"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className="tabular font-mono text-xs font-bold text-kelabu"
                        aria-label={`Skor ${p.skor}`}
                      >
                        {p.skor}
                      </span>
                      {host && p.bot && (
                        <button
                          type="button"
                          data-testid="hapus-bot"
                          onClick={() => kirim({ t: "hapusBot", playerId: p.id })}
                          disabled={status !== "terhubung"}
                          aria-label={`Hapus ${p.nama}`}
                          title="Hapus AI"
                          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-kelabu/20 px-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-kelabu transition-colors hover:border-segel/60 hover:bg-segel/20 hover:text-kertas disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <X size={12} aria-hidden />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {host && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-kuningan/12 pt-3.5">
                <button
                  type="button"
                  data-testid="tambah-bot"
                  onClick={() => kirim({ t: "tambahBot" })}
                  disabled={!bolehTambahAi}
                  className="btn btn-garis btn-tipis border-kuningan/35 text-kuningan-2 hover:border-kuningan"
                >
                  <UserPlus size={15} aria-hidden />
                  Tambah AI
                </button>
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-kelabu">
                  {ruangTersisa > 0
                    ? jumlahAi > 0
                      ? `${jumlahAi} AI di daftar. Bisa dicampur dengan teman.`
                      : "Kalau teman kurang, tambahkan AI."
                    : "Room sudah penuh."}
                </p>
              </div>
            )}

            {kurang > 0 && (
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-kelabu">
                <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-kuningan/70" />
                Butuh minimal {MIN_PEMAIN} pemain. Ajak {kurang} orang lagi, ya.
              </p>
            )}
            {hostTerputus && (
              <p className="animate-naik mt-3 rounded-[12px_12px_12px_4px] border border-kuningan/30 bg-kuningan/10 px-3 py-2.5 text-sm leading-relaxed text-kuningan-2">
                Host sedang terputus. Kalau tidak kembali dalam 30 detik, host pindah ke pemain
                terhubung paling lama.
              </p>
            )}
          </section>

          {galat && (
            <p
              role="alert"
              data-testid="galat"
              className="animate-getar flex items-start gap-2.5 rounded-[12px_12px_12px_3px] border border-segel/55 bg-segel/15 px-3.5 py-2.5 text-sm leading-snug text-kertas"
            >
              <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#ff8b74]" />
              <span>{galat.pesan}</span>
            </p>
          )}

          <section
            className="animate-masuk space-y-3"
            style={{ animationDelay: "130ms" }}
            aria-label="Kontrol lobby"
          >
            {host ? (
              <>
                <button
                  type="button"
                  onClick={() => kirim({ t: "mulai" })}
                  disabled={kurang > 0 || status !== "terhubung"}
                  className={[
                    "btn btn-segel min-h-12 w-full text-base",
                    kurang === 0 && status === "terhubung" ? "btn-nyala" : "",
                  ].join(" ")}
                >
                  <Play size={18} aria-hidden />
                  Mulai permainan
                </button>
                {kurang > 0 ? (
                  <p
                    className="flex items-center justify-center gap-2.5 rounded-[12px_12px_12px_4px] border border-dashed border-kuningan/20 px-4 py-3 text-center text-sm text-kelabu"
                    role="status"
                  >
                    <span className="titik-menunggu text-kuningan" aria-hidden>
                      <span />
                      <span />
                      <span />
                    </span>
                    Butuh {kurang} pemain lagi
                  </p>
                ) : (
                  <p className="text-center text-sm text-kelabu" role="status">
                    Semua sudah siap. Tekan mulai kalau kamu mau.
                  </p>
                )}
              </>
            ) : (
              <p
                className="flex items-center justify-center gap-2.5 rounded-[12px_12px_12px_4px] border border-dashed border-kuningan/20 px-4 py-3.5 text-center text-sm text-kelabu"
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
              className="btn btn-garis btn-tipis mx-auto text-kelabu hover:text-kertas"
            >
              <LogOut size={14} aria-hidden />
              Keluar room
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
