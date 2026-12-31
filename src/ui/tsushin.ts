// サーバーとの通信。切れたらつなぎ直し、返事の来ていない操作は同じ番号で送り直す（サーバーは同じ番号を1回しか効かせない）。
import type { TomoMsg, TomoView } from "../../server/tomo";
// 本物の WebSocket・時計・乱数・保存は外から渡す（store.ts と tests/online.test.ts）。約束は server/README.md
import type { ClientMsg } from "../../server/check";
import type { Mado, State } from "../../server/mado";
import { CONFIG } from "../config";
import type { Action, Owner, Watch } from "../game/types";

const T = CONFIG.tsushin;
export interface Line { send(text: string): void; close(): void }
export interface LineEvents { open(): void; text(raw: string): void; close(code: number): void }
export interface TsushinDeps {
  connect(on: LineEvents): Line;
  /** 端末の鍵。だれにも見せない */
  key: string;
  /** 前に受け取った引き継ぎコード。サーバーは元の文字を持たないので、端末に残す */
  code?: string;
  keepCode(code: string | undefined): void;
  id(): string;
  now(): number;
  later(sec: number, f: () => void): () => void;
  changed(): void;
  say(text: string): void;
  /** この画面が、いま見えているか（無ければ、いつも見えている） */
  mieru?(): boolean;
}
/** wait=つないでいる途中、on=つながっている、taken=別の端末に移った、shut=入れない */
export type LineState = "wait" | "on" | "taken" | "shut";
export type Parts = Partial<Mado> & { state?: State; tomo?: TomoView };
type Stage = Extract<ClientMsg, { t: "ready" | "vote" | "done" }>;
type One = Extract<ClientMsg, { t: "join" | "move" | "code" }>;
interface Act { id: string; at: string; action: Action }
interface Ask { m: Extract<ClientMsg, { t: "ask" }>; sent: boolean; ok(data: unknown): void; ng(e: Error): void }

export class Tsushin {
  line: LineState = "wait";
  /** 自分の番号。-1 は観戦、undefined はまだ名乗っていない */
  no?: number;
  parts: Parts = {};
  code?: string;
  /** 返事を待っている操作。古い順 */
  acts: Act[] = [];
  /** サーバーの時計 − 端末の時計（ミリ秒） */
  ahead = 0;
  private wire?: Line;
  private turn = 0; // 何本目の線か。古い線から遅れて届いた物は捨てる
  private fresh = true; // つないでから、まだ1回も届いていない
  private up = false; // 名乗り終えて、送ってよい
  private tries = 0;
  private sawari = -1e12; // 最後に指でさわった時刻
  private toridashi: number[] = []; // 席を取られて、自動でつなぎ直した時刻
  private heard = 0;
  private touched = -1e9;
  private stop?: () => void; // つなぎ直しの予約
  private asks = new Map<string, Ask>();
  private stage = new Map<string, Stage>(); // 今の段階への返事。切れたら送り直す
  private one?: { m: One; ok(): void; ng(e: Error): void };

  constructor(private deps: TsushinDeps) { this.code = deps.code; }

  // ---- つなぐ
  open(): void {
    this.stop?.();
    this.stop = undefined;
    if (this.deps.mieru?.() === false) { // 裏にある画面は、席を取りに行かない。見えたときに wake がつなぐ
      this.turn++; this.stop = () => {}; this.line = "wait";
      return this.deps.changed();
    }
    const turn = ++this.turn, live = (f: () => void) => { if (turn === this.turn) f(); };
    Object.assign(this, { line: "wait", fresh: true, up: false, heard: this.deps.now() });
    this.wire = this.deps.connect({
      open: () => live(() => { this.heard = this.deps.now(); this.send({ t: "hello", key: this.deps.key }); }),
      text: raw => live(() => this.take(raw)),
      close: code => live(() => this.lost(code)),
    });
    this.beat(turn);
    this.deps.changed();
  }
  /** 画面に戻った、電波が戻った。待たずに確かめる */
  wake(): void {
    if (this.line === "shut" || this.deps.mieru?.() === false) return;
    if (this.line === "taken") { if (!this.toriai()) this.open(); return; } // 戻ってきたこの画面で続ける
    if (this.stop) { this.tries = 0; return this.open(); }
    if (!this.up) return;
    const turn = this.turn, from = this.deps.now();
    this.wire?.send("ping");
    this.deps.later(T.quick, () => { if (turn === this.turn && this.heard < from) this.cut(); });
  }
  private beat(turn: number): void {
    this.deps.later(T.ping, () => {
      if (turn !== this.turn || this.stop) return;
      if (this.deps.now() - this.heard > T.dead * 1000) return this.cut();
      if (this.up) this.wire?.send("ping");
      this.beat(turn);
    });
  }
  /** 短い間に何度も席を取られているか。2つの画面で取り合わないように、数回でやめる */
  private toriai(): boolean {
    const now = this.deps.now();
    this.toridashi = this.toridashi.filter(t => now - t < 60_000);
    return this.toridashi.length >= T.torikae || (this.toridashi.push(now), false);
  }
  /** 返事がないので、こちらから切る */
  private cut(): void { const wire = this.wire; this.lost(1006); wire?.close(); }
  private lost(code: number): void {
    this.turn++; // この線からは、もう受け取らない
    this.wire = undefined;
    this.up = false;
    this.asks.forEach(a => { a.sent = false; });
    if (code === 4001 && this.deps.mieru?.() !== false && this.deps.now() - this.sawari < T.sawari * 1000 && !this.toriai()) { // 同じ端末の、裏に残った別の画面に取られた。いまさわっているこちらが続ける
      this.line = "wait";
      this.stop = this.deps.later(0.4, () => this.open());
    } else if (code === 4001 || code === 4003 || code === 4004) { // 別の端末に移った、合言葉が違う。自動でつなぎ直すと、取り合いになる
      this.line = code === 4001 ? "taken" : "shut";
      this.drop("別の端末でつながりました");
    } else {
      this.line = "wait";
      const sec = Math.min(T.retryMax, T.retry * 2 ** this.tries++);
      this.stop = this.deps.later(code === 4008 ? Math.max(sec, T.quick) : sec, () => this.open());
    }
    this.deps.changed();
  }
  /** 待っている物を全部あきらめる */
  private drop(why: string): void {
    const e = new Error(why), asks = [...this.asks.values()];
    this.acts = [];
    this.stage.clear();
    this.asks.clear();
    this.one?.ng(e);
    this.one = undefined;
    asks.forEach(a => a.ng(e));
  }

  // ---- 受ける
  private take(raw: string): void {
    this.heard = this.deps.now();
    if (raw === "pong") return;
    const m = JSON.parse(raw) as { t: string; no?: number; code?: string; id?: string; text?: string; data?: unknown; now?: number; parts?: Parts };
    if (m.t === "you") {
      if (this.no !== undefined && this.no >= 0 && m.no === -1) { this.drop("この端末では、もう続けられません"); this.parts = {}; } // コードで別の端末に移っていた
      this.no = m.no!;
      if (this.no < 0) this.keep(undefined);
    } else if (m.t === "code") {
      this.keep(m.code);
      this.one?.ok();
      this.one = undefined;
    } else if (m.t === "view") {
      this.ahead = m.now! - this.deps.now();
      this.parts = this.fresh && m.parts!.week ? m.parts! : { ...this.parts, ...m.parts }; // 締め切りから投票までは state しか来ないので、前の物を残す
      if (this.fresh) this.flush();
    } else if (m.t === "answer") {
      this.asks.get(m.id!)?.ok(m.data);
      this.asks.delete(m.id!);
      this.pump();
    } else if (m.t === "ok" || m.t === "no") return this.reply(m.t === "ok", m.id, m.text ?? "");
    this.deps.changed();
  }
  private reply(ok: boolean, id: string | undefined, why: string): void {
    const ask = id === undefined ? undefined : this.asks.get(id);
    if (ask) { this.asks.delete(id!); ask.ng(new Error(why)); this.pump(); }
    else if (id !== undefined) { this.acts = this.acts.filter(a => a.id !== id); if (!ok) this.deps.say(why); }
    else if (!this.up) return this.cut(); // 名乗れなかった。間をあけてやり直す
    else if (this.one) { this.one.ng(new Error(why)); this.one = undefined; }
    else this.deps.say(why);
    this.deps.changed();
  }
  private keep(code: string | undefined): void { if (code !== this.code) this.deps.keepCode((this.code = code)); }

  // ---- 送る
  private send(m: ClientMsg): void { this.wire?.send(JSON.stringify(m)); }
  /** 名乗り終えた。切れる前に送って、返事の来ていない物を送り直す */
  private flush(): void {
    Object.assign(this, { fresh: false, up: true, line: "on", tries: 0 });
    if (this.one && this.one.m.t !== "code" && this.no! >= 0) { this.one.ok(); this.one = undefined; } // 登録も引き継ぎも、もう済んでいた
    if (this.one) this.send(this.one.m);
    for (const a of this.acts) this.send({ t: "act", ...a });
    const at = this.parts.state?.at;
    for (const [t, m] of this.stage) if (m.at === at) this.send(m); else this.stage.delete(t);
    this.pump();
  }
  private pump(): void {
    let left = T.asks - [...this.asks.values()].filter(a => a.sent).length;
    if (this.up) for (const a of this.asks.values()) if (!a.sent && left-- > 0) { a.sent = true; this.send(a.m); }
  }
  /** 操作。切れている間は押せない。同じ操作の返事を待っている間も、二重に送らない */
  act(action: Action): boolean {
    const at = this.parts.state?.at, body = JSON.stringify(action);
    if (!this.up || !at) { this.deps.say("つながっていません。少し待ってください"); return false; }
    const same = action.type === "bet" || action.type === "mark" ? this.acts.slice(-1) : this.acts; // 印と買い目は、間に別の物をはさめば入れ直してよい
    if (same.some(a => JSON.stringify(a.action) === body) || this.acts.length >= CONFIG.server.acts) return false;
    const a = { id: this.deps.id(), at, action };
    this.acts = [...this.acts, a];
    this.send({ t: "act", ...a });
    this.deps.changed();
    return true;
  }
  prep(on: boolean): void { this.wish({ t: "ready", at: this.at, on }); }
  vote(votes: Record<string, Watch>): void { this.wish({ t: "vote", at: this.at, votes }); }
  done(): void { this.wish({ t: "done", at: this.at }); }
  private get at(): string { return this.parts.state?.at ?? ""; }
  private wish(m: Stage): void { this.stage.set(m.t, m); if (this.up) this.send(m); }

  join(name: string, silk: Owner["silk"]): Promise<void> { return this.single({ t: "join", key: this.deps.key, name, silk }); }
  move(code: string): Promise<void> { return this.single({ t: "move", key: this.deps.key, code }); }
  /** コードを作り直す。前のコードは使えなくなる */
  newCode(): Promise<void> { return this.single({ t: "code" }); }
  private single(m: One): Promise<void> {
    if (!this.up) return Promise.reject(new Error("つながっていません。少し待ってください"));
    if (this.one) return Promise.reject(new Error("返事を待っています"));
    return new Promise((ok, ng) => { this.one = { m, ok, ng }; this.send(m); });
  }
  /** 「留守中のできごと」を見終わった */
  /** 友達まわりと、発走前の印 */
  tomo(m: Omit<TomoMsg, "t">): void { if (this.up) this.send({ t: "tomo", ...m }); }
  seen(): void { if (this.up) this.send({ t: "rusu" }); }
  /** さわった印。待つ人数から外れないように、ときどき送る */
  touch(): void {
    const now = this.sawari = this.deps.now();
    if (!this.up || this.no! < 0 || now - this.touched < T.touch * 1000) return;
    this.touched = now;
    this.send({ t: "touch" });
  }
  ask(name: string, ...args: unknown[]): Promise<unknown> {
    return new Promise((ok, ng) => { const id = this.deps.id(); this.asks.set(id, { m: { t: "ask", id, name, args }, sent: false, ok, ng }); this.pump(); });
  }
}
