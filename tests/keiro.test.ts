// 毛色が史実どおりか
import { expect, it } from "vitest";
import coats from "../src/data/coats.json";
import { MEIBA, SHUBOBA, HINBA, soraKeiro, toHorse } from "../src/game/data";
import { coatOf } from "../src/game/keiro";

it("よく知られた馬は、史実の毛色になる", () => {
  const C: Record<string, string> = { メジロラモーヌ: "青鹿毛", オグリキャップ: "芦毛", タマモクロス: "芦毛", カツラギエース: "黒鹿毛", ミスターシービー: "黒鹿毛", シンボリルドルフ: "鹿毛", ナリタブライアン: "黒鹿毛", メジロマックイーン: "芦毛", ゴールドシップ: "芦毛", ソダシ: "白毛", オルフェーヴル: "栗毛", ダイワスカーレット: "栗毛", ディープインパクト: "鹿毛", アーモンドアイ: "鹿毛", イクイノックス: "青鹿毛", ツインターボ: "鹿毛" };
  for (const [name, c] of Object.entries(C)) { const m = MEIBA.find(x => x.name === name)!; expect([name, coatOf(toHorse(m))]).toEqual([name, c]); }
});
it("名馬・種牡馬・名牝の毛色は、ほぼ全頭そろっている", () => {
  const has = (n: string) => n in coats, KE = new Set(["鹿毛", "黒鹿毛", "青鹿毛", "青毛", "栗毛", "栃栗毛", "芦毛", "白毛"]);
  expect(MEIBA.filter(m => !has(m.name)).map(m => m.name)).toEqual(["レジェーロ"]); // 記事がない
  expect([...SHUBOBA.kaigai, ...SHUBOBA.nihon, ...HINBA].filter(x => !has(x.name)).map(x => x.name)).toEqual([]);
  expect(Object.values(coats).every(c => KE.has(c))).toBe(true);
});
it("競馬界にいない種牡馬と名牝も、史実の毛色で出る", () => {
  expect(soraKeiro("s:ノーザンテースト")).toBe("栗毛"); expect(soraKeiro("s:サンデーサイレンス")).toBe("青鹿毛"); expect(soraKeiro("s:知らない馬")).toBe("鹿毛");
});
