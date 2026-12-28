import { CONFIG } from "../config";
import { ageOf } from "../core/calendar";
import { makeStats, makeTraits, pickGrowth, pickTemper, styleOf, total } from "../core/horse";
import { normal } from "../core/sim";
import type { Horse, Sex, Surface } from "../core/types";
import names from "../data/names.json";
import type { World } from "./types";
import { MEIBA } from "./data";
import { blank, bodyOf } from "./blank";
import { endBreeding, keepNote } from "./hanshoku";
import { arrivals } from "./koyomi";
import { award } from "./kiroku";
import { forget } from "./saigen";
import { absWeek, pickIndex, seeded } from "./seed";

const C = CONFIG.rivals;
type R = () => number;

function newName(female: boolean, used: Set<string>, r: R): string {
  const ok = (n: string) => n.length <= 9 && !used.has(n);
  for (let k = 0; k < 60; k++) {
    const tails = female && r() < C.femaleTail ? names.femaleTail : names.tail;
    const n = names.head[Math.floor(r() * names.head.length)]! + tails[Math.floor(r() * tails.length)]!;
    if (ok(n)) return used.add(n), n;
  }
  for (const a of names.head) for (const b of names.tail) if (ok(a + b)) return used.add(a + b), a + b;
  throw new Error("馬名が足りない");
}


export interface Wish { age: number; id: string; used: Set<string>; year: number; sex?: Sex; surface?: Surface; distance?: number; level?: number }
/** 架空馬を1頭作る。surface・distance・level・sex は、頭数が足りないレースに合わせるときだけ渡す */
export function makeFictional(w: Wish, r: R): Horse {
  const sex = w.sex ?? (r() < 0.5 ? "female" : "male"), dirt = w.surface ? w.surface === "dirt" : r() < C.dirt;
  const center = w.distance ?? C.centers[pickIndex(dirt ? C.centerDirt : C.centerTurf, r)]!;
  const minDistance = center - C.reach, maxDistance = center + C.reach;
  const mean = w.level ?? C.level;
  const other = C.offSurface[0]! + r() * (C.offSurface[1]! - C.offSurface[0]!);
  const pref = Math.min(3, Math.max(0, pickIndex(C.pref, r) + (r() * 2 - 1) * C.prefJitter)), health = Math.round(CONFIG.health.mean + normal(r) * CONFIG.health.sd);
  return {
    ...blank(), id: w.id, name: newName(sex === "female", w.used, r), kind: "fictional", sex, birthYear: w.year - w.age,
    peak: makeStats(mean + normal(r) * C.levelSd, minDistance, maxDistance, r, undefined, dirt),
    ...pickGrowth(r), temper: pickTemper(r), traits: makeTraits(r), health, healthYoung: health, aptitude: { turf: dirt ? other : 1, dirt: dirt ? 1 : other, minDistance, maxDistance },
    style: styleOf({ pref }), pref, body: bodyOf(sex, r), wave: normal(r),
  };
}

/** 名馬の名前は、いない年でも使わない */
export const isLegendName = (name: string): boolean => MEIBA.some(m => m.name === name);
const usedNames = (horses: Horse[]): Set<string> => new Set([...horses, ...MEIBA].map(h => h.name));

/** 架空馬600頭と、その年に2〜9歳の名馬 */
export function makeRivals(seed: number, year: number = CONFIG.koyomi.first): Horse[] {
  const r = seeded(seed, "rivals"), used = usedNames([]), out: Horse[] = [], lastRun = absWeek({ year, week: 1 }) - 52;
  for (const [from, count] of Object.entries(C.byAge)) for (let i = 0; i < count; i++) {
    const age = +from < 4 ? +from : 4 + (i % (C.lastAge - 3)); // 4歳以上は4〜8歳に等しく分ける
    out.push({ ...makeFictional({ age, id: `f${year}-${out.length}`, used, year }, r), lastRun });
  }
  return [...out, ...arrivals(year, true)];
}

/** 愛馬のいない世界。1976年の1週から始まる（検査では、ほかの年からも始められる） */
export function makeWorld(seed: number, year: number = CONFIG.koyomi.first): World {
  return { version: 2, seed, year, week: 1, phase: "prep", horses: Object.fromEntries(makeRivals(seed, year).map(h => [h.id, h])), owners: [], races: [], bias: {}, answered: [], log: [], condition: [] };
}

/** 年を1つ進めて1週に戻し、引退した名馬と9歳になる架空馬を外して、2歳馬を足す */
export function newYear(world: World): void {
  (world.awards ??= []).push(award(world)); // 消す馬が出る前に決める
  world.year++; world.week = 1;
  forget(world);
  const r = seeded(world.seed, world.year, "newYear");
  for (const h of Object.values(world.horses)) {
    h.rights = [];
    if (h.kind !== "player" && (h.retired || ageOf(h, world.year) > (h.kind === "legend" ? C.lastAge + 1 : C.lastAge))) { keepNote(world, h); delete world.horses[h.id]; }
  }
  endBreeding(world);
  // その場で足した馬で増えた分は、年上で弱い馬から引退させ、2歳馬を入れて total にそろえる
  const old = Object.values(world.horses).filter(h => h.kind === "fictional"), over = old.length + C.byAge[2] - C.total;
  old.sort((a, b) => a.birthYear - b.birthYear || total(a.peak) - total(b.peak)).slice(0, Math.max(0, over)).forEach(h => delete world.horses[h.id]);
  for (const h of arrivals(world.year)) world.horses[h.id] = h;
  const used = usedNames(Object.values(world.horses));
  for (let i = 0; i < C.byAge[2]; i++) {
    const h = makeFictional({ age: 2, id: `f${world.year}-${i}`, used, year: world.year }, r);
    h.lastRun = absWeek(world) - 52; world.horses[h.id] = h;
  }
}
