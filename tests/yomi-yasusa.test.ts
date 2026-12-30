// 字の見切れ・見づらさの直し：短い名前と、見立ての札
import { expect, test } from "vitest";
import { RACES } from "../src/core/calendar";
import lines from "../src/data/lines.json";
import { SEICHO } from "../src/game/kotoba";
import { mijika } from "../src/ui/Chijimu";
import { mitateFuda } from "../src/ui/gamen/mitate";

test("短い名前は、もとの名前より短く、ほかのレースと重ならない", () => {
  const names = [...new Set(RACES.map(r => r.name))], cut = names.map(mijika);
  expect(new Set(cut).size).toBe(names.length);
  names.forEach((n, i) => expect(cut[i]!.length).toBeLessThanOrEqual(n.length));
});
test("見立ての文は、どの言い方でも、馬場・成長・走って分かったことの札になる", () => {
  for (const words of Object.values(SEICHO)) for (const w of words) for (const s of ["芝向きです。", "ダート向きです。", "芝もダートもこなせます。"]) {
    const { kyori, fuda } = mitateFuda(`距離は1200〜2000mが合いそうです。${s}${w}`, []);
    expect(kyori).toBe("1200〜2000mが合いそう"); expect(fuda).toHaveLength(2);
  }
  for (const pair of Object.values(lines.trait)) for (const text of pair) expect(mitateFuda("", [{ text }]).fuda).toHaveLength(2);
});
