// 生産の画面に渡す形：相性の印、子の見込み、血統表、子の成績
import { expect, test } from "vitest";
import { ask } from "../server/ask";
import { AISHO, haigoView, makeFoal } from "../src/game/haigo";
import { foalBook, stallions } from "../src/game/hanshoku";
import { kettoView, koView } from "../src/game/kettohyo";
import { katachiOf } from "../src/game/kettou";
import { apply } from "../src/game/game";
import { kyusha } from "../src/ui/miru";
import { bokujoWorld } from "../src/ui/scenes-bokujo";

const w = bokujoWorld("haigo", { pattern: 1, base: 1, accent: 0 }), me = w.owners[0]!, book = foalBook(w), studs = stallions(w, book), dam = me.mares[1]!;
const all = studs.map(s => haigoView(w, s.id, dam, book, studs)), of = (name: string) => all.find(v => v.sire === name)!;

test("印は決め手の数で決まり、近すぎる配合は△", () => {
  for (const v of all) {
    const n = v.kimete.filter(k => k.on).length;
    expect(v.mark).toBe(v.danger === "体が弱い" ? "△" : AISHO[3 - Math.min(3, n)]);
  }
  expect(of("パーソロン")).toMatchObject({ mark: "△", danger: "体が弱い" }); // 母の父と同じ馬
  expect(new Set(all.map(v => v.mark)).size).toBeGreaterThan(2);
});

test("海外の種牡馬の特徴が、子の見込みと、生まれる仔の両方に入る", () => {
  expect(katachiOf(w, "s:シーホーク")!.max).toBeGreaterThan(katachiOf(w, "s:イエローゴッド")!.max);
  expect(of("シーホーク").ko.max).toBeGreaterThan(of("イエローゴッド").ko.max);
  const mean = (sire: string) => Array.from({ length: 60 }, (_, i) => makeFoal(w, sire, dam, { id: `t${i}`, born: 1978 }).aptitude.maxDistance).reduce((a, b) => a + b, 0) / 60;
  expect(mean("s:シーホーク") - mean("s:イエローゴッド")).toBeGreaterThan(300);
});

test("血統表は4代先まで。よく出る英語の名前はカタカナ", () => {
  const t = kettoView(w, "s:テスコボーイ")!;
  expect([t.s?.name, t.s?.s?.name, t.d?.name]).toEqual(["プリンスリーギフト", "ナスルーラ", "サンコート"]);
  expect(t.s?.s?.fuda).toEqual(["スピード", "気性"]);
  expect(kettoView(w, "いない馬")).toBeUndefined();
});

test("子の一覧に、まだ走っていない名馬の名前は出ない。自分の若駒は出る", () => {
  for (const s of studs) for (const k of koView(w, s.id).rows) expect(k.starts > 0 || ["牧場", "GⅠ", "重賞"].includes(k.best), `${s.name} ${JSON.stringify(k)}`).toBe(true); // (k.starts > 0 || k.best === "牧場" || k.best === "GⅠ" || k.best === "重賞").toBe(true);
  expect(koView(w, dam).rows.filter(k => k.best === "牧場")).toHaveLength(2);
});

test("ほかの馬主の若駒の血統は、聞いても断る", () => {
  const two = { ...w, owners: [...w.owners, { ...me, id: "o9", colts: [], mares: [] }] }, colt = me.colts!.at(-1)!.horse.id, who = (no: number) => ({ world: two, no, tapes: undefined as never });
  expect(ask(who(0), "ketto", [colt])).toMatchObject({ s: { name: "リマンド" } });
  expect(() => ask(who(1), "ketto", [colt])).toThrow();
});

test("厩舎がいっぱいなら入厩できない。1頭引退させると、空いて入厩できる", () => {
  const f = bokujoWorld("waka", { pattern: 1, base: 1, accent: 0 }, true), o = f.owners[0]!, young = o.colts!.find(c => f.year - c.horse.birthYear === 2)!, before = o.mares.length;
  expect(kyusha(f)).toEqual({ now: 3, max: 3, full: true, ato: 13863 });
  expect(() => apply(f, { type: "name", id: young.horse.id, name: "テストウマ" })).toThrow("空き");
  const mare = Object.values(f.horses).find(h => h.ownerId === o.id && !h.retired && h.sex === "female" && !f.races.some(r => r.entries.some(e => e.horseId === h.id)))!;
  let g = apply(f, { type: "retire", horseId: mare.id, road: "mare" });
  expect([kyusha(g).now, g.owners[0]!.mares.length]).toEqual([2, before + 1]);
  g = apply(g, { type: "name", id: young.horse.id, name: "テストウマ" });
  expect([kyusha(g).now, g.horses[young.horse.id]?.ownerId]).toEqual([3, o.id]);
});
