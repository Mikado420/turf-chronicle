import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { total } from "../src/core/horse";
import type { Horse, Kin, RunRecord } from "../src/core/types";
import { HINBA, MEIBA, toHorse } from "../src/game/data";
import { evaluate, growthRate, haigoView, makeFoal } from "../src/game/haigo";
import { danOf, damId, drawRents, endBreeding, endRate, feeOf, foalBook, keepNote, kodashiOf, mares, stallions } from "../src/game/hanshoku";
import { crossesOf, kosaOf } from "../src/game/kettou";
import type { World } from "../src/game/types";

const H = CONFIG.haigo;
const world = (year: number, horses: Horse[] = [], seed = 1): World => ({ version: 2, seed, year, week: 1, phase: "prep", horses: Object.fromEntries(horses.map(h => [h.id, h])), owners: [], races: [], bias: {}, answered: [], log: [], condition: [] });
const meiba = (name: string) => MEIBA.find(m => m.name === name)!;
const win = (grade: string, name = "テスト", year = 1990): RunRecord => ({ raceId: "", name, grade, year, week: 1, surface: "turf", distance: 2000, place: 1, status: "ok", margin: 0, corners: [], last3f: 0, last3fRank: 0 });
/** 愛馬。能力と体質は平らにする */
const mine = (id: string, more: Partial<Horse> = {}): Horse => ({ ...toHorse(MEIBA[0]!), id, name: id, kind: "player", ownerId: "a", sex: "male", birthYear: 1980, records: [], traits: [], titles: [], title: undefined, sireId: undefined, damId: undefined, breed: { from: 1985, to: null }, retired: true, road: "stud", ...more });
const book = (list: Kin[]) => (id: string) => list.find(k => k.id === id);

describe("クロス", () => {
  // オルフェーヴルの形：父の母の父の父と、母の母の父が同じ馬
  const orfe = book([{ id: "父", name: "父", damId: "父母" }, { id: "父母", name: "父母", damId: "父母母" }, { id: "父母母", name: "父母母", sireId: "NT" }, { id: "母", name: "母", damId: "母母" }, { id: "母母", name: "母母", sireId: "NT" }, { id: "NT", name: "ノーザンテースト", sireId: "ND" }, { id: "ND", name: "ノーザンダンサー" }]);
  it("ノーザンテースト 4×3 は奇跡の血量。その父は数えない", () => {
    const c = crossesOf("父", "母", orfe);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ name: "ノーザンテースト", sire: 4, dam: 3, blood: 18.75, kind: "奇跡の血量" });
  });
  it("3×3 は濃い、4×4 は薄い。クロスがなければ空", () => {
    const k = book([{ id: "父", name: "父", sireId: "a" }, { id: "a", name: "a", sireId: "X" }, { id: "母", name: "母", sireId: "b" }, { id: "b", name: "b", sireId: "X" }, { id: "X", name: "X" }]);
    expect(crossesOf("父", "母", k)).toMatchObject([{ sire: 3, dam: 3, blood: 25, kind: "濃い" }]);
    expect(kosaOf(12.5)).toBe("薄い");
    expect(crossesOf("a", "母", book([{ id: "a", name: "a" }, { id: "母", name: "母" }]))).toEqual([]);
  });
  it("ゲームの中でも奇跡の血量の札・伸びる力・気性が出る", () => {
    const line = [mine("P", { damId: "PD" }), mine("PD", { damId: "PDD" }), mine("PDD", { sireId: "s:ノーザンテースト" }), mine("M", { sex: "female", road: "mare", damId: "MD" }), mine("MD", { sireId: "s:ノーザンテースト" })];
    const v = haigoView(world(1990, line), "P", "M");
    expect(v.fuda).toContain("奇跡の血量");
    expect(v.cross).toMatchObject({ name: "ノーザンテースト", at: "4 × 3", up: ["瞬発力 ↑↑", "成長力 ↑↑"], notes: ["気性が荒くなりやすい"] });
    expect(v.cross!.stars).toBeUndefined(); // 1990年には、まだ生まれていない
    expect(haigoView(world(2020, line), "P", "M").cross!.stars).toEqual(["オルフェーヴル", "ドリームジャーニー"]);
  });
  it("2頭目は薄いぶんだけ足し、3頭目からは名前だけ", () => {
    const line = [mine("P", { sireId: "s:A", damId: "PD" }), mine("PD", { sireId: "s:B", damId: "PE" }), mine("PE", { sireId: "s:C" }), mine("M", { sex: "female", sireId: "s:A", damId: "MD" }), mine("MD", { sireId: "s:B", damId: "ME" }), mine("ME", { sireId: "s:C" })];
    const e = evaluate(world(1990, line), "P", "M");
    expect(e.crosses.map(c => c.name)).toEqual(["A", "B", "C"]);
    expect(e.parts.map(p => p.size)).toEqual(["dense", "thin"]);
    expect(e.sd).toBe(H.denseSd);
    expect(haigoView(world(1990, line), "P", "M").others).toHaveLength(2);
  });
});

describe("種付け料と借り賃", () => {
  const start = (name: string) => { const m = meiba(name); return stallions(world(m.breed![0])).find(s => s.id === m.id)!; };
  it("ステイゴールドは1,500枚から、アブクマポーロは3,000枚", () => {
    expect(start("ステイゴールド").fee).toBe(1500);
    expect(start("アブクマポーロ").fee).toBe(3000);
    expect([feeOf(0, 0), feeOf(1, 0), feeOf(1, 1), feeOf(2, 2), feeOf(9, 5)]).toEqual([100, 500, 1500, 3000, 5000]);
  });
  it("子がGⅠ馬になるたび1,000枚上がり、6,000枚で止まる。地方の大レースは2勝で1勝", () => {
    const kid = (i: number, records: RunRecord[]) => mine(`k${i}`, { sireId: "S", birthYear: 1990, road: undefined, breed: undefined, records });
    const fee = (kids: Horse[]) => stallions(world(1995, [mine("S", { records: [win("G1")] }), ...kids])).find(s => s.id === "S")!.fee;
    expect(fee([])).toBe(1500);
    expect(fee([kid(1, [win("G1"), win("G1")]), kid(2, [win("Jpn1")]), kid(3, [win("G2")])])).toBe(2500);
    expect(fee([kid(1, [win("Jpn1"), win("G1", "東京大賞典")])])).toBe(2500);
    expect(fee(Array.from({ length: 9 }, (_, i) => kid(i, [win("G1")])))).toBe(6000);
  });
  it("キャットクイルは、子が重賞を勝つまで札「繁殖」、査定は銅", () => {
    const h = HINBA.find(x => x.name === "キャットクイル")!, id = damId(h), foal = MEIBA.filter(m => m.name in h.foals).sort((a, b) => a.born - b.born)[0]!;
    const year = Math.max(h.from!, foal.born + 2), at = (records: RunRecord[]) => mares(world(year, [{ ...toHorse(foal), records }])).find(m => m.id === id)!;
    expect(at([])).toMatchObject({ tag: "繁殖", dan: 0, rent: CONFIG.satei.rent[0], iru: [0, 1], g1: [] });
    expect(at([win("G1")])).toMatchObject({ tag: h.meihin ? "名牝" : "繁殖", dan: danOf(foal.level), rent: CONFIG.satei.rent[danOf(foal.level)], g1: [foal.name] });
    const later = world(year); // 引退して外れても、勝った記録は残る
    keepNote(later, { ...toHorse(foal), records: [win("G1")] });
    expect(mares(later).find(m => m.id === id)!.dan).toBe(danOf(foal.level));
  });
  it("子が重賞を勝つ前の牝馬に「名牝」と出ない", () => {
    for (const y of [1976, 1990, 2005, 2023]) {
      const w = world(y), b = foalBook(w);
      for (const m of mares(w, b)) if (m.tag === "名牝") expect(b.of(m.id).some(n => n.g > 0)).toBe(true);
    }
  });
  it("使える年の種牡馬と牝馬だけが、2周目も含めて並ぶ", () => {
    const m = meiba("ステイゴールド"), has = (y: number) => stallions(world(y)).some(s => s.id === m.id), [from, to] = m.breed!;
    expect([has(from - 1), has(from), has(to), has(to + 1), has(from + CONFIG.koyomi.lap)]).toEqual([false, true, true, false, true]);
    for (const y of [1976, 2000, 2023, 2024, 2030]) {
      const s = stallions(world(y)), f = mares(world(y));
      expect(s.length).toBeGreaterThan(0); expect(f.length).toBeGreaterThan(0);
      expect(new Set(s.map(x => x.id)).size).toBe(s.length); expect(new Set(f.map(x => x.id)).size).toBe(f.length);
    }
    const late = MEIBA.find(x => x.sex === "male" && x.breed && x.breed[0] < 2023 && x.breed[1] >= 2025)!; // 1周目の種牡馬は2周目にも残る
    expect(stallions(world(2024)).some(s => s.id === late.id)).toBe(true);
    expect(stallions(world(1990)).some(s => MEIBA.find(x => x.id === s.id)?.sex === "gelding")).toBe(false);
  });
  it("希望が重なったら抽選で1人。もう借りられた牝馬は外す", () => {
    const wishes = [{ owner: "a", dam: "x" }, { owner: "b", dam: "x" }, { owner: "a", dam: "y" }, { owner: "b", dam: "z" }], hits = { a: 0, b: 0 };
    for (let s = 0; s < 400; s++) { const out = drawRents(world(1990, [], s), wishes, ["z"]); expect(Object.keys(out)).toEqual(["x", "y"]); hits[out.x as "a" | "b"]++; }
    expect(Math.min(hits.a, hits.b)).toBeGreaterThan(150);
    expect(drawRents(world(1990), wishes)).toEqual(drawRents(world(1990), [...wishes].reverse()));
  });
});

describe("子の素質", () => {
  const level = (step: number) => H.kodashi[step]!;
  it("平均は 父の成績＋子出し＋母の基礎・成績＋札", () => {
    const at = (sire: Partial<Horse>, dam: Partial<Horse>) => { const w = world(1990, [mine("S", sire), mine("D", { sex: "female", road: "mare", ...dam })]), e = evaluate(w, "S", "D"); return e.mean - level(kodashiOf(w, "S")) - level(kodashiOf(w, "D")) * H.damKodashi; };
    expect(at({ records: [win("G1"), win("G1")] }, { records: Array(4).fill(win("")).map(r => ({ ...r, grade: "OP" })) })).toBeCloseTo(64.5);
    expect(at({ records: [win("G1"), win("G1")] }, {})).toBeCloseTo(63.5);
    expect(at({ records: [win("G2")] }, { records: [win("G1")] })).toBeCloseTo(64.5);
  });
  it("札が2つそろうと目安の66.6に近い。父の子出しがとても高ければ68.8に近い", () => {
    const base = H.sire.find(([f]) => f === 3000)![1] + 2 * H.point.nicks;
    expect(Math.abs(base - 66.6)).toBeLessThan(0.5);
    expect(Math.abs(base + level(5) - 68.8)).toBeLessThan(0.5);
    expect(Math.abs(base + level(5) + CONFIG.satei.ko[1]! + level(5) * H.damKodashi - 70.6)).toBeLessThan(0.5);
  });
  it("仔の素質の平均とばらつきが、計算どおりになる", () => {
    const w = world(1990, [mine("S"), mine("D", { sex: "female", road: "mare" })]), e = evaluate(w, "S", "D");
    const v = Array.from({ length: 3000 }, (_, i) => total(makeFoal(w, "S", "D", { id: `f${i}`, born: 1991 }).peak)), m = v.reduce((a, b) => a + b) / v.length;
    expect(Math.abs(m - e.mean)).toBeLessThan(0.3);
    expect(Math.abs(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) - H.sd)).toBeLessThan(0.25);
  });
  it("成長の型と成長力は、表の割合で受けつぐ", () => {
    expect(growthRate("普通", "普通")).toEqual([0.15, 0.7, 0.15]);
    expect(growthRate("早熟", "普通")).toEqual([0.45, 0.5, 0.05]);
    expect(growthRate("普通", "晩成")).toEqual([0.05, 0.5, 0.45]);
    expect(growthRate("早熟", "早め")).toEqual([0.75, 0.25, 0]);
    expect(growthRate("晩成", "晩成")).toEqual([0, 0.25, 0.75]);
    expect(growthRate("早熟", "晩成")).toEqual([0.25, 0.5, 0.25]);
    for (const [a, b, rate] of [[true, true, 0.6], [true, false, 0.35], [false, false, 0.15]] as const) {
      const w = world(1990, [mine("S", { long: a }), mine("D", { sex: "female", long: b })]);
      expect(Math.abs(Array.from({ length: 2000 }, (_, i) => makeFoal(w, "S", "D", { id: `g${i}`, born: 1991 }).long).filter(Boolean).length / 2000 - rate)).toBeLessThan(0.04);
    }
  });
  it("父も母も能力が分からなくても仔が作れ、同じ種なら同じ仔になる", () => {
    const w = world(1980), s = stallions(w).find(x => x.kind === "海外")!, d = mares(w).find(x => x.id.startsWith("d:"))!, foal = () => makeFoal(w, s.id, d.id, { id: "f", born: 1981, ownerId: "a" });
    expect(foal()).toEqual(foal());
    expect(foal()).toMatchObject({ sireId: s.id, damId: d.id, name: "", kind: "player", birthYear: 1981 });
    for (const x of [...Object.values(foal().peak), ...Object.values(foal().aptitude), foal().health]) expect(Number.isFinite(x)).toBe(true);
  });
  it("名馬の子出しは5頭に1頭が1段ずれ、愛馬は6割がふつう", () => {
    const w = world(1990), all = MEIBA.filter(m => m.sex === "male" && toHorse(m).kodashi >= 2 && toHorse(m).kodashi <= 4 && !stallions(world(m.breed?.[0] ?? 1900)).some(s => s.id === m.id && s.kind !== "名馬"));
    const moved = all.filter(m => kodashiOf(w, m.id) !== toHorse(m).kodashi).length / all.length, usual = Array.from({ length: 3000 }, (_, i) => kodashiOf(w, `p${i}`)).filter(k => k === 3).length / 3000;
    expect(Math.abs(moved - 0.2)).toBeLessThan(0.05);
    expect(Math.abs(usual - 0.6)).toBeLessThan(0.04);
  });
});

describe("愛馬の繁殖期間", () => {
  const spans = (more: Partial<Horse>, year: number) => {
    const n = 1500, horses = Array.from({ length: n }, (_, i) => mine(`h${i}`, { birthYear: 1980, breed: { from: year, to: null }, ...more })), w = world(year, horses);
    for (let k = 0; k < 25; k++) { w.year++; endBreeding(w); }
    return Object.values(w.horses).map(h => h.breed!.to! - year + 1).sort((a, b) => a - b);
  };
  it("最低5年。ふつうの体質で真ん中が牡12年・牝14年、牡25歳と牝20歳で終わる", () => {
    const m = spans({ health: 70 }, 1986), f = spans({ health: 70, sex: "female", road: "mare" }, 1985), at = (a: number[], p: number) => a[Math.floor(a.length * p)]!;
    expect(m[0]).toBeGreaterThanOrEqual(5); expect(f[0]).toBeGreaterThanOrEqual(5);
    expect(Math.abs(at(m, 0.5) - 12)).toBeLessThanOrEqual(1); expect(Math.abs(at(f, 0.5) - 14)).toBeLessThanOrEqual(1);
    expect(m[m.length - 1]).toBe(20); expect(f[f.length - 1]).toBe(16);
  });
  it("体質が弱いほど、年を重ねるほど終わりやすい", () => {
    expect(endRate("male", 85, 4)).toBe(0);
    expect(endRate("male", 55, 6)).toBeGreaterThan(endRate("male", 85, 6));
    expect(endRate("female", 70, 12)).toBeGreaterThan(endRate("female", 70, 6));
  });
  it("終わった牝馬は、馬主の繁殖牝馬から外れる", () => {
    const w = world(2001, [mine("D", { sex: "female", road: "mare" })]);
    w.owners = [{ id: "a", name: "a", silk: { pattern: 0, base: 0, accent: 0 }, medals: 0, keep: {}, mares: ["D", "E"], market: [] } as unknown as World["owners"][number]];
    endBreeding(w);
    expect(w.owners[0]!.mares).toEqual(["E"]);
    expect(w.horses.D!.breed!.to).toBe(2000);
  });
});

it("配合の画面に、子出しや素質など隠す値が渡らない", () => {
  const w = world(2005, [mine("S"), mine("D", { sex: "female", road: "mare" })]), b = foalBook(w), s = stallions(w, b), f = mares(w, b);
  const views = [s, f, haigoView(w, "S", "D", b, s), ...s.slice(0, 20).map(x => haigoView(w, x.id, f[0]!.id, b, s))];
  expect(JSON.stringify(views)).not.toMatch(/"(kodashi|mean|sd|lean|peak|traits|wave|growth|long|health|healthYoung|temper|pref|good|parts)":/);
  expect(JSON.stringify(views)).not.toContain("子出し");
  for (const v of views.slice(2)) expect((v as { say: string }).say).toMatch(/子になりそう$/);
});
