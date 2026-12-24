import { expect, test } from "vitest";
import { apply } from "../src/game/game";
import { replay, smooth } from "../src/game/replay";
import { playWeek, start } from "../tools/player";

test("見せる走りは、結果を変えずに、急な加速・蛇行・重なりがない", () => {
  let world = playWeek(start(8), "何もしない"), near = 0, all = 0;
  for (let k = 0; k < 4; k++) {
    for (const x of apply(world, { type: "close" }).races) {
      const r = replay(x)!, ok = r.alive.filter(i => r.status[i] === "ok"), end = Math.min(...ok.map(i => r.time[i]!));
      for (const i of ok) expect(Math.abs(smooth(r, r.time[i]!).s[i]! - r.D)).toBeLessThan(0.2); // ゴールの時刻は計算のまま
      for (const e of r.events) if (e.type === "boxed") expect(e.t).toBeGreaterThan(end * 0.6);
      const P: { s: number[]; d: number[] }[] = []; for (let t = 10; t < end; t += 0.5) P.push(smooth(r, t));
      for (const i of ok) {
        let turns = 0, sign = 0, run = 0;
        for (let n = 1; n + 1 < P.length; n++) {
          const push = (P[n + 1]!.s[i]! - 2 * P[n]!.s[i]! + P[n - 1]!.s[i]!) / 0.25, side = P[n]!.d[i]! - P[n - 1]!.d[i]!;
          expect(push).toBeLessThan(0.7); expect(push).toBeGreaterThan(-1.1); // m/s²
          expect(Math.abs(side) / 0.5).toBeLessThan(2);
          if (Math.sign(side) !== sign) { if (Math.abs(run) > 0.5) turns++; run = 0; sign = Math.sign(side); }
          run += side;
        }
        expect(turns).toBeLessThan(10);
      }
      for (const p of P) for (const a of ok) for (const b of ok) if (a < b) { all++; if (Math.abs(p.s[a]! - p.s[b]!) < 2.2 && Math.abs(p.d[a]! - p.d[b]!) < 0.6) near++; }
    }
    world = playWeek(world, "何もしない");
  }
  expect(near / all).toBeLessThan(0.0003);
}, 120000);
