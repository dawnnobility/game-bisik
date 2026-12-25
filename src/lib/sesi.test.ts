import { describe, it, expect, vi, afterEach } from "vitest";
import {
  bacaSesi,
  hapusSesi,
  kunciSesi,
  simpanSesi,
  type Penyimpanan,
} from "./sesi";

function penyimpananPalsu(): Penyimpanan & { isi: Map<string, string> } {
  const isi = new Map<string, string>();
  return {
    isi,
    getItem(kunci) {
      return isi.has(kunci) ? isi.get(kunci)! : null;
    },
    setItem(kunci, nilai) {
      isi.set(kunci, nilai);
    },
    removeItem(kunci) {
      isi.delete(kunci);
    },
  };
}

describe("sesi", () => {
  it("kunci sesi memakai format bisik:sesi:<KODE>", () => {
    expect(kunciSesi("ABCD")).toBe("bisik:sesi:ABCD");
  });

  it("simpan lalu baca mengembalikan sesi yang sama", () => {
    const p = penyimpananPalsu();
    simpanSesi("ABCD", { playerId: "p1", token: "rahasia" }, p);
    expect(p.isi.get("bisik:sesi:ABCD")).toBe('{"playerId":"p1","token":"rahasia"}');
    expect(bacaSesi("ABCD", p)).toEqual({ playerId: "p1", token: "rahasia" });
  });

  it("hapus menghilangkan sesi tanpa mengganggu kode lain", () => {
    const p = penyimpananPalsu();
    simpanSesi("ABCD", { playerId: "p1", token: "a" }, p);
    simpanSesi("EFGH", { playerId: "p2", token: "b" }, p);
    hapusSesi("ABCD", p);
    expect(bacaSesi("ABCD", p)).toBeNull();
    expect(bacaSesi("EFGH", p)).toEqual({ playerId: "p2", token: "b" });
  });

  it("kunci per kode berbeda: kode lain tidak melihat sesi kode ini", () => {
    const p = penyimpananPalsu();
    simpanSesi("ABCD", { playerId: "p1", token: "a" }, p);
    expect(bacaSesi("WXYZ", p)).toBeNull();
    expect(kunciSesi("ABCD")).not.toBe(kunciSesi("WXYZ"));
  });

  it("belum ada sesi → null", () => {
    expect(bacaSesi("ABCD", penyimpananPalsu())).toBeNull();
  });

  it("JSON rusak → null", () => {
    const p = penyimpananPalsu();
    for (const rusak of ["{", "bukan json", "null", "[]", '"teks"', "123"]) {
      p.isi.set("bisik:sesi:ABCD", rusak);
      expect(bacaSesi("ABCD", p)).toBeNull();
    }
  });

  it("field kurang atau tipe salah → null", () => {
    const p = penyimpananPalsu();
    for (const isi of [
      "{}",
      '{"playerId":"p1"}',
      '{"token":"t"}',
      '{"playerId":"","token":"t"}',
      '{"playerId":"p1","token":""}',
      '{"playerId":1,"token":"t"}',
      '{"playerId":"p1","token":2}',
      '{"playerId":"p1","token":null}',
    ]) {
      p.isi.set("bisik:sesi:ABCD", isi);
      expect(bacaSesi("ABCD", p)).toBeNull();
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("memakai localStorage bila storage tidak diberikan", () => {
    const p = penyimpananPalsu();
    vi.stubGlobal("localStorage", p);
    const kunci = kunciSesi("TES1");
    simpanSesi("TES1", { playerId: "x", token: "y" });
    expect(p.isi.get(kunci)).toBe('{"playerId":"x","token":"y"}');
    expect(bacaSesi("TES1")).toEqual({ playerId: "x", token: "y" });
    hapusSesi("TES1");
    expect(p.isi.has(kunci)).toBe(false);
  });
});
