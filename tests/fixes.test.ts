// 総点検のあとに見つかった誤りが戻らないようにする
import { beforeAll, expect, test } from "vitest";
import { betLimit, settle } from "../src/core/money";
import { prepare, rng, simulate, type SimRace } from "../src/core/sim";
import { field } from "../src/core/sim/field.js";
import type { Odds } from "../src/core/sim";
import { positions, replay, smooth } from "../src/game/replay";
import { RACES } from "../src/core/calendar";
import { venue } from "../src/race3d/venues";
import { autoYear } from "../src/ui/auto";
import { openScene } from "../src/ui/scenes";

(globalThis as { location?: unknown }).location ??= { search: "" };

// レースの場面は1年ぶんの計算で4秒以上かかる。2つのテストで同じ物を使うので、下ごしらえで1回だけ作る
let scene: NonNullable<ReturnType<typeof openScene>>["world"];
beforeAll(() => { scene = openScene("レース")!.world; }, 60000);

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
  const w = scene!, r = replay(w.races.at(-1)!)!, s = positions(r, 1).s.filter(v => !Number.isNaN(v)).sort((a, b) => a - b);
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

test("3Dの位置は計算と同じ：ゴールの順と時刻がずれない", () => {
  const w = scene!;
  for (const race of w.races) {
    const r = replay(race);
    if (!r) continue;
    for (const i of r.alive.filter(k => r.status[k] === "ok")) {
      const a = smooth(r, r.time[i]!).s[i]!;
      expect(Math.abs(a - r.D)).toBeLessThan(0.6);
    }
    for (let t = 8; t < r.frames.at(-1)!.t; t += 0.7) {
      const a = positions(r, t), b = smooth(r, t);
      for (const i of r.alive) { expect(Math.abs(a.s[i]! - b.s[i]!)).toBeLessThan(1); expect(Math.abs(a.d[i]! - b.d[i]!)).toBeLessThan(0.4); }
    }
  }
});

test("全176レースに、3Dの競馬場の設定がある", () => {
  for (const race of RACES) {
    const v = venue(race);
    expect((v.lap - 2 * v.st) / (2 * Math.PI)).toBeGreaterThan(60);
    expect(v.w).toBeGreaterThan(race.max * 1.15);
    expect(v.dir).toBe(race.direction === "right" ? -1 : 1);
  }
});
