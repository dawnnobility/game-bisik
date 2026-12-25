export type Acak = () => number; // mengembalikan angka di [0, 1)

const batas = 0x1_0000_0000;

export const acakSistem: Acak = () => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / batas;
};
