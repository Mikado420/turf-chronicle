// 記録の画面（重賞制覇・殿堂・表彰・予想の成績）の中身。見るのは画面に見える成績だけ
import { RACES } from "../core/calendar";
import type { BetType, Horse, RunRecord, Sex } from "../core/types";
import { count, g1Count, isG1, N } from "./imyo/kata";
import { coatOf } from "./keiro";
import type { Award, PlayLog, World } from "./types";

const winsOf = (h: Horse) => h.records.filter(r => r.place === 1);
const horsesOf = (world: World, owner: string) => Object.values(world.horses).filter(h => h.ownerId === owner);
/** 地方の大レース。年度代表馬では数えない */
const isChiho = (r: RunRecord) => r.name === "東京大賞典" || r.grade === "Jpn1";

export interface SeihaRace { name: string; horse?: string }
/** 重賞の一覧（暦の順）と、勝った自分の馬 */
export function seiha(world: World, owner: string, level: 1 | 2 | 3): SeihaRace[] {
  const won = new Map<string, string>();
  for (const h of horsesOf(world, owner)) for (const r of winsOf(h)) if (!won.has(N(r.name))) won.set(N(r.name), h.name);
  return RACES.filter(r => r.grade.endsWith(String(level))).sort((a, b) => a.week - b.week)
    .map(r => ({ name: r.name, ...(won.has(N(r.name)) && { horse: won.get(N(r.name))! }) }));
}

/** 殿堂：GⅠ2勝以上の自分の馬（地方の大レースは2勝で1勝ぶん）。勝ち数の多い順 */
export function dendoList(world: World, owner: string): Horse[] {
  return horsesOf(world, owner).filter(h => g1Count(winsOf(h)) >= 2)
    .sort((a, b) => g1Count(winsOf(b)) - g1Count(winsOf(a)) || b.records.length - a.records.length);
}
export interface DendoView { id: string; name: string; sex: Sex; from: number; to: number; starts: number; wins: number; g1: number; races: { name: string; years: number[] }[]; foals: number; stakesFoals: number }
export function dendoView(world: World, h: Horse, foals: { g: number }[]): DendoView {
  const wins = winsOf(h), races: DendoView["races"] = [];
  for (const r of wins.filter(isG1)) {
    const x = races.find(a => a.name === r.name);
    if (x) x.years.push(r.year); else races.push({ name: r.name, years: [r.year] });
  }
  const years = h.records.map(r => r.year);
  return { id: h.id, name: h.name, sex: h.sex, from: Math.min(...years), to: Math.max(...years), starts: h.records.filter(r => r.status === "ok" || r.status === "stop" || r.status === "fall").length, wins: wins.length, g1: g1Count(wins), races, foals: foals.length, stakesFoals: count(foals, f => f.g > 0) };
}

/** 年の終わりの表彰。年度代表馬は中央と海外のGⅠの勝ち数（同じなら賞金）で選ぶ */
export function award(world: World): Award {
  const year = world.year, mine = world.log.filter(l => l.year === year);
  const of = (owner: string, f: (l: PlayLog) => number) => mine.filter(l => l.owner === owner).reduce((a, l) => a + f(l), 0);
  const prizeOf = (h: Horse) => h.records.filter(r => r.year === year && r.place !== null && r.place <= 5)
    .reduce((a, r) => a + (RACES.find(x => x.id === r.raceId)?.prize1 ?? 0) * ([1, .4, .25, .15, .1][r.place! - 1] ?? 0), 0);
  const best = Object.values(world.horses).map(h => {
    const g1 = winsOf(h).filter(r => r.year === year && isG1(r) && !isChiho(r));
    return { h, g1, prize: g1.length ? prizeOf(h) : 0 };
  }).filter(x => x.g1.length).sort((a, b) => b.g1.length - a.g1.length || b.prize - a.prize)[0];
  const owner = world.owners.map(o => ({ name: o.name, medals: of(o.id, l => l.prize ?? 0) })).sort((a, b) => b.medals - a.medals)[0];
  const tipster = world.owners.map(o => ({ name: o.name, bet: of(o.id, l => l.bet), pay: of(o.id, l => l.pay ?? 0) }))
    .filter(t => t.bet > 0).map(t => ({ name: t.name, rate: Math.round(t.pay / t.bet * 100) })).sort((a, b) => b.rate - a.rate)[0];
  return {
    year, ...(best && { horse: { id: best.h.id, name: best.h.name, sex: best.h.sex, coat: coatOf(best.h), g1: best.g1.map(r => r.name) } }),
    ...(owner && owner.medals > 0 && { owner }), ...(tipster && { tipster }),
  };
}

export interface YosoSeiseki { returnRate: number | null; hitRate: number | null; races: number; friends: { name: string; rate: number | null }[]; top: { odds: number; race: string; type: BetType }[] }
export function yosoSeiseki(world: World, owner: string, year: number): YosoSeiseki {
  const of = (id: string) => world.log.filter(l => l.owner === id && l.year === year);
  const rate = (logs: PlayLog[]) => {
    const bet = logs.reduce((a, l) => a + l.bet, 0);
    return bet ? Math.round(logs.reduce((a, l) => a + (l.pay ?? 0), 0) / bet * 100) : null;
  };
  const me = of(owner), points = me.reduce((a, l) => a + l.points - (l.refunds ?? 0), 0);
  return {
    returnRate: rate(me), hitRate: points ? Math.round(me.reduce((a, l) => a + (l.hits ?? 0), 0) / points * 100) : null,
    races: me.reduce((a, l) => a + (l.races ?? 0), 0),
    friends: world.owners.map(o => ({ name: o.name, rate: rate(of(o.id)) })),
    top: me.flatMap(l => l.top ?? []).sort((a, b) => b.odds - a.odds).slice(0, 3),
  };
}
