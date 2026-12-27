import { Bot } from "lucide-react";

interface Props {
  nama: string;
  kecil?: boolean;
  besar?: boolean;
  redup?: boolean;
  bot?: boolean;
  kertas?: boolean;
}

/** Token pemain: inisial untuk manusia, ikon robot untuk pemain AI. */
export function TokenNama({
  nama,
  kecil = false,
  besar = false,
  redup = false,
  bot = false,
  kertas = false,
}: Props) {
  const inisial = [...nama.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span
      className={[
        "token",
        kecil ? "token-kecil" : "",
        besar ? "token-besar" : "",
        kertas ? "token-kertas" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-redup={redup ? "true" : "false"}
      data-bot={bot ? "true" : "false"}
      aria-hidden
    >
      {bot ? <Bot size={kecil ? 14 : besar ? 26 : 18} strokeWidth={2.3} /> : inisial}
    </span>
  );
}
