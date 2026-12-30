import { expect, test } from "vitest";
import { bataiju } from "../src/game/chukei";
import type { RunRecord } from "../src/core/types";

const run = (o: Partial<RunRecord>) => ({ raceId: "a", status: "ok", place: 3, ...o }) as RunRecord;

test("発走前の札の馬体重：走ったあとの値ではなく、レースの日の体重と、前走からの増減を出す", () => {
  const prev = run({ body: 460 }), now = run({ raceId: "b", body: 464 });
  expect(bataiju({ body: 457, bodyDiff: -7, records: [prev, now] }, now)).toEqual({ bw: 464, bd: 4 });
  // 取り消した回は、前走に数えない
  expect(bataiju({ body: 457, bodyDiff: -7, records: [prev, run({ status: "scratch" }), now] }, now).bd).toBe(4);
});
test("発走前の札の馬体重：前走の体重が無いとき", () => {
  const prev = run({}), now = run({ raceId: "b", body: 464, bodyDiff: 2 });
  expect(bataiju({ body: 457, bodyDiff: -7, records: [prev, now] }, now)).toEqual({ bw: 464, bd: 2 });
  expect(bataiju({ body: 457, bodyDiff: -7, records: [prev, run({ body: 464 })] }, run({ body: 464 }))).toEqual({ bw: 464 }); // 増減が分からなければ出さない（前の版で保存した記録）
  expect(bataiju({ body: 457, bodyDiff: 3, records: [prev] })).toEqual({ bw: 457, bd: 3 }); // まだ走っていない
});
