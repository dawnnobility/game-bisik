import { Bot } from "lucide-react";

interface Props {
  nama: string;
  kecil?: boolean;
  redup?: boolean;
  bot?: boolean;
}

/** Token pemain: inisial untuk manusia, ikon robot untuk pemain AI. */
export function TokenNama({
  nama,
  kecil = false,
  redup = false,
  bot = false,
}: Props) {
  const inisial = [...nama.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span
      className={kecil ? "token token-kecil" : "token"}
      data-redup={redup ? "true" : "false"}
      data-bot={bot ? "true" : "false"}
      aria-hidden
    >
      {bot ? <Bot size={kecil ? 12 : 16} /> : inisial}
    </span>
  );
}
