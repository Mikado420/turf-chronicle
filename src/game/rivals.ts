import { CONFIG } from "../config";
import { ageOf } from "../core/calendar";
import { makeStats, makeTraits, pickGrowth, pickTemper, styleOf, total } from "../core/horse";
import { normal } from "../core/sim";
import type { Horse, Sex, Surface } from "../core/types";
import legendData from "../data/legends.json";
import names from "../data/names.json";
import type { World } from "./types";
import { absWeek, pickIndex, seeded } from "./seed";

const C = CONFIG.rivals;
type R = () => number;
interface Legend { id: string; name: string; sex: Sex; turf: number; dirt: number; min: number; max: number; pref: number; flex?: number; level: number; phases: string[]; accident: string }
const LEGENDS = legendData as unknown as Legend[];
const PHASE_AGE: Record<string, number> = { "2": 2, "3": 3, O: 5 };
const agesById = new Map(LEGENDS.map(l => [l.id, l.phases.map(p => PHASE_AGE[p]!)]));
/** 名馬が出走できる年齢（phases）。出走を決めるときに fixedAge をこの中から選ぶ */
export const legendAges = (h: Horse) => agesById.get(h.id) ?? [h.fixedAge ?? 5];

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

export const bodyOf = (sex: Sex, r: R) => Math.round((sex === "female" ? CONFIG.body.female : CONFIG.body.male) + normal(r) * CONFIG.body.sd);
export const blank = () => ({ trained: 0, long: false, temper: "ふつう" as const, kodashi: 3, titles: [], traitsKnown: [], bodyDiff: 0, fatigue: 0, lastRun: 0, restUntil: 0, bleedCount: 0, earnings: 0, rights: [], records: [] });

export interface Wish { age: number; id: string; used: Set<string>; year: number; sex?: Sex; surface?: Surface; distance?: number; level?: number }
/** 架空馬を1頭作る。surface・distance・level・sex は、頭数が足りないレースに合わせるときだけ渡す */
export function makeFictional(w: Wish, r: R): Horse {
  const sex = w.sex ?? (r() < 0.5 ? "female" : "male"), dirt = w.surface ? w.surface === "dirt" : r() < C.dirt;
  const center = w.distance ?? C.centers[pickIndex(dirt ? C.centerDirt : C.centerTurf, r)]!;
  const minDistance = center - C.reach, maxDistance = center + C.reach;
  const mean = w.level ?? CONFIG.classLevel[C.levels[pickIndex(C.levels.map(l => l[1]), r)]![0]]!;
  const other = C.offSurface[0]! + r() * (C.offSurface[1]! - C.offSurface[0]!);
  const pref = Math.min(3, Math.max(0, pickIndex(C.pref, r) + (r() * 2 - 1) * C.prefJitter)), health = Math.round(CONFIG.health.mean + normal(r) * CONFIG.health.sd);
  return {
    ...blank(), id: w.id, name: newName(sex === "female", w.used, r), kind: "fictional", sex, birthYear: w.year - w.age,
    peak: makeStats(mean + normal(r) * C.levelSd, minDistance, maxDistance, r, undefined, dirt),
    ...pickGrowth(r), temper: pickTemper(r), traits: makeTraits(r), health, healthYoung: health, aptitude: { turf: dirt ? other : 1, dirt: dirt ? 1 : other, minDistance, maxDistance },
    style: styleOf({ pref }), pref, body: bodyOf(sex, r), wave: normal(r),
  };
}

function makeLegend(l: Legend, year: number, r: R): Horse {
  const fixedAge = PHASE_AGE[l.phases[l.phases.length - 1]!]!;
  return {
    ...blank(), id: l.id, name: l.name, kind: "legend", sex: l.sex, birthYear: year - fixedAge, fixedAge,
    peak: makeStats(l.level, l.min, l.max, r, C.legendSd, l.dirt >= C.fit), growth: "普通",
    traits: [], health: CONFIG.health.mean, healthYoung: CONFIG.health.mean, style: styleOf(l),
    aptitude: { turf: l.turf, dirt: l.dirt, minDistance: l.min, maxDistance: l.max },
    pref: l.pref, ...(l.flex && { flex: l.flex }), body: bodyOf(l.sex, r), wave: normal(r), noAccident: l.accident === "never",
  };
}

/** 架空馬600頭と名馬60頭 */
export function makeRivals(seed: number, year = 1): Horse[] {
  const r = seeded(seed, "rivals"), used = new Set(LEGENDS.map(l => l.name)), out: Horse[] = [];
  for (const [from, count] of Object.entries(C.byAge)) for (let i = 0; i < count; i++) {
    const age = +from < 4 ? +from : 4 + (i % (C.lastAge - 3)); // 4歳以上は4〜8歳に等しく分ける
    out.push(makeFictional({ age, id: `f${year}-${out.length}`, used, year }, r));
  }
  return [...out, ...LEGENDS.map(l => makeLegend(l, year, r))];
}

/** 愛馬のいない世界。1年目の1週から始まる */
export function makeWorld(seed: number): World {
  return { version: 2, seed, year: 1, week: 1, phase: "prep", horses: Object.fromEntries(makeRivals(seed).map(h => [h.id, h])), owners: [], races: [], bias: {}, answered: [], log: [], condition: [] };
}

/** 年を1つ進めて1週に戻し、9歳になる架空馬を引退させて2歳馬を足す */
export function newYear(world: World): void {
  world.year++; world.week = 1;
  const r = seeded(world.seed, world.year, "newYear");
  for (const h of Object.values(world.horses)) {
    h.rights = [];
    if (h.kind === "fictional" && (h.retired || ageOf(h, world.year) > C.lastAge)) delete world.horses[h.id];
  }
  // その場で足した馬で増えた分は、年上で弱い馬から引退させ、2歳馬を入れて total にそろえる
  const old = Object.values(world.horses).filter(h => h.kind === "fictional"), over = old.length + C.byAge[2] - C.total;
  old.sort((a, b) => a.birthYear - b.birthYear || total(a.peak) - total(b.peak)).slice(0, Math.max(0, over)).forEach(h => delete world.horses[h.id]);
  const all = Object.values(world.horses), used = new Set(all.map(h => h.name));
  for (let i = 0; i < C.byAge[2]; i++) {
    const h = makeFictional({ age: 2, id: `f${world.year}-${i}`, used, year: world.year }, r);
    h.lastRun = absWeek(world) - 52; world.horses[h.id] = h;
  }
}
