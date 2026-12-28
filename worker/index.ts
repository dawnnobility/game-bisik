import {
  BOT_BAWAAN,
  KODE_ALPHABET,
  KODE_PANJANG,
  KODE_POLA,
  MAKS_PESAN_BYTE,
  PESAN_GALAT,
  type KodeGalat,
} from "../shared/protocol";
import type { Env } from "./env";
import { Room } from "./room";

export { Room };

function jsonGalat(kode: KodeGalat, status: number): Response {
  return Response.json({ kode, pesan: PESAN_GALAT[kode] }, { status });
}

function buatKode(): string {
  let kode = "";
  const buf = new Uint8Array(1);
  while (kode.length < KODE_PANJANG) {
    crypto.getRandomValues(buf);
    // 240 = 24 * 10, buang sisa supaya pilihan huruf rata
    if (buf[0] >= 240) continue;
    kode += KODE_ALPHABET[buf[0] % KODE_ALPHABET.length];
  }
  return kode;
}

/** Baca body JSON maksimal `maksByte`; kembalikan null bila kepanjangan atau bukan JSON. */
async function bacaJson(request: Request, maksByte: number): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const potongan: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maksByte) {
        await reader.cancel();
        return null;
      }
      potongan.push(value);
    }
  } catch {
    return null;
  }
  const bytes = new Uint8Array(total);
  let posisi = 0;
  for (const bagian of potongan) {
    bytes.set(bagian, posisi);
    posisi += bagian.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}

async function buatRoom(request: Request, env: Env): Promise<Response> {
  const body = await bacaJson(request, MAKS_PESAN_BYTE);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonGalat("INVALID_MESSAGE", 400);
  }
  const nama = (body as { nama?: unknown }).nama;
  if (typeof nama !== "string") {
    return jsonGalat("INVALID_MESSAGE", 400);
  }
  const bot = (body as { bot?: unknown }).bot ?? 0;
  if (typeof bot !== "number" || !Number.isInteger(bot) || bot < 0 || bot > BOT_BAWAAN) {
    return jsonGalat("INVALID_MESSAGE", 400);
  }

  for (let coba = 0; coba < 5; coba++) {
    const kode = buatKode();
    const stub = env.ROOMS.get(env.ROOMS.idFromName(kode));
    let res: Response;
    try {
      res = await stub.fetch(`https://room/init?kode=${kode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nama, bot }),
      });
    } catch {
      continue;
    }
    if (res.status === 409) continue;
    if (res.status === 200 || res.status === 400) {
      return Response.json(await res.json(), { status: res.status });
    }
  }
  return Response.json(
    { pesan: "Gagal membuat room. Coba lagi sebentar lagi." },
    { status: 503 },
  );
}

async function keluarRoom(request: Request, env: Env): Promise<Response> {
  const body = await bacaJson(request, MAKS_PESAN_BYTE);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonGalat("INVALID_MESSAGE", 400);
  }
  const { kode, playerId, token } = body as {
    kode?: unknown;
    playerId?: unknown;
    token?: unknown;
  };
  if (
    typeof kode !== "string" ||
    !KODE_POLA.test(kode) ||
    typeof playerId !== "string" ||
    typeof token !== "string"
  ) {
    return jsonGalat("INVALID_MESSAGE", 400);
  }
  const stub = env.ROOMS.get(env.ROOMS.idFromName(kode));
  return stub.fetch("https://room/keluar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ playerId, token }),
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const ip = request.headers.get("cf-connecting-ip") ?? "lokal";
      const { success } = await env.PEMBATAS.limit({ key: ip });
      if (!success) return jsonGalat("NOT_ALLOWED_NOW", 429);
    }

    if (url.pathname === "/api/rooms" && request.method === "POST") {
      return buatRoom(request, env);
    }

    if (url.pathname === "/api/keluar" && request.method === "POST") {
      return keluarRoom(request, env);
    }

    if (url.pathname === "/api/ws" && request.method === "GET") {
      const kode = url.searchParams.get("kode") ?? "";
      if (!KODE_POLA.test(kode)) return jsonGalat("ROOM_NOT_FOUND", 400);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(kode));
      return stub.fetch(request);
    }

    if (url.pathname.startsWith("/api/")) {
      return Response.json({ pesan: "Tidak ditemukan." }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
