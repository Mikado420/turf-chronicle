import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { carried, conditionRaces, eligible, racesOfWeek } from "../src/core/calendar";
import { drillMonth } from "../src/core/ikusei";
import { rng } from "../src/core/sim";
import type { Horse, Race, RunRecord, TraitName } from "../src/core/types";
import { computeOdds, planWeek } from "../src/game/entries";
import { closeKoyomi, monthAt } from "../src/game/koyomi";
import { choices } from "../src/game/next";
import { makeFictional, makeWorld, newYear } from "../src/game/rivals";
import { autoWeek, finishRace, runRace, stepWorld } from "../src/game/run";
import { absWeek } from "../src/game/seed";
import { CONDITIONS, inherit, learnTokusei, venue } from "../src/game/tokusei";
import type { WeekRace, World } from "../src/game/types";

declare const process: { env: Record<string, string | undefined> };
type Rec = Partial<RunRecord>;
const run = (r: Rec, i: number): RunRecord => ({
  raceId: "x", name: `テスト${i}`, grade: "G3", year: 1990, week: i + 1, surface: "turf", distance: 1600, place: 1, status: "ok",
  margin: 0, corners: [5, 5, 5, 5], last3f: 35, last3fRank: 3, course: "東京", ...r,
});
const career = (...rows: Rec[]) => rows.map(run);
const rep = (n: number, r: Rec): Rec[] => Array.from({ length: n }, () => r);
const weekIn = (month: number) => Array.from({ length: 52 }, (_, i) => i + 1).find(w => monthAt(w) === month)!;
const inMonth = (month: number, n: number, r: Rec): Rec[] => Array.from({ length: n }, (_, i) => ({ ...r, week: weekIn(month), year: 1990 + i }));
/** 休み明けの走りが n 回できる（1走ごとに長く空く） */
const rested = (n: number, r: Rec): Rec[] => Array.from({ length: n + 1 }, (_, i) => ({ ...r, year: 1990 + i, week: 10 }));
/** n走の新しい競馬場 */
const tour = (courses: string[], r: Rec): Rec[] => courses.map(course => ({ ...r, course }));

type Name = keyof typeof CONDITIONS;
/** [付く例, 付かない例] */
const EXAMPLES: Record<Name, [Rec[], Rec[]]> = {
  右回り巧者: [rep(5, { course: "中山" }), [...rep(4, { course: "中山" }), { course: "東京" }]],
  大舞台に強い: [[{ grade: "G1" }], [{ grade: "G1", place: 2 }, { grade: "G2" }]],
  リピーター: [[{ name: "記念", place: 2 }, { name: "記念" }], [{ name: "記念" }, { name: "大賞典" }]],
  勢いに乗る: [rep(3, {}), [{}, {}, { place: 2 }, {}]],
  刺客: [[{ fav: true }], [{}]],
  大駆け: [rep(2, { pop: 6, place: 2 }), [{ pop: 6 }, { pop: 5 }]],
  小回り巧者: [rep(2, { course: "小倉", place: 2 }), [{ course: "小倉" }, { course: "東京" }]],
  左回り巧者: [rep(6, { place: 2 }), rep(5, {})],
  外枠に強い: [rep(4, { waku: 6 }), [...rep(3, { waku: 8 }), { waku: 5 }]],
  内枠に強い: [rep(5, { waku: 3 }), [...rep(4, { waku: 1 }), { waku: 4 }]],
  休み明けに強い: [rested(3, {}), rested(2, {})],
  冬場に強い: [inMonth(1, 2, {}), inMonth(4, 2, {})],
  遠征に強い: [rep(2, { course: "小倉" }), rep(2, { course: "東京" })],
  巻き返し: [[{ place: 9 }, {}, { place: 8 }, {}], [{ place: 9 }, {}, { place: 7 }, {}]],
  堅実派: [rep(9, { place: 5 }), [...rep(8, { place: 5 }), { place: 6 }]],
  夏場に強い: [inMonth(7, 3, {}), inMonth(7, 2, {})],
  ロケットスタート: [rep(2, { corners: [1, 1, 1, 1] }), rep(2, { corners: [2, 1, 1, 1] })],
  馬群を割る: [rep(2, { notes: ["boxed"] }), rep(2, {})],
  右回りが苦手: [rep(7, { course: "中山", place: 10 }), rep(6, { course: "中山", place: 10 })],
  大歓声が苦手: [rep(4, { grade: "G1", place: 10 }), rep(4, { grade: "G1", place: 9 })],
  負け癖: [rep(7, { place: 8 }), [...rep(6, { place: 8 }), { place: 7 }]],
  人気を裏切る: [rep(3, { pop: 1, place: 5 }), [...rep(3, { pop: 2, place: 5 }), ...rep(3, { pop: 1, place: 4 })]],
  小回りが苦手: [rep(2, { course: "函館", place: 10 }), rep(2, { course: "函館", place: 9 })],
  左回りが苦手: [rep(9, { place: 6 }), rep(8, { place: 6 })],
  初コースが苦手: [tour(["東京", "中山", "京都"], { place: 10 }), tour(["東京", "東京", "京都"], { place: 10 })],
  夏場が苦手: [inMonth(7, 2, { place: 10 }), inMonth(4, 2, { place: 10 })],
  冬場が苦手: [inMonth(1, 2, { place: 10 }), inMonth(4, 2, { place: 10 })],
  休み明けが苦手: [rested(8, { place: 10 }), rested(7, { place: 10 })],
  出遅れ癖: [[{ notes: ["late"] }, {}, {}, { notes: ["late"] }, {}, {}, { notes: ["late"] }], [{ notes: ["late"] }, {}, {}, {}, { notes: ["late"] }, {}, {}, { notes: ["late"] }]],
  遠征が苦手: [rep(2, { course: "小倉", place: 12 }), [{ course: "小倉", place: 12 }, { course: "小倉", place: 11 }, ...rep(2, { course: "東京", place: 12 })]],
  馬群が苦手: [rep(2, { notes: ["boxed"], place: 7 }), [{ notes: ["boxed"], place: 7 }, { notes: ["boxed"], place: 6 }]],
  もたれ癖: [[{ notes: ["bump"] }], [{}]],
  物見癖: [rep(2, { passed: true, place: 2 }), [{ passed: true, place: 2 }, { corners: [1, 1, 1, 1], place: 2 }]],
};

describe("特性", () => {
  it("34種すべてに、付く例と付かない例がある", () => {
    for (const [name, [yes, no]] of Object.entries(EXAMPLES) as [Name, [Rec[], Rec[]]][]) {
      expect(CONDITIONS[name](career(...yes)), `${name} 付く`).toBeGreaterThan(0);
      expect(CONDITIONS[name](career(...no)), `${name} 付かない`).toBe(0);
    }
    // 34種目は ○○巧者
    expect(venue("東京")(career(...rep(3, { place: 4 })))).toBeGreaterThan(0);
    expect(venue("東京")(career(...rep(3, { place: 5 })))).toBe(0);
    expect(venue("東京")(career(...rep(2, {}), { grade: "c1" }))).toBe(0);
    expect(Object.keys(EXAMPLES).sort()).toEqual(Object.keys(CONDITIONS).sort());
    expect(Object.keys(CONDITIONS).length + 1).toBe(34);
  });

  it("覚えるのは5つまでで、反対の特性は同時に持たない", () => {
    const world = { seed: 1, year: 1990, week: 20 } as World;
    const h = { id: "a", traits: [] as TraitName[], records: career(...rep(10, { grade: "G1", course: "中山", waku: 7, fav: true, pop: 6 })) } as Horse;
    learnTokusei(world, h);
    expect(h.traits.length).toBe(CONFIG.traits.max);
    const k = { id: "b", traits: ["大歓声が苦手"] as TraitName[], records: career({ grade: "G1" }) } as Horse;
    learnTokusei(world, k);
    expect(k.traits).not.toContain("大舞台に強い");
  });

  it("親から受けつぐ割合は、良い25%、悪い15%。奇跡の血量は受けつぎやすい", () => {
    const r = rng(5), n = 20000, rate = (t: TraitName, miracle: boolean) => Array.from({ length: n }, () => inherit([t], [], miracle, r).length).reduce((a, b) => a + b, 0) / n;
    expect(rate("刺客", false)).toBeCloseTo(0.25, 1);
    expect(rate("負け癖", false)).toBeCloseTo(0.15, 1);
    expect(rate("刺客", true)).toBeGreaterThan(0.4);
  });
});

/** 「特性の一覧」の、条件を満たす愛馬の割合（%） */
const RATES: Record<Name | "○○巧者", number> = {
  右回り巧者: 8, 大舞台に強い: 9, リピーター: 9, 勢いに乗る: 9, "○○巧者": 9, 刺客: 10, 大駆け: 10, 小回り巧者: 15, 左回り巧者: 16, 外枠に強い: 16, 内枠に強い: 17,
  休み明けに強い: 17, 冬場に強い: 19, 遠征に強い: 19, 巻き返し: 21, 堅実派: 21, 夏場に強い: 21, ロケットスタート: 14, 馬群を割る: 20,
  右回りが苦手: 7, 大歓声が苦手: 8, 負け癖: 8, 人気を裏切る: 8, 小回りが苦手: 13, 左回りが苦手: 14, 初コースが苦手: 14, 夏場が苦手: 14, 冬場が苦手: 16,
  休み明けが苦手: 16, 出遅れ癖: 16, 遠征が苦手: 17, 馬群が苦手: 17, もたれ癖: 13, 物見癖: 13,
};

const isCondition = (race: Race) => /^(maiden|c\d)$/.test(race.grade);

/** 条件戦。相手は組の力の、この1走だけの馬（ゲームと同じ） */
function runCondition(world: World, h: Horse, race: Race, r: () => number, id: string): void {
  const others = Array.from({ length: CONFIG.rivals.minField - 1 }, (_, i) =>
    makeFictional({ age: world.year - h.birthYear, id: `${id}-${i}`, used: new Set(), year: world.year, surface: race.surface, distance: race.distance, level: CONFIG.classLevel[race.grade]! }, r));
  for (const x of others) world.horses[x.id] = x;
  const field = [...others];
  field.splice(Math.floor(r() * (field.length + 1)), 0, h);
  const w: WeekRace = { race, seed: Math.floor(r() * 2 ** 31), going: 0, entries: field.map(x => ({ horseId: x.id, weight: carried(x, race, world.year) })), scratched: [], scratchAt: 0, excluded: [] };
  Object.assign(w, computeOdds(w, world));
  finishRace(w, world, runRace(w, world));
  for (const x of others) delete world.horses[x.id];
}

/** 1つの競馬界で count 頭の愛馬を引退まで走らせる。重賞はゲームの出走表、条件戦は上の形 */
function lives(seed: number, count: number): Horse[] {
  const r = rng(seed), world = makeWorld(seed, 1990);
  while (world.year < 1991) autoWeek(world); // 相手に戦績を持たせる
  const born = world.year - 2, abs0 = absWeek(world);
  const end = new Map<string, number>();
  const own: Horse[] = Array.from({ length: count }, (_, i) => {
    // 素質の散らばりと引退の年は toku5_spec.py と同じ。平均は、GⅠを勝つ愛馬が10頭に1頭ほど（kimari 2）になる高さへ下げる
    const u = r(), mid = u < 0.55 ? 63 : u < 0.75 ? 66 : 65, normal = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    const h = makeFictional({ age: 2, id: `me${i}`, used: new Set(), year: world.year, level: mid - 3 + 4 * normal }, r);
    const e = r();
    end.set(h.id, e < 0.2 ? 6 : e < 0.5 ? 7 : e < 0.8 ? 8 : 9);
    return { ...h, name: `愛馬${i}`, kind: "player", lastRun: abs0 - 52 };
  });
  for (const h of own) world.horses[h.id] = h;
  const target = new Map<Horse, { race: Race; at: number }>();
  const active = (h: Horse) => !h.retired && world.year - born <= end.get(h.id)!;
  const free = new Map<Horse, number>(); // 次の出走までの間隔は kega_sim.py の「ふつう」（8.5週の0.6〜1.4倍）
  while (own.some(active)) {
    const abs = absWeek(world);
    for (const h of own) {
      if (!active(h) || (target.get(h)?.at ?? -1) >= abs || abs + 1 < (free.get(h) ?? 0)) continue;
      // 4勝するまではおもに条件戦。重賞は、距離と芝・ダートが合う10週先までのどれか
      const all = choices(world, h), cond = all.filter(c => isCondition(c.race));
      const fit = all.filter(c => !isCondition(c.race) && c.ahead <= 10 && !["surface", "far", "short"].includes(c.reason));
      const top = cond.length && (r() < 0.8 || !fit.length) ? cond.slice(0, 3) : fit, c = top[Math.floor(r() * top.length)];
      if (c) target.set(h, { race: c.race, at: abs + c.ahead });
    }
    const go = own.filter(h => active(h) && target.get(h)?.at === abs && h.restUntil <= abs && h.fatigue <= CONFIG.fatigue.start && eligible(h, target.get(h)!.race, world.year));
    for (const h of own) delete h.nextRace;
    for (const h of go) free.set(h, abs + Math.round(8.5 * (0.6 + 0.8 * r())));
    for (const h of go) if (racesOfWeek(world.week).some(x => x.id === target.get(h)!.race.id)) h.nextRace = target.get(h)!.race.id;
    for (const w of planWeek(world)) {
      const mine = w.entries.map(e => world.horses[e.horseId]!).filter(h => h.kind === "player");
      if (mine.length) Object.assign(w, computeOdds(w, world));
      finishRace(w, world, runRace(w, world));
      for (const h of mine) learnTokusei(world, h);
    }
    for (const [i, h] of go.entries()) if (isCondition(target.get(h)!.race)) {
      runCondition(world, h, conditionRaces().find(x => x.id === target.get(h)!.race.id)!, r, `c${abs}-${i}`);
      learnTokusei(world, h);
    }
    closeKoyomi(world);
    stepWorld(world);
    if (monthAt(world.week) !== monthAt((world.week % 52) + 1)) for (const h of own) if (active(h) && h.restUntil <= absWeek(world) + 1) drillMonth(h);
    if (world.week >= 52) newYear(world); else world.week++;
  }
  return own;
}

// 時間がかかるので、ふだんの確認では動かさない（ユーザーが決めた）。動かすとき：WORLDS=3 npx vitest run tests/tokusei.test.ts
describe.runIf(process.env.WORLDS)("特性を覚える割合", () => {
  it("「特性の一覧」の見込みの半分〜2倍に入る", () => {
    const odds = CONFIG.odds as { samples: number }, samples = odds.samples;
    odds.samples = 40; // 人気の順が分かれば足りる
    const worlds = Number(process.env.WORLDS); // 増やすと細かくなる（1つで約1分）
    const horses = Array.from({ length: worlds }, (_, i) => lives(100 + i, 30)).flat();
    odds.samples = samples;
    const runs = horses.map(h => h.records.filter(x => x.place !== null)), N = runs.length;
    const got = Object.fromEntries((Object.keys(RATES) as (Name | "○○巧者")[]).map(name => {
      const met = runs.filter(a => name === "○○巧者" ? [...new Set(a.map(x => x.course!))].some(c => venue(c)(a) > 0) : CONDITIONS[name](a) > 0).length;
      return [name, Math.round((1000 * met) / N) / 10];
    }));
    const bad = Object.entries(RATES).filter(([k, v]) => got[k]! < v / 2 || got[k]! > v * 2).map(([k, v]) => `${k}: ${got[k]}%（見込み${v}%）`);
    const all = runs.flat(), pct = (k: number) => ((100 * k) / all.length).toFixed(0);
    console.log(`走数の平均 ${(all.length / N).toFixed(1)} 勝率${pct(all.filter(x => x.place === 1).length)}% 重賞${pct(all.filter(x => /^(G|Jpn)/.test(x.grade)).length)}%`, JSON.stringify(got));
    expect(bad).toEqual([]);
  }, 600_000);
});
