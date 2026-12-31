// 席に着く、登録する、引き継ぐ。だれの接続かは、端末の鍵の SHA-256 だけで決める
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import type { Owner } from "../src/game/types";
import { Bad, type ClientMsg } from "./check";
import type { Box } from "./hikae";
import { dayOf, joinedToday, missed, newCode, ownerNameError, plainCode, tidyName, waitLeft } from "./join";
import { phaseOf, text } from "./mado";
import { waitNow } from "./rusu";
import type { Kv, Saved } from "./store";
import { active, newStage, type Here } from "./susumu";

const S = CONFIG.server;
/** 接続ごとの記憶。no=馬主の番号（-1は観戦、無ければまだ名乗っていない）、seen=最後にさわった時刻、sent=前に送った部分のしるし */
export interface Seat { no?: number; seen: number; sent: Record<string, number> }
export interface Conn { id: string; from: string; send(text: string): void; close(code: number, why: string): void; get(): Seat; set(seat: Seat): void; /** 最後に ping が届いた時刻（分からなければ undefined） */ beat?(): number | undefined }
/** 外から渡す口。from=接続元の住所、pass=合言葉、box=控えの置き場、restore=戻す控えの名前 */
export interface Deps {
  room: string; kv: Kv; conns(): Conn[]; wake(at: number | undefined): void; log(e: unknown): void;
  hash(text: string): Promise<string>; random(n: number): Uint8Array; years(list: number[]): Promise<void>;
  pass?: string; box?: Box; restore?: string;
}
export const no = (why: string): never => { throw new Bad(why); };

export class Seki {
  constructor(private deps: Deps, private saved: () => Saved, private save: () => void) {}

  private codeHash = (code: string): Promise<string> => this.deps.hash(`code:${plainCode(code)}`);
  private keyHash = (key: string): Promise<string> => this.deps.hash(`key:${key}`);
  private from = async (conn: Conn): Promise<string> => (await this.deps.hash(`${this.saved().meta.salt}:${conn.from}`)).slice(0, 24);

  /** つながっている馬主と、最後にさわった時刻 */
  here(): Here {
    const out: Here = new Map();
    for (const c of this.deps.conns()) { const { no: at, seen } = c.get(); if (at !== undefined && at >= 0) out.set(at, Math.max(seen, out.get(at) ?? 0)); }
    return out;
  }
  /** その接続が、最後に生きていた時刻。ping の時刻が分からない接続は、調べない */
  private alive(c: Conn): number | undefined { const b = c.beat?.(), { no: at, seen } = c.get(); return b === undefined || at === undefined || at < 0 ? undefined : Math.max(b, seen); }
  /** スリープした端末は、切れた知らせが来ないことがある。ping がしばらく来ない接続は、切れたものとして扱う（戻れば、端末が自動でつなぎ直す） */
  sweep(now: number): void {
    for (const c of this.deps.conns()) {
      const at = this.alive(c);
      if (at === undefined || now - at < CONFIG.server.mute * 1000) continue;
      const no = c.get().no!;
      c.set({ ...c.get(), no: undefined });
      c.close(4010, "返事がありません");
      if (!this.here().has(no)) { this.saved().meta.members[no]!.gone = at; this.save(); }
    }
  }
  /** 次に調べる時刻。2人以上つながっているときだけ（1人なら、待たせる相手がいない） */
  sweepAt(): number | undefined {
    const list = this.deps.conns().map(c => this.alive(c)).filter(x => x !== undefined);
    return list.length > 1 ? Math.min(...list) + CONFIG.server.mute * 1000 : undefined;
  }
  /** 席に着ける。同じ馬主の前の接続は切る */
  private sit(conn: Conn, at: number, now: number): void {
    if (at >= 0) for (const c of this.deps.conns()) if (c.id !== conn.id && c.get().no === at) {
      c.set({ ...c.get(), no: undefined });
      c.close(4001, "別の端末でつながりました");
    }
    if (at >= 0) delete this.saved().meta.members[at]!.gone;
    conn.set({ no: at, seen: now, sent: {} });
    conn.send(text({ t: "you", no: at, room: this.deps.room }));
  }
  /** 引き継ぎコードを作り直して、本人にだけ送る。残すのは SHA-256 だけ */
  async code(conn: Conn, at: number): Promise<void> {
    const code = newCode(this.deps.random);
    this.saved().meta.members[at]!.code = await this.codeHash(code);
    this.save();
    conn.send(text({ t: "code", code }));
  }

  async hello(conn: Conn, m: Extract<ClientMsg, { t: "hello" }>, now: number): Promise<boolean> {
    const { pass, hash } = this.deps;
    if (conn.get().no !== undefined) no("もう名乗っています");
    if (pass !== undefined && (await hash(m.pass ?? "")) !== (await hash(pass))) { conn.close(4003, "合言葉が違います"); return false; }
    const key = await this.keyHash(m.key);
    const at = this.saved().meta.members.findIndex(x => x.key === key);
    if (this.saved().meta.members[at]?.stop) { conn.close(4004, "参加を止めています"); return false; }
    this.sit(conn, at, now);
    this.save();
    return true;
  }

  async join(conn: Conn, m: Extract<ClientMsg, { t: "join" }>, now: number): Promise<void> {
    const saved = this.saved(), { world, meta } = saved, name = tidyName(m.name), key = await this.keyHash(m.key), from = await this.from(conn);
    if (conn.get().no !== -1 || meta.members.some(x => x.key === key)) no("もう登録しています");
    if (phaseOf(world) !== "prep") no("登録できるのは準備の間だけです。少し待ってください");
    if (world.owners.length >= S.people) no("いっぱいです。観戦はできます");
    if (joinedToday(meta, from, now) >= S.joins) no("今日はもう登録できません");
    const why = ownerNameError(world, name), same = (a: Owner["silk"], b: Owner["silk"]) => a.pattern === b.pattern && a.base === b.base && a.accent === b.accent;
    if (why) no(why);
    if (world.owners.some(o => same(o.silk, m.silk))) no("その勝負服は、もう使われています");
    const at = world.owners.length, busy = active(saved, this.here(), now).length > 0; // ほかの人が週の途中なら、次の週まで観戦
    saved.world = apply(world, { type: "newGame", name, silk: m.silk, owner: at });
    meta.members.push({ key, code: "", acts: [], ...(busy && { wait: waitNow(world) }) });
    meta.joins[from] = { day: dayOf(now), n: joinedToday(meta, from, now) + 1 };
    if (!at) meta.stage = newStage(saved.world, now); // 最初の1人で、競馬界が動き出す
    this.sit(conn, at, now);
    await this.code(conn, at);
  }

  async move(conn: Conn, m: Extract<ClientMsg, { t: "move" }>, now: number): Promise<void> {
    const { meta } = this.saved(), from = await this.from(conn), wait = waitLeft(meta, from, now);
    if (wait) no(`間違いが続きました。${wait}秒待ってください`);
    const key = await this.keyHash(m.key), hash = await this.codeHash(m.code);
    const at = plainCode(m.code) ? meta.members.findIndex(x => x.code === hash) : -1;
    if (at < 0) {
      missed(meta, from, now);
      this.save();
      no("コードが違います");
    }
    if (meta.members.some((x, i) => x.key === key && i !== at)) no("この端末は、ほかの馬主で登録しています");
    delete meta.tries[from];
    meta.members[at]!.key = key; // 前の端末の鍵は、ここで使えなくなる
    this.sit(conn, at, now);
    await this.code(conn, at);
  }
}
