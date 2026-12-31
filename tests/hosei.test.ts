import { expect, test } from "vitest";
import { hosei } from "../server/hosei";
import type { Saved } from "../server/store";

test("手直しは、名前の合う人に1回だけ当たる", () => {
  const s = { world: { owners: [{ name: "みかど", medals: 5 }, { name: "ほか", medals: 7 }, { name: "sakachan", medals: 9 }] }, meta: {} } as unknown as Saved;
  expect(hosei(s)).toBe(true); expect(s.world.owners.map(o => o.medals)).toEqual([20000, 7, 60000]);
  s.world.owners[0]!.medals = 1; expect(hosei(s)).toBe(false); expect(s.world.owners[0]!.medals).toBe(1);
});
test("前の手直しが済んでいれば、新しい手直しだけが当たる（ほかの人は変えない）", () => {
  const s = { world: { owners: [{ name: "みかど", medals: 5 }, { name: "ほか", medals: 7 }, { name: "sakachan", medals: 9 }] }, meta: { hosei: ["20261230-medal"] } } as unknown as Saved;
  expect(hosei(s)).toBe(true); expect(s.world.owners.map(o => o.medals)).toEqual([5, 7, 60000]);
});
test("米津検死だけを直すとき、ほかの2人は変えない", () => {
  const s = { world: { owners: [{ name: "みかど", medals: 5 }, { name: "sakachan", medals: 9 }, { name: "米津検死", medals: 8 }] }, meta: { hosei: ["20261230-medal", "20261230-sakachan"] } } as unknown as Saved;
  expect(hosei(s)).toBe(true); expect(s.world.owners.map(o => o.medals)).toEqual([5, 9, 60000]);
});
test("手持ちを減らすのは準備の間に1回だけ。3万枚を超えた分だけ1割にし、上限を超える買い目は取り消す", () => {
  const bet = (amount: number) => ({ r: [{ type: "win" as const, horses: [0], amount }] });
  const s = { world: { phase: "race", owners: [{ id: "o1", name: "A", medals: 478458, bets: bet(200000) }, { id: "o2", name: "B", medals: 84298, bets: bet(100) }, { id: "o3", name: "C", medals: 17185, bets: bet(5000) }] }, meta: { hosei: ["20261230-medal", "20261230-sakachan", "20261230-yonezu"] } } as unknown as Saved;
  expect(hosei(s)).toBe(false); expect(s.world.owners[0]!.medals).toBe(478458);
  s.world.phase = "prep"; expect(hosei(s)).toBe(true); expect(hosei(s)).toBe(false);
  expect(s.world.owners.map(o => o.medals)).toEqual([74846, 35430, 17185]);
  expect(s.world.owners.map(o => Object.keys(o.bets).length)).toEqual([0, 1, 1]);
  expect(s.meta.mae).toEqual({ o1: 478458, o2: 84298, o3: 17185 });
});
