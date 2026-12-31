import { describe, expect, it } from "vitest";
import { RACES } from "../src/core/calendar";
import { apply } from "../src/game/game";
import { needsAnswer } from "../src/game/stable";
import { horseView, marketView, recommend, stableView, weekView } from "../src/game/view";
import type { World } from "../src/game/types";
import { mine, monthAt } from "../src/game/week";
import { markMenu, ugokasu } from "../src/ui/bets";
import { POLICIES, playWeek, start } from "../tools/player";

const base = start(7);
const run = (world: World, weeks: number, play: (typeof POLICIES)[number]) => { for (let i = 0; i < weeks; i++) world = playWeek(world, play); return world; };

it("印のメニュー：◎○▲△と印なし。◎○▲はほかの馬から移し、△は3頭まで", () => {
  expect(markMenu({}, 0)).toEqual(["◎", "○", "▲", "△", ""].map(mark => ({ mark })));
  expect(markMenu({ 0: "◎" }, 1)[0]).toEqual({ mark: "◎", from: 0 });
  expect(markMenu({ 0: "◎" }, 0)[0]).toEqual({ mark: "◎" });
  const three = { 0: "△", 1: "△", 2: "△" } as const;
  expect([markMenu(three, 3)[3], markMenu(three, 2)[3]]).toEqual([{ mark: "△", full: true }, { mark: "△" }]);
});

describe("週の進行", () => {
  it("始めは3,000枚、5つの牧場に2歳と1歳が32頭。蹄鉄なしで買える馬がいる。買わなくても進める", () => {
    const o = base.owners[0]!;
    expect(o.medals).toBe(3000);
    expect(o.market).toHaveLength(32);
    expect(new Set(o.market.map(x => x.ranch))).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(o.market.every(x => [1, 2].includes(base.year - x.horse.birthYear))).toBe(true); // 当歳は4月から
    expect(o.market.filter(x => base.year - x.horse.birthYear === 2 && x.price <= 3000).length).toBeGreaterThan(3);
    expect(() => apply(base, { type: "close" })).not.toThrow();
  });
  it("馬がいなくて一番安い馬も買えないときは、止まらずに進める", () => {
    const poor = structuredClone(base);
    poor.owners[0]!.medals = 100;
    expect(apply(poor, { type: "close" }).phase).toBe("vote");
  });
  for (const play of POLICIES) it(`${play}で52週を最後まで進む`, () => {
    const end = run(base, 52, play);
    expect([end.year, end.week]).toEqual([base.year + 1, 1]);
    expect(end.log).toHaveLength(52);
    expect(end.owners[0]!.medals).toBeGreaterThanOrEqual(0);
  }, 120000);
  it("見方を変えても結果とメダルが同じ", () => {
    let a = run(base, 8, "毎回出す"), b = a;
    for (const w of b.races) b = apply(b, { type: "watch", raceId: w.race.id, watch: "full" });
    for (const w of a.races) a = apply(a, { type: "watch", raceId: w.race.id, watch: "skip" });
    for (const type of ["close", "run", "shown"] as const) { a = apply(a, { type }); b = apply(b, { type }); }
    expect(b.races.map(w => w.result)).toEqual(a.races.map(w => w.result));
    expect(b.owners[0]!.medals).toBe(a.owners[0]!.medals);
  });
  it("途中で保存して読み直しても同じで、手当は二重に受け取らない", () => {
    let a = run(base, 6, "上手");
    const load = (w: World) => JSON.parse(JSON.stringify(w)) as World;
    let b = load(a);
    expect(b.owners[0]!.medals).toBe(a.owners[0]!.medals);
    for (const type of ["close", "run", "shown", "next"] as const) { a = apply(a, { type }); b = apply(load(b), { type }); }
    expect(load(b)).toEqual(load(a));
    expect(() => apply(b, { type: "next" })).toThrow();
  });
  it("月の始めに同じ重賞のまま伝えても、返事待ちが消える", () => {
    let world = run(base, 1, "何もしない");
    while (!mine(world, world.owners[0]!).length) world = run(world, 1, "何もしない"); // 2歳の入厩は6月
    const id = mine(world, world.owners[0]!)[0]!.id;
    while (monthAt(world.week) === monthAt(world.week - 1)) world = run(world, 1, "何もしない");
    const next = RACES.find(r => r.week > world.week)!.id;
    world = { ...world, answered: [], horses: { ...world.horses, [id]: { ...world.horses[id]!, nextRace: next } } };
    expect(needsAnswer(world, id)).toBe(true);
    expect(needsAnswer(apply(world, { type: "answer", horseId: id, next }), id)).toBe(false);
  });
  it("画面に渡す形に隠す値がない", () => {
    const world = run(base, 30, "毎回出す"); // 2歳の入厩は6月
    const views = [...marketView(world), ...stableView(world), ...weekView(world), ...Object.values(world.horses).slice(0, 5).map(h => horseView(world, h)), ...stableView(world).map(h => recommend(world, h.id))];
    expect(stableView(world).length).toBeGreaterThan(0);
    expect(JSON.stringify(views)).not.toMatch(/"(peak|traits|wave|fatigue|growth|trained|drill|hurt|tendon|boost|tune|health|healthYoung|kodashi)"/);
  });
});
it("金額の±100・±1,000は、100の倍数にそろい、下は10枚で止まる", () => {
  expect([ugokasu(300, -100), ugokasu(300, 1000), ugokasu(100, -100), ugokasu(10, 100), ugokasu(10, 1000), ugokasu(500, -1000), ugokasu(1500, -1000)]).toEqual([200, 1300, 10, 100, 1000, 10, 500]);
});
