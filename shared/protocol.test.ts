import { describe, it, expect } from "vitest";
import {
  KODE_ALPHABET,
  KODE_POLA,
  KODE_TUTUP,
  PESAN_GALAT,
  type KodeGalat,
} from "./protocol";

describe("protokol bersama", () => {
  it("alfabet kode berisi 24 huruf tanpa I dan O", () => {
    expect(KODE_ALPHABET).toHaveLength(24);
    expect(KODE_ALPHABET).not.toContain("I");
    expect(KODE_ALPHABET).not.toContain("O");
    for (const huruf of KODE_ALPHABET) {
      expect(`AAA${huruf}`).toMatch(KODE_POLA);
    }
  });

  it("pola kode menolak kode yang salah", () => {
    for (const salah of ["ABCI", "ABCO", "abcd", "ABC", "ABCDE", ""]) {
      expect(salah).not.toMatch(KODE_POLA);
    }
    expect("ABCD").toMatch(KODE_POLA);
  });

  it("setiap kode galat punya pesan yang tidak kosong", () => {
    const kode: KodeGalat[] = [
      "ROOM_NOT_FOUND",
      "ROOM_FULL",
      "NAME_TAKEN",
      "INVALID_NAME",
      "GAME_IN_PROGRESS",
      "NOT_HOST",
      "NOT_YOUR_TURN",
      "INVALID_CLUE",
      "INVALID_VOTE",
      "UNKNOWN_SESSION",
      "NOT_ALLOWED_NOW",
      "NOT_ENOUGH_PLAYERS",
      "NOT_BOT",
      "INVALID_MESSAGE",
    ];
    for (const k of kode) {
      expect(PESAN_GALAT[k]).toBeTruthy();
    }
    expect(Object.keys(PESAN_GALAT).sort()).toEqual([...kode].sort());
  });

  it("kode tutup WebSocket stabil", () => {
    expect(KODE_TUTUP).toEqual({ digantikan: 4000, sesiTidakDikenal: 4001, keluar: 4002 });
  });
});
