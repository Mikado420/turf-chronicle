import { describe, expect, test } from "vitest";
import { stopRisk, toRunner, traitValues } from "../src/core/horse";
import { gearForce, healthNow, layoff, recover, tire, tsukareStep } from "../src/core/ikusei";
import { injure, kegaAfterRun, kegaAfterStop, wake } from "../src/core/kega";
import { normal, rng } from "../src/core/sim";
import { RACES } from "../src/core/calendar";
import type { Horse } from "../src/core/types";
import { horse } from "./core.test";

const HEALTH = { とても丈夫: 85, 丈夫: 77, ふつう: 70, 弱い: 63, とても弱い: 55 };
const body = (health: number, o: Partial<Horse> = {}) => horse({ health, healthYoung: health, fatigue: 5, policy: "auto", fixedAge: undefined, birthYear: 1970, temper: "ふつう", traits: [], ...o });
/** 1週進める（走ったあとの abs から） */
const rest = (h: Horse, abs: number, weeks: number) => { for (let i = 1; i <= weeks; i++) h.fatigue = recover(h, abs + i); };
/** 走る前の疲れの段を並べる。gap=次のレースまでの週（中3週なら4） */
function stages(health: number, gap: number, runs: number, g1: boolean): string {
  const h = body(health); let abs = 1976 * 52, out = "";
  for (let i = 0; i < runs; i++) { out += "元ふ疲限"[tsukareStep(h.fatigue)]; tire(h, abs, { g1, distance: 2000 }); h.lastRun = abs; rest(h, abs, gap); abs += gap; }
  return out;
}

describe("疲れ", () => {
  test("中3週でGⅠを4連戦すると、体質で差が出る", () => {
    expect(Object.fromEntries(Object.entries(HEALTH).map(([k, v]) => [k, stages(v, 4, 4, true)]))).toEqual({ とても丈夫: "元元元元", 丈夫: "元元ふふ", ふつう: "元元ふ疲", 弱い: "元ふ疲限", とても弱い: "元ふ限限" });
  });
  test("ふつうの体質が5走するときの、間隔ごとの段", () => {
    expect([2, 3, 4, 5, 6].map(g => stages(HEALTH.ふつう, g, 5, false))).toEqual(["元ふ疲限限", "元ふ疲限限", "元元ふふ疲", "元元元元元", "元元元元元"]);
  });
  test("GⅠのあと、元気に戻るまでの週", () => {
    const weeks = (health: number) => { const h = body(health), abs = 1976 * 52; tire(h, abs, { g1: true, distance: 2000 }); h.lastRun = abs; let n = 0; while (tsukareStep(h.fatigue) > 0) h.fatigue = recover(h, abs + ++n); return n; };
    expect([HEALTH.とても丈夫, HEALTH.ふつう, HEALTH.弱い, HEALTH.とても弱い].map(weeks)).toEqual([3, 4, 6, 7]);
  });
  test("抜けきるまでの週。休養なら半分", () => {
    const weeks = (fatigue: number, resting: boolean) => { const h = body(HEALTH.ふつう, { fatigue, resting, lastRun: 0 }); let n = 0; while (h.fatigue > 5) h.fatigue = recover(h, 1976 * 52 + ++n); return n; };
    expect([37, 53, 85].map(f => [weeks(f, false), weeks(f, true)])).toEqual([[4, 2], [6, 3], [10, 5]]);
  });
  test("激走・長距離・遠征は多く、楽勝は少ない", () => {
    const load = (o: object) => { const h = body(70); tire(h, 1976 * 52, { g1: false, distance: 2000, ...o }); return h.fatigue; }, base = load({});
    for (const o of [{ close: true }, { distance: 2400 }, { trip: 1 }, { trip: 2 }, { g1: true }]) expect(load(o)).toBeGreaterThan(base);
    expect(load({ easy: true })).toBeLessThan(base);
  });
  test("久々は20週まで響かず、21週から少し、31週からはっきり落ちる", () => {
    const h = body(70, { lastRun: 1000, records: [{ status: "ok" } as Horse["records"][number]] }), at = (w: number) => layoff(h, 1000 + w);
    expect(at(20)).toBe(0); expect(at(21)).toBeGreaterThan(0); expect(at(30)).toBe(at(21)); expect(at(31)).toBeGreaterThan(at(30));
    h.traits = ["休み明けに強い"]; expect(at(40)).toBe(0);
  });
  test("体質は3歳の秋から4歳の春に大人の値へ移る", () => {
    const h = body(80, { healthYoung: 60, birthYear: 1973 });
    expect(healthNow(h, 1976 * 52 + 30)).toBe(60); expect(healthNow(h, 1977 * 52 + 40)).toBe(80);
  });
});

/** 2.6〜6.0歳の一生。cycle=続けて走る間隔のならび（くり返す）。fresh=元気でなければ待つ。前触れは無視する */
function careers(n: number, cycle: number[], fresh: boolean) {
  const got: Record<string, number> = { runs: 0, retired: 0 }, r = rng(14);
  for (let i = 0; i < n; i++) {
    const health = 73 + normal(r) * 7, h = body(health, { birthYear: 1970 }), seen = new Set<string>();
    const start = Math.round(1972.6 * 52), end = Math.round(1976 * 52); let next = start, k = 0;
    h.lastRun = start - 5;
    for (let abs = start; abs <= end && !h.retired; abs++) {
      h.fatigue = recover(h, abs); wake(h, abs);
      if (abs < next || h.restUntil > abs || (fresh && tsukareStep(h.fatigue) > 0)) continue;
      got.runs!++;
      const stop = r() < 0.0006 + 0.00245 * stopRisk(h); // レースの計算で途中でやめる割合（危険1で0.3%、3で0.8%）
      const kega = stop ? kegaAfterStop(h, r() < 0.8 ? "stop" : "fall", abs, r) : kegaAfterRun(h, (abs - 1) / 52 - 1970, abs, r);
      tire(h, abs, { g1: false, distance: 2000 }); h.lastRun = abs;
      if (kega) seen.add(kega.type);
      next = abs + cycle[k++ % cycle.length]!;
      if (kega) next = Math.max(next, h.restUntil + 3); // 立て直してから、続きの間隔で使う
    }
    for (const t of seen) got[t] = (got[t] ?? 0) + 1;
    if (h.retired) got.retired!++;
  }
  return Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v / n]));
}
const near = (v: number, want: number) => { expect(v).toBeGreaterThan(want * 0.85); expect(v).toBeLessThan(want * 1.15); };

describe("ケガ", () => {
  // 1走あたりの間隔は見本（kega_sim.py）と同じ平均9.5・8.5・6週。ふつうは中2週で3走、無理は中1週で8走を続けてから休む
  const care = careers(20000, [9, 10], true), usual = careers(20000, [3, 3, 19], false), hard = careers(20000, [2, 2, 2, 2, 2, 2, 2, 34], false);
  test("一生に骨折24%前後、屈腱炎16%前後", () => { near(usual.骨折!, 0.24); near(usual.屈腱炎!, 0.16); });
  test("ケガで引退する割合は、大事に8%、ふつうに16%、無理をすると37%", () => { near(care.retired!, 0.08); near(usual.retired!, 0.16); near(hard.retired!, 0.37); });
});
