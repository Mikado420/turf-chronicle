// 効果音：押した物と音の組み合わせ、準備OKの音
import { expect, it } from "vitest";
import { ARU, netOto, otoOf, type Oto } from "../src/ui/sound/oto";
import type { Net } from "../src/ui/tsunagu";

const of = (text: string, cls = "bu b-kuro osu", more = {}) => otoOf({ text, cls, ...more });
it("押した物に合う音を選ぶ", () => {
  expect(of("愛馬")).toBe("osu");
  expect(of("次へ", "bu b-aka osu")).toBe("kimeru");
  expect(of("やめる")).toBe("modoru"); expect(of("牧場", undefined, { back: true })).toBe("modoru"); expect(of("牧場から戻る")).toBe("modoru");
  expect(of("買う", "bu b-aka osu")).toBe("kau"); expect(of("印どおりに買う", "y-tile")).toBe("kau"); expect(of("500枚で買う", "bu b-aka osu")).toBe("kimeru"); // 確かめる板で「買う」を押したときに鳴らす
  expect(of("日本ダービーGⅠ", "bu b-kuro osu y-tab")).toBe("mekuru");
  expect(of("◎本命", "", { oto: "shirushi" })).toBe("shirushi"); expect(of("大", undefined, { oto: "none" })).toBeNull();
});
it("音のファイルがすべてある", () => {
  const all: Record<Oto, 1> = { osu: 1, kimeru: 1, modoru: 1, mekuru: 1, shirushi: 1, kau: 1, dame: 1, ok: 1, zenin: 1, nokori: 1, byo: 1, seri: 1, rakusatsu: 1, atari: 1, kachi: 1, imyo: 1 };
  expect(ARU).toEqual(Object.keys(all).sort());
});
it("準備OKの音：自分か相手が押したとき、全員がそろったとき。見るだけの人は数えない", () => {
  const net = (p: Partial<Net>): Net => ({ line: "on", kansen: false, done: false, closing: false, rusu: null, busy: 0, phase: "prep", week: 1, others: [], ...p });
  const other = (ok: boolean, miru = false) => [{ no: 1, name: "あ", ok, ...(miru && { miru }) }];
  expect(netOto(net({}), net({ done: true }))).toBe("ok");
  expect(netOto(net({ others: other(false) }), net({ others: other(true) }))).toBe("ok");
  expect(netOto(net({ others: other(false, true) }), net({ others: other(true, true) }))).toBeNull();
  expect(netOto(net({ done: true }), net({ done: false }))).toBeNull();
  expect(netOto(net({ done: true, others: other(true) }), net({ phase: "close" }))).toBe("zenin");
  expect(netOto(net({ phase: "vote" }), net({ phase: "race" }))).toBeNull();
});
