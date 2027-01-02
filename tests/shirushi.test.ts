// 馬のマーキング（顔と脚の白い模様）
import { expect, it } from "vitest";
import data from "../src/data/shirushi.json";
import { MEIBA, toHorse } from "../src/game/data";
import { makeWorld } from "../src/game/rivals";
import { shirushi3d, shirushiOf } from "../src/game/shirushi";

const of = (name: string) => shirushiOf(toHorse(MEIBA.find(m => m.name === name)!));
it("公式の記録がある馬は、史実どおり", () => {
  expect(of("シンボリルドルフ")).toMatchObject({ kao: 6, ashi: [0, 0, 2, 0] }); // 額の三日月と、左後ろ脚の白
  expect(of("テンポイント")).toMatchObject({ kao: 4, ashi: [2, 0, 0, 0] });
  expect(of("ヤエノムテキ")).toMatchObject({ kao: 5, ashi: [2, 2, 2, 2] }); // 四白流星
  expect(of("ミホノブルボン")).toMatchObject({ kao: 4, ashi: [0, 0, 0, 2] });
});
it("データの形が正しく、名馬の名前だけが入っている", () => {
  const names = new Set(MEIBA.map(m => m.name));
  for (const [n, v] of Object.entries(data)) { expect(names.has(n)).toBe(true); expect(v).toMatch(/^[-0-6][-0-3]{4}$/); }
  expect(Object.keys(data).length).toBeGreaterThan(150);
});
it("同じ馬は、いつ見ても同じ模様。架空の馬は、いろいろ出る", () => {
  const hs = Object.values(makeWorld(1).horses).filter(h => h.kind === "fictional").slice(0, 600), seen = new Set(hs.map(h => shirushiOf(h).kao));
  for (const h of hs.slice(0, 20)) expect(shirushiOf(h)).toEqual(shirushiOf({ ...h }));
  expect(hs.length).toBeGreaterThan(100); expect(seen.size).toBeGreaterThan(4); expect(seen.has(6)).toBe(false); // 三日月は特別
  const ari = hs.filter(h => shirushiOf(h).kao > 0).length / hs.length; expect(ari).toBeGreaterThan(0.5); expect(ari).toBeLessThan(0.9);
});
it("3Dに渡す数は、決めた大きさだけ", () => {
  expect(shirushi3d({ kao: 0, kata: 0, ashi: [0, 0, 0, 0] })).toEqual({ star: 0, stripe: 0, hana: 0, kata: 0, socks: [0, 0, 0, 0] });
  expect(shirushi3d({ kao: 6, kata: 0, ashi: [0, 0, 2, 0] }).star).toBeLessThan(0);
});
