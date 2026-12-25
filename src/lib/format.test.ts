import { describe, it, expect } from "vitest";
import { formatSisa, hitungSisaMs, urlUndangan } from "./format";

describe("formatSisa", () => {
  it("memformat sisa waktu sebagai m:ss", () => {
    expect(formatSisa(45_000)).toBe("0:45");
    expect(formatSisa(60_000)).toBe("1:00");
    expect(formatSisa(61_500)).toBe("1:02"); // dibulatkan ke atas
    expect(formatSisa(1_001)).toBe("0:02");
    expect(formatSisa(600_000)).toBe("10:00");
  });

  it("nol atau negatif menjadi 0:00", () => {
    expect(formatSisa(0)).toBe("0:00");
    expect(formatSisa(-500)).toBe("0:00");
    expect(formatSisa(-60_000)).toBe("0:00");
  });
});

describe("hitungSisaMs", () => {
  it("mengurangi batas waktu dengan waktu server dan waktu berlalu", () => {
    expect(hitungSisaMs(10_000, 4_000, 1_000)).toBe(5_000);
    expect(hitungSisaMs(10_000, 4_000, 0)).toBe(6_000);
  });

  it("tidak pernah negatif", () => {
    expect(hitungSisaMs(10_000, 12_000, 0)).toBe(0);
    expect(hitungSisaMs(10_000, 9_000, 5_000)).toBe(0);
  });
});

describe("urlUndangan", () => {
  it("membentuk tautan /r/<KODE> di origin yang diberikan", () => {
    expect(urlUndangan("ABCD", "https://x.dev")).toBe("https://x.dev/r/ABCD");
    expect(urlUndangan("WXYZ", "http://127.0.0.1:8787")).toBe(
      "http://127.0.0.1:8787/r/WXYZ",
    );
  });
});
