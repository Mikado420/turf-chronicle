// 牧場日誌：若駒の誕生と1歳の演出
import { expect, it } from "vitest";
import { years } from "../tools/files";
import { start } from "../tools/player";
import { waitingView } from "../src/game/bokujo-gamen";
import { makeFoal } from "../src/game/haigo";
import { mares, stallions } from "../src/game/hanshoku";
import { nisshiOf, type Page } from "../src/game/nisshi";
import { absWeek } from "../src/game/seed";
import type { Colt } from "../src/game/types";
void years;

const E = new Set(Object.keys(import.meta.glob("../public/umare/*.webp")).map(p => p.replace(/^.*\/|\.webp$/g, "")));
const w = await start(1), studs = stallions(w), dams = mares(w).slice(0, 12), born = w.year;
const foal = (i: number, price = 0, got?: number): Colt => ({ horse: makeFoal(w, studs[i % studs.length]!.id, dams[i % dams.length]!.id, { id: `f${born}-t${i}`, born }), price, sire: "", year: born + 2, ...(got && { got }) });
const owari = { ...w, year: born + 1, week: 52 };

it("時期が来た分だけ書かれ、前に書いた物は変わらない", () => {
  for (let i = 0; i < 40; i++) {
    const c = foal(i), all = nisshiOf(owari, c);
    expect(all).toHaveLength(5);
    expect(nisshiOf({ ...w, week: 13 }, c)).toHaveLength(0);
    expect(nisshiOf({ ...w, week: 14 }, c)).toEqual(all.slice(0, 1));
    expect(nisshiOf({ ...w, week: 45 }, c)).toEqual(all.slice(0, 2));
  }
});
it("絵は、どれも用意してある", () => {
  const e = (p: Page) => p.kind === "yoake" ? [`asa-${p.dan}`] : p.kind === "inazuma" ? [`rai-${p.dan}`] : p.kind === "mangetsu" ? [`tsuki-${p.dan}`] : [p.e];
  const seen = new Set<string>();
  for (let i = 0; i < 1500; i++) for (const p of nisshiOf(owari, foal(i))) { seen.add(p.kind); for (const x of e(p)) if (!E.has(x)) throw new Error(`絵がない ${x}`); }
  expect(seen.size).toBeGreaterThan(9);
  for (const s of ["soba", "genki", "ottori", "yowai"]) for (let m = 0; m < 4; m++) for (let k = 0; k < 3; k++) expect(E.has(`${s}-${m}${k}`)).toBe(true);
  for (const s of ["haru", "sento", "kogarashi", "ame", "natsu", "yuki", "nakama", "ushiro", "osoi", "fuyu"]) for (let k = 0; k < 5; k++) expect(E.has(`${s}-${k}`)).toBe(true);
  for (const s of ["yoru", "yuhi", "hoshi", "kanmuri", "asa-0", "rai-0", "sakura-0", "sakura-1", "sakura-2", "aki-0", "aki-1", "aki-2", "aki-3"]) expect(E.has(s)).toBe(true);
});
it("特別な演出は、めずらしい", () => {
  const n = 1500; let umare = 0, aki = 0; for (let i = 0; i < n; i++) { const p = nisshiOf(owari, foal(i)); umare += +!!p[0]!.dan; aki += +!!p[3]!.dan; }
  expect(umare / n).toBeGreaterThan(0.05); expect(umare / n).toBeLessThan(0.35); expect(aki / n).toBeGreaterThan(0.05); expect(aki / n).toBeLessThan(0.4);
});
it("買った馬は、手に入れる前のことを書かない", () => {
  const got = absWeek({ year: born + 1, week: 20 });
  expect(nisshiOf(owari, foal(3, 8000, got)).map(p => absWeek(p)).every(a => a >= got)).toBe(true);
  expect(nisshiOf(owari, foal(3, 8000))).toHaveLength(2); // いつ買ったか残っていない馬は、1歳の秋から
});
it("画面には、絵の名前と文だけを渡す", () => {
  const o = w.owners[0]!; o.colts = [foal(1)]; w.week = 14;
  expect(Object.keys(waitingView(w)[0]!.nisshi[0]!).filter(k => !["year", "week", "kind", "dan", "title", "say", "e", "iro", "pop"].includes(k))).toEqual([]);
});
