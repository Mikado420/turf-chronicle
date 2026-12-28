// 血統を読む：親の引き方、クロスと血量、クロスになる馬の個性、相性の良い組（kimari 4）
import { CONFIG } from "../config";
import { total } from "../core/horse";
import type { Horse, Kin, StatKey } from "../core/types";
import { kinOf, MEIBA, toHorse, type Meiba } from "./data";
import type { World } from "./types";

const H = CONFIG.haigo;
export type Lookup = (id: string) => Kin | undefined;
export const STATS: StatKey[] = ["speed", "stamina", "burst", "guts", "power"];

/** ゲームの馬を先に見て、いなければ史実の血統を引く。データにない父は名前だけの馬にする */
export const lookupOf = (world: World): Lookup => id => world.horses[id] ?? kinOf(id) ?? (id.startsWith("s:") ? { id, name: id.slice(2) } : undefined);

export const MEIBA_BY_ID = new Map<string, Meiba>(MEIBA.map(m => [m.id, m]));
/** 能力の分かる馬（愛馬と名馬）。海外の種牡馬や、名馬でない母は undefined */
export function horseOf(world: World, id: string): Horse | undefined {
  const m = MEIBA_BY_ID.get(id);
  return world.horses[id] ?? (m && toHorse(m));
}

// ---- クロス
export type Kosa = "薄い" | "奇跡の血量" | "濃い";
export interface Cross { id: string; name: string; sire: number; dam: number; blood: number; kind: Kosa }
export const kosaOf = (blood: number): Kosa => (blood < H.blood.miracle ? "薄い" : blood < H.blood.dense ? "奇跡の血量" : "濃い");

type Path = { gen: number; child?: string };
/** 1頭の先祖を、5代前まで全部の道でたどる */
function paths(id: string | undefined, lookup: Lookup, gen = 1, child?: string, out = new Map<string, Path[]>()): Map<string, Path[]> {
  const k = id && gen <= H.depth ? lookup(id) : undefined;
  if (!k) return out;
  out.set(k.id, [...(out.get(k.id) ?? []), { gen, ...(child && { child }) }]);
  paths(k.sireId, lookup, gen + 1, k.id, out);
  return paths(k.damId, lookup, gen + 1, k.id, out);
}
/** 父の側と母の側の両方にいる馬。血量の多い順。クロスした馬の先祖は、それだけでは数えない */
export function crossesOf(sireId: string, damId: string, lookup: Lookup): Cross[] {
  const a = paths(sireId, lookup), b = paths(damId, lookup), both = (id?: string) => !!id && a.has(id) && b.has(id), out: Cross[] = [];
  for (const [id, up] of a) {
    const down = b.get(id), name = lookup(id)?.name;
    if (!down || !name) continue;
    const x = up.filter(p => !both(p.child)), y = down.filter(p => !both(p.child));
    if (!x.length && !y.length) continue;
    const blood = [...up, ...down].reduce((s, p) => s + 0.5 ** p.gen, 0) * 100, near = (p: Path[]) => Math.min(...p.map(q => q.gen));
    out.push({ id, name, sire: near(up), dam: near(down), blood, kind: kosaOf(blood) });
  }
  return out.sort((p, q) => q.blood - p.blood || p.sire + p.dam - q.sire - q.dam);
}
/** 5代にクロスがないと言えるか。両方の親の父が分からないときは、決めつけない */
export const knownBoth = (sireId: string, damId: string, lookup: Lookup): boolean => !!lookup(sireId)?.sireId && !!lookup(damId)?.sireId;

// ---- クロスになる馬の個性。all=全体に少し、dist=距離（−1短い 1長い）、stars=このクロスの名馬
export interface Kosei { up: StatKey[]; all?: boolean; rough?: boolean; gentle?: boolean; long?: boolean; surface?: "turf" | "dirt"; dist?: -1 | 1; said?: string; stars?: string[] }
const KOSEI: Record<string, Kosei> = {
  ナスルーラ: { up: ["speed"], rough: true },
  ネアルコ: { up: [], all: true },
  ハイペリオン: { up: ["guts"], gentle: true },
  ノーザンダンサー: { up: [], all: true },
  アルマームード: { up: ["stamina"], surface: "turf" },
  ネイティヴダンサー: { up: ["power"], surface: "dirt" },
  レイズアネイティヴ: { up: ["speed", "power"], surface: "dirt", dist: -1 },
  ボールドルーラー: { up: ["speed"], dist: -1 },
  サンデーサイレンス: { up: ["burst"], surface: "turf", rough: true },
  ヘイルトゥリーズン: { up: ["stamina", "burst"], dist: 1 },
  ヘイロー: { up: ["stamina"], surface: "turf", rough: true },
  ノーザンテースト: { up: ["burst"], long: true, said: "「産駒は3度変わる」と言われた種牡馬", stars: ["オルフェーヴル", "ドリームジャーニー"] },
  リファール: { up: ["stamina"], surface: "turf", dist: 1 },
  ミスタープロスペクター: { up: ["power"], surface: "dirt" },
  ロベルト: { up: ["stamina", "guts"], dist: 1 },
  ディープインパクト: { up: ["burst"], surface: "turf", dist: 1 },
  クロフネ: { up: ["speed", "power"], surface: "dirt" },
  ステイゴールド: { up: ["stamina"], rough: true },
  ロードカナロア: { up: ["power", "speed"], dist: -1 },
};
/** その馬の得意な力（平均より高い力を2つまで） */
const strong = (h: Horse): StatKey[] => { const m = total(h.peak); return STATS.filter(k => h.peak[k] >= m + H.strong).sort((a, b) => h.peak[b] - h.peak[a]).slice(0, 2); };
/** クロスになる馬の個性。表にない馬は、その馬の能力から決める。能力も分からなければ undefined */
export function koseiOf(world: World, id: string): Kosei | undefined {
  const name = lookupOf(world)(id)?.name, fixed = name && !world.horses[id]?.ownerId ? KOSEI[name] : undefined;
  if (fixed) return fixed;
  const h = horseOf(world, id);
  if (!h) return undefined;
  const up = strong(h), mid = (h.aptitude.minDistance + h.aptitude.maxDistance) / 2;
  return {
    up, ...(!up.length && { all: true }), ...((h.temper === "激しい" || h.temper === "気分屋") && { rough: true }), ...(h.temper === "素直" && { gentle: true }), ...(h.long && { long: true }),
    surface: h.aptitude.dirt > h.aptitude.turf ? "dirt" : "turf", ...(mid < 1500 ? { dist: -1 as const } : mid > 2200 ? { dist: 1 as const } : {}),
  };
}

// ---- ニックス。相性が良いとよく言われる組（父の系統, 母父の系統）。ほかは、ゲームで実績ができた組を足す（haigo.ts）
const NICKS: [string, string][] = [
  ["ステイゴールド", "メジロマックイーン"], ["サンデーサイレンス", "ノーザンテースト"], ["サンデーサイレンス", "トニービン"], ["キングカメハメハ", "サンデーサイレンス"],
  ["シンボリクリスエス", "サンデーサイレンス"], ["ロードカナロア", "サンデーサイレンス"], ["エピファネイア", "キングカメハメハ"], ["モーリス", "ディープインパクト"],
];
/** 父か父の父と、母父か母父の父が、相性の良い組か */
export function famousNicks(sireId: string, bmsId: string, lookup: Lookup): boolean {
  const line = (id: string) => { const k = lookup(id); return [k?.name, k?.sireId && lookup(k.sireId)?.name]; };
  const a = line(sireId), b = line(bmsId);
  return NICKS.some(([x, y]) => a.includes(x) && b.includes(y));
}
