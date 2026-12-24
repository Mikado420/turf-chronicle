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
      expect(captions(r, x.seed, String, {}).length).toBeGreaterThan(3);
      races++;
    }
    world = playWeek(world, "何もしない");
  }
  expect(races).toBeGreaterThan(3);
}, 120000);
