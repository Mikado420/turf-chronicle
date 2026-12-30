// 直線の走り：史実の勝ち馬が失速して伸び直さない、着差が開きすぎない、架空馬は格に見合う馬が出る
import { expect, test } from "vitest";
import "../tools/files";
import { start } from "../tools/player";
import { total } from "../src/core/horse";
import { apply } from "../src/game/game";
import { replay } from "../src/game/replay";
import { settle } from "../src/game/settle";
import type { World } from "../src/game/types";

test("着順に合わせて時計をずらしても、直線の速さは一定の割合でしか変わらない", () => {
  const D = 1600, v = 17, raw = Array.from({ length: 240 }, (_, k) => ({ t: k * .5, s: [v * k * .5, v * .96 * k * .5, v * .95 * k * .5], d: [1, 2.5, 4] })), time = [D / v, D / v / .96, D / v / .95];
  const x = settle(raw, D, time, { goal: [0, .1, .2], t6: [null, null, null] }), speed = (i: number, from: number, to: number) => { const at = (s: number) => { const k = x.frames.findIndex(f => f.s[i]! >= s), a = x.frames[k - 1]!, b = x.frames[k]!; return a.t + ((b.t - a.t) * (s - a.s[i]!)) / (b.s[i]! - a.s[i]!); }; return (to - from) / (at(to) - at(from)); };
  const each = [700, 900, 1000, 1100, 1200, 1300, 1400, 1500].map(s => speed(0, s, s + 99));
  expect(Math.max(...each) - Math.min(...each)).toBeLessThan(.06); // 前は、直線の途中で落ちて、最後に元の速さへ戻っていた
  expect(x.time[1]! - x.time[0]!).toBeCloseTo(.1); expect(x.time[2]! - x.time[0]!).toBeCloseTo(.2);
  expect(each[0]!).toBeLessThan(v); // 強すぎる馬は、遅くして合わせる
});

test("重賞の着差と、出走馬の強さ、見直しの再現", () => {
  let w: World = start(5);
  const second: number[] = [], power: Record<string, number[]> = { 1: [], 2: [], 3: [] }; let changed = 0;
  for (let k = 0; k < 26; k++) {
    w = apply(w, { type: "close" });
    for (const r of w.races) {
      const kinds = r.entries.map(e => w.horses[e.horseId]!.kind), t = r.result!.time, ok = r.result!.order.filter(i => r.result!.status[i] === "ok");
      expect(r.input!.v).toBe(2);
      const again = replay(r)!; ok.forEach(i => expect(Math.abs(again.time[i]! - t[i]!)).toBeLessThan(.02)); // 中継の走りは、結果の時計と同じ
      { const { v: _, ...input } = r.input!, old = replay({ ...r, input })!; if (Math.abs(old.time[ok[0]!]! - t[ok[0]!]!) > .02) changed++; } // 版の印が無い、前の版で終わったレースは、先頭が流さない計算で見せる
      if (kinds.includes("legend")) continue;
      second.push(t[ok[1]!]! - t[ok[0]!]!);
      power[r.race.grade.at(-1)!]!.push(r.input!.runners.reduce((a, x) => a + total(x.stats), 0) / r.input!.runners.length);
    }
    for (let i = 0; w.phase !== "prep" && i < 60; i++) w = apply(w, w.phase === "vote" ? { type: "run" } : w.phase === "race" ? { type: "shown" } : { type: "next" });
  }
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  expect(second.length).toBeGreaterThan(60); expect(changed).toBeGreaterThan(3);
  expect(mean(second)).toBeLessThan(.36); expect(second.filter(x => x >= 1).length / second.length).toBeLessThan(.05);
  expect(mean(power[1]!)).toBeGreaterThan(mean(power[2]!) + 1); expect(mean(power[2]!)).toBeGreaterThan(mean(power[3]!) + .3);
}, 120000);
