// 配合：札（クロス・ニックス・母父・牝系）、子の素質の平均、仔を作る、画面に渡す札と一言（kimari 4・5）
import { CONFIG } from "../config";
import { growthLine, makeStats, pickGrowth, pickTemper, styleOf, total } from "../core/horse";
import { normal } from "../core/sim";
import type { GrowthType, Horse, StatKey, Stats, Temper } from "../core/types";
import { blank, bodyOf } from "./blank";
import { firstFee, foalBook, hinbaOf, kodashiOf, stallions, type FoalBook } from "./hanshoku";
import { count, g1Count, gr } from "./imyo/kata";
import { crossesOf, famousNicks, horseOf, knownBoth, koseiOf, lookupOf, MEIBA_BY_ID, STATS, type Cross, type Kosei, type Lookup } from "./kettou";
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
  if (hinbaOf(damId) || MEIBA_BY_ID.has(damId)) mean += H.famous;
  else if (dam?.kind === "player" && dam.ranchPrice === undefined) mean += damRecord(dam); // 牧場の牝馬は、走っていないので0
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

/** 配合で生まれる仔。名前は入厩のときに付ける。born=生まれる年 */
export function makeFoal(world: World, sireId: string, damId: string, foal: { id: string; born: number; ownerId?: string }): Horse {
  const r = seeded(world.seed, "foal", foal.id, foal.born, sireId, damId), e = evaluate(world, sireId, damId), sire = horseOf(world, sireId), dam = horseOf(world, damId), known = [sire, dam].filter((h): h is Horse => !!h);
  const main = e.parts[0], kosei = main?.kosei, level = e.mean + e.sd * normal(r), sex = r() < 0.5 ? "female" : "male";
  // 適性：分かる親の真ん中。得意なほうの馬場を1にそろえる
  let turf = known.length ? mid(known.map(h => h.aptitude.turf)) : 1, dirt = known.length ? mid(known.map(h => h.aptitude.dirt)) : H.offSurface[0]! + r() * (H.offSurface[1]! - H.offSurface[0]!);
  if (kosei?.surface === "dirt") dirt += H.dirtCross; else if (kosei?.surface === "turf") turf += H.dirtCross;
  const best = Math.max(turf, dirt), shift = normal(r) * H.distanceSd + (kosei?.dist ?? 0) * H.distanceCross;
  const far = (k: "minDistance" | "maxDistance", i: number) => Math.max(1000 + i * 200, Math.round(((known.length ? mid(known.map(h => h.aptitude[k])) : H.neutral[i]!) + shift) / 100) * 100);
  const aptitude = { turf: turf / best, dirt: dirt / best, minDistance: far("minDistance", 0), maxDistance: far("maxDistance", 1) };
  // 能力：親の得意・不得意の形とクロスの力を足し、5つの平均を level に合わせる
  const peak = makeStats(level, aptitude.minDistance, aptitude.maxDistance, r);
  for (const k of STATS) peak[k] += (known.length ? mid(known.map(h => h.peak[k] - total(h.peak))) * H.shape : 0) + (e.lean[k] ?? 0);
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
export interface HaigoView { sireId: string; damId: string; sire: string; dam: string; mark: "◎" | "○" | "△"; fuda: string[]; cross?: CrossView; others: string[]; notes: string[]; say: string; fee?: number }

function crossView(world: World, p: Part): CrossView {
  const k = p.kosei, arrow = p.size === "miracle" ? "↑↑" : "↑", names = k ? [...k.up.map(x => JA[x]), ...(k.all ? ["全体"] : []), ...(k.long ? ["成長力"] : [])] : [];
  // まだ走っていない名馬の名前は出さない
  const stars = k?.stars?.filter(n => [...MEIBA_BY_ID.values()].some(m => m.name === n && (calendarOf(world.year).lap > 1 || m.born + H.oldFoal <= world.year)));
  const notes = [...(p.size === "miracle" || k?.rough ? ["気性が荒くなりやすい"] : k?.gentle ? ["素直になりやすい"] : []), ...(p.size === "dense" ? ["まれに大物", "体質が弱く、伸びにくい"] : [])];
  return { name: p.cross.name, at: `${p.cross.sire} × ${p.cross.dam}`, kind: p.cross.kind, up: names.map(n => `${n} ${arrow}`), notes, ...(k?.said && { said: k.said }), ...(stars?.length && { stars }) };
}
/** 「芝の中くらいの距離で、瞬発力のある子になりそう」 */
function sayOf(world: World, sireId: string, damId: string, e: Haigo): string {
  const known = [horseOf(world, sireId), horseOf(world, damId)].filter((h): h is Horse => !!h);
  const score = (k: StatKey) => (known.length ? mid(known.map(h => h.peak[k] - total(h.peak))) * H.shape : 0) + (e.lean[k] ?? 0);
  const top = [...STATS].sort((a, b) => score(b) - score(a))[0]!, power = score(top) > 0.5 ? `${JA[top]}のある` : "くせのない";
  if (!known.length) return `${power}子になりそう`;
  const t = mid(known.map(h => h.aptitude.turf)), d = mid(known.map(h => h.aptitude.dirt)), m = mid(known.map(h => (h.aptitude.minDistance + h.aptitude.maxDistance) / 2)) + (e.parts[0]?.kosei?.dist ?? 0) * H.distanceCross;
  return `${Math.abs(t - d) < 0.05 ? "芝とダート" : t > d ? "芝" : "ダート"}の${m < 1600 ? "短い" : m < 2200 ? "中くらいの" : "長い"}距離で、${power}子になりそう`;
}
/** 配合の画面の1行と、札を押したときの中身 */
export function haigoView(world: World, sireId: string, damId: string, book = foalBook(world), studs = stallions(world, book)): HaigoView {
  const e = evaluate(world, sireId, damId, book), look = lookupOf(world), main = e.parts[0], fee = studs.find(s => s.id === sireId)?.fee;
  const fuda = [main && (main.size === "thin" ? "インブリード" : main.cross.kind), e.nicks && "ニックス", e.bms && "母父", e.line && "牝系", e.out && "アウトブリード"].filter((x): x is string => !!x);
  const notes = [...(e.nicks ? ["父と母の父の相性がよく、全体が少し伸びる"] : []), ...(e.bms ? [`母の父${e.bms.name}の${e.bms.up.map(k => JA[k]).join("と")}も伝わる`] : []), ...(e.line ? ["名馬の多い牝系で、大物が出やすい"] : []), ...(e.out ? ["丈夫で素直な子になりやすい"] : [])];
  return {
    sireId, damId, sire: look(sireId)?.name ?? "", dam: look(damId)?.name ?? "", mark: e.good >= H.good ? "◎" : e.good ? "○" : "△", fuda,
    ...(main && { cross: crossView(world, main) }), others: e.crosses.slice(1).map(c => `${c.name}のクロス ${c.sire} × ${c.dam}`), notes, say: sayOf(world, sireId, damId, e), ...(fee !== undefined && { fee }),
  };
}
