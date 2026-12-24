// 総点検のあとに見つかった誤りが戻らないようにする
import { expect, test } from "vitest";
import { betLimit, settle } from "../src/core/money";
import { prepare, rng, simulate, type SimRace } from "../src/core/sim";
import { field } from "../src/core/sim/field.js";
import type { Odds } from "../src/core/sim";
import { positions, replay } from "../src/game/replay";
import { autoYear } from "../src/ui/auto";
import { openScene } from "../src/ui/scenes";

(globalThis as { location?: unknown }).location ??= { search: "" };

test("馬体重の増減は前走との差で、増え続けない", () => {
  const world = autoYear(3, 40), diff = Object.values(world.horses).filter(h => !h.retired && h.records.length > 2).map(h => h.bodyDiff).sort((a, b) => a - b);
  expect(Math.abs(diff[diff.length >> 1]!)).toBeLessThanOrEqual(5);
  expect(diff.filter(d => Math.abs(d) > 24).length / diff.length).toBeLessThan(0.05);
}, 60000);

test("ゲートの上手な馬が、1コマ（0.5秒）ぶん丸ごと早く出ない", () => {
  const R: SimRace = { course: "中京", surface: "turf", distance: 1200, going: 0 } as SimRace, r = rng(5);
  for (let k = 0; k < 100; k++) {
    const h = field(r, 12, R).map((x, i) => ({ ...x, traits: { ...x.traits, gate: i === 3 ? 2.5 : 0 } })), a = simulate(prepare(h, R), k, true);
    const f = a.trace!.filter(x => x.t <= 1).pop()!, first = [...f.s].map((s, i) => [s, i] as const).sort((x, y) => y[0] - x[0])[0]!;
    if (first[1] === 3) expect(first[0] - [...f.s].sort((x, y) => y - x)[1]!).toBeLessThan(4.5);
  }
});

test("観戦では、発走から1秒で飛び出して見える馬がいない", () => {
  const w = openScene("レース")!.world!, r = replay(w.races.at(-1)!)!, s = positions(r, 1).s.filter(v => !Number.isNaN(v)).sort((a, b) => a - b);
  expect(s.at(-1)! - s[s.length >> 1]!).toBeLessThan(1.5);
});

test("手持ちより多くは賭けられない", () => {
  for (const m of [-10, 0, 5, 10, 19, 500, 3000]) expect(betLimit(m)).toBeLessThanOrEqual(Math.max(0, m));
  expect(betLimit(10)).toBe(10);
});

test("払い戻しは、賭けた枚数×倍率と1枚もずれない", () => {
  for (let x = 11; x < 3000; x++) for (const amount of [10, 100, 330]) {
    const od = { places: 3, win: [x / 10], place: [x / 10], quinella: {} } as unknown as Odds;
    expect(settle([{ type: "win", horses: [0], amount }], [1], od)[0]!.pay).toBe((amount / 10) * x);
  }
});
