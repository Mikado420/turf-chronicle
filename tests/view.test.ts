import { expect, test } from "vitest";
import { captions } from "../src/game/captions";
import { apply } from "../src/game/game";
import { replay, segments, standings } from "../src/game/replay";
import { playWeek, start } from "../tools/player";

test("再生したレースの着順が RaceResult と同じ", () => {
  let world = playWeek(start(3), "何もしない"), races = 0; // 1週目で馬を買う
  for (let k = 0; k < 4; k++) {
    let w = apply(world, { type: "close" });
    w = JSON.parse(JSON.stringify(w)) as typeof w; // 保存して読み直しても同じ
    for (const x of w.races) {
      const r = replay(x)!, res = x.result!;
      expect(r.order).toEqual(res.order);
      expect(r.alive.map(i => r.time[i])).toEqual(r.alive.map(i => res.time[i]));
      const finish = res.order.filter(i => res.status[i] === "ok"), seen = standings(r, r.end);
      if (!res.inquiry?.demoted) expect(seen).toEqual(finish);
      const digest = segments(r, "digest");
      expect(digest.every(([a, b], i) => a < b && (i === 0 || a >= digest[i - 1]![1]))).toBe(true);
      const cues = captions(r, x.seed, { name: String, race: x.race.name }, {}), goal = Math.min(...r.alive.filter(i => r.status[i] === "ok").map(i => r.time[i]!));
      expect(cues.length).toBeGreaterThan(8);
      expect(cues.every((c, i) => i === 0 || c.t > cues[i - 1]!.t)).toBe(true);
      expect(cues.filter(c => c.must && Math.abs(c.t - goal) < 0.5).length).toBe(1); // ゴールの文は、ゴールの時刻に1つ
      races++;
    }
    world = playWeek(world, "何もしない");
  }
  expect(races).toBeGreaterThan(3);
}, 120000);
