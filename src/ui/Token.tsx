interface Props {
  nama: string;
  kecil?: boolean;
  besar?: boolean;
  redup?: boolean;
}

/** Token inisial pemain: kotak kecil bersudut potong, seperti cap nama di berkas. */
export function TokenNama({ nama, kecil = false, besar = false, redup = false }: Props) {
  const inisial = [...nama.trim()][0]?.toUpperCase() ?? "?";
  return (
    <span
      className={[
        "token-nama",
        kecil ? "token-kecil" : "",
        besar ? "token-besar" : "",
      ].join(" ")}
      data-redup={redup ? "true" : "false"}
      aria-hidden
    >
      {inisial}
    </span>
  );
}
