import { env as envMentah } from "cloudflare:test";
import type { ClientMessage, ServerMessage } from "../shared/protocol";
import type { Env } from "./env";

/** `cloudflare:test` env bertipe global kosong; pakai Env milik worker supaya binding ROOMS terketik. */
export const env = envMentah as unknown as Env;

export interface KlienUji {
  ws: WebSocket;
  pesan: ServerMessage[];
  kodeTutup: number | null;
  alasanTutup: string | null;
  kirim(pesan: ClientMessage | Record<string, unknown> | string): void;
  tunggu(predikat: (p: ServerMessage) => boolean, ms?: number): Promise<ServerMessage>;
  tungguTutup(ms?: number): Promise<{ kode: number; alasan: string }>;
  tutup(): void;
}

/**
 * Membuka WebSocket ke Durable Object room `kode` lewat binding ROOMS.
 * Pesan masuk ditampung di `pesan`; `tunggu` membaca dari kursor maju supaya
 * snapshot lama tidak ikut cocok.
 */
export async function bukaSocket(kode: string): Promise<KlienUji> {
  const stub = env.ROOMS.get(env.ROOMS.idFromName(kode));
  const res = await stub.fetch(
    new Request("https://room/ws", { headers: { Upgrade: "websocket" } }),
  );
  const ws = res.webSocket;
  if (!ws) throw new Error(`Upgrade gagal: status ${res.status}`);
  ws.accept();

  const pesan: ServerMessage[] = [];
  let kursor = 0;
  let kodeTutup: number | null = null;
  let alasanTutup: string | null = null;
  let bangunkan: (() => void) | null = null;
  const pembangun: Array<() => void> = [];

  const kabari = () => {
    bangunkan?.();
    bangunkan = null;
    for (const f of pembangun.splice(0)) f();
  };

  ws.addEventListener("message", (ev: MessageEvent) => {
    try {
      pesan.push(JSON.parse(String(ev.data)) as ServerMessage);
    } catch {
      // abaikan pesan non-JSON dari server
    }
    kabari();
  });
  ws.addEventListener("close", (ev: CloseEvent) => {
    kodeTutup = ev.code;
    alasanTutup = ev.reason;
    kabari();
  });

  async function tunggu(
    predikat: (p: ServerMessage) => boolean,
    ms = 2000,
  ): Promise<ServerMessage> {
    const batas = Date.now() + ms;
    for (;;) {
      while (kursor < pesan.length) {
        const m = pesan[kursor++];
        if (predikat(m)) return m;
      }
      const sisa = batas - Date.now();
      if (sisa <= 0) {
        throw new Error(`Timeout ${ms} ms menunggu pesan. Diterima: ${JSON.stringify(pesan)}`);
      }
      await new Promise<void>((resolve) => {
        let beres = false;
        const selesai = () => {
          if (beres) return;
          beres = true;
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(selesai, sisa);
        bangunkan = selesai;
        pembangun.push(selesai);
      });
    }
  }

  async function tungguTutup(ms = 2000): Promise<{ kode: number; alasan: string }> {
    const batas = Date.now() + ms;
    while (kodeTutup === null) {
      const sisa = batas - Date.now();
      if (sisa <= 0) throw new Error(`Timeout ${ms} ms menunggu socket ditutup.`);
      await new Promise<void>((resolve) => {
        let beres = false;
        const selesai = () => {
          if (beres) return;
          beres = true;
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(selesai, sisa);
        pembangun.push(selesai);
      });
    }
    return { kode: kodeTutup, alasan: alasanTutup ?? "" };
  }

  return {
    ws,
    pesan,
    get kodeTutup() {
      return kodeTutup;
    },
    get alasanTutup() {
      return alasanTutup;
    },
    kirim(pesanMasuk) {
      ws.send(typeof pesanMasuk === "string" ? pesanMasuk : JSON.stringify(pesanMasuk));
    },
    tunggu,
    tungguTutup,
    tutup() {
      try {
        ws.close();
      } catch {
        // sudah tertutup
      }
    },
  };
}
