import { Bot } from "lucide-react";

interface Props {
  nama: string;
  kecil?: boolean;
  besar?: boolean;
  redup?: boolean;
  bot?: boolean;
}

/** Token pemain: inisial untuk manusia, ikon robot kecil untuk pemain AI. */
export function TokenNama({ nama, kecil = false, besar = false, redup = false, bot = false }: Props) {
  const inisial = [...nama.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span
      className={[
        "token-nama",
        kecil ? "token-kecil" : "",
        besar ? "token-besar" : "",
      ].join(" ")}
      data-redup={redup ? "true" : "false"}
      data-bot={bot ? "true" : "false"}
      aria-hidden
    >
      {bot ? <Bot size={kecil ? 15 : besar ? 26 : 18} strokeWidth={2.2} /> : inisial}
    </span>
  );
}
