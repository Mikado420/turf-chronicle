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
