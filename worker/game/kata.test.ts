import { describe, it, expect } from "vitest";
import { BANK_KATA } from "./kata";

describe("bank kata", () => {
  it("berisi minimal 250 pasang", () => {
    expect(BANK_KATA.length).toBeGreaterThanOrEqual(250);
  });

  it("setiap kata huruf kecil 4–12 karakter", () => {
    for (const pasangan of BANK_KATA) {
      for (const kata of pasangan) {
        expect(kata).toMatch(/^[a-z]{4,12}$/);
      }
    }
  });

  it("dua kata dalam pasangan berbeda", () => {
    for (const [a, b] of BANK_KATA) {
      expect(a).not.toBe(b);
    }
  });

  it("semua kata unik lintas bank", () => {
    const semua = BANK_KATA.flat();
    expect(new Set(semua).size).toBe(semua.length);
  });

  it("tidak ada pasangan ganda atau terbalik", () => {
    const kunci = BANK_KATA.map(([a, b]) => [a, b].sort().join("|"));
    expect(new Set(kunci).size).toBe(kunci.length);
  });
});
