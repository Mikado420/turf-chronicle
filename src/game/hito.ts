// 騎手と調教師：使える人、得意、コンビ、効き目、すすめ、乗る人の割り当て（kimari 3）
import { CONFIG } from "../config";
import { ageOf, rank } from "../core/calendar";
import { styleOf } from "../core/horse";
import { healthStep } from "../core/ikusei";
import type { Horse, Race } from "../core/types";
import { HITO, type Hito, type SaigenHorse } from "./data";
import { calendarOf } from "./koyomi";
import { makeRoom } from "./noriyaku";
import { seeded, shuffle } from "./seed";
import type { WeekRace, World } from "./types";

const H = CONFIG.hito;
const bare = (name: string) => name.replace(/\s/g, "");
const JOCKEY = new Map(HITO.kishu.map(x => [x.id, x]));
const TRAINER = new Map(HITO.chokyoshi.map(x => [x.id, x]));
const BY_NAME = new Map(HITO.kishu.map(x => [bare(x.name), x.id]));

/** その年（史実の年）に使える人 */
export const usable = (x: Hito, year: number): boolean =>
  Array.isArray(x.only) ? x.only.includes(year) : year >= x.from && year <= x.to;
export const jockeysOf = (year: number): Hito[] => HITO.kishu.filter(x => usable(x, year));
export const trainersOf = (year: number): Hito[] => HITO.chokyoshi.filter(x => usable(x, year));
/** 一覧にいない史実の騎手は、名前をそのまま番号にしている */
export const jockeyName = (id: string): string => JOCKEY.get(id)?.name ?? id;
export const trainerName = (id: string): string => TRAINER.get(id)?.name ?? "";

/** i 番目の力の点（S3 A2 B1 C0） */
const point = (x: Hito, i: number): number => Math.max(0, "CBAS".indexOf(x.rank[i]!));
export const goodsOf = (x: Hito): string[] => (Array.isArray(x.good) ? x.good.map(String) : String(x.good ?? "").split(/[・、,/\s]+/)).filter(Boolean);

const band = (distance: number) => distance <= 1400 ? "短距離" : distance <= 1800 ? "マイル" : distance <= 2200 ? "中距離" : "長距離";

export function jockeyGood(x: Hito, h: Horse, race: Race, year: number): boolean {
  return goodsOf(x).some(g => styleOf(h).includes(g) || (g === "ダート" ? race.surface === "dirt" : race.surface === "turf" && g === band(race.distance))
    || (g === "牝馬" && h.sex === "female") || (g === "2歳" && ageOf(h, year) === 2));
}

/** 画面に出す騎手の力：腕前と、この馬に合う項目の2つ。一覧にいない人は出さない */
export function riderView(id: string, h: Horse, race: Race): { arm: string; item: string; rank: string } | undefined {
  const x = JOCKEY.get(id);
  if (!x) return undefined;
  const [i, item] = race.surface === "dirt" ? [3, "ダート"] as const : /逃げ|先行/.test(styleOf(h)) ? [1, "逃げ先行"] as const : [2, "差し"] as const;
  return { arm: x.rank[0]!, item, rank: x.rank[i]! };
}

/** 騎手の効き目（コンビを除く）。腕前と、ダートか脚質の項目。GⅠは大舞台と平均 */
export function jockeyPower(x: Hito, h: Horse, race: Race, year: number): number {
  const front = /逃げ|先行/.test(styleOf(h));
  let item = point(x, race.surface === "dirt" ? 3 : front ? 1 : 2);
  if (rank(race.grade) === 1) item = (item + point(x, 4)) / 2;
  return (point(x, 0) + item) * H.jockey + (jockeyGood(x, h, race, year) ? H.good : 0);
}

/** 同じ馬に乗った回数（3・6・10回）で付くコンビの効き目 */
export function combo(h: Horse, jockeyId: string): number {
  const rides = h.records.filter(r => r.jockey === jockeyId && r.status !== "scratch" && r.status !== "exclude").length;
  return H.combo.find(([n]) => rides >= n!)?.[1] ?? 0;
}

const dirtHorse = (h: Horse) => h.aptitude.dirt > h.aptitude.turf;
const middle = (h: Horse) => (h.aptitude.minDistance + h.aptitude.maxDistance) / 2;

export function trainerGood(x: Hito, h: Horse, year: number): boolean {
  const age = ageOf(h, year);
  return goodsOf(x).some(g => (g === "ダート" ? dirtHorse(h) : !dirtHorse(h) && g === band(middle(h))) || (g === "牝馬" && h.sex === "female")
    || (g === "2歳" && age === 2) || (g === "古馬" && age >= 4) || (g === "気の激しい馬" && h.temper === "激しい") || (g === "体の弱い馬" && healthStep(h.health) >= 3));
}

/** 調教師の効き目（調教の伸びに足す分。仕上げを除く）。腕前と、ダートか距離の項目 */
export function trainerPower(x: Hito, h: Horse, year: number): number {
  const item = point(x, dirtHorse(h) ? 3 : middle(h) <= 1600 ? 1 : 2);
  return (point(x, 0) + item) * H.trainer + (trainerGood(x, h, year) ? H.good : 0);
}
/** GⅠの日の仕上げ */
export const finishPower = (x: Hito): number => point(x, 4) * H.finish;

/** 得意の合う人（いなければ全員）から3人を選び、効き目の大きい順に並べる */
function three(list: Hito[], good: (x: Hito) => boolean, power: (x: Hito) => number, r: () => number, free: (x: Hito) => boolean = () => true): Hito[] {
  const fit = list.filter(good), pool = fit.some(free) ? fit : list;
  return shuffle([...pool], r).filter(free).slice(0, 3).sort((a, b) => power(b) - power(a));
}

/** 調教師がすすめる騎手。taken の人は外す */
export function recommendJockeys(world: World, h: Horse, race: Race, taken: Set<string> = new Set()): Hito[] {
  const year = calendarOf(world.year).year;
  return three(jockeysOf(year), x => jockeyGood(x, h, race, world.year), x => jockeyPower(x, h, race, world.year), seeded(world.seed, "jockey", h.id), x => !taken.has(x.id));
}

/** 牧場長がすすめる調教師（3人） */
export function recommendTrainers(world: World, h: Horse): Hito[] {
  const year = calendarOf(world.year).year;
  return three(trainersOf(year), x => trainerGood(x, h, world.year), x => trainerPower(x, h, world.year), seeded(world.seed, "trainer", h.id));
}

/**
 * 出走馬に騎手を決める。名馬は史実の人。愛馬は主戦が続けて乗り、取られていたら代わりをすすめる。
 * 先に並んだ愛馬（entries の中の出走順 order）から決まる。away は、同じ週に別の競馬場で乗る人。架空馬の分は noriyaku.ts
 */
export function assignJockeys(world: World, w: WeekRace, past: SaigenHorse[] = [], order: string[] = w.entries.map(e => e.horseId)): void {
  legendRiders(world, w, past);
  playerRiders(world, w, order);
}
/** 名馬に、史実の騎手を付ける */
export function legendRiders(world: World, w: WeekRace, past: SaigenHorse[]): void {
  const taken = new Set<string>();
  for (const e of w.entries) {
    if (world.horses[e.horseId]!.kind !== "legend") continue;
    const name = past.find(p => p.id === e.horseId)?.j, id = name && (BY_NAME.get(bare(name)) ?? name);
    if (id && !taken.has(id)) { e.jockey = id; taken.add(id); }
  }
}
/** 愛馬に騎手を付ける。away は、同じ週に別の競馬場で乗る人 */
export function playerRiders(world: World, w: WeekRace, order: string[], away: Set<string> = new Set()): void {
  const taken = new Set([...away, ...w.entries.flatMap(e => (e.jockey ? [e.jockey] : []))]), entry = new Map(w.entries.map(e => [e.horseId, e]));
  const year = calendarOf(world.year).year;
  for (const horseId of order) {
    const h = world.horses[horseId]!, e = entry.get(horseId);
    if (!e || h.kind !== "player") continue;
    const best = recommendJockeys(world, h, w.race, taken)[0];
    if (!best) continue;
    // すすめのままのときの効き目。これとの差だけが力に足される
    e.base = jockeyPower(best, h, w.race, world.year) + H.usual;
    const main = h.jockeyId ? JOCKEY.get(h.jockeyId) : undefined;
    if (!main || !usable(main, year)) h.jockeyId = e.jockey = best.id;
    else if (!taken.has(main.id)) e.jockey = main.id;
    else {
      e.jockey = best.id;
      e.sub = `主戦の${main.name}騎手は${away.has(main.id) ? "今週は別の競馬場で乗る" : "ほかの馬に乗る"}ので、代わりに${best.name}騎手をすすめます`;
    }
    taken.add(e.jockey);
  }
}

/** 愛馬から頼めない騎手：同じレースで名馬かほかの愛馬に乗る人と、同じ週に別の競馬場で名馬か愛馬に乗る人。架空馬に乗る人には頼める（架空馬のほうが替わる） */
export function busyRiders(world: World, w: WeekRace, horseId: string): Map<string, { horse: string; away?: string }> {
  const out = new Map<string, { horse: string; away?: string }>();
  for (const x of world.races) for (const e of x.entries) {
    const h = world.horses[e.horseId]!;
    if (e.jockey && e.horseId !== horseId && h.kind !== "fictional" && (x === w || x.race.course !== w.race.course)) out.set(e.jockey, { horse: h.name, ...(x !== w && { away: x.race.course }) });
  }
  return out;
}

/** 愛馬の騎手を替える。同じレースで先に決まっている人には乗れない */
export function changeJockey(world: World, h: Horse, jockeyId: string): void {
  const x = JOCKEY.get(jockeyId);
  if (!x || !usable(x, calendarOf(world.year).year)) throw new Error("その騎手には頼めません");
  const mine = world.races.flatMap(w => w.entries.filter(e => e.horseId === h.id).map(e => ({ w, e })));
  const no = mine.map(({ w }) => busyRiders(world, w, h.id).get(jockeyId)).find(Boolean);
  if (no) throw new Error(no.away ? "その騎手は今週、別の競馬場で乗ります" : "その騎手はこのレースでほかの馬に乗ります");
  for (const { w, e } of mine) { e.jockey = jockeyId; delete e.sub; makeRoom(world, w, jockeyId); }
  h.jockeyId = jockeyId;
}

/** 調教師がいない馬と、調教師が引退した馬に、すすめの人を付ける */
export function keepTrainers(world: World): void {
  const year = calendarOf(world.year).year;
  for (const h of Object.values(world.horses)) {
    if (h.kind !== "player" || h.retired) continue;
    const old = h.trainerId ? TRAINER.get(h.trainerId) : undefined;
    if (old && usable(old, year)) continue;
    const next = recommendTrainers(world, h)[0];
    if (!next) continue;
    h.trainerId = h.baseTrainer = next.id;
    if (!old) continue;
    h.newTrainer = true;
    (world.pending ??= []).push({ horseId: h.id, owner: h.ownerId!, kind: "trainer", text: `${old.name}調教師が引退しました。${next.name}調教師をすすめます` });
  }
}

/** 調教師を選ぶ。入厩のとき（まだ走っていない）か、前の人が引退したときだけ */
export function changeTrainer(world: World, h: Horse, trainerId: string): void {
  const x = TRAINER.get(trainerId);
  if (!x || !usable(x, calendarOf(world.year).year)) throw new Error("その調教師には預けられません");
  if (h.records.length && !h.newTrainer) throw new Error("調教師は入厩のときに選びます");
  h.trainerId = trainerId;
  delete h.newTrainer;
}

/** すすめの調教師との差 */
function gap(h: Horse, power: (x: Hito) => number): number {
  const mine = h.trainerId ? TRAINER.get(h.trainerId) : undefined, base = h.baseTrainer ? TRAINER.get(h.baseTrainer) : undefined;
  return mine && base ? power(mine) - power(base) : 0;
}

/** 調教した月に、調教師の差の分へ少しずつ近づく */
export function teach(world: World, h: Horse): void {
  const goal = gap(h, x => trainerPower(x, h, world.year)), now = h.taught ?? 0;
  h.taught = now + Math.max(-H.teach, Math.min(H.teach, goal - now));
}

/** 愛馬の5つの力に足す点。すすめのままなら平均して0（架空馬と名馬には何も足さない） */
export function hitoBonus(world: World, w: WeekRace, i: number): number {
  const e = w.entries[i]!, h = world.horses[e.horseId]!;
  if (h.kind !== "player") return 0;
  const x = e.jockey ? JOCKEY.get(e.jockey) : undefined;
  const ride = x && e.base !== undefined ? jockeyPower(x, h, w.race, world.year) + combo(h, x.id) - e.base : 0;
  return ride + (h.taught ?? 0) + (rank(w.race.grade) === 1 ? gap(h, finishPower) : 0);
}
