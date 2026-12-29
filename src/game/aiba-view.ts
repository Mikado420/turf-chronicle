// 愛馬の画面に渡す見せる形（騎手、スキル、異名）。隠す値は入れない
import type { Race } from "../core/types";
import { IMYO } from "./data";
import { apply } from "./game";
import { combo, goodsOf, jockeyName, jockeysOf, recommendJockeys, riderView } from "./hito";
import { calendarOf } from "./koyomi";
import { picks } from "./stable";
import { JRA, NAR } from "./tokusei";
import type { World } from "./types";

export interface Rider { id: string; name: string; main: boolean; rides: number; combo: boolean; good: string[]; arm: string; item: string; rank: string }
export interface Busy { name: string; horse: string }

/** 今週その馬が出るレース。なければ選んだ次走 */
function raceOf(world: World, horseId: string, next?: string): Race | undefined {
  return world.races.find(w => w.entries.some(e => e.horseId === horseId))?.race
    ?? picks(world, horseId).find(p => p.race.id === (next ?? world.horses[horseId]!.nextRace))?.race;
}

/** 今週同じレースで先に決まっている騎手と、その馬の名前 */
function taken(world: World, horseId: string): Map<string, string> {
  const w = world.races.find(x => x.entries.some(e => e.horseId === horseId));
  return new Map((w?.entries ?? []).flatMap(e => (e.jockey && e.horseId !== horseId ? [[e.jockey, world.horses[e.horseId]!.name] as [string, string]] : [])));
}

function rider(world: World, horseId: string, race: Race, id: string): Rider | undefined {
  const h = world.horses[horseId]!, v = riderView(id, h, race);
  if (!v) return undefined;
  const x = jockeysOf(calendarOf(world.year).year).find(j => j.id === id);
  if (!x) return undefined;
  return { id, name: x.name, main: h.jockeyId === id, rides: h.records.filter(r => r.jockey === id && r.status !== "scratch" && r.status !== "exclude").length, combo: combo(h, id) > 0, good: goodsOf(x), ...v };
}

/** 主戦とすすめで3人。ほかの馬に乗る人は下に出す。出るレースがなければ undefined */
export function riders(world: World, horseId: string, next?: string): { race: string; rows: Rider[]; busy: Busy[] } | undefined {
  const race = raceOf(world, horseId, next), h = world.horses[horseId]!;
  if (!race) return undefined;
  const used = taken(world, horseId);
  const want = [...new Set([...(h.jockeyId ? [h.jockeyId] : []), ...recommendJockeys(world, h, race).map(x => x.id)])].slice(0, 3);
  const free = [...new Set([...want.filter(id => !used.has(id)), ...recommendJockeys(world, h, race, new Set(used.keys())).map(x => x.id)])].slice(0, 3);
  return {
    race: race.name,
    rows: free.flatMap(id => rider(world, horseId, race, id) ?? []),
    busy: want.flatMap(id => (used.has(id) ? [{ name: jockeyName(id), horse: used.get(id)! }] : [])),
  };
}

/** 全員の中から名前と得意で探す */
export function searchRiders(world: World, horseId: string, next: string | undefined, name: string, good: string): (Rider & { busy?: string })[] {
  const race = raceOf(world, horseId, next);
  if (!race) return [];
  const used = taken(world, horseId), q = name.replace(/\s/g, "");
  return jockeysOf(calendarOf(world.year).year)
    .filter(x => x.name.replace(/\s/g, "").includes(q) && (!good || goodsOf(x).includes(good)))
    .flatMap(x => { const r = rider(world, horseId, race, x.id); return r ? [{ ...r, ...(used.has(x.id) && { busy: used.get(x.id) }) }] : []; });
}

/** 今の年の騎手が持つ得意 */
export const riderGoods = (world: World): string[] => [...new Set(jockeysOf(calendarOf(world.year).year).flatMap(goodsOf))];

/** いま使えないスキルの理由。使えれば空（実際に試して確かめる。世界は変わらない） */
export function skillBlocked(world: World, horseId: string, skill: string, owner = 0): string {
  try { apply(world, { type: "skill", horseId, skill, owner }); return ""; } catch (e) { return (e as Error).message; }
}

export interface TitleRow { name: string; cond: string; rare: number }
export function titlesOf(world: World, horseId: string): { rows: TitleRow[]; total: number; now?: string } {
  const h = world.horses[horseId]!;
  const rows = h.titles.map(name => {
    const x = IMYO.find(i => i.name === name || i.female === name);
    return { name, cond: x?.cond ?? "", rare: x?.rare ?? 0 };
  }).sort((a, b) => b.rare - a.rare);
  return { rows, total: IMYO.length, ...(h.title && { now: h.title }) };
}

export const isOverseas = (course?: string): boolean => !!course && !JRA.includes(course) && !NAR.includes(course);
