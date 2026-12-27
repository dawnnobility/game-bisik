import { useState, type FormEvent, type ReactElement } from "react";
import { Bot, MessageCircle, Send } from "lucide-react";
import { PETUNJUK_MAKS, type RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";
import { TokenNama } from "./Token";

/** Fase petunjuk: daftar giliran, petunjuk yang sudah masuk, dan form giliran sendiri. */
export function FasePetunjuk({ view }: { view: RoomView }): ReactElement | null {
  const kirim = useRoom((s) => s.kirim);
  const nonaktif = useRoom((s) => s.status !== "terhubung");
  const [teks, setTeks] = useState("");
  const [galatLokal, setGalatLokal] = useState<string | null>(null);

  const p = view.permainan;
  if (!p) return null;

  const pemainById = new Map(view.pemain.map((x) => [x.id, x]));
  const nama = (id: string) => pemainById.get(id)?.nama ?? "Pemain";
  const saya = pemainById.get(view.playerId);
  const giliran = p.giliranSekarang;
  const giliranSaya = giliran === view.playerId && saya?.terhubung === true;
  const botGiliran = pemainById.get(giliran ?? "")?.bot === true;
  const petaPetunjuk = new Map(p.petunjuk.map((x) => [x.playerId, x.teks]));
  const sudah = p.petunjuk.length;
  const total = p.urutanGiliran.length;

  function kirimPetunjuk(e: FormEvent) {
    e.preventDefault();
    if (nonaktif) return;
    const bersih = teks.trim();
    if (!bersih) {
      setGalatLokal("Tulis satu kata dulu.");
      return;
    }
    setGalatLokal(null);
    kirim({ t: "petunjuk", teks: bersih });
    setTeks("");
  }

  return (
    <section
      data-testid="fase-petunjuk"
      className="panel animate-naik space-y-4 p-4 sm:p-5"
      aria-label="Fase petunjuk"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-kuningan">Urutan bisikan</p>
          <div aria-live="polite" role="status" className="mt-2">
            {giliranSaya ? (
              <p className="flex items-start gap-2.5 font-judul text-[23px] font-black leading-[1.08] text-kuningan-2 sm:text-[25px]">
                <span aria-hidden className="titik-giliran mt-2 size-2.5 shrink-0 rounded-full bg-kuningan" />
                <span>Giliranmu. Tulis satu kata petunjuk untuk pemain lain.</span>
              </p>
            ) : giliran ? (
              <p className="flex items-start gap-2.5 text-[15px] leading-relaxed text-kelabu">
                <span className="titik-menunggu mt-1.5 shrink-0 text-kuningan" aria-hidden>
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  {botGiliran ? (
                    <>
                      <span className="font-judul text-xl font-bold text-kertas">
                        {nama(giliran)}
                      </span>{" "}
                      sedang menyusun petunjuk…
                    </>
                  ) : (
                    <>
                      Menunggu{" "}
                      <span className="font-judul text-xl font-bold text-kertas">
                        {nama(giliran)}
                      </span>
                      …
                    </>
                  )}
                </span>
              </p>
            ) : (
              <p className="text-[15px] text-kelabu">Menyiapkan giliran…</p>
            )}
          </div>
        </div>
        <span
          className="tabular shrink-0 rounded-[10px_10px_10px_3px] border border-kuningan/25 bg-black/25 px-2.5 py-1.5 font-mono text-xs font-bold text-kuningan-2"
          aria-label={`${sudah} dari ${total} petunjuk masuk`}
        >
          {sudah}/{total}
        </span>
      </div>

      <ol className="space-y-2">
        {p.urutanGiliran.map((id, i) => {
          const adaPetunjuk = petaPetunjuk.has(id);
          const teksnya = petaPetunjuk.get(id) ?? null;
          const sekarang = giliran === id;
          const namaPemain = nama(id);
          const pemain = pemainById.get(id);
          return (
            <li
              key={id}
              data-testid="baris-giliran"
              data-sekarang={sekarang ? "true" : "false"}
              data-selesai={adaPetunjuk ? "true" : "false"}
              data-saya={id === view.playerId ? "true" : "false"}
              data-bot={pemain?.bot ? "true" : "false"}
              className="baris-giliran animate-kiri"
              style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}
            >
              <span
                aria-hidden
                className={[
                  "font-judul text-[1.35rem] font-black italic leading-none",
                  sekarang ? "text-kuningan-2" : "text-kelabu/45",
                ].join(" ")}
              >
                {String(i + 1).padStart(2, "0")}
              </span>

              <TokenNama nama={namaPemain} kecil bot={pemain?.bot === true} redup={!pemain?.terhubung} />

              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span
                    className={[
                      "min-w-0 break-words text-[15px] font-semibold",
                      id === view.playerId ? "text-kuningan-2" : "text-kertas",
                    ].join(" ")}
                  >
                    {namaPemain}
                    {id === view.playerId ? " (Kamu)" : ""}
                  </span>
                  {pemain?.bot && (
                    <span className="tag tag-ai shrink-0">
                      <Bot size={10} aria-hidden />
                      AI
                    </span>
                  )}
                </div>

                <span className="ml-auto flex shrink-0 items-center">
                  {adaPetunjuk ? (
                    teksnya === null ? (
                      <span className="petunjuk-kertas shrink-0" data-lewat="true">
                        lewat
                      </span>
                    ) : (
                      <span
                        data-testid="teks-petunjuk"
                        className="petunjuk-kertas max-w-[12rem] truncate"
                        title={teksnya}
                      >
                        {teksnya}
                      </span>
                    )
                  ) : sekarang ? (
                    <span className="tag tag-emas shrink-0">
                      <span aria-hidden className="titik-giliran size-1.5 rounded-full bg-kuningan" />
                      Giliran sekarang
                    </span>
                  ) : (
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-kelabu/55">
                      Menunggu
                    </span>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {giliranSaya && (
        <form
          data-testid="form-petunjuk"
          onSubmit={kirimPetunjuk}
          className="animate-masuk relative overflow-hidden rounded-[14px_14px_14px_4px] border border-kuningan/35 bg-black/30 p-3.5 sm:p-4"
          noValidate
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="petunjuk"
              className="flex items-center gap-1.5 text-sm font-bold text-kertas"
            >
              <MessageCircle size={15} aria-hidden className="text-kuningan" />
              Petunjukmu
            </label>
            <span className="tabular font-mono text-[10px] text-kelabu/70">
              {teks.length}/{PETUNJUK_MAKS}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              id="petunjuk"
              name="petunjuk"
              type="text"
              value={teks}
              onChange={(e) => {
                setTeks(e.target.value);
                if (galatLokal) setGalatLokal(null);
              }}
              maxLength={PETUNJUK_MAKS}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              placeholder="Satu kata…"
              disabled={nonaktif}
              className="masukan min-w-0 flex-1 font-mono font-bold"
            />
            <button
              type="submit"
              disabled={nonaktif}
              className="btn btn-segel shrink-0 px-3.5 text-sm"
            >
              <Send size={15} aria-hidden />
              Kirim petunjuk
            </button>
          </div>
          {galatLokal && (
            <p role="alert" className="animate-getar mt-2 text-sm font-medium text-[#ffc4b8]">
              {galatLokal}
            </p>
          )}
          <p className="mt-2.5 text-xs leading-relaxed text-kelabu">
            Satu kata, 1–20 karakter: huruf, angka, atau tanda hubung. Jangan pakai kata di
            kartumu.
          </p>
        </form>
      )}
    </section>
  );
}
