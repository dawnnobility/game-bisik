import { useEffect, useState, type ReactElement } from "react";
import { ArrowRight, Bot, Check, Vote } from "lucide-react";
import { PILIHAN_LANJUT, type PlayerView, type RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";
import { TokenNama } from "./Token";

/** Fase voting: baca petunjuk tiap pemain, pilih yang dicurigai, suara bisa diubah. */
export function FaseVoting({ view }: { view: RoomView }): ReactElement | null {
  const kirim = useRoom((s) => s.kirim);
  const nonaktif = useRoom((s) => s.status !== "terhubung");
  const p = view.permainan;
  const suaraSaya = p?.suaraSaya ?? null;
  const babak = p?.babak ?? 0;
  const [pilihan, setPilihan] = useState<string | null>(suaraSaya);

  useEffect(() => {
    setPilihan(suaraSaya);
  }, [suaraSaya, babak, view.fase]);

  if (!p) return null;

  const pemainById = new Map(view.pemain.map((x) => [x.id, x]));
  const aktif = p.urutanGiliran
    .map((id) => pemainById.get(id))
    .filter((x): x is PlayerView => x !== undefined);
  const saya = pemainById.get(view.playerId);
  const sayaAktif = aktif.some((x) => x.id === view.playerId);
  const nama = (id: string | null) => (id ? (pemainById.get(id)?.nama ?? "Pemain") : null);
  const petaPetunjuk = new Map(p.petunjuk.map((x) => [x.playerId, x.teks]));
  const target = aktif.filter((x) => x.id !== view.playerId);
  const namaSuaraSaya = suaraSaya === PILIHAN_LANJUT ? "Lanjut" : nama(suaraSaya);
  const sudahPersen = aktif.length > 0 ? (p.sudahBersuara.length / aktif.length) * 100 : 0;
  const dipilihLanjut = pilihan === PILIHAN_LANJUT;
  const terkirimLanjut = suaraSaya === PILIHAN_LANJUT;

  function petunjukUntuk(id: string): { ada: boolean; teks: string | null } {
    return { ada: petaPetunjuk.has(id), teks: petaPetunjuk.get(id) ?? null };
  }

  function kirimSuara() {
    if (!pilihan || nonaktif) return;
    kirim({ t: "suara", targetId: pilihan });
  }

  const papanPenonton = (
    <ul className="space-y-2">
      {aktif.map((x, i) => {
        const { ada, teks } = petunjukUntuk(x.id);
        const kosong = !ada || teks === null;
        return (
          <li
            key={x.id}
            data-testid="petunjuk-pemain"
            data-player-id={x.id}
            data-kosong={kosong ? "true" : "false"}
            className="petunjuk-baris animate-kiri"
            style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
          >
            <TokenNama nama={x.nama} kecil bot={x.bot} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-kertas">{x.nama}</span>
                {x.bot && (
                  <span className="tag tag-ai shrink-0">
                    <Bot size={12} aria-hidden />
                    AI
                  </span>
                )}
                {x.id === view.playerId && <span className="tag tag-emas shrink-0">Kamu</span>}
              </div>
              <span className="petunjuk-kutip mt-2 block" data-kosong={kosong ? "true" : "false"}>
                <span className="eyebrow block text-kuningan">Petunjuk</span>
                <span
                  data-testid="teks-petunjuk-voting"
                  className="nilai-petunjuk mt-1 block break-words font-judul text-[1.3rem] font-black italic leading-[1.1] text-kuningan-2"
                >
                  {teks ?? (ada ? "lewat" : "belum ada petunjuk")}
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );

  if (!sayaAktif) {
    return (
      <section
        data-testid="fase-voting"
        className="panel animate-naik space-y-4 p-4 sm:p-5"
        aria-label="Fase voting"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-[10px_10px_10px_3px] border border-kuningan/25 bg-kuningan/10 text-kuningan"
          >
            <Vote size={16} />
          </span>
          <div>
            <p className="eyebrow text-kuningan">Mode penonton</p>
            <p className="mt-2 text-[15px] leading-relaxed text-kelabu" role="status">
              {saya?.peserta
                ? "Kamu sudah tereliminasi. Tunggu pemain lain memilih."
                : "Kamu penonton di babak ini. Tunggu pemain lain memilih."}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="eyebrow text-kuningan">Petunjuk tiap pemain</h3>
            <span className="font-mono text-xs text-kelabu/75">Ringkasan babak ini</span>
          </div>
          {papanPenonton}
        </div>

        <div className="border-t border-kuningan/10 pt-3">
          <p className="text-sm text-kertas">
            <span className="tabular font-mono text-lg font-bold text-kuningan-2">
              {p.sudahBersuara.length}
            </span>{" "}
            dari <span className="tabular font-mono">{aktif.length}</span> pemain sudah memilih.
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-hitam/35" aria-hidden>
            <div
              className="h-full origin-left rounded-full bg-gradient-to-r from-kuningan to-kuningan-2 transition-transform duration-500"
              style={{ transform: `scaleX(${sudahPersen / 100})` }}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="fase-voting"
      className="panel animate-naik space-y-4 p-4 sm:p-5"
      aria-label="Fase voting"
    >
      <div className="space-y-2">
        <p className="eyebrow text-kuningan">Voting · Babak {babak}</p>
        <h2 className="flex items-center gap-2 font-judul text-[28px] font-black leading-none tracking-tight text-kertas sm:text-[31px]">
          <Vote size={24} aria-hidden className="shrink-0 text-segel" />
          Siapa mata-matanya?
        </h2>
        <p
          className={[
            "flex items-start gap-2 text-sm leading-relaxed",
            namaSuaraSaya ? "text-kertas" : "text-kelabu",
          ].join(" ")}
          role="status"
          aria-live="polite"
        >
          {namaSuaraSaya && (
            <span
              aria-hidden
              className="mt-2 size-1.5 shrink-0 rounded-full bg-kuningan shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-kuningan)_18%,transparent)]"
            />
          )}
          <span>
            {namaSuaraSaya
              ? `Suaramu terkirim untuk ${namaSuaraSaya}. Kamu masih bisa menggantinya.`
              : "Pilih satu pemain atau Lanjut, lalu kirim suaramu."}
          </span>
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="eyebrow text-kuningan">Petunjuk tiap pemain</h3>
          <span className="font-mono text-xs text-kelabu/75">Baca dulu, baru pilih</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {aktif.map((x, i) => {
            const sayaSendiri = x.id === view.playerId;
            const { ada, teks } = petunjukUntuk(x.id);
            const kosong = !ada || teks === null;
            const dipilih = pilihan === x.id;
            const terkirim = suaraSaya === x.id;

            if (sayaSendiri) {
              return (
                <div
                  key={x.id}
                  data-testid="kartu-diri"
                  data-player-id={x.id}
                  className="kartu-coblos kartu-diri animate-kiri"
                  style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                >
                  <span className="flex w-full items-start gap-3 p-3 sm:p-3">
                    <TokenNama nama={x.nama} bot={x.bot} />
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-bold text-kertas">{x.nama}</span>
                        <span className="tag tag-emas shrink-0">Kamu</span>
                      </span>
                      <span
                        className="petunjuk-kutip mt-2 block"
                        data-kosong={kosong ? "true" : "false"}
                      >
                        <span className="eyebrow block text-kuningan">Petunjukmu</span>
                        <span
                          data-testid="teks-petunjuk-voting"
                          className="nilai-petunjuk mt-1 block break-words font-judul text-[1.45rem] font-black italic leading-[1.08] text-kuningan-2"
                        >
                          {teks ?? (ada ? "lewat" : "belum ada petunjuk")}
                        </span>
                      </span>
                      <span className="mt-3 block font-mono text-xs font-bold uppercase tracking-[0.08em] text-kelabu/75">
                        Tidak ikut dipilih
                      </span>
                    </div>
                  </span>
                </div>
              );
            }

            return (
              <button
                key={x.id}
                type="button"
                data-testid="pilihan-suara"
                data-dipilih={dipilih ? "true" : "false"}
                data-terkirim={terkirim ? "true" : "false"}
                data-player-id={x.id}
                aria-label={x.bot ? `${x.nama}, AI` : x.nama}
                aria-pressed={dipilih}
                disabled={nonaktif}
                onClick={() => setPilihan(x.id)}
                className="kartu-coblos animate-kiri"
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              >
                <span className="flex w-full items-start gap-3 p-3 sm:p-3">
                  <TokenNama nama={x.nama} bot={x.bot} />
                  <div className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-bold text-kertas">{x.nama}</span>
                      {x.bot && (
                        <span className="tag tag-ai shrink-0">
                          <Bot size={12} aria-hidden />
                          AI
                        </span>
                      )}
                      {terkirim && <span className="tag tag-emas shrink-0">Suaramu</span>}
                    </span>
                    <span
                      className="petunjuk-kutip mt-2 block"
                      data-kosong={kosong ? "true" : "false"}
                    >
                      <span className="eyebrow block text-kuningan">Petunjuk</span>
                      <span
                        data-testid="petunjuk-target"
                        className="nilai-petunjuk mt-1 block break-words font-judul text-[1.45rem] font-black italic leading-[1.08] text-kuningan-2"
                      >
                        {teks ?? (ada ? "lewat" : "belum ada petunjuk")}
                      </span>
                    </span>
                  </div>
                  <span className="flex shrink-0 flex-col items-center gap-2 self-start pt-0.5">
                    {dipilih ? (
                      <span className="animate-pop grid size-6 place-items-center rounded-full bg-kuningan text-latar">
                        <Check size={16} strokeWidth={3} aria-hidden />
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className="size-6 rounded-full border-2 border-kertas/20 bg-hitam/20"
                      />
                    )}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="eyebrow text-kuningan">Belum yakin?</h3>
            <span className="font-mono text-xs text-kelabu/75">Dihitung seperti calon lain</span>
          </div>
          <button
            type="button"
            data-testid="pilihan-lanjut"
            data-dipilih={dipilihLanjut ? "true" : "false"}
            data-terkirim={terkirimLanjut ? "true" : "false"}
            aria-label="Lanjut"
            aria-pressed={dipilihLanjut}
            disabled={nonaktif}
            onClick={() => setPilihan(PILIHAN_LANJUT)}
            className="kartu-coblos animate-kiri"
            style={{ animationDelay: `${Math.min(aktif.length, 8) * 40}ms` }}
          >
            <span className="flex w-full items-start gap-3 p-3 sm:p-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-[10px_10px_10px_3px] border border-kuningan/25 bg-kuningan/10 text-kuningan"
              >
                <ArrowRight size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-bold text-kertas">Lanjut</span>
                  {terkirimLanjut && <span className="tag tag-emas shrink-0">Suaramu</span>}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-kelabu">
                  Tambah satu putaran petunjuk dengan kata yang sama. Kalau pilihan ini menang atau
                  seri di puncak, tidak ada yang tereliminasi.
                </span>
              </div>
              <span className="flex shrink-0 flex-col items-center gap-2 self-start pt-0.5">
                {dipilihLanjut ? (
                  <span className="animate-pop grid size-6 place-items-center rounded-full bg-kuningan text-latar">
                    <Check size={16} strokeWidth={3} aria-hidden />
                  </span>
                ) : (
                  <span
                    aria-hidden
                    className="size-6 rounded-full border-2 border-kertas/20 bg-hitam/20"
                  />
                )}
              </span>
            </span>
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={kirimSuara}
        disabled={pilihan === null || nonaktif}
        className="btn btn-segel min-h-12 w-full text-base"
      >
        <Vote size={16} aria-hidden />
        Kirim suara
      </button>

      <div className="space-y-2 border-t border-kuningan/10 pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow text-kelabu/80">Pemilih</p>
          <span className="tabular font-mono text-xs font-bold text-kelabu/80">
            {p.sudahBersuara.length} dari {aktif.length}
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-hitam/35" aria-hidden>
          <div
            className="h-full origin-left rounded-full bg-gradient-to-r from-kuningan to-kuningan-2 transition-transform duration-500"
            style={{ transform: `scaleX(${sudahPersen / 100})` }}
          />
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {aktif.map((x) => {
            const sudah = p.sudahBersuara.includes(x.id);
            return (
              <li
                key={x.id}
                className={[
                  "flex items-center gap-2 text-xs",
                  sudah ? "text-kuningan-2" : "text-kelabu",
                ].join(" ")}
              >
                <span
                  aria-hidden
                  className={[
                    "size-1.5 rounded-full",
                    sudah ? "bg-kuningan" : "bg-kelabu/40",
                  ].join(" ")}
                />
                {x.nama} · {sudah ? "sudah memilih" : "belum memilih"}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
