import { useState, type FormEvent, type ReactElement } from "react";
import { MessageCircle, Send } from "lucide-react";
import { PETUNJUK_MAKS, type RoomView } from "../../shared/protocol";
import { useRoom } from "../store/useRoom";

/** Fase petunjuk: daftar giliran, petunjuk yang sudah masuk, dan form giliran sendiri. */
export function FasePetunjuk({ view }: { view: RoomView }): ReactElement | null {
  const kirim = useRoom((s) => s.kirim);
  const nonaktif = useRoom((s) => s.status !== "terhubung");
  const [teks, setTeks] = useState("");
  const [galatLokal, setGalatLokal] = useState<string | null>(null);

  const p = view.permainan;
  if (!p) return null;

  const nama = (id: string) => view.pemain.find((x) => x.id === id)?.nama ?? "Pemain";
  const saya = view.pemain.find((x) => x.id === view.playerId);
  const giliran = p.giliranSekarang;
  const giliranSaya = giliran === view.playerId && saya?.terhubung === true;
  const petaPetunjuk = new Map(p.petunjuk.map((x) => [x.playerId, x.teks]));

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
      className="animate-naik space-y-4 rounded-2xl border border-beludru bg-latar-2 p-4 shadow-xl shadow-black/25 sm:p-5"
      aria-label="Fase petunjuk"
    >
      <div aria-live="polite" role="status">
        {giliranSaya ? (
          <p className="font-medium text-kuningan">
            Giliranmu. Tulis satu kata petunjuk untuk pemain lain.
          </p>
        ) : giliran ? (
          <p className="text-kelabu">
            Menunggu <span className="font-medium text-kertas">{nama(giliran)}</span>…
          </p>
        ) : (
          <p className="text-kelabu">Menyiapkan giliran…</p>
        )}
      </div>

      <ol className="space-y-2">
        {p.urutanGiliran.map((id, i) => {
          const adaPetunjuk = petaPetunjuk.has(id);
          const teksnya = petaPetunjuk.get(id) ?? null;
          const sekarang = giliran === id;
          const namaPemain = nama(id);
          return (
            <li
              key={id}
              data-testid="baris-giliran"
              className={[
                "flex items-center gap-3 rounded-xl border px-3 py-2",
                sekarang
                  ? "border-kuningan/50 bg-kuningan/10"
                  : "border-beludru/70 bg-beludru/20",
              ].join(" ")}
            >
              <span
                className="tabular w-5 shrink-0 text-center font-mono text-xs text-kelabu"
                aria-hidden
              >
                {i + 1}
              </span>
              <span
                className={[
                  "min-w-0 flex-1 truncate text-sm font-medium",
                  id === view.playerId ? "text-kuningan" : "text-kertas",
                ].join(" ")}
              >
                {namaPemain}
                {id === view.playerId ? " (Kamu)" : ""}
              </span>
              {adaPetunjuk ? (
                teksnya === null ? (
                  <span className="shrink-0 text-xs italic text-kelabu">lewat</span>
                ) : (
                  <span
                    data-testid="teks-petunjuk"
                    className="max-w-[55%] truncate rounded-lg bg-latar/70 px-2.5 py-1 font-mono text-sm text-kertas"
                  >
                    {teksnya}
                  </span>
                )
              ) : sekarang ? (
                <span className="shrink-0 text-xs font-medium text-kuningan">Giliran sekarang</span>
              ) : (
                <span className="shrink-0 text-xs text-kelabu">Menunggu</span>
              )}
            </li>
          );
        })}
      </ol>

      {giliranSaya && (
        <form
          data-testid="form-petunjuk"
          onSubmit={kirimPetunjuk}
          className="animate-naik space-y-2 rounded-xl border border-kuningan/40 bg-latar p-3"
          noValidate
        >
          <label htmlFor="petunjuk" className="flex items-center gap-1.5 text-sm font-medium text-kertas">
            <MessageCircle size={15} aria-hidden className="text-kuningan" />
            Petunjukmu
          </label>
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
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-beludru bg-latar-2 px-3 py-2 font-mono text-base text-kertas placeholder:text-kelabu/50 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={nonaktif}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-segel px-3.5 py-2 text-sm font-semibold text-kertas transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={15} aria-hidden />
              Kirim petunjuk
            </button>
          </div>
          {galatLokal && (
            <p role="alert" className="text-sm text-kertas">
              {galatLokal}
            </p>
          )}
          <p className="text-xs leading-relaxed text-kelabu">
            Satu kata, 1–20 karakter: huruf, angka, atau tanda hubung. Jangan pakai kata di
            kartumu.
          </p>
        </form>
      )}
    </section>
  );
}
