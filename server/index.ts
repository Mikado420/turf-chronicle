// Cloudflare につなぐ所。ここだけが本物の通信・時計・乱数・保存を使い、中身は room.ts に渡す
import { DurableObject } from "cloudflare:workers";
import { CONFIG } from "../src/config";
import { yearLoader } from "../src/game/data";
import { loadYear } from "../src/game/koyomi";
import { placeOf, sameHost } from "./check";
import { ADMIN_PAGE, type AdminMsg } from "./admin";
import type { Box } from "./hikae";
import { Room } from "./room";
import type { Conn, Seat } from "./seki";
import type { Kv } from "./store";

const S = CONFIG.server;
/** ADMIN_KAGI=運営ページ /admin の鍵（無ければ開かない）、ASSETS=画面と年ごとのデータ、HIKAE=控えの置き場、TEST_KAGI=確認用の競馬界の合言葉（無ければ開かない）、MODOSU=戻す控えの名前 */
interface Env { ASSETS: Cf.Fetcher; KEIBAKAI: Cf.Rooms; HIKAE?: Cf.KvBox; TEST_KAGI?: string; MODOSU?: string; ADMIN_KAGI?: string }
type Memo = Seat & { id: string; from: string };

const sha = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, "0")).join("");

const say = (status: number, text: string): Response => new Response(text, { status, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url), room = /^\/ws\/(main|test)$/.exec(pathname)?.[1];
    if (pathname === "/admin") {
      if (!env.ADMIN_KAGI) return say(404, "ありません");
      if (req.method === "GET") return new Response(ADMIN_PAGE, { headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8" } });
      return env.KEIBAKAI.get(env.KEIBAKAI.idFromName("main")).fetch(req);
    }
    if (!room) return pathname.startsWith("/ws") ? say(404, "ありません") : env.ASSETS.fetch(req);
    if (room === "test" && !env.TEST_KAGI) return say(404, "ありません");
    if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return say(426, "WebSocket でつないでください");
    if (!sameHost(req.url, req.headers.get("Origin"))) return say(403, "ここからはつなげません");
    return env.KEIBAKAI.get(env.KEIBAKAI.idFromName(room)).fetch(req);
  },
};

const pump = async (bytes: BodyInit, how: CompressionStream | DecompressionStream): Promise<ArrayBuffer> => new Response(new Response(bytes).body!.pipeThrough(how as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer();
const boxOf = (kv: Cf.KvBox): Box => ({
  get: async key => { const v = await kv.get(key, "arrayBuffer"); return v && new TextDecoder().decode(await pump(v, new DecompressionStream("gzip"))); },
  put: async (key, text) => kv.put(key, await pump(text, new CompressionStream("gzip"))),
  list: async prefix => {
    const out: string[] = [];
    for (let cursor: string | undefined; ;) {
      const r = await kv.list({ prefix, ...(cursor && { cursor }) });
      out.push(...r.keys.map(k => k.name));
      if (r.list_complete || !r.cursor) return out;
      cursor = r.cursor;
    }
  },
  del: key => kv.delete(key),
});

const log = (e: unknown): void => console.error(e instanceof Error ? (e.stack ?? e.message) : e);

export class Keibakai extends DurableObject<Env> {
  private room: Room;
  private adminKey: string | undefined;
  constructor(ctx: Cf.Ctx, env: Env) {
    super(ctx, env);
    this.adminKey = env.ADMIN_KAGI;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); // 眠ったまま返す
    const { sql } = ctx.storage, name = ctx.id.equals(env.KEIBAKAI.idFromName("main")) ? "main" : "test";
    sql.exec("CREATE TABLE IF NOT EXISTS parts (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID");
    const kv: Kv = {
      all: function* () { for (const r of sql.exec("SELECT k, v FROM parts")) yield [r.k as string, r.v as string]; },
      write: (put, del) => ctx.storage.transactionSync(() => {
        for (const [k, v] of put) sql.exec("INSERT INTO parts (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", k, v);
        for (const k of del) sql.exec("DELETE FROM parts WHERE k = ?", k);
      }),
    };
    const from = yearLoader(async path => {
      const res = await env.ASSETS.fetch(`https://assets.local/data/${path}`, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`データが読めません：${path} ${res.status}`);
      return res.json();
    });
    this.room = new Room({
      room: name, kv, log,
      conns: () => this.open().map(ws => this.conn(ws)),
      wake: at => ctx.waitUntil((at === undefined ? ctx.storage.deleteAlarm() : ctx.storage.setAlarm(Math.max(at, Date.now()))).catch(log)),
      hash: sha,
      random: n => crypto.getRandomValues(new Uint8Array(n)),
      years: async list => { for (const y of list) await loadYear(from, y); },
      ...(name === "test" && { pass: env.TEST_KAGI || crypto.randomUUID() }), // 合言葉を消したら、だれも入れない
      ...(env.HIKAE && { box: boxOf(env.HIKAE) }),
      ...(env.MODOSU?.startsWith(`${name}/`) && { restore: env.MODOSU }),
    });
  }
  private open = (): Cf.Socket[] => this.ctx.getWebSockets().filter(ws => ws.readyState === 1);
  private conn(ws: Cf.Socket): Conn {
    const memo = (): Memo => ws.deserializeAttachment() as Memo, { id, from } = memo();
    return {
      id, from,
      send: text => { try { ws.send(text); } catch (e) { log(e); } }, // 切れかけの相手。すぐに close が届く
      close: (code, why) => { try { ws.close(code, why); } catch (e) { log(e); } },
      get: memo,
      set: seat => ws.serializeAttachment({ ...seat, id, from }),
      beat: () => this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0, // まだ ping が来ていなければ、名乗った時刻から数える
    };
  }

  private async admin(req: Request): Promise<Response> {
    const given = req.headers.get("Authorization") ?? "";
    if (!this.adminKey || (await sha(given)) !== (await sha(`Bearer ${encodeURIComponent(this.adminKey)}`))) return say(401, "鍵が違います");
    try {
      return Response.json(await this.room.admin(await req.json() as AdminMsg, Date.now()), { headers: { "Cache-Control": "no-store" } });
    } catch (e) { log(e); return say(400, "できませんでした"); }
  }

  async fetch(req: Request): Promise<Response> {
    if (new URL(req.url).pathname === "/admin") return this.admin(req);
    const from = placeOf(req.headers.get("CF-Connecting-IP") ?? ""), all = this.open();
    if (all.length >= S.conns || all.filter(ws => (ws.deserializeAttachment() as Memo).from === from).length >= S.same) return say(503, "いっぱいです。少し待ってください");
    const { 0: client, 1: ws } = new WebSocketPair();
    this.ctx.acceptWebSocket(ws);
    ws.serializeAttachment({ id: crypto.randomUUID(), from, seen: 0, sent: {} } satisfies Memo);
    return new Response(null, { status: 101, webSocket: client } as ResponseInit);
  }
  webSocketMessage(ws: Cf.Socket, raw: string | ArrayBuffer): Promise<void> {
    return this.room.receive(this.conn(ws), typeof raw === "string" ? raw : "", Date.now()); // 文字でない文は、形の違う文として断る
  }
  webSocketClose(ws: Cf.Socket): Promise<void> {
    const conn = this.conn(ws);
    conn.close(1000, "");
    return this.room.leave(conn, Date.now());
  }
  webSocketError(ws: Cf.Socket): Promise<void> { return this.room.leave(this.conn(ws), Date.now()); }
  alarm(): Promise<void> { return this.room.tick(Date.now()); }
}
