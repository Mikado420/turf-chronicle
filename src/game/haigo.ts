// 配合：札（クロス・ニックス・母父・牝系）、子の素質の平均、仔を作る、画面に渡す札と一言（kimari 4・5）
import { CONFIG } from "../config";
import { growthLine, makeStats, pickGrowth, pickTemper, styleOf, total } from "../core/horse";
import { normal } from "../core/sim";
import type { GrowthType, Horse, StatKey, Stats, Temper } from "../core/types";
import { blank, bodyOf } from "./blank";
import { firstFee, foalBook, hinbaDan, hinbaOf, kodashiOf, stallions, type FoalBook } from "./hanshoku";
import { count, g1Count, gr } from "./imyo/kata";
import { crossesOf, famousNicks, horseOf, knownBoth, katachiOf, koseiOf, lookupOf, MEIBA_BY_ID, STATS, yomi, type Cross, type Katachi, type Kosei, type Lookup } from "./kettou";
import { calendarOf } from "./koyomi";
import { pickIndex, seeded } from "./seed";
import { inherit } from "./tokusei";
import type { World } from "./types";

const H = CONFIG.haigo;
type R = () => number;
type Size = "thin" | "miracle" | "dense";
const SIZE = { 薄い: "thin", 奇跡の血量: "miracle", 濃い: "dense" } as const;

// ---- 札
interface Part { cross: Cross; size: Size; kosei?: Kosei }
/** 配合の中身。計算だけに使い、画面には haigoView の形で渡す */
export interface Haigo { crosses: Cross[]; parts: Part[]; out: boolean; nicks: boolean; bms?: { name: string; up: StatKey[] }; line: boolean; good: number; mean: number; sd: number; lean: Partial<Stats> }

/** 相性：よく知られた組か、この父と母父からもうGⅠ馬が出ている組 */
function nicksOf(sireId: string, bmsId: string, look: Lookup, book: FoalBook): boolean {
  return famousNicks(sireId, bmsId, look) || book.all.some(n => n.g1 > 0 && n.sireId === sireId && !!n.damId && look(n.damId)?.sireId === bmsId);
}
/** 牝系：母・祖母・曽祖母と、その子に、GⅠ馬が何頭いるか（これまでに勝った分だけ） */
function lineOf(damId: string, look: Lookup, book: FoalBook): number {
  const won = new Set<string>();
  for (let id: string | undefined = damId, k = 0; id && k < 3; id = look(id)?.damId, k++) {
    if (book.self(id)?.g1) won.add(id);
    for (const n of book.of(id)) if (n.g1 > 0) won.add(n.id);
  }
  return won.size;
}
/** 愛馬の母の成績の点。名馬と名牝は基礎の点だけ */
function damRecord(h: Horse): number {
  if (h.ichi) { const { w, g, g1, kids } = h.ichi, D = H.dam; return g1 ? D.g1 : g || kids?.[1] ? D.graded : w >= D.manyWins ? D.many : w ? D.few : D.none; } // 牧場で買った牝馬
  const D = H.dam, wins = h.records.filter(r => r.place === 1);
  return g1Count(wins) ? D.g1 : wins.some(gr) ? D.graded : wins.length >= D.manyWins ? D.many : wins.length ? D.few : D.none;
}

export function evaluate(world: World, sireId: string, damId: string, book = foalBook(world)): Haigo {
  const look = lookupOf(world), crosses = crossesOf(sireId, damId, look), P = H.point, lean: Partial<Stats> = {};
  const push = (up: StatKey[], size: number) => { for (const k of up) lean[k] = (lean[k] ?? 0) + size; };
  // 主役は血量がいちばん多い馬。2頭目は「薄い」として足し、3頭目からは名前だけ
  const parts: Part[] = crosses.slice(0, 2).map((cross, i) => { const kosei = koseiOf(world, cross.id); return { cross, size: i ? "thin" : SIZE[cross.kind], ...(kosei && { kosei }) }; });
  for (const p of parts) push(p.kosei?.up ?? [], H.lean[p.size]);
  const bmsId = look(damId)?.sireId, father = koseiOf(world, sireId), grand = bmsId ? koseiOf(world, bmsId) : undefined;
  const fill = father && grand ? grand.up.filter(k => !father.up.includes(k)) : []; // 父に足りない所を補う力
  push(fill, H.lean.bms);
  const nicks = !!bmsId && nicksOf(sireId, bmsId, look, book), line = lineOf(damId, look, book) >= H.lineG1;
  const main = parts[0]?.size, dam = world.horses[damId];
  let mean = H.sire.find(([fee]) => firstFee(world, sireId) >= fee)![1] + H.kodashi[kodashiOf(world, sireId)]! + H.kodashi[kodashiOf(world, damId)]! * H.damKodashi;
  if (hinbaOf(damId) || MEIBA_BY_ID.has(damId)) mean += CONFIG.satei.ko[hinbaDan(damId, book)]!;
  else if (dam?.kind === "player" && (dam.ichi || dam.ranchPrice === undefined)) mean += damRecord(dam); // 前の決まりで買った牧場の牝馬は0
  for (const p of parts) mean += P[p.size];
  if (nicks) mean += P.nicks;
  if (fill.length) mean += P.bms;
  if (line) mean += P.line;
  return {
    crosses, parts, out: !crosses.length && knownBoth(sireId, damId, look), nicks, ...(fill.length && bmsId && { bms: { name: look(bmsId)!.name, up: fill } }), line,
    good: count([main === "thin" || main === "miracle", nicks, fill.length > 0, line], x => x), mean, sd: main === "dense" ? H.denseSd : H.sd, lean,
  };
}

// ---- 仔を作る
const mid = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
/** 親2頭の成長の型から、子の型の割合（早熟・普通・晩成）。分からない親は普通とみる */
export function growthRate(a?: GrowthType, b?: GrowthType): number[] {
  const G = H.growth, x = a ? growthLine(a) : "normal", y = b ? growthLine(b) : "normal", late = [x, y].includes("late"), flip = (p: number[]) => (late ? [...p].reverse() : p);
  if (x === y) return x === "normal" ? G.same : flip(G.both);
  return x === "normal" || y === "normal" ? flip(G.one) : G.mixed;
}
function growthOf(p: number[], r: R): GrowthType {
  const line = (["early", "normal", "late"] as const)[pickIndex(p, r)]!, T = CONFIG.growth.types, list = (Object.keys(T) as GrowthType[]).filter(g => growthLine(g) === line);
  return list[pickIndex(list.map(g => T[g]!.share), r)]!;
}
function temperOf(parents: (Horse | undefined)[], rough: boolean, gentle: boolean, r: R): Temper {
  const T = H.temper, u = r(), i = Math.floor(u / T.parent), base = pickTemper(r), v = r(), w = r();
  if (rough && v < T.rough) return (["前向き", "激しい", "気分屋"] as const)[Math.floor(w * 3)]!;
  if (!rough && gentle && v < T.gentle) return "素直";
  return (i < 2 && parents[i]?.temper) || base;
}

/** 分かっている親の、適性と得意・不得意 */
const shapesOf = (world: World, sireId: string, damId: string): Katachi[] => [katachiOf(world, sireId), katachiOf(world, damId)].filter((x): x is Katachi => !!x);
/** 子の適性の見込み（ばらつきを足す前）。得意なほうの馬場を1にそろえる。off=親が分からないときのダート */
function aptOf(shapes: Katachi[], kosei: Kosei | undefined, off: number): Omit<Katachi, "form"> {
  const at = (k: "turf" | "dirt" | "min" | "max", none: number) => (shapes.length ? mid(shapes.map(s => s[k])) : none);
  const turf = at("turf", 1) + (kosei?.surface === "turf" ? H.dirtCross : 0), dirt = at("dirt", off) + (kosei?.surface === "dirt" ? H.dirtCross : 0), best = Math.max(turf, dirt), far = (kosei?.dist ?? 0) * H.distanceCross;
  return { turf: turf / best, dirt: dirt / best, min: at("min", H.neutral[0]!) + far, max: at("max", H.neutral[1]!) + far };
}
/** 子の力の寄り：親2頭の形の真ん中と、配合で伸びる力 */
const formOf = (shapes: Katachi[], e: Haigo, k: StatKey): number => (shapes.length ? mid(shapes.map(s => s.form[k])) * H.shape : 0) + (e.lean[k] ?? 0);

/** 配合で生まれる仔。名前は入厩のときに付ける。born=生まれる年 */
export function makeFoal(world: World, sireId: string, damId: string, foal: { id: string; born: number; ownerId?: string }, opt: { book?: FoalBook; level?: { mean: number; sd: number } } = {}): Horse {
  const r = seeded(world.seed, "foal", foal.id, foal.born, sireId, damId), e = evaluate(world, sireId, damId, opt.book), sire = horseOf(world, sireId), dam = horseOf(world, damId), known = [sire, dam].filter((h): h is Horse => !!h), shapes = shapesOf(world, sireId, damId);
  const main = e.parts[0], kosei = main?.kosei, level = (opt.level?.mean ?? e.mean) + (opt.level?.sd ?? e.sd) * normal(r), sex = r() < 0.5 ? "female" : "male";
  // 適性：分かる親の真ん中。得意なほうの馬場を1にそろえる
  const g = aptOf(shapes, kosei, H.offSurface[0]! + r() * (H.offSurface[1]! - H.offSurface[0]!)), shift = normal(r) * H.distanceSd;
  const far = (v: number, i: number) => Math.max(1000 + i * 200, Math.round((v + shift) / 100) * 100);
  const aptitude = { turf: g.turf, dirt: g.dirt, minDistance: far(g.min, 0), maxDistance: far(g.max, 1) };
  // 能力：親の得意・不得意の形とクロスの力を足し、5つの平均を level に合わせる
  const peak = makeStats(level, aptitude.minDistance, aptitude.maxDistance, r);
  for (const k of STATS) peak[k] += formOf(shapes, e, k);
  const over = total(peak) - level;
  for (const k of STATS) peak[k] -= over;
  const C = CONFIG.health, base = known.length ? C.mean * (1 - H.health.keep) + mid(known.map(h => h.health)) * H.health.keep : C.mean;
  const health = Math.round(Math.min(100, base + normal(r) * C.sd + (e.out ? H.health.out : 0) + (main?.size === "dense" ? H.health.dense : 0)));
  const longs = count(known, h => h.long), long = r() < H.long[longs]! + (kosei?.long && main ? H.longCross[main.size] : 0);
  const pref = Math.min(3, Math.max(0, known.length ? mid(known.map(h => Math.min(3, h.pref))) + normal(r) * 0.6 : pickIndex(CONFIG.rivals.pref, r) + (r() * 2 - 1) * CONFIG.rivals.prefJitter));
  return {
    ...blank(), id: foal.id, name: "", kind: "player", sex, birthYear: foal.born, ...(foal.ownerId && { ownerId: foal.ownerId }), sireId, damId, peak,
    growth: known.length ? growthOf(growthRate(sire?.growth, dam?.growth), r) : pickGrowth(r).growth, long,
    temper: temperOf([sire, dam], main?.size === "miracle" || !!kosei?.rough, e.out || !!kosei?.gentle, r),
    traits: inherit(sire?.traits ?? [], dam?.traits ?? [], main?.size === "miracle", r), health, healthYoung: health, aptitude, style: styleOf({ pref }), pref, body: bodyOf(sex, r), wave: normal(r),
  };
}

// ---- 画面に渡す形。子出しや素質の数字は入れない
const JA: Record<StatKey, string> = { speed: "スピード", stamina: "スタミナ", burst: "瞬発力", guts: "根性", power: "パワー" };
export interface CrossView { name: string; at: string; kind: Cross["kind"]; up: string[]; notes: string[]; said?: string; stars?: string[] }
/** 相性の印：決め手の数。近すぎる配合は、決め手があっても△ */
export type Aisho = "★" | "◎" | "○" | "▲" | "△";
export const AISHO: readonly Aisho[] = ["★", "◎", "○", "▲", "△"];
/** 決め手の1つ。who=見た馬、what=効果、up=伸びる力 */
export interface Kimete { name: "インブリード" | "ニックス" | "母父" | "牝系"; on: boolean; who: string; what: string; up: string[] }
/** 生まれる子の見込み。turf・dirt は ◎○△、距離はm */
export interface Mikomi { turf: string; dirt: string; min: number; max: number; up: string[] }
export interface HaigoView { sireId: string; damId: string; sire: string; dam: string; mark: Aisho; fuda: string[]; cross?: CrossView; others: string[]; notes: string[]; say: string; fee?: number;
  /** 子の見込み、4つの決め手、体の危険、重なる先祖の名前、この父の子の重賞馬の数 */ ko: Mikomi; kimete: Kimete[]; danger: string; kasanari: string[]; stakes: number }

function crossView(world: World, p: Part): CrossView {
  const k = p.kosei, arrow = p.size === "miracle" ? "↑↑" : "↑", names = k ? [...k.up.map(x => JA[x]), ...(k.all ? ["全体"] : []), ...(k.long ? ["成長力"] : [])] : [];
  // まだ走っていない名馬の名前は出さない
  const stars = k?.stars?.filter(n => [...MEIBA_BY_ID.values()].some(m => m.name === n && (calendarOf(world.year).lap > 1 || m.born + H.oldFoal <= world.year)));
  const notes = [...(p.size === "miracle" || k?.rough ? ["気性が荒くなりやすい"] : k?.gentle ? ["素直になりやすい"] : []), ...(p.size === "dense" ? ["まれに大物", "体質が弱く、伸びにくい"] : [])];
  return { name: yomi(p.cross.name), at: `${p.cross.sire} × ${p.cross.dam}`, kind: p.cross.kind, up: names.map(n => `${n} ${arrow}`), notes, ...(k?.said && { said: k.said }), ...(stars?.length && { stars }) };
}
/** 馬場の印 */
export const babaMark = (v: number): string => (v >= 0.96 ? "◎" : v >= 0.86 ? "○" : "△");
/** 画面に出す、その馬の得意な力（2つまで） */
export const tokuiOf = (up: StatKey[] = []): string[] => up.slice(0, 2).map(k => JA[k]);
/** 子の見込みと、「芝の中くらいの距離で、瞬発力のある子になりそう」 */
function koOf(world: World, sireId: string, damId: string, e: Haigo): { ko: Mikomi; say: string } {
  const shapes = shapesOf(world, sireId, damId), g = aptOf(shapes, e.parts[0]?.kosei, mid(H.offSurface)), round = (v: number) => Math.round(v / 100) * 100;
  const top = STATS.filter(k => formOf(shapes, e, k) > 0.5).sort((a, b) => formOf(shapes, e, b) - formOf(shapes, e, a)).slice(0, 2), power = top[0] ? `${JA[top[0]]}のある` : "くせのない", m = (g.min + g.max) / 2;
  const ko = { turf: babaMark(g.turf), dirt: babaMark(g.dirt), min: Math.max(1000, round(g.min)), max: Math.max(1200, round(g.max)), up: tokuiOf(top) };
  return { ko, say: !shapes.length ? `${power}子になりそう` : `${Math.abs(g.turf - g.dirt) < 0.05 ? "芝とダート" : g.turf > g.dirt ? "芝" : "ダート"}の${m < 1600 ? "短い" : m < 2200 ? "中くらいの" : "長い"}距離で、${power}子になりそう` };
}
/** 血統だけから見た、子の見込み（若駒の画面） */
export const mikomiOf = (world: World, sireId: string, damId: string, book?: FoalBook): Mikomi => koOf(world, sireId, damId, evaluate(world, sireId, damId, book)).ko;
/** 配合の画面の1行と、札を押したときの中身 */
export function haigoView(world: World, sireId: string, damId: string, book = foalBook(world), studs = stallions(world, book)): HaigoView {
  const e = evaluate(world, sireId, damId, book), look = lookupOf(world), main = e.parts[0], fee = studs.find(s => s.id === sireId)?.fee, from = studs.find(s => s.id === sireId)?.from;
  const fuda = [main && (main.size === "thin" ? "インブリード" : main.cross.kind), e.nicks && "ニックス", e.bms && "母父", e.line && "牝系", e.out && "アウトブリード"].filter((x): x is string => !!x);
  const notes = [...(e.nicks ? ["父と母の父の相性がよく、全体が少し伸びる"] : []), ...(e.bms ? [`母の父${e.bms.name}の${e.bms.up.map(k => JA[k]).join("と")}も伝わる`] : []), ...(e.line ? ["名馬の多い牝系で、大物が出やすい"] : []), ...(e.out ? ["丈夫で素直な子になりやすい"] : [])];
  const nameOf = (id?: string) => yomi((id && look(id)?.name) || ""), bms = nameOf(look(damId)?.sireId), dense = main?.size === "dense", cross = main && `${yomi(main.cross.name)}　${main.cross.sire}×${main.cross.dam}`, ups = (main?.kosei?.up ?? []).map(k => JA[k]);
  const kimete: Kimete[] = [
    { name: "インブリード", on: !!main && !dense, who: cross ?? "重なる先祖はいない", what: !main ? (e.out ? "丈夫で素直な子になりやすい" : "") : dense ? "近すぎて、体が弱くなりやすい" : ups.length ? (main.size === "miracle" ? "がよく伸びる" : "が少し伸びる") : "全体が少し伸びる", up: main && !dense ? ups : [] },
    { name: "ニックス", on: e.nicks, who: bms ? `父 × 母の父 ${bms}` : "母の父が分からない", what: e.nicks ? "相性が良く、全体が伸びる" : bms ? "相性の良い組ではない" : "", up: [] },
    { name: "母父", on: !!e.bms, who: bms ? `母の父 ${bms}` : "母の父が分からない", what: e.bms ? "も伝わる" : bms ? "父に足りない力は補えない" : "", up: (e.bms?.up ?? []).map(k => JA[k]) },
    { name: "牝系", on: e.line, who: "母・祖母と、その子", what: e.line ? "名馬が多く、大物が出やすい" : "GⅠ馬がまだ少ない", up: [] },
  ];
  return {
    sireId, damId, sire: nameOf(sireId), dam: nameOf(damId), mark: dense ? "△" : AISHO[3 - Math.min(3, e.good)]!, fuda,
    ...(main && { cross: crossView(world, main) }), others: e.crosses.slice(1).map(c => `${yomi(c.name)}のクロス ${c.sire} × ${c.dam}`), notes, ...koOf(world, sireId, damId, e), ...(fee !== undefined && { fee }),
    kimete, danger: dense ? "体が弱い" : main && (main.size === "miracle" || main.kosei?.rough) ? "気性が荒い" : "", kasanari: e.crosses.map(c => yomi(c.name)), stakes: count(book.of(sireId, from), n => n.g > 0),
  };
}
