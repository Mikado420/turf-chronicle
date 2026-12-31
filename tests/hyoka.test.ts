// 人気と倍率のもと：見える戦績が主。強さは少しだけ。組み合わせの倍率は、人気馬どうしが得になりすぎない
import { expect, test } from "vitest";
import { odds, rng, type Runner, type SimRace } from "../src/core/sim";
import { field } from "../src/core/sim/field.js";
import { computeOdds, planWeek } from "../src/game/entries";
import { hyokaPoint } from "../src/game/hyoka";
import { ninkiOf } from "../src/game/ninki";
import { makeWorld } from "../src/game/rivals";
import { autoWeek } from "../src/game/run";
import type { Horse, RunRecord } from "../src/core/types";

const run = (o: Partial<RunRecord>): RunRecord => ({ raceId: "", name: "", grade: "op", year: 1980, week: 10, surface: "turf", distance: 2000, place: 1, status: "ok", margin: 0, corners: [], last3f: 35, last3fRank: 1, ...o });
const world = makeWorld(11, 1980), some = Object.values(world.horses).find(h => h.kind === "fictional" && 1980 - h.birthYear === 4)!;
const point = (records: RunRecord[]) => hyokaPoint({ ...some, records } as Horse, { surface: "turf", distance: 2000 }, 1980);

test("戦績の良い馬ほど点が高い。強さは見ない", () => {
  const g1 = point([run({ grade: "G1", beat: .3 }), run({ grade: "G2" })]), near = point([run({ grade: "G1", place: 2, margin: .1 })]), far = point([run({ grade: "G1", place: 15, margin: 2.5 })]), c1 = point([run({ grade: "c1" })]), none = point([]), lost = point([run({ grade: "maiden", place: 12, margin: 2 }), run({ grade: "maiden", place: 9, margin: 1.5 })]);
  expect(g1).toBeGreaterThan(near); expect(near).toBeGreaterThan(c1); expect(c1).toBeGreaterThan(none); expect(c1).toBeGreaterThan(lost); expect(near).toBeGreaterThan(far);
  expect(point([run({ grade: "G1" })])).toBeGreaterThan(point([run({ grade: "G1", surface: "dirt" }), run({ grade: "maiden", place: 10, margin: 2 })])); // 条件の合う走りを重く見る
  expect(point([run({ grade: "", name: "4歳900万下" })])).toBeGreaterThan(point([run({ grade: "", name: "3歳新馬" })]));
  expect(hyokaPoint({ ...some, records: [], peak: { speed: 99, stamina: 99, burst: 99, guts: 99, power: 99 } } as Horse, { surface: "turf", distance: 2000 }, 1980)).toBe(none);
});

test("見るのは直近5走だけ。昔の大きな勝ちより、最近の成績", () => {
  const five = Array.from({ length: 5 }, () => run({ grade: "G3", place: 8, margin: 1.2 })), fresh = Array.from({ length: 5 }, () => run({ grade: "G3", place: 2, margin: .1 }));
  expect(point([run({ grade: "G1", beat: 1 }), run({ grade: "G1" }), ...five])).toBe(point(five));
  expect(point(fresh)).toBeGreaterThan(point([run({ grade: "G1", beat: 1 }), run({ grade: "G1" }), ...five]));
});

test("走っていない馬・未勝利の馬は、史実の人気が分かるときのほかは、1番人気にほとんどならない", () => {
  let races = 0, bad = 0;
  for (let i = 0; i < 40; i++) {
    const week = planWeek(world);
    if (i > 5) for (const w of week) {
      const { odds: o } = computeOdds(w, world), h = world.horses[w.entries[o.pop.indexOf(1)]!.horseId]!;
      if (ninkiOf(w, world)) continue;
      races++; bad += +!h.records.some(r => r.place === 1);
    }
    autoWeek(world, week);
  }
  expect(races).toBeGreaterThan(20); expect(bad / races).toBeLessThan(0.06);
}, 200000);

test("割合を決めたときの倍率：単勝はその割合、どの式別も払い戻し率は9割ほど", () => {
  const R = { distance: 2000, surface: "turf", course: "東京", going: 0 } as unknown as SimRace, runners = field(rng(4), 12, R) as Runner[];
  const want = Array.from({ length: 12 }, (_, i) => .7 ** i), all = want.reduce((a, b) => a + b, 0), p = want.map(x => x / all), o = odds(runners, R, 5, { samples: 20, share: () => p });
  o.prob.forEach((x, i) => expect(x).toBeCloseTo(p[i]!, 9));
  expect(o.probPlace.reduce((a, b) => a + b, 0)).toBeCloseTo(3, 6);
  const back = (t: Record<string, number>, hit = 1) => hit / Object.values(t).reduce((a, x) => a + 1 / x, 0);
  for (const x of [back(o.quinella), back(o.trio), back(o.wide, 3)]) { expect(x).toBeGreaterThan(.8); expect(x).toBeLessThan(.92); }
  expect(o.exacta(0, 1)).toBeLessThan(o.exacta(1, 0) * 1.05); expect(o.quinella["0-1"]!).toBeLessThan(o.quinella["0-5"]!);
});
