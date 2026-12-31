// 端末の通信（src/ui/tsushin.ts）を、代わりの部屋につなぐ。切れて戻る、留守、別の端末への引き継ぎ
import { choices } from "../src/game/next";
import { omakase } from "../src/game/yotei";
import { expect, test } from "vitest";
import "../tools/files";
import { buy, cheap, Heya, keyOf, reach, savedOf, silk, type Tel } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import type { World } from "../src/game/types";
import { Tsushin, type TsushinDeps } from "../src/ui/tsushin";

const S = CONFIG.server, NOON = Date.UTC(2026, 11, 1);
/** 端末1台。電波の切れ方を選べる */
class Phone {
  says: string[] = [];
  sent: string[] = []; // 端末が送った文
  code?: string;
  mieru = true; // 画面が見えているか
  tel?: Tel;
  /** 電波。out=送った物が届く前に切れる、in=届いたが返事が来る前に切れる */
  air: "ok" | "out" | "in" | "off" = "ok";
  jobs: Promise<void>[] = [];
  timers: { at: number; f: () => void }[] = [];
  net: Tsushin;
  private n = 0;
  constructor(private heya: Heya, private name: string, key = keyOf(name)) {
    const later: TsushinDeps["later"] = (sec, f) => { const t = { at: heya.now + sec * 1000, f }; this.timers.push(t); return () => { this.timers = this.timers.filter(x => x !== t); }; };
    this.net = new Tsushin({
      key, keepCode: c => { this.code = c; }, id: () => `${this.name.length}-${this.n++}`, now: () => heya.now, later, changed: () => {}, say: t => { this.says.push(t); }, mieru: () => this.mieru,
      connect: on => {
        if (this.air === "off") { later(0, () => on.close(1006)); return { send: () => {}, close: () => {} }; }
        const tel = (this.tel = heya.tel()), { send, close } = tel.conn;
        tel.conn.send = raw => { send(raw); if (this.air !== "in" && tel.closed === undefined) on.text(raw); };
        tel.conn.close = (code, why) => { close(code, why); on.close(code); };
        later(0, () => on.open());
        return {
          send: raw => {
            this.sent.push(raw);
            if (raw === "ping") { if (this.air === "ok") on.text("pong"); return; }
            if (this.air !== "out") this.jobs.push(heya.room.receive(tel.conn, raw, heya.now));
          },
          close: () => { if (tel.closed === undefined) this.jobs.push(tel.drop()); },
        };
      },
    });
  }
  /** 届くまで待つ。端末の予約も、sec 秒ぶん動かす */
  async wait(sec = 0): Promise<void> {
    const end = this.heya.now + sec * 1000;
    for (;;) {
      while (this.jobs.length) await Promise.all(this.jobs.splice(0));
      const next = this.timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.timers = this.timers.filter(t => t !== next);
      this.heya.now = Math.max(this.heya.now, next.at);
      next.f();
    }
    this.heya.now = Math.max(this.heya.now, end);
  }
  async on(): Promise<this> { this.net.open(); await this.wait(); return this; }
  /** 線が切れて、端末も気付く */
  async cut(): Promise<void> { const t = this.tel!, close = t.conn.close; await t.drop(); close(1006, ""); }
  get acts(): string[] { return this.sent.filter(x => x.includes('"t":"act"')); }
}
let june: World | undefined;
/** 6月から。アリスの厩舎に1頭いて、2人とも前から参加している */
async function room(): Promise<Heya> {
  if (!june) for (june = start(5); june.week < 24;) june = playWeek(june, "何もしない");
  return new Heya({}, await savedOf(apply(june, { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 }), ["アリス", "ボブ"], NOON));
}
const offerOf = (p: Phone) => cheap({ parts: p.net.parts } as Tel);

test("切れて戻っても、操作は1回だけ効く。返事を待つ間に押しても、二重に送らない", async () => {
  const heya = await room(), b = await new Phone(heya, "ボブ").on(), me = () => heya.world.owners[1]!, free = me().medals;
  expect([b.net.line, b.net.no]).toEqual(["on", 1]);
  const action = buy(offerOf(b), "テストベータ") as Parameters<Tsushin["act"]>[0], price = b.net.parts.market!.list[offerOf(b)]!.price!;
  const mares = () => Object.values(heya.world.horses).filter(h => h.name === "テストベータ").length;
  // サーバーには届いたが、返事の前に切れた
  b.air = "in";
  expect(b.net.act(action)).toBe(true);
  expect(b.net.act(action)).toBe(false); // 続けて押しても送らない
  await b.wait();
  expect([b.acts.length, mares(), me().medals]).toEqual([1, 1, free - price]);
  expect(b.net.acts).toHaveLength(1); // 端末は、まだ返事を待っている
  await b.cut();
  expect(b.net.line).toBe("wait");
  expect(b.net.act({ type: "build", facility: "放牧地" })).toBe(false); // 切れている間は押せない
  b.air = "ok";
  await b.wait(5);
  expect([b.net.line, b.net.acts.length, b.acts.length]).toEqual(["on", 0, 2]);
  expect(b.acts[0]).toBe(b.acts[1]); // 同じ番号で送り直した
  expect([mares(), me().medals]).toEqual([1, free - price]);
  expect(b.net.parts.stable!.map(h => h.name)).toEqual(["テストベータ"]);

  // 届く前に切れた。つなぎ直してから、1回だけ効く
  const id = b.net.parts.stable![0]!.id;
  b.air = "out";
  b.net.act({ type: "gear", horseId: id, gear: "メンコ" });
  await b.wait();
  expect(heya.world.horses[id]!.gear).toBeFalsy();
  await b.cut();
  b.air = "ok";
  await b.wait(5);
  expect([heya.world.horses[id]!.gear, b.net.acts.length]).toEqual(["メンコ", 0]);
  expect(heya.errors).toEqual([]);
}, 60000);

test("切れている間に週が変わったら、前の週に押した操作は効かない。電波がない間は、間をあけてつなぎ直す", async () => {
  const heya = await room(), a = await new Phone(heya, "アリス").on(), b = await new Phone(heya, "ボブ").on();
  b.air = "out";
  b.net.act(buy(offerOf(b), "テストベータ") as Parameters<Tsushin["act"]>[0]);
  await b.cut();
  b.air = "off";
  await b.wait(S.stay + 5);
  expect(b.net.line).toBe("wait");
  const at = heya.at;
  for (const phase of ["prep", "vote", "race", "result"]) {
    await reach(heya, phase);
    if (phase === "prep") a.net.prep(true); else a.net.done();
    await a.wait();
  }
  await heya.until(() => heya.at.endsWith("prep") && heya.at !== at);
  b.air = "ok";
  await b.wait(CONFIG.tsushin.retryMax + 1);
  expect([b.net.line, b.net.acts.length, b.says]).toEqual(["on", 0, ["先に進んでいました。もう一度確かめてください"]]);
  expect(Object.values(heya.world.horses).some(h => h.name === "テストベータ")).toBe(false);
  // 線は生きているように見えても、何も届かなければつなぎ直す
  const old = b.tel;
  b.tel!.conn.send = () => {};
  b.air = "out";
  await b.wait(CONFIG.tsushin.dead + CONFIG.tsushin.ping * 2);
  b.air = "ok";
  await b.wait(CONFIG.tsushin.dead + CONFIG.tsushin.ping * 2);
  expect([b.net.line, b.tel === old]).toEqual(["on", false]);
}, 120000);

test("留守の馬は、年齢も状態も変わらない。戻ると「留守中のできごと」が1回だけ出る", async () => {
  const heya = await room(), a = await new Phone(heya, "アリス").on(), b = await new Phone(heya, "ボブ").on();
  const week = async () => {
    const from = `${heya.world.year}-${heya.world.week}-`;
    for (const phase of ["prep", "vote", "race", "result"]) { await reach(heya, phase); await b.wait(3); if (phase === "prep") b.net.prep(true); else b.net.done(); await b.wait(); } // 時計が大きく飛ぶと線を疑ってつなぎ直すので、3秒待つ
    await heya.until(() => !heya.at.startsWith(from));
  };
  b.net.act(buy(offerOf(b), "テストベータ") as Parameters<Tsushin["act"]>[0]); // 1頭もいないと、締め切れない
  await b.wait();
  const id = a.net.parts.stable![0]!.id, umas = a.net.parts.stable!.length;
  await a.cut();
  a.air = "off";
  await a.wait(S.stay + 5);
  await week(); // いなくなった週は、そのまま終わる
  const still = () => { const { paused: _, ...h } = heya.world.horses[id]!; return JSON.stringify(h); }, before = still();
  const view = () => heya.world.horses[id]!.paused;
  expect(view()).toBeTruthy();
  for (let i = 0; i < 30; i++) await week(); // 年をまたぐ
  expect(heya.world.year).toBe(1977);
  expect(still()).toBe(before);
  a.air = "ok";
  await a.wait(CONFIG.tsushin.retryMax + 1);
  const rusu = a.net.parts.rusu!;
  expect([rusu.weeks, rusu.horses.length]).toEqual([31, umas]);
  const h = rusu.horses.find(x => x.id === id)!;
  expect([h.id, h.auto, h.age - h.now]).toEqual([id, true, 1]); // 年をまたいだので、いま戻すと1つ年をとる
  expect(h.wait).toBeGreaterThan(0);
  a.net.seen();
  await a.wait();
  expect(a.net.parts.rusu).toBeNull();
  await reach(heya, "prep");
  a.net.act({ type: "resume", horseId: id }); // 戻す時期は、本人が選ぶ
  await a.wait();
  expect([heya.world.horses[id]!.paused, a.net.parts.stable!.find(x => x.id === id)!.age, a.says]).toEqual([undefined, h.age, []]);
  expect(heya.errors).toEqual([]);
}, 300000);

test("引き継ぎコードで別の端末に移ると、前の端末は使えなくなる", async () => {
  const heya = await room(), old = await new Phone(heya, "ボブ").on();
  void old.net.newCode();
  await old.wait();
  const code = old.code!;
  expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
  const next = await new Phone(heya, "あたらしい端末").on(), bad = next.net.move("AAAA-AAAA-AAAA-AAAA");
  const why = bad.catch((e: Error) => e.message);
  await next.wait();
  expect([await why, next.net.no]).toEqual(["コードが違います", -1]);
  const done = next.net.move(code.toLowerCase());
  await next.wait();
  await done;
  expect([next.net.no, next.net.parts.me!.name, next.code !== code, !!next.code]).toEqual([1, "ボブ", true, true]);
  // 前の端末：切れて、自動ではつなぎ直さない。押しても送れない
  expect(old.net.line).toBe("taken");
  const n = old.sent.length;
  await old.wait(200);
  expect([old.net.line, old.sent.length, old.net.act({ type: "build", facility: "放牧地" })]).toEqual(["taken", n, false]);
  old.net.open(); // 自分でつなぎ直しても、もう馬主ではない
  await old.wait();
  expect([old.net.no, old.net.parts.me, old.code]).toEqual([-1, undefined, undefined]);
  expect(next.net.line).toBe("on");
  // 使ったコードは、もう使えない
  const again = new Phone(heya, "三つ目の端末の名前"), late = (await again.on()).net.move(code).catch((e: Error) => e.message);
  await again.wait();
  expect(await late).toBe("コードが違います");
}, 60000);

test("途中で入った人は観戦から。次の週から操作できる", async () => {
  const heya = await room(), a = await new Phone(heya, "アリス").on(), c = await new Phone(heya, "カトー").on();
  expect([c.net.no, c.net.parts.me, c.net.parts.week!.length > 0]).toEqual([-1, undefined, true]); // 登録の前も見られる
  a.net.touch();
  await a.wait();
  const joined = c.net.join("カトー", silk(5));
  await c.wait();
  await joined;
  expect([c.net.no, c.net.parts.state!.wait, !!c.code]).toEqual([2, [2], true]);
  c.net.act(buy(offerOf(c), "テストガンマ") as Parameters<Tsushin["act"]>[0]);
  await c.wait();
  expect(c.says).toEqual(["次の週から操作できます"]);
  const from = heya.at.replace("prep", "");
  for (const phase of ["prep", "vote", "race", "result"]) { await reach(heya, phase); if (phase === "prep") a.net.prep(true); else a.net.done(); await a.wait(); }
  await heya.until(() => !heya.at.startsWith(from) && heya.at.endsWith("prep"));
  await c.wait();
  expect([c.net.line, c.net.parts.state!.wait]).toEqual(["on", []]);
  c.net.act(buy(offerOf(c), "テストガンマ") as Parameters<Tsushin["act"]>[0]);
  await c.wait();
  expect([c.says.length, c.net.parts.stable!.map(h => h.name)]).toEqual([1, ["テストガンマ"]]);
}, 120000);

test("投票の途中で端末を開き直しても、レース名だけで選んで先へ進める（1人のときも止まらない）", async () => {
  for (const alone of [true, false]) {
    const heya = await room(), a = await new Phone(heya, "アリス").on(), b = alone ? undefined : await new Phone(heya, "ボブ").on();
    if (b) { b.net.act(buy(offerOf(b), "テストベータ") as Parameters<Tsushin["act"]>[0]); await b.wait(); }
    await reach(heya, "prep"); a.net.prep(true); b?.net.prep(true); await a.wait(); await b?.wait();
    await reach(heya, "vote"); await a.wait(3);
    const week = `${heya.world.year}-${heya.world.week}-`;
    await a.cut();
    const again = await new Phone(heya, "アリス").on(), s = again.net.parts.state!; // 前の画面で届いた物は、もう無い
    expect([again.net.no, s.phase, again.net.parts.me, again.net.parts.week]).toEqual([0, "vote", undefined, undefined]);
    expect(s.races!.length).toBe(heya.world.races.length);
    expect(Object.keys(s.races![0]!).sort()).toEqual(["grade", "id", "name", "votes", "watch"]); // 決まった結果は入っていない
    again.net.vote(Object.fromEntries(s.races!.map(r => [r.id, "digest"]))); again.net.done(); b?.net.done(); await again.wait(); await b?.wait();
    await reach(heya, "race"); await again.wait(3);
    expect(heya.world.races.every(w => w.watch === "digest")).toBe(true);
    expect([!!again.net.parts.me, again.net.parts.week!.length]).toEqual([true, heya.world.races.length]);
    again.net.done(); b?.net.done(); await again.wait(); await b?.wait(); await reach(heya, "result"); await again.wait(3);
    again.net.done(); b?.net.done(); await again.wait(); await b?.wait(); await heya.until(() => !heya.at.startsWith(week));
  }
});

test("つないだ端末から、先の予定と自分の路線を伝えられる", async () => {
  const heya = await room(), a = await new Phone(heya, "アリス").on(), id = a.net.parts.stable![0]!.id, saved = heya.room.peek();
  const h = saved.world.horses[id]!, race = choices(saved.world, h)[0]!.race;
  h.records.push({ raceId: race.id, name: "新馬", grade: "maiden", year: saved.world.year, week: saved.world.week - 4, surface: "turf", distance: 1600, place: 1, status: "ok", margin: 0, corners: [], last3f: 35, last3fRank: 1 }); // 1勝しないと重賞に出られない
  const p = omakase(saved.world, id)!;
  expect(p.list.length).toBeGreaterThan(0);
  a.net.act({ type: "answer", horseId: id, next: p.next, yotei: p.list, rest: p.rest, mato: p.list.at(-1)!.id });
  await a.wait(1);
  const got = a.net.parts.stable!.find(x => x.id === id)!.yotei!;
  expect(got.map(y => y.id)).toEqual([p.next, ...p.list.map(k => k.id)]);
  expect(got.at(-1)!.mato).toBe(true);
  a.net.act({ type: "rosen", name: "大きな夢への道", ids: ["r001", "r002"] });
  await a.wait(1);
  expect(a.net.parts.me!.rosen).toEqual([{ name: "大きな夢への道", ids: ["r001", "r002"] }]);
  expect(heya.errors).toEqual([]);
}, 60000);

test("同じ端末に画面が2つ残っていても、さわっている画面が続けられる", async () => {
  const heya = await room(), a = await new Phone(heya, "ボブ").on();
  a.net.touch(); await a.wait();
  // 裏に残った画面は、つなぎに行かない
  const b = new Phone(heya, "ボブ"); b.mieru = false; await b.on();
  expect([a.net.line, b.net.line, b.sent.length]).toEqual(["on", "wait", 0]);
  // 見えていてもさわっていない画面に取られたら、さわっているほうが自動で取り返す
  b.mieru = true; b.net.wake(); await b.wait();
  expect([b.net.line, a.net.line]).toEqual(["on", "wait"]);
  await a.wait(1);
  expect([a.net.line, b.net.line, a.net.no]).toEqual(["on", "taken", 1]);
  // 両方をさわっていても、いつまでも取り合わない
  b.net.touch(); b.net.wake(); await b.wait(); b.net.touch(); await b.wait();
  for (let i = 0; i < 30; i++) { await a.wait(0.5); await b.wait(0.5); }
  expect([a.net.line, b.net.line].sort()).toEqual(["on", "taken"]);
});
