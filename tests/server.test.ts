// 共通の競馬界のサーバー。本物の通信を使わず、部品（server/room.ts）に直接つなぐ
import { expect, test } from "vitest";
import "../tools/files";
import { all, buy, cheap, wakai, Heya, keyOf, reach, savedOf, silk, type Tel } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import { mado, open, state } from "../server/mado";
import { ask, askNames, Tapes } from "../server/ask";
import { readMsg } from "../server/check";
import { clean, newCode, plainCode } from "../server/join";
import type { World } from "../src/game/types";

const S = CONFIG.server;
/** 1年目の1月から始める2人（途中で入ると次の週まで観戦なので、前からいる形にする）。1頭ずつ買う（入厩は6月） */
async function pair(): Promise<{ heya: Heya; a: Tel; b: Tel }> {
  const heya = new Heya({}, await savedOf(apply(start(5), { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 }), ["アリス", "ボブ"], Date.UTC(2026, 11, 1))), a = await heya.enter("アリス"), b = await heya.enter("ボブ");
  expect(await a.act(buy(cheap(a), "テストアルファ"))).toBe("");
  expect(await b.act(buy(cheap(b), "テストベータ"))).toBe("");
  await heya.rest(5);
  return { heya, a, b };
}
/** 6月から。アリスの厩舎は3頭でいっぱい、ボブは1頭 */
let june: World | undefined;
async function summer(): Promise<{ heya: Heya; a: Tel; b: Tel }> {
  if (!june) for (june = start(5); june.week < 24;) june = playWeek(june, "何もしない");
  const heya = new Heya({}, await savedOf(apply(june, { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 }), ["アリス", "ボブ"], Date.UTC(2026, 11, 1)));
  const a = await heya.enter("アリス"), b = await heya.enter("ボブ");
  expect(await b.act(buy(cheap(b), "テストベータ"))).toBe("");
  await heya.rest(5);
  expect([a.parts.stable!.length, b.parts.stable!.length]).toEqual([3, 1]);
  return { heya, a, b };
}
test("2人が同じ週を過ごし、同じ結果と同じ中継になる。眠って起きても続きから", async () => {
  const { heya, a, b } = await pair();
  await all(heya, a, b);
  await reach(heya, "vote");
  for (const t of [a, b]) {
    expect(t.parts.week!.every(r => !("result" in r) || !r.result)).toBe(true); // 投票の間は、もう決まっている結果を送らない
    await t.send({ t: "vote", at: heya.at, votes: Object.fromEntries(heya.world.races.map(w => [w.race.id, "full"])) });
  }
  heya.reopen(); // メモリーが消えても、保存と接続から続ける
  await a.send({ t: "touch" });
  await all(heya, a, b);
  await reach(heya, "race");
  const results = (t: Tel) => t.parts.week!.map(r => [r.race.id, r.result]);
  expect(results(a).length).toBeGreaterThan(0);
  expect(results(a).every(([, r]) => !!r)).toBe(true);
  expect(results(a)).toEqual(results(b));
  const id = heya.world.races[0]!.race.id, [x, y] = [await a.ask("tv", id), await b.ask("tv", id)] as { replay: object }[];
  expect(x!.replay).toBeTruthy();
  expect(x!.replay).toEqual(y!.replay);
  await all(heya, a, b);
  await reach(heya, "result");
  await all(heya, a, b);
  await reach(heya, "prep");
  expect([heya.world.year, heya.world.week]).toEqual([1976, 2]);
  expect(a.parts.state).toEqual(b.parts.state);
  expect(a.parts.news).toEqual(b.parts.news);
  expect(heya.errors).toEqual([]);
}, 120000);

test("片方が切れても進む。2分以内に戻れば参加中のまま、過ぎれば残った人だけで進む", async () => {
  const { heya, a, b } = await summer(), first = heya.at;
  await b.drop();
  await all(heya, a);
  await heya.rest(S.stay - 10);
  expect(heya.at).toBe(first); // まだ待っている
  const back = await heya.enter("ボブ");
  expect(back.no).toBe(1);
  expect(back.parts.stable).toHaveLength(1);
  await back.send({ t: "touch" });
  await heya.rest(20);
  expect(heya.at).toBe(first);
  await back.drop();
  await heya.rest(S.stay + 5);
  await heya.until(() => heya.at.endsWith("vote"));
  await all(heya, a); // 残りの段階も、1人で進められる
  await heya.until(() => /race|result/.test(heya.at));
  if (heya.at.endsWith("race")) { await all(heya, a); await reach(heya, "result"); }
  await all(heya, a);
  await reach(heya, "prep");
  await heya.rest(5);
  expect(heya.world.week).toBe(25);
  await a.drop();
  await heya.rest(S.stay + 5);
  const stop = heya.at;
  await heya.rest(3600);
  expect(heya.at).toBe(stop); // だれもいなければ止まる
  expect(heya.wakeAt).toBeUndefined();
}, 120000);

test("2人以上なら、準備完了を押さなくても制限時間で進む", async () => {
  const { heya, a, b } = await pair(), until = heya.room.peek().meta.stage.until!;
  expect(until).toBeGreaterThan(heya.now);
  while (heya.now < until - 40_000) { await a.send({ t: "touch" }); await b.send({ t: "touch" }); await heya.rest(30); }
  expect(heya.at).toBe("1976-1-prep");
  await a.send({ t: "touch" }); await b.send({ t: "touch" });
  await heya.rest(60);
  expect(heya.at).not.toBe("1976-1-prep");
}, 120000);

test("2人いた週は、1人が切れても期限が残り、0になったら始まる。次の週からは、1人なら期限なし", async () => {
  const { heya, a, b } = await pair();
  expect(a.parts.state!.until).toBe(heya.room.peek().meta.stage.until);
  await b.drop();
  const end = heya.room.peek().meta.stage.until!;
  while (heya.now < end - 25_000) { await a.send({ t: "touch" }); await heya.rest(20); }
  expect([heya.at, a.parts.state!.on, a.parts.state!.until]).toEqual(["1976-1-prep", [0], end]);
  await heya.until(() => heya.at === "1976-1-vote");
  expect(heya.now).toBeLessThan(end + 5_000);
  await heya.until(() => heya.at === "1976-2-prep"); // 残った人が何も押さなくても、次の週まで進む
  await a.send({ t: "touch" }); await heya.rest(30);
  expect([heya.at, a.parts.state!.until]).toEqual(["1976-2-prep", undefined]);
  await heya.rest(600);
  expect(heya.at).toBe("1976-2-prep");
  expect(heya.errors).toEqual([]);
}, 120000);

test("スリープした端末（切れた知らせが来ない）は、ping が途絶えたら切れたとみなす。戻れば続きから", async () => {
  const { heya, a, b } = await pair(), t0 = heya.now;
  a.conn.beat = () => heya.now; b.conn.beat = () => t0; // b だけ眠る
  while (heya.now < t0 + (S.mute + 5) * 1000) { await a.send({ t: "touch" }); await heya.rest(10); }
  expect([b.closed, heya.room.peek().meta.members[1]!.gone]).toEqual([4010, t0]);
  expect(a.closed).toBeUndefined();
  const again = await heya.enter("ボブ");
  expect([again.no, heya.room.peek().meta.members[1]!.gone]).toEqual([1, undefined]);
  expect(heya.errors).toEqual([]);
}, 120000);

test("2人とも画面を見ていない間に時間が過ぎたら止まり、戻ったら30秒後に始まる", async () => {
  const { heya, a, b } = await pair(), end = heya.room.peek().meta.stage.until!;
  await a.drop(); await b.drop();
  await heya.rest((end - heya.now) / 1000 + 300);
  expect(heya.at).toBe("1976-1-prep");
  const again = await heya.enter("アリス"), left = again.parts.state!.until! - heya.now;
  expect(left).toBeGreaterThan(S.back * 1000 - 2000); expect(left).toBeLessThanOrEqual(S.back * 1000);
  await heya.until(() => heya.at === "1976-1-vote");
}, 120000);

test("準備OKは、馬を持っていなくても押せて、印や買い目を直しても外れない", async () => {
  const heya = new Heya({}, await savedOf(apply(start(5), { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 }), ["アリス", "ボブ"], Date.UTC(2026, 11, 1))), a = await heya.enter("アリス"); await heya.enter("ボブ");
  await a.send({ t: "ready", at: heya.at, on: true });
  expect(heya.room.peek().meta.stage.done).toEqual([0]);
  expect(await a.act({ type: "mark", raceId: heya.world.races[0]!.race.id, n: 0, mark: "◎" })).toBe("");
  expect(heya.room.peek().meta.stage.done).toEqual([0]);
  await a.send({ t: "ready", at: heya.at, on: false });
  expect(heya.room.peek().meta.stage.done).toEqual([]);
});
test("同じ週を二重に進めない。操作の送り直しも1回だけ効く", async () => {
  const { heya, a, b } = await pair(), old = heya.at;
  const free = a.parts.me!.free, msg = { t: "act", id: "same", action: buy(wakai(a), "") }, colts = () => heya.world.owners[0]!.colts!.length, had = colts(); // 1歳の馬
  await a.send(msg); await a.send(msg); await a.send(msg);
  expect(colts()).toBe(had + 1);
  expect(a.parts.me!.free).toBeLessThan(free);
  await all(heya, a, b); await all(heya, a, b); // 2回ずつ押す
  await reach(heya, "vote");
  await a.send({ t: "ready", at: old, on: true }); await b.send({ t: "ready", at: old, on: true }); // 遅れて届いた、前の段階への返事
  await a.send({ t: "done", at: old }); await b.send({ t: "done", at: old });
  expect(heya.room.peek().meta.stage.done).toEqual([]);
  expect(heya.at).toBe("1976-1-vote");
  // 結果の画面で、2人の「次へ」と起きる時刻が同時に来る
  await all(heya, a, b);
  await heya.until(() => /race|result/.test(heya.at));
  if (heya.at.endsWith("race")) { await all(heya, a, b); await reach(heya, "result"); }
  const at = heya.at;
  await Promise.all([a.send({ t: "done", at }), b.send({ t: "done", at }), heya.room.tick(heya.now + 200), heya.room.tick(heya.now + 200), a.send({ t: "done", at }), heya.room.tick(heya.now + 300)]);
  await reach(heya, "prep");
  await heya.rest(5);
  expect(heya.at).toBe("1976-2-prep");
}, 120000);

test("他人の馬を動かせない。端末が書いた持ち主や段階は使わない", async () => {
  const { heya, a, b } = await summer(), id = b.parts.stable![0]!.id, before = JSON.stringify([heya.world.horses[id], heya.world.owners[1]]);
  const tries = [
    { type: "answer", horseId: id, next: null }, { type: "rest", horseId: id, weeks: 4 }, { type: "pause", horseId: id }, { type: "resume", horseId: id }, { type: "gear", horseId: id, gear: "メンコ" },
    { type: "retire", horseId: id }, { type: "jockey", horseId: id, jockeyId: "x" }, { type: "trainer", horseId: id, trainerId: "x" }, { type: "skill", horseId: id, skill: "x" }, { type: "title", horseId: id, name: "x" }, { type: "release", id }, { type: "sellMare", id },
  ];
  for (const action of tries) {
    expect(await a.act(action), action.type).not.toBe("");
    expect(await a.act({ ...action, owner: 1 }), action.type).not.toBe(""); // 持ち主を偽る
  }
  expect(JSON.stringify([heya.world.horses[id], heya.world.owners[1]])).toBe(before);
  for (const type of ["close", "run", "shown", "next", "watch", "newGame"]) expect(await a.act({ type }), type).not.toBe(""); // 進行はサーバーだけ
  expect(await a.act({ ...buy(wakai(a), ""), owner: 1, sec: 999 })).toBe(""); // 書いてあっても、自分の分になる
  expect(heya.world.owners[1]!.medals).toBe(b.parts.me!.medals);
  for (const name of ["recommend", "schedule", "nextRows", "picks", "planned", "outlook", "titles", "trainers"]) await expect(a.ask(name, id), name).rejects.toThrow();
  const seen = await heya.enter("アリス"); // 同じ鍵なら、前の接続は切れる
  expect([seen.no, a.closed]).toEqual([0, 4001]);
  const watcher = heya.tel();
  await watcher.send({ t: "hello", key: keyOf("だれか") });
  expect(await watcher.act({ type: "rest", horseId: id, weeks: 0 })).toBe("観戦中はできません");
  expect(watcher.parts).not.toHaveProperty("me");
  const silent = heya.tel();
  expect(await silent.act({ type: "rest", horseId: id, weeks: 0 })).toBe("はじめに名乗ってください");
}, 120000);

test("おかしな文は断り、競馬界は変わらない。多すぎる接続は切る", async () => {
  const heya = new Heya(), a = await heya.enter("アリス"), before = JSON.stringify(heya.world);
  const odd = ["", "[]", "null", "{", "1", '{"t":"x"}', '{"t":"act"}', '{"t":"act","id":"1","action":{"type":"__proto__"}}', '{"t":"act","id":"1","action":{"type":"constructor"}}', '{"t":"ask","id":"1","name":"toString","args":[]}', `{"t":"act","id":"1","action":${JSON.stringify(buy(0.5, "テスト"))}}`,
    JSON.stringify({ t: "act", id: "2", action: { type: "bet", raceId: "__proto__", bets: [] } }), JSON.stringify({ t: "act", id: "3", action: { type: "bet", raceId: "x", bets: [{ type: "win", horses: [0], amount: -100 }] } }),
    JSON.stringify({ t: "act", id: "4", action: { type: "bid", up: 1e9 } }), JSON.stringify({ t: "touch", pad: "x".repeat(S.bytes) })];
  for (const raw of odd) { const n = a.got.length; heya.now += 1000; await heya.room.receive(a.conn, raw, heya.now); expect(a.got.length, raw.slice(0, 60)).toBe(n + 1); expect(a.error(), raw.slice(0, 60)).toBeTruthy(); }
  expect(JSON.stringify(heya.world)).toBe(before);
  expect(heya.errors).toEqual([]);
  expect(() => readMsg('{"t":"join","key":"x","name":"a","silk":{}}')).toThrow();
  for (let i = 0; i < S.burst + 5 && a.closed === undefined; i++) await heya.room.receive(a.conn, '{"t":"touch"}', heya.now);
  expect(a.closed).toBe(4008);
});

test("登録：使えない名前、同じ名前、同じ所からの登録の数。鍵とコードはそのまま残さない", async () => {
  for (const bad of ["運営", "うん営", "ウンエイ", "Ａｄｍｉｎ", "死ね", "シネ", "コロス", "バ・カ", "sex"]) if (bad !== "うん営") expect(clean(bad), bad).toBe(false);
  for (const ok of ["シネマ", "アリス", "山田", "カスミ", "テストアルファ", "スカイ"]) expect(clean(ok), ok).toBe(true);
  const heya = new Heya(), join = async (key: string, name: string, n: number, from: string) => { const t = heya.tel(from); await t.send({ t: "hello", key: keyOf(key) }); await t.send({ t: "join", key: keyOf(key), name, silk: silk(n) }); return t; };
  const a = await join("a", "アリス", 0, "1.1.1.1");
  expect(a.no).toBe(0);
  expect(a.code).toMatch(/^([2-9A-HJ-NP-Z]{4}-){3}[2-9A-HJ-NP-Z]{4}$/);
  expect((await join("b", "ありす", 1, "2.2.2.2")).error()).toBe("その名前は、もう使われています");
  expect((await join("c", "死ね", 1, "2.2.2.2")).error()).toBe("その名前は使えません");
  expect((await join("d", "<b>", 1, "2.2.2.2")).error()).toBeTruthy();
  expect((await join("e", "イブ", 0, "2.2.2.2")).error()).toBe("その勝負服は、もう使われています");
  expect(await a.act(buy(0, "シネ"))).toBe("その名前は使えません");
  for (let i = 0; i < S.joins; i++) expect((await join(`f${i}`, `友達${i}`, i + 1, "3.3.3.3")).no).toBe(i + 1);
  expect((await join("g", "友達X", 7, "3.3.3.3")).error()).toBe("今日はもう登録できません");
  const kept = [...heya.rows.values()].join("\n");
  for (const x of [keyOf("a"), a.code!, plainCode(a.code!), "1.1.1.1", "3.3.3.3"]) expect(kept).not.toContain(x);
}, 60000);

test("引き継ぎコード：1回使うと替わり、前の端末は使えない。間違いが続いたら待たせる", async () => {
  const heya = new Heya(), a = await heya.enter("アリス"), first = a.code!, b = heya.tel("5.5.5.5");
  await b.send({ t: "hello", key: keyOf("新しい端末") });
  await b.send({ t: "move", code: first.toLowerCase().replace(/-/g, " "), key: keyOf("新しい端末") });
  expect([b.no, a.closed]).toEqual([0, 4001]);
  expect(b.code).not.toBe(first);
  const old = heya.tel("6.6.6.6");
  await old.send({ t: "hello", key: keyOf("アリス") });
  expect(old.no).toBe(-1); // 前の鍵では、もう入れない
  for (let i = 0; i < S.wrong; i++) { await old.send({ t: "move", code: first, key: keyOf("アリス") }); expect(old.error()).toBe("コードが違います"); }
  await old.send({ t: "move", code: b.code!, key: keyOf("アリス") }); // 待っている間は、正しくても試せない
  expect(old.error()).toMatch(/待ってください/);
  const other = heya.tel("6.6.6.6"); // つなぎ直しても、同じ所からは待つ
  await other.send({ t: "hello", key: keyOf("別") });
  await other.send({ t: "move", code: b.code!, key: keyOf("別") });
  expect(other.error()).toMatch(/待ってください/);
  heya.now += S.wait * 1000;
  await other.send({ t: "move", code: b.code!, key: keyOf("別") });
  expect(other.no).toBe(0);
  const now = other.code!;
  await other.send({ t: "code" });
  expect(other.code).not.toBe(now);
  expect(new Set(Array.from({ length: 200 }, () => newCode(n => crypto.getRandomValues(new Uint8Array(n))))).size).toBe(200);
});

const SECRET = ["peak", "growth", "trained", "health", "healthYoung", "temper", "traits", "fatigue", "wave", "kodashi", "drill", "tendon", "boost", "tune", "asked", "taught", "hurt", "fate", "input", "asHistory", "runners", "risk", "cpu", "seed", "salt", "relive", "key", "tries", "joins"];
const WORDS = /亡|死|事故|故障|安楽|予後不良|急逝|追悼/;
function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) for (const x of v) keysOf(x, out);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
}
const leaks = (v: unknown): string[] => [...keysOf(v)].filter(k => SECRET.includes(k));

test("送る中身に、隠す値も、ほかの人の手持ちの細目もない（全部の種類の知らせ・全部の段階）", async () => {
  let world = start(5);
  for (let i = 0; i < 44; i++) world = playWeek(world, "上手");
  world = apply(world, { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 });
  const heya = new Heya({}, await savedOf(world, ["アリス", "ボブ"], Date.UTC(2026, 11, 1)));
  const a = await heya.enter("アリス"), b = await heya.enter("ボブ"), w = heya.tel(), seen = new Set<string>(), asked = new Set<string>();
  await w.send({ t: "hello", key: keyOf("観戦") });
  expect([a.no, b.no, w.no]).toEqual([0, 1, -1]);
  await b.act(buy(cheap(b), "テストベータ"));
  await heya.rest(5);
  const mine = a.parts.stable![0]!.id, theirs = b.parts.stable![0]!.id;
  const race = heya.world.races[heya.world.races.length - 1]!.race.id;
  expect(await a.act({ type: "bet", raceId: race, bets: [{ type: "trifecta", horses: [2, 0, 1], amount: 30 }] })).toBe("");
  expect(await b.act({ type: "bet", raceId: race, bets: [{ type: "trifecta", horses: [0, 1, 2], amount: 20 }, { type: "win", horses: [0], amount: 10 }] })).toBe("");
  await heya.rest(5);
  const args: Record<string, unknown[]> = {
    riders: [mine, race], searchRiders: [mine, race, "", ""], skill: [mine, "x"], haigo: [], seiha: [1], yoso: [heya.world.year], year: [heya.world.year], cm: [race], tv: [race], trifecta: [race, [[0, 1, 2], [2, 1, 0]]], riderGoods: [], stallions: [], mares: [], dendo: [], horse: [theirs], shutsuba: [race, 0],
  };
  const look = async () => {
    const at = heya.at, saved = heya.room.peek(), on = [0, 1];
    seen.add(at.split("-")[2]!);
    expect(leaks(state(saved.world, saved.meta, on, heya.now)), at).toEqual([]); // 最後の守り（text）を通す前の中身でも確かめる
    if (!open(saved.world)) return void (await expect(a.ask("horse", mine)).rejects.toThrow());
    for (const no of [-1, 0, 1]) expect(leaks(mado(saved.world, saved.meta, no)), `${at} ${no}`).toEqual([]);
    const dams = (await a.ask("mares")) as { id: string }[];
    args.haigo = [dams[0]!.id];
    const ran = saved.world.races[0]?.entries.map(e => saved.world.horses[e.horseId]!).find(h => h?.records.length), last = ran?.records.at(-1); // 今週の馬の、最後の走りの結果
    if (ran && last) args.kekka = [ran.id, last.year, last.week, last.name];
    for (const name of askNames) for (const no of [0, -1]) {
      try {
        const v = ask({ world: saved.world, no, tapes: new Tapes() }, name, args[name] ?? [mine]);
        expect(leaks(v), `${at} ${name}`).toEqual([]);
        if (no === 0) { asked.add(name); await a.ask(name, ...(args[name] ?? [mine])); }
      } catch (e) { if (!(e instanceof Error) || e.constructor.name !== "Bad") throw e; }
      heya.now += 1000;
    }
  };
  await look();
  const others = a.got.join("\n");
  expect(others).not.toContain(`"medals":${heya.world.owners[1]!.medals}`); // ほかの人の手持ち
  expect(a.parts.week!.find(r => r.race.id === race)!.table!.trifecta).not.toHaveProperty("0-1-2"); // ほかの人の買い目
  const hidden = heya.world.races.filter(r => r.scratched.length).map(r => r.race.id);
  for (const r of a.parts.week!) if (hidden.includes(r.race.id)) expect(r).not.toHaveProperty("scratched"); // まだ知らせていない取消
  await all(heya, a, b);
  await heya.until(() => !!heya.world.closing); await look();
  await reach(heya, "vote"); await look();
  for (const t of [a, b]) await t.send({ t: "vote", at: heya.at, votes: Object.fromEntries(t.parts.state!.races!.map(r => [r.id, "full"])) });
  await all(heya, a, b); await reach(heya, "race"); await look();
  await all(heya, a, b); await reach(heya, "result"); await look();
  await all(heya, a, b); await reach(heya, "prep"); await look();
  expect([...seen].sort()).toEqual(["close", "prep", "race", "result", "vote"]);
  expect([...askNames].filter(n => !asked.has(n))).toEqual([]); // 全部の問い合わせに、1度は答えている
  const lines = [a, b, w].flatMap(t => t.got), kinds = new Set(lines.map(x => (JSON.parse(x) as { t: string }).t));
  for (const k of ["you", "view", "answer", "ok", "no"]) expect(kinds).toContain(k);
  const text = lines.join("\n");
  for (const k of SECRET) expect(text.includes(`"${k}":`), k).toBe(false);
  expect(text).not.toMatch(WORDS);
  expect(leaks(heya.world).length).toBeGreaterThan(5); // 元の競馬界には入っている（探し方が正しいこと）
  expect(heya.errors).toEqual([]);
}, 300000);
