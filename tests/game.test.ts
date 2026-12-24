import { describe, expect, it } from "vitest";
import { apply } from "../src/game/game";
import { horseView, marketView, recommend, stableView, weekView } from "../src/game/view";
import type { World } from "../src/game/types";
import { POLICIES, playWeek, start } from "../tools/player";

const base = start(7);
const run = (world: World, weeks: number, play: (typeof POLICIES)[number]) => { for (let i = 0; i < weeks; i++) world = playWeek(world, play); return world; };

describe("週の進行", () => {
  it("始めは3,000枚、牧場に3頭（3,000枚以下）、買うまで進めない", () => {
    const o = base.owners[0]!;
    expect(o.medals).toBe(3000);
    expect(o.market).toHaveLength(3);
    expect(o.market.every(x => x.price <= 3000)).toBe(true);
    expect(() => apply(base, { type: "close" })).toThrow();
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
  it("画面に渡す形に隠す値がない", () => {
    const world = run(base, 20, "毎回出す");
    const views = [...marketView(world), ...stableView(world), ...weekView(world), ...Object.values(world.horses).slice(0, 5).map(h => horseView(world, h)), ...stableView(world).map(h => recommend(world, h.id))];
    expect(stableView(world).length).toBeGreaterThan(0);
    expect(JSON.stringify(views)).not.toMatch(/"(peak|traits|wave|fatigue|growth|trained)"/);
  });
});
