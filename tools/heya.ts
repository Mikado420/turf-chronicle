// テスト用の部屋。本物の通信・時計・保存の代わりを、サーバーの部品（server/room.ts）に直接つなぐ
import type { Action, Owner, World } from "../src/game/types";
import type { Box } from "../server/hikae";
import type { Mado, State } from "../server/mado";
import { Room } from "../server/room";
import type { Conn, Deps, Seat } from "../server/seki";
import { newStage } from "../server/susumu";
import { Store, type Kv, type Saved } from "../server/store";

/** 端末1台。届いた文は全部 got に残る */
export interface Tel { conn: Conn; got: string[]; parts: Partial<Mado> & { state?: State }; closed?: number; no?: number; code?: string; send(m: object): Promise<void>; act(action: Action | object): Promise<string>; ask(name: string, ...args: unknown[]): Promise<unknown>; error(): string | undefined; drop(): Promise<void> }
/** 端末の鍵の代わり。名前ごとに決まった43文字 */
export const keyOf = (name: string): string => [...name].map(c => c.charCodeAt(0).toString(36)).join("-").padEnd(43, "x").slice(0, 43);
export const sha = async (text: string): Promise<string> => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(x => x.toString(16).padStart(2, "0")).join("");
export const silk = (n: number): Owner["silk"] => ({ pattern: n % 6, base: n % 8, accent: (n + 1) % 8 });

export class Heya {
  rows = new Map<string, string>();
  boxes = new Map<string, string>();
  tels: Tel[] = [];
  now = Date.UTC(2026, 11, 1);
  wakeAt?: number;
  errors: unknown[] = [];
  writes = 0;
  room: Room;
  private ids = 0;
  private dice = 1;
  constructor(private more: Partial<Deps> = {}, saved?: Saved) {
    if (saved) new Store(this.kv).save(saved);
    this.room = this.open();
  }
  kv: Kv = { all: () => [...this.rows], write: (put, del) => { this.writes += put.length; for (const [k, v] of put) this.rows.set(k, v); for (const k of del) this.rows.delete(k); } };
  box: Box = { get: async k => this.boxes.get(k) ?? null, put: async (k, v) => void this.boxes.set(k, v), list: async p => [...this.boxes.keys()].filter(k => k.startsWith(p)), del: async k => void this.boxes.delete(k) };
  private open(): Room {
    return new Room({
      room: "main", kv: this.kv, box: this.box, conns: () => this.tels.filter(t => t.closed === undefined).map(t => t.conn), wake: at => { this.wakeAt = at; }, log: e => { this.errors.push(e); },
      hash: sha, random: n => Uint8Array.from({ length: n }, () => (this.dice = (this.dice * 48271) % 2147483647) & 255), years: async () => {}, ...this.more,
    });
  }
  /** 眠って起きた（メモリーの中身は消え、保存と接続だけが残る） */
  reopen(more: Partial<Deps> = {}): void { Object.assign(this.more, more); this.room = this.open(); }

  /** 端末をつなぐ。from は接続元の住所 */
  tel(from = `10.0.0.${this.ids + 1}`): Tel {
    let seat: Seat = { seen: 0, sent: {} };
    const id = `c${++this.ids}`, got: string[] = [];
    let n = 0;
    const t: Tel = {
      got, parts: {},
      conn: {
        id, from, get: () => seat, set: s => { seat = JSON.parse(JSON.stringify(s)) as Seat; }, close: code => { t.closed = code; },
        send: raw => {
          got.push(raw);
          const m = JSON.parse(raw) as { t: string; no?: number; code?: string; parts?: object };
          if (m.t === "view") Object.assign(t.parts, m.parts);
          if (m.t === "you") t.no = m.no;
          if (m.t === "code") t.code = m.code;
        },
      },
      send: m => { this.now += 100; return this.room.receive(t.conn, typeof m === "string" ? m : JSON.stringify(m), this.now); },
      act: async action => { const from = got.length, id = `a${n++}-${t.conn.id}`; await t.send({ t: "act", id, action }); return this.reply(got.slice(from), id).text ?? ""; },
      ask: async (name, ...args) => { const from = got.length, id = `q${n++}-${t.conn.id}`; await t.send({ t: "ask", id, name, args }); const r = this.reply(got.slice(from), id); if (r.text !== undefined) throw new Error(r.text); return r.data; },
      error: () => { const m = JSON.parse(got[got.length - 1] ?? "{}") as { t?: string; text?: string }; return m.t === "no" ? m.text : undefined; },
      drop: () => { t.closed = 1006; return this.room.leave(t.conn, this.now); },
    };
    this.tels.push(t);
    return t;
  }
  private reply(list: string[], id: string): { text?: string; data?: unknown } {
    return list.map(x => JSON.parse(x) as { id?: string; text?: string; data?: unknown }).find(x => x.id === id) ?? { text: "返事がない" };
  }
  /** つないで名乗る。登録していなければ登録する */
  async enter(name: string, n = this.ids): Promise<Tel> {
    const t = this.tel();
    await t.send({ t: "hello", key: keyOf(name) });
    if (t.no === -1) await t.send({ t: "join", key: keyOf(name), name, silk: silk(n) });
    return t;
  }
  /** 時計を進める。cond になるまで、起きる時刻が来るたびに動かす */
  async until(cond: () => boolean, max = 400): Promise<void> {
    for (let i = 0; !cond(); i++) {
      if (i >= max || this.wakeAt === undefined) throw new Error(`進まない：${this.room.peek().meta.stage.at}`);
      this.now = Math.max(this.now, this.wakeAt);
      this.wakeAt = undefined;
      await this.room.tick(this.now);
    }
  }
  /** 止まるか、limit 秒たつまで動かす */
  async rest(limit = 0): Promise<void> {
    const end = this.now + limit * 1000;
    for (let i = 0; i < 400 && this.wakeAt !== undefined && this.wakeAt <= end; i++) { this.now = Math.max(this.now, this.wakeAt); this.wakeAt = undefined; await this.room.tick(this.now); }
    this.now = Math.max(this.now, end);
  }
  get world(): World { return this.room.peek().world; }
  get at(): string { return this.room.peek().meta.stage.at; }
}

/** 遊んだあとの競馬界を、部屋に入れられる形にする */
export async function savedOf(world: World, names: string[], now: number): Promise<Saved> {
  const members = await Promise.all(names.map(async n => ({ key: await sha(`key:${keyOf(n)}`), code: "", acts: [] })));
  return { world, meta: { salt: "s", stage: newStage(world, now), tries: {}, joins: {}, members } };
}

// ---- テストでよく使う手
export const buy = (offer: number, name: string) => ({ type: "buy", offer, name });
export const cheap = (t: Tel): number => { const l = t.parts.market!.list; return l.indexOf(l.filter(h => h.age === 2).sort((a, b) => a.price! - b.price!)[0]!); };
/** いちばん安い、まだ走れない若い馬（1歳か当歳） */
export const wakai = (t: Tel): number => { const l = t.parts.market!.list; return l.indexOf(l.filter(h => h.age < 2).sort((a, b) => a.price! - b.price!)[0]!); };
/** 全員が今の段階を終える */
export const all = async (heya: Heya, ...tels: Tel[]) => { const at = heya.at; for (const t of tels) await t.send(at.endsWith("prep") ? { t: "ready", at, on: true } : { t: "done", at }); };
export const reach = (heya: Heya, phase: string) => heya.until(() => heya.at.endsWith(phase));
