// 競馬界1つ。端末の文を受けて確かめ、週を進め、見せてよい分だけを配る。通信・時刻・乱数・保存の口は外から渡す
import { CONFIG } from "../src/config";
import { BET_TYPES } from "../src/core/money";
import { apply, newWorld } from "../src/game/game";
import { hasYear } from "../src/game/koyomi";
import { mix } from "../src/game/seed";
import type { Action } from "../src/game/types";
import { adminAct, type AdminMsg } from "./admin";
import { ask, Tapes } from "./ask";
import { maeOf, tomoAct, tomoView } from "./tomo";
import { Bad, readMsg, type ClientMsg } from "./check";
import { keepDay, takeBack } from "./hikae";
import { clean, dayOf, sweep } from "./join";
import { mado, open, phaseOf, state, text } from "./mado";
import { waits } from "./rusu";
import { no, Seki, type Conn, type Deps } from "./seki";
import { hosei } from "./hosei";
import { kesu } from "./kesu";
import { Store, type Saved } from "./store";
import { active, iru, newStage, nextAt, setLimit, stageKey, step, yearsFor } from "./susumu";

const S = CONFIG.server;

export class Room {
  private store: Store;
  private seki: Seki;
  private now!: Saved;
  private loaded = false;
  private clock = 0;
  private line: Promise<unknown> = Promise.resolve();
  private rates = new Map<string, { left: number; at: number }>();
  private tapes = new Tapes();
  private shareAt?: number;
  private bidAt = 0; // 競りを最後に進めた時刻
  private fail?: { n: number; until: number };
  private keepAt = 0;
  constructor(private deps: Deps) {
    this.store = new Store(deps.kv);
    this.seki = new Seki(deps, () => this.now, () => this.save());
  }
  private save(): void { this.store.save(this.now); }

  // ---- 読み込みと控え
  private async load(now: number): Promise<void> {
    if (!this.loaded) {
      const old = this.store.load();
      if (old) this.now = old;
      else {
        await this.deps.years([CONFIG.koyomi.first, CONFIG.koyomi.first + 1].filter(y => !hasYear(y)));
        const world = newWorld(this.seed()), salt = [...this.deps.random(16)].map(x => x.toString(16).padStart(2, "0")).join("");
        this.now = { world, meta: { salt, stage: newStage(world, now), members: [], tries: {}, joins: {} } };
      }
      await this.restore(now);
      hosei(this.now);
      this.keshi();
      const here = this.seki.here();
      this.now.meta.members.forEach((m, i) => { if (!here.has(i) && m.gone === undefined) m.gone = now; });
      this.save();
      this.loaded = true;
      this.shareAt = now; // 眠っている間に送りそびれた分。変わっていなければ何も送らない
    }
    const need = yearsFor(this.now.world);
    if (need.length) await this.deps.years(need);
  }
  /** 馬主を消す（kesu.ts）。後ろの人は番号がずれるので、いったん切る（端末が自動でつなぎ直す） */
  private keshi(): boolean {
    const at = kesu(this.now);
    if (at === undefined) return false;
    for (const c of this.deps.conns()) { const seat = c.get(); if ((seat.no ?? -1) >= at) { c.set({ ...seat, no: undefined }); c.close(4010, "つなぎ直します"); } }
    return true;
  }
  /** 種は53ビット。短いと、見えている結果から総当たりで当てられる */
  private seed(): number {
    const [top, ...rest] = this.deps.random(7);
    return 2 ** 52 + rest.reduce((a, x) => a * 256 + x, top! % 16);
  }
  private async restore(now: number): Promise<void> {
    const { box, restore, room, log } = this.deps;
    if (!box || !restore || this.now.meta.restored === restore) return;
    try { this.now = await takeBack(box, room, restore, this.now, now); } catch (e) { log(e); } // 戻せないときは、今のまま続ける
  }
  /** 日が変わって最初に動くときに、変える前の状態を控える */
  private async daily(now: number): Promise<void> {
    const { meta, world } = this.now, day = dayOf(now), { box, room, log } = this.deps;
    if (meta.day === day || now < this.keepAt || !world.owners.length) return;
    try {
      if (box) await keepDay(box, room, day, this.now);
      meta.day = day;
      sweep(meta, now);
      this.save();
    } catch (e) { this.keepAt = now + 3600_000; log(e); } // 控えられなくても、ゲームは止めない
  }

  // ---- 操作
  private act(at: number, id: string, action: Action, stage: string | undefined, now: number): string {
    const { world, meta } = this.now, me = meta.members[at]!, was = me.acts.find(a => a[0] === id);
    if (was) return was[1]; // 送り直し。もう済んでいる
    if (stage !== undefined && stage !== meta.stage.at) return "先に進んでいました。もう一度確かめてください"; // 切れている間に週が変わると、同じ番号が別の馬になる
    let error = "";
    try {
      if (action.type === "recordSeen") me.record = world.log[world.log.length - 1]?.year ?? me.record;
      else {
        this.allow(action);
        if (action.type === "bid" && !action.up && !action.drop) { // 競りを1つ進めるだけの合図。全員の端末から来るので、間を空けて1つだけ受ける
          if (now - this.bidAt < CONFIG.bokujo.seri.stepSec * 900) return "";
        }
        if (action.type === "bid") this.bidAt = now; // 競りの残り時間は、ここから数える
        this.now.world = apply(world, { ...action, owner: at });
      }
    } catch (e) { error = this.why(e); }
    me.acts = [...me.acts, [id, error] as [string, string]].slice(-S.acts);
    this.save();
    return error;
  }
  /** 端末に返す理由。決まりで断ったもの（普通の Error）だけを見せ、不具合の中身は記録にだけ残す */
  private why(e: unknown): string {
    if (e instanceof Bad || (e instanceof Error && e.constructor === Error)) return e.message;
    this.deps.log(e);
    return "できませんでした。少し待ってください";
  }
  /** apply が確かめない所を、先に確かめる。買い目は比べられる順にそろえる */
  private allow(action: Action): void {
    const { world } = this.now;
    if (!open(world) || (action.type !== "title" && world.phase !== "prep")) no("今はできません");
    if ("raceId" in action) {
      const w = world.races.find(x => x.race.id === action.raceId) ?? no("そのレースはありません");
      if (action.type === "mark" && action.n >= w.entries.length) no("その馬はいません");
    }
    if (action.type === "bet") for (const b of action.bets) if (!BET_TYPES[b.type].ordered) b.horses.sort((x, y) => x - y);
    if ((action.type === "buy" || action.type === "name") && action.name && !clean(action.name)) no("その名前は使えません");
  }

  private async handle(conn: Conn, m: ClientMsg, now: number): Promise<void> {
    if (m.t === "hello") {
      if (await this.seki.hello(conn, m, now)) this.changed(conn, now);
      return;
    }
    const seat = conn.get(), at = seat.no;
    if (at === undefined) return no("はじめに名乗ってください");
    if (m.t === "join") { await this.seki.join(conn, m, now); return this.changed(conn, now); }
    if (m.t === "move") { await this.seki.move(conn, m, now); return this.changed(conn, now); }
    if (m.t === "ask") {
      if (!open(this.now.world)) no("今は見られません");
      return conn.send(text({ t: "answer", id: m.id, data: ask({ world: this.now.world, no: at, tapes: this.tapes }, m.name, m.args) ?? null }));
    }
    if (at < 0) no("観戦中はできません");
    if (this.now.meta.members[at]!.stop) no("参加を止めています");
    if (m.t === "tomo") return tomoAct(this.now, at, m, now, () => [...this.deps.random(12)].map(x => x.toString(16).padStart(2, "0")).join("")), this.save(), this.share(this.deps.conns(), m.op === "mae");
    if (m.t === "code") return this.seki.code(conn, at);
    conn.set({ ...seat, seen: now });
    const { world, meta } = this.now, me = meta.members[at]!;
    if (m.t === "rusu") { delete me.away; this.save(); return this.share([conn]); }
    if (m.t !== "touch" && waits(world, meta, at)) {
      if (!this.on(now).includes(at)) no("次の週から操作できます");
      delete me.wait; // ほかにだれもいなくなった。待たずに始める
    }
    if (m.t === "act") {
      const error = this.act(at, m.id, m.action, m.at, now);
      conn.send(text(error ? { t: "no", id: m.id, text: error } : { t: "ok", id: m.id }));
      if (!error) { if (m.action.type === "bid") this.share(this.deps.conns()); else this.changed(conn, now); }
      return;
    }
    if (m.t !== "touch") this.wish(at, m);
    this.share(this.deps.conns(), true);
  }
  /** 準備完了・投票・見終わった。今の段階への返事でなければ捨てる（同じ週を2回進めない） */
  private wish(at: number, m: Extract<ClientMsg, { t: "ready" | "vote" | "done" }>): void {
    const { world, meta: { stage } } = this.now, others = stage.done.filter(x => x !== at);
    if (m.at !== stage.at || world.closing) return;
    if (m.t === "ready" && world.phase === "prep") {
      stage.done = m.on ? [...others, at] : others;
    }
    if (m.t === "done" && world.phase !== "prep") stage.done = [...others, at];
    if (m.t === "vote" && world.phase === "vote") for (const w of world.races) if (Object.hasOwn(m.votes, w.race.id)) (stage.votes[w.race.id] ??= {})[at] = m.votes[w.race.id]!;
    this.save();
  }

  // ---- 配る
  private on = (now: number): number[] => active(this.now, this.seki.here(), now);
  /** 本人にはすぐ、ほかの人には少しまとめて */
  private changed(conn: Conn, now: number): void {
    this.share([conn]);
    this.shareAt ??= now + S.share * 1000;
  }
  /** 前に送ったものと変わった部分だけを送る */
  private share(conns: Conn[], onlyState = false): void {
    const { world, meta } = this.now, now = this.clock, seri = this.bidAt && world.phase === "prep" && world.seri ? { seri: this.bidAt + CONFIG.bokujo.seri.stepSec * 1000 } : {};
    const common = { ...state(world, meta, this.on(now), now), ...seri, ...(world.phase === "race" && { mae: maeOf(meta, iru(this.now, this.seki.here(), now)) }) }, all = !onlyState && open(world);
    let watcher: ReturnType<typeof mado> | undefined;
    for (const c of conns) {
      const seat = c.get(), sent = { ...seat.sent }, parts: string[] = [];
      if (seat.no === undefined) continue;
      const mine = !all ? {} : seat.no >= 0 ? mado(world, meta, seat.no) : (watcher ??= mado(world, meta, -1));
      if (all && seat.no >= 0) Object.assign(mine, { tomo: tomoView(world, meta, seat.no) });
      for (const [name, value] of Object.entries({ state: common, ...mine })) {
        const body = text(value), mark = mix(0, body);
        if (sent[name] === mark) continue;
        sent[name] = mark;
        parts.push(`"${name}":${body}`);
      }
      if (!parts.length) continue;
      c.set({ ...seat, sent });
      c.send(`{"t":"view","now":${now},"parts":{${parts.join(",")}}}`);
    }
  }

  // ---- 外から呼ぶ口。順に1つずつ行うので、途中で待っても、ほかの操作は割り込まない
  private queue(now: number, job: () => Promise<void>): Promise<void> {
    const run = this.line.then(async () => {
      this.clock = now;
      try { await job(); } catch (e) { this.deps.log(e); }
      try { this.plan(now); } catch (e) { this.deps.log(e); }
    });
    this.line = run;
    return run;
  }
  receive(conn: Conn, raw: string, now: number): Promise<void> {
    const r = this.rates.get(conn.id) ?? { left: S.burst, at: now };
    r.left = Math.min(S.burst, r.left + ((now - r.at) / 1000) * S.rate) - 1;
    r.at = now;
    this.rates.set(conn.id, r);
    if (r.left < 0) { conn.close(4008, "多すぎます"); return this.leave(conn, now); }
    return this.queue(now, async () => {
      let id: string | undefined;
      try {
        const m = readMsg(raw);
        if ("id" in m) id = m.id;
        await this.load(now);
        await this.daily(now);
        await this.handle(conn, m, now);
      } catch (e) {
        if (e instanceof Bad) id ??= e.id;
        conn.send(text({ t: "no", ...(id !== undefined && { id }), text: this.why(e) }));
      }
    });
  }
  /** 切れた。2分以内に戻れば、参加中のまま */
  leave(conn: Conn, now: number): Promise<void> {
    return this.queue(now, async () => {
      this.rates.delete(conn.id);
      const at = conn.get().no;
      conn.set({ ...conn.get(), no: undefined });
      if (at === undefined || at < 0) return;
      await this.load(now);
      if (this.seki.here().has(at)) return;
      this.now.meta.members[at]!.gone = now;
      this.save();
      this.shareAt ??= now + S.share * 1000;
    });
  }
  /** 起きる時刻が来た。重い仕事は1回に1つだけ進めて、残りは次に起きたときに行う */
  tick(now: number): Promise<void> {
    return this.queue(now, async () => {
      if (this.fail && now < this.fail.until) return;
      try {
        await this.load(now);
        await this.daily(now);
        this.work(now);
        this.fail = undefined;
      } catch (e) { // 同じ所でくり返し失敗しても、間をあけてやり直す
        const n = (this.fail?.n ?? 0) + 1;
        this.fail = { n, until: now + Math.min(S.retryMax, S.retry * 2 ** (n - 1)) * 1000 };
        this.deps.log(e);
      }
    });
  }
  private work(now: number): void {
    this.seki.sweep(now);
    const { meta } = this.now, on = this.on(now);
    setLimit(this.now, this.seki.here(), on, now);
    const next = step(this.now, this.seki.here(), on, now);
    if (next) {
      this.now.world = next;
      if (stageKey(next) !== meta.stage.at) {
        meta.stage = { ...newStage(next, now), ...(meta.stage.team && phaseOf(next) !== "prep" && { team: true }) };
        if (phaseOf(next) !== "result") this.tapes.clear(); // 結果の画面でも、もう一度見られる
        this.shareAt = now;
      } else if (!next.closing) this.shareAt ??= now + S.share * 1000;
      this.save();
    }
    if (this.keshi()) { const here = this.seki.here(); this.now.meta.members.forEach((m, i) => { if (!here.has(i)) m.gone ??= now; }); this.save(); this.shareAt = now; }
    if (hosei(this.now)) { this.save(); this.shareAt = now; } // 読み込みのときに当てられなかった手直し
    const all = this.shareAt !== undefined && now >= this.shareAt;
    if (all) this.shareAt = undefined;
    this.share(this.deps.conns(), !all);
  }
  /** 次に起きる時刻を決める */
  private plan(now: number): void {
    if (!this.loaded) return this.deps.wake(this.fail?.until);
    const on = this.on(now), { meta } = this.now, was = JSON.stringify(meta.stage);
    setLimit(this.now, this.seki.here(), on, now);
    if (JSON.stringify(meta.stage) !== was) { this.save(); this.share(this.deps.conns(), true); }
    const all = [nextAt(this.now, this.seki.here(), on, now), this.shareAt, this.seki.sweepAt()].filter(x => x !== undefined);
    this.deps.wake(all.length ? Math.max(Math.min(...all), this.fail?.until ?? 0) : undefined);
  }
  /** 今の中身。テストだけが使う */
  /** 運営の操作。鍵は呼ぶ側（index.ts）が確かめる */
  admin(m: AdminMsg, now: number): Promise<ReturnType<typeof adminAct>> {
    let out!: ReturnType<typeof adminAct>;
    return this.queue(now, async () => {
      out = adminAct(this.now, m);
      if (m.op === "list" || out.error) return;
      this.save();
      for (const c of this.deps.conns()) if (m.op === "stop" && c.get().no === m.no) c.close(4004, "参加を止めています");
      this.share(this.deps.conns().filter(c => !(m.op === "stop" && c.get().no === m.no)));
    }).then(() => out);
  }
  peek(): Saved { return this.now; }
}
