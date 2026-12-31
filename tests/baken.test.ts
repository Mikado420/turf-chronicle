// 馬券7種の払い戻し（的中・外れ・同着・取消の返還）、払い戻し率、倍率の計算の時間
import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { racesOfWeek } from "../src/core/calendar";
import { BET_TYPES, comboKey, kasane, settle, uriteOf, withFriends, type PayTable } from "../src/core/money";
import { odds, rng, type Runner } from "../src/core/sim";
import type { Bet, BetType } from "../src/core/types";
import { oddsNow } from "../src/game/baken";
import { computeOdds } from "../src/game/entries";
import { newWorld } from "../src/game/game";
import type { World, WeekRace } from "../src/game/types";

const TYPES = Object.keys(BET_TYPES) as BetType[];
/** 0〜n-1 の馬の、その賭け方の全部の組 */
function all(type: BetType, n: number): number[][] {
  let out: number[][] = [[]];
  for (let k = 0; k < BET_TYPES[type].size; k++) out = out.flatMap(c => Array.from({ length: n }, (_, i) => i).filter(i => !c.includes(i)).map(i => [...c, i]));
  return [...new Map(out.map(c => [comboKey(type, c), c])).values()];
}

/** どの組も 20倍の表 */
function flat(n: number): PayTable {
  const table = (type: BetType) => Object.fromEntries(all(type, n).map(h => [comboKey(type, h), 20]));
  return { places: 3, win: Array(n).fill(20), place: Array(n).fill(20), quinella: table("quinella"), wide: table("wide"), exacta: table("exacta"), trio: table("trio"), trifecta: table("trifecta") };
}

const od = flat(6);
const pay = (type: BetType, horses: number[], place: (number | null)[], out: number[] = []) => settle([{ type, horses, amount: 100 }], place, od, out)[0]!;

describe("払い戻し（着順は 0番から順に 1着）", () => {
  const place = [1, 2, 3, 4, 5, 6];
  const cases: [BetType, number[], number[]][] = [
    ["win", [0], [1]], ["place", [2], [3]], ["quinella", [1, 0], [0, 2]], ["wide", [2, 0], [0, 3]],
    ["exacta", [0, 1], [1, 0]], ["trio", [2, 1, 0], [0, 1, 3]], ["trifecta", [0, 1, 2], [0, 2, 1]],
  ];
  it.each(cases)("%s の的中と外れ", (type, win, lose) => {
    expect(pay(type, win, place)).toMatchObject({ refund: false, pay: 2000, odds: 20 });
    expect(pay(type, lose, place)).toMatchObject({ refund: false, pay: 0 });
  });
  it.each(cases)("%s の取消は返還", (type, win) => {
    expect(pay(type, win, place, [win[0]!])).toMatchObject({ refund: true, pay: 100 });
    expect(pay(type, win, place, [5])).toMatchObject({ refund: false, pay: 2000 });
  });
});

describe("同着は当たりの組の数で分ける", () => {
  const first = [1, 1, 3, 4, 5, 6], second = [1, 2, 2, 4, 5, 6], third = [1, 2, 3, 3, 5, 6];
  const cases: [BetType, (number | null)[], number[][], number[]][] = [
    ["win", first, [[0], [1]], [2]],
    ["place", third, [[2], [3]], [4]], // 分けるのは3着を分け合う2頭だけ
    ["quinella", second, [[0, 1], [0, 2]], [1, 2]],
    ["wide", third, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3]], [2, 3]],
    ["exacta", first, [[0, 1], [1, 0]], [0, 2]],
    ["trio", third, [[0, 1, 2], [0, 1, 3]], [0, 2, 3]],
    ["trifecta", second, [[0, 1, 2], [0, 2, 1]], [1, 0, 2]],
  ];
  it.each(cases)("%s", (type, place, hits, miss) => {
    const got = hits.map(h => pay(type, h, place).pay);
    expect(got.every(p => p > 0 && p < 2000)).toBe(true);
    expect(pay(type, miss, place).pay).toBe(0);
    if (type !== "wide") expect(got.every(p => p === Math.floor((20 / hits.length) * 10) * 10)).toBe(true);
    if (type === "place") expect([pay(type, [0], place).pay, pay(type, [1], place).pay]).toEqual([2000, 2000]);
  });
});

describe("賭けた枚数で、その組の倍率が下がる", () => {
  const at = (o: number, on: number, grade = "G1", type: BetType = "win") => kasane(o, on, uriteOf(grade, type));
  it("GⅠの単勝4.4倍：1,000枚→4.2、1万枚→3.1、5万枚→1.8。25万枚を2.6倍に賭けると元返し", () => {
    expect([100, 1_000, 10_000, 50_000].map(x => at(4.4, x))).toEqual([4.4, 4.2, 3.1, 1.8]);
    expect(at(2.6, 250_000)).toBe(1);
  });
  it("大穴の3連単は、売上が3倍なので単勝より下がりにくい。払い戻しは売上くらいで頭打ち", () => {
    expect(at(3321.5, 100, "G1", "trifecta")).toBeGreaterThan(1300);
    expect(at(3321.5, 30_000, "G1", "trifecta") * 30_000).toBeLessThan(300_000);
  });
  it("賭けるほど下がり、払い戻しの合計は増える。格が低いほど早く下がる", () => {
    for (const o of [1.1, 1.5, 4.4, 30, 500, 9000]) for (const x of [10, 100, 1_000, 10_000, 100_000]) {
      expect(at(o, x)).toBeLessThanOrEqual(o); expect(at(o, x)).toBeGreaterThanOrEqual(1);
      expect(at(o, x * 10)).toBeLessThanOrEqual(at(o, x)); expect(at(o, x * 10) * 10).toBeGreaterThanOrEqual(at(o, x));
      expect(at(o, x, "G3")).toBeLessThanOrEqual(at(o, x)); expect(at(o, x, "1勝")).toBeLessThanOrEqual(at(o, x, "Jpn2"));
    }
  });
  it("全員の合計で数え、順を問わない賭け方は同じ組にまとめる", () => {
    const bet = (amount: number, horses: number[]) => ({ type: "quinella" as const, horses, amount });
    expect(withFriends(od, [bet(5_000, [0, 1]), bet(5_000, [1, 0])], "G1")).toEqual(withFriends(od, [bet(10_000, [0, 1])], "G1"));
    expect(withFriends(od, [], "G1")).toBe(od);
  });
  it.each(TYPES)("%s：下がるのは買われた組だけ", type => {
    const horses = [0, 1, 2].slice(0, BET_TYPES[type].size), key = comboKey(type, horses), was = JSON.stringify(od);
    const moved = withFriends(od, [{ type, horses, amount: 100_000 }], "G1");
    expect(moved).toEqual({ ...od, [type]: Object.assign(Array.isArray(od[type]) ? [...od[type]] : { ...od[type] }, { [key]: at(20, 100_000, "G1", type) }) });
    expect(JSON.stringify(od)).toBe(was);
  });
  it("単勝が動いたら、締め切りのあとの人気も入れかわる。抜けた馬は0のまま。元の表は変えない", () => {
    const odds = { ...od, win: [2, 3, 0, 8, 8, 40], pop: [1, 2, 0, 3, 4, 5] }, w = { race: { id: "r", grade: "G1" }, odds } as unknown as WeekRace;
    const now = (...bets: Bet[]) => oddsNow({ owners: [{ bets: { r: bets } }] } as unknown as World, w)!;
    expect(now().pop).toEqual([1, 2, 0, 3, 4, 5]);
    expect(now({ type: "win", horses: [5], amount: 100_000 })).toMatchObject({ win: [2, 3, 0, 8, 8, 1.6], pop: [2, 3, 0, 4, 5, 1] });
    expect(now({ type: "exacta", horses: [5, 0], amount: 100_000 }).pop).toEqual([1, 2, 0, 3, 4, 5]);
    expect(odds.pop).toEqual([1, 2, 0, 3, 4, 5]);
  });
});

const runners = (n: number, r: () => number): Runner[] => Array.from({ length: n }, (_, i) => ({
  name: `${i}`, ability: { speed: 55 + r() * 30, stamina: 55 + r() * 30, turnOfFoot: 55 + r() * 30, sharpness: 55 + r() * 30, power: 55 + r() * 30, guts: 55 + r() * 30, start: 55 + r() * 30 },
  weight: 57, aptitude: { distMin: 1600, distMax: 2400, turf: 1, dirt: 0.8, heavy: 1 }, style: (["nige", "senko", "sashi", "oikomi"] as const)[i % 4]!, temper: 0,
})) as unknown as Runner[];

const RACE = { distance: 2000, surface: "turf", course: "東京", going: 0 } as unknown as Parameters<typeof odds>[1];

it("払い戻し率が決めた率の±3ポイント（2,000レース）", () => {
  // 全部の組を倍率の逆数に合わせて買うと、戻りは倍率の表の払い戻し率になる。着順は能力と関係なく引く
  const r = rng(19), back: Partial<Record<BetType, number>> = {}, n = 8;
  for (let f = 0; f < 20; f++) {
    const o = odds(runners(n, r), RACE, 1000 + f, { samples: CONFIG.odds.samples });
    const table: PayTable = { places: o.places, win: o.win, place: o.place, quinella: o.quinella, wide: o.wide, exacta: o.exacta, trio: o.trio, trifecta: o.trifecta };
    const books = TYPES.map(type => {
      const bets = all(type, n).map(horses => ({ type, horses, amount: 0 }));
      const odd = bets.map(b => (type === "win" ? o.win[b.horses[0]!]! : type === "place" ? o.place[b.horses[0]!]! : type === "exacta" ? o.exacta(b.horses[0]!, b.horses[1]!) : type === "trifecta" ? o.trifecta(b.horses[0]!, b.horses[1]!, b.horses[2]!) : (o[type] as Record<string, number>)[comboKey(type, b.horses)]!));
      const inv = odd.reduce((a, x) => a + 1 / x, 0);
      return bets.map((b, k) => ({ ...b, amount: 1_000_000 / odd[k]! / inv }));
    });
    for (let k = 0; k < 100; k++) {
      const order = Array.from({ length: n }, (_, i) => ({ i, x: r() })).sort((a, b) => a.x - b.x), place: number[] = [];
      order.forEach((h, at) => (place[h.i] = at + 1));
      TYPES.forEach((type, t) => { back[type] = (back[type] ?? 0) + settle(books[t]!, place, table).reduce((a, s) => a + s.pay, 0) / 1_000_000 / 2000; });
    }
  }
  console.log("払い戻し率", JSON.stringify(back));
  for (const type of TYPES) expect(Math.abs(back[type]! - 0.9), `${type} ${back[type]}`).toBeLessThanOrEqual(0.03);
}, 120_000);

it("18頭立ての倍率の計算が1.5秒以内", () => {
  const world: World = newWorld(19);
  const ids = Object.keys(world.horses).slice(0, 18);
  expect(ids.length).toBe(18);
  const race = Array.from({ length: 52 }, (_, i) => racesOfWeek(i + 1)).flat().find(x => x.distance === 2400)!;
  const w: WeekRace = { race, going: 0, seed: 1, entries: ids.map(horseId => ({ horseId, weight: 57 })), scratched: [], scratchAt: 0, excluded: [] };
  const from = performance.now();
  const made = computeOdds(w, world);
  const ms = performance.now() - from;
  console.log(`18頭の倍率の計算 ${Math.round(ms)}ms`);
  expect(Object.keys(made.odds.trio).length).toBe(816);
  expect(ms).toBeLessThanOrEqual(1500);
});
