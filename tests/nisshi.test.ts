// 牧場日誌：若駒の誕生と1歳の演出
import { expect, it } from "vitest";
import { years } from "../tools/files";
import { start } from "../tools/player";
import { waitingView } from "../src/game/bokujo-gamen";
import { ataru, ENSHUTSU, KOTEI, oyaMo } from "../src/game/enshutsu";
import { makeFoal } from "../src/game/haigo";
import { mares, stallions } from "../src/game/hanshoku";
import { atoView, kabeView, nisshiOf, type Page } from "../src/game/nisshi";
import { absWeek } from "../src/game/seed";
import type { Horse, StatKey } from "../src/core/types";
import type { Colt } from "../src/game/types";
void years;

const E = new Set(Object.keys(import.meta.glob("../public/umare/*.webp")).map(p => p.replace(/^.*\/|\.webp$/g, "")));
const w = await start(1), studs = stallions(w), dams = mares(w).slice(0, 12), born = w.year, o = w.owners[0]!;
const foal = (i: number, price = 0, got?: number): Colt => ({ horse: makeFoal(w, studs[i % studs.length]!.id, dams[i % dams.length]!.id, { id: `f${born}-t${i}`, born }), price, sire: "", year: born + 2, ...(got && { got }) });
const owari = { ...w, year: born + 1, week: 52 };
/** 条件を1つだけ満たす、ふつうの子 */
const ko = (x: Omit<Partial<Horse>, "peak">, p: Partial<Record<StatKey, number>> = {}): Horse => { const h = foal(7).horse; return { ...h, temper: "前向き", growth: "普通", health: 75, pref: 1.5, sex: "female", ...x, peak: { speed: 65, stamina: 65, burst: 65, guts: 65, power: 65, ...p }, aptitude: { turf: 1, dirt: .7, minDistance: 1600, maxDistance: 2200, ...x.aptitude } }; };

it("時期が来た分だけ書かれ、前に書いた物は変わらない", () => {
  for (let i = 0; i < 60; i++) {
    const c = foal(i), all = nisshiOf(owari, c);
    expect([5, 6]).toContain(all.length);
    expect(all.filter(p => p.kind === "toku").length).toBeLessThan(3);
    expect(all.map(p => absWeek(p))).toEqual(all.map(p => absWeek(p)).sort((a, b) => a - b));
    expect(nisshiOf({ ...w, week: 13 }, c)).toHaveLength(0);
    expect(nisshiOf({ ...w, week: 14 }, c)).toEqual(all.slice(0, 1));
    expect(nisshiOf({ ...w, week: 45 }, c)).toEqual(all.slice(0, 2));
  }
});
it("絵は、どれも用意してある", () => {
  for (const x of ENSHUTSU) {
    for (const n of [1, 2, 3]) expect(E.has(`${x.id}-${n}`), `${x.id}-${n}`).toBe(true);
    if (!KOTEI.has(x.id)) for (const n of [2, 3]) for (const k of x.id[0] === "a" ? [1, 2, 4] : [1, 2, 3, 4]) expect(E.has(`${x.id}-${n}-${k}`), `${x.id}-${n}-${k}`).toBe(true);
  }
  for (let i = 0; i < 600; i++) for (const p of nisshiOf(owari, foal(i))) if (p.kind === "futsu" && !E.has(p.e)) throw new Error(`絵がない ${p.e}`);
  for (const s of ["soba", "genki", "ottori", "yowai"]) for (let m = 0; m < 4; m++) for (let k = 0; k < 3; k++) expect(E.has(`${s}-${m}${k}`)).toBe(true);
  for (const s of ["haru", "nakama", "ushiro", "osoi", "fuyu"]) for (let k = 0; k < 5; k++) expect(E.has(`${s}-${k}`)).toBe(true);
  for (let k = 0; k < 4; k++) expect(E.has(`aki-${k}`)).toBe(true);
});
it("条件どおりの演出が出て、いくつも当たればめずらしい方になる", () => {
  const a = (h: Horse) => ataru(w, h, o, "a")?.id, b = (h: Horse, kara = 1) => ataru(w, h, o, "b", kara)?.id, all = (v: number) => ({ speed: v, stamina: v, burst: v, guts: v, power: v });
  expect(a(ko({}))).toBeUndefined(); expect(b(ko({}))).toBeUndefined();
  expect(a(ko({}, all(78)))).toBe("a1"); expect(a(ko({}, all(81)))).toBe("a2"); expect(a(ko({}, { ...all(81), speed: 87 }))).toBe("a10");
  expect(a(ko({ growth: "晩成" }, all(73)))).toBe("a3"); expect(a(ko({ temper: "素直" }, all(75)))).toBe("a9"); expect(a(ko({ health: 60 }, all(73)))).toBe("a12");
  expect(a(ko({ temper: "激しい" }, { guts: 75 }))).toBe("a17"); expect(a(ko({ pref: .2 }, { burst: 74 }))).toBe("a24"); expect(a(ko({ pref: 2.8 }, { speed: 74 }))).toBe("a25");
  expect(b(ko({}, { stamina: 78 }))).toBe("b2"); expect(b(ko({}, { speed: 79 }))).toBe("b3"); expect(b(ko({ health: 90 }))).toBe("b8"); expect(b(ko({ sex: "male" }, { guts: 78 }))).toBe("b6");
  expect(b(ko({}, { speed: 79 }), 7)).toBeUndefined(); // 列車は6月だけ。7月から来た馬には出さない
});
it("特別な演出は、めずらしい", () => {
  const n = 1500; let a = 0, b = 0; for (let i = 0; i < n; i++) for (const p of nisshiOf(owari, foal(i))) if (p.kind === "toku") p.e[0] === "a" ? a++ : b++;
  for (const x of [a, b]) { expect(x / n).toBeGreaterThan(0.01); expect(x / n).toBeLessThan(0.4); }
});
it("父か母が自分の愛馬で、同じ演出だったら、その話をする", () => {
  const dam: Horse = { ...ko({}, { stamina: 78 }), id: "m1", kind: "player", ownerId: o.id, name: "ハハ", birthYear: born - 6 }, h = { ...ko({}, { stamina: 78 }), damId: "m1" }, x = { ...w, horses: { ...w.horses, m1: dam } };
  expect(oyaMo(x, h, o, "b2")).toBe("母親"); expect(oyaMo(w, h, o, "b2")).toBeUndefined();
  const p = nisshiOf({ ...x, year: born + 1, week: 52 }, { horse: h, price: 0, sire: "", year: born + 2 }, o).find(q => q.kind === "toku")!;
  expect(p.say).toBe("母親も、初雪の朝に輪を描いていました"); expect(p.hint).toContain("朝ごはん");
});
it("初めてGⅠを勝った次の週に、あの日の話が出る。壁には、見た物だけ名前が出る", () => {
  const rec = (week: number) => ({ year: born + 3, week, raceId: "r052", name: "桜花賞", grade: "G1", place: 1 }) as Horse["records"][number];
  const uma = (x: Horse): Horse => ({ ...x, id: "u1", name: "テスト", kind: "player", ownerId: o.id, records: [rec(15), rec(22)] }), at = (h: Horse, week: number) => ({ ...w, year: born + 3, week, horses: { ...w.horses, u1: h } });
  const toku = uma(ko({}, { stamina: 78 })), futsu = uma(ko({}));
  expect(atoView(at(toku, 15))).toHaveLength(0);
  const a = atoView(at(toku, 16))[0]!; expect([a.p.kind, a.p.e, a.p.year, a.p.week]).toEqual(["okaeri", "b2", born + 3, 16]);
  expect(atoView(at(futsu, 16))[0]!.p.kind).toBe("ayamari"); expect(atoView(at(futsu, 30))).toHaveLength(0);
  const kabe = kabeView(at(toku, 16)); expect(kabe).toHaveLength(28); expect(kabe.filter(g => g.name).map(g => g.id)).toEqual(["b2"]); expect(kabeView(at(futsu, 16)).some(g => g.name)).toBe(false);
});
it("買った馬は、手に入れる前のことを書かない", () => {
  const got = absWeek({ year: born + 1, week: 20 });
  expect(nisshiOf(owari, foal(3, 8000, got)).map(p => absWeek(p)).every(a => a >= got)).toBe(true);
  expect(nisshiOf(owari, foal(3, 8000)).every(p => absWeek(p) >= absWeek({ year: born + 1, week: 40 }))).toBe(true); // いつ買ったか残っていない馬は、1歳の秋から
});
it("画面には、絵の名前と文だけを渡す", () => {
  o.colts = [foal(1)]; w.week = 14;
  const KEY: (keyof Page)[] = ["year", "week", "kind", "say", "hint", "e", "k", "oto", "pop"];
  expect(Object.keys(waitingView(w)[0]!.nisshi[0]!).filter(k => !KEY.includes(k as keyof Page))).toEqual([]);
});
