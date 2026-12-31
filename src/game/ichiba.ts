// 売り物の作り方：値段と素質の物差し、値段に合う父と母、架空の幼駒（牧場とセリで同じ）
import { CONFIG } from "../config";
import type { Horse } from "../core/types";
import { makeFoal, mikomiOf } from "./haigo";
import type { FoalBook, Stallion } from "./hanshoku";
import { haneId, katachiOf } from "./kettou";
import { newName } from "./namae";
import type { Ko, World } from "./types";

const B = CONFIG.bokujo, C = B.curve;
type R = () => number;
const line = (x: number, from: [number, number][]): number => {
  let i = 1;
  while (i < from.length - 1 && x > from[i]![0]) i++;
  const [a, b] = [from[i - 1]!, from[i]!];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};
const LOG = C.map(([p, l]): [number, number] => [Math.log(p), l]), BACK = LOG.map(([p, l]): [number, number] => [l, p]);
/** 素質の平均。2歳は少し低く、当歳は待つ分だけ安い */
export const levelOf = (age: number, price: number): number => line(Math.log(price / (age ? 1 : B.toLate)), LOG) + (age === 2 ? B.young2 : 0);
/** 素質の平均から見た値段（1歳） */
export const worth = (level: number): number => Math.exp(line(Math.min(C.at(-1)![1], Math.max(C[0]![1], level)), BACK));
export const maru = (x: number, step = x < 10000 ? 100 : 500): number => Math.max(step, Math.round(x / step) * step);

/** 母の成績。値段が高いほど良い */
const RECS: [number, string][] = [[1.02, "GⅠ1勝"], [0.86, "重賞2勝"], [0.72, "重賞1勝"], [0.58, "5勝"], [0.45, "3勝"], [0.32, "2勝"], [0.2, "1勝"], [0.1, "未勝利"], [-9, "未出走"]];
const recOf = (price: number, r: R): string => { const v = Math.log(price / C[0]![0]) / Math.log(C.at(-1)![0] / C[0]![0]) + (r() + r() - 1) * 0.25; return RECS.find(x => v >= x[0])![1]; };

export interface Konomi { dirt?: true; kaigai?: true }
/** 値段に合う父。その年に生まれる子がいる種牡馬だけ */
export function chichi(world: World, studs: Stallion[], price: number, born: number, r: R, like: Konomi = {}): Stallion | undefined {
  const [lo, hi] = price < 1500 ? [0, 1000] : price < 5000 ? [0, 2000] : price < 12000 ? [500, 4000] : price < 25000 ? [1500, 1e9] : [3000, 1e9];
  const all = studs.filter(s => !s.ownerId && s.kind !== "愛馬" && s.from < born && (!like.kaigai || s.kind === "海外")), fit = all.filter(s => s.fee >= lo && s.fee <= hi);
  let pool = fit.length > 2 ? fit : all;
  if (like.dirt) { const d = (s: Stallion) => { const k = katachiOf(world, s.id); return k ? k.dirt / k.turf : 0; }; pool = [...pool].sort((a, b) => d(b) - d(a)).slice(0, Math.max(4, Math.ceil(pool.length / 4))); }
  return pool[Math.floor(r() * pool.length)];
}

export interface Uri { horse: Horse; sire: string; bms: string; rec: string; ko: Ko }
/** 架空の幼駒を1頭。血統から作り、素質だけを値段に合わせる */
export function urimono(world: World, x: { id: string; age: number; price: number; used: Set<string>; like?: Konomi; sd?: number; low?: number; health?: number }, book: FoalBook, studs: Stallion[], r: R): Uri {
  const born = world.year - x.age, sire = chichi(world, studs, x.price, born, r, x.like)!, bms = chichi(world, studs.filter(s => s.id !== sire.id), x.price, born - 5, r)!;
  const dam = haneId(newName(true, x.used, r), bms.id);
  const horse = makeFoal(world, sire.id, dam, { id: x.id, born }, { book, level: { mean: levelOf(x.age, x.price) + (x.low ?? 0), sd: x.sd ?? B.sd } });
  if (x.like?.dirt) { // ダートと短い距離に向くように育てる牧場
    const a = horse.aptitude;
    if (a.dirt < a.turf) [a.turf, a.dirt] = [a.dirt, a.turf];
    a.maxDistance = Math.min(2000, a.maxDistance); a.minDistance = Math.min(1400, a.minDistance);
  }
  if (x.health) { horse.health = Math.min(100, horse.health + x.health); horse.healthYoung = Math.min(100, horse.healthYoung + x.health); }
  const { min, max, up } = mikomiOf(world, sire.id, dam, book), ko = x.like?.dirt ? { min: Math.min(1400, min), max: Math.min(2000, max), up } : { min, max, up };
  return { horse, sire: sire.name, bms: bms.name, rec: recOf(x.price, r), ko };
}
