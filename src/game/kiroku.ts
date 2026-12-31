// 記録の画面（重賞制覇・殿堂・表彰・予想の成績）の中身。見るのは画面に見える成績だけ
import { RACES } from "../core/calendar";
import type { BetType, Horse, RunRecord, Sex } from "../core/types";
import { count, g1Count, gr, isG1, N } from "./imyo/kata";
import { coatOf } from "./keiro";
import type { Award, BumonSho, PlayLog, World } from "./types";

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

/** 部門賞。JRA賞と同じ分け方（障害はゲームに無い）。[名前, 馬の条件, 数えるレース] */
type Bumon = [string, (age: number, mare: boolean) => boolean, (r: RunRecord) => boolean];
const ALL = () => true, SIBA = (from: number, to: number) => (r: RunRecord) => r.surface === "turf" && r.distance >= from && r.distance <= to;
export const BUMON: Bumon[] = [
  ["2歳牡馬", (a, f) => a === 2 && !f, ALL], ["2歳牝馬", (a, f) => a === 2 && f, ALL], ["3歳牡馬", (a, f) => a === 3 && !f, ALL], ["3歳牝馬", (a, f) => a === 3 && f, ALL],
  ["4歳以上牡馬", (a, f) => a >= 4 && !f, ALL], ["4歳以上牝馬", (a, f) => a >= 4 && f, ALL],
  ["スプリンター", a => a >= 3, SIBA(0, 1400)], ["マイラー", a => a >= 3, SIBA(1401, 1700)], ["ダートホース", ALL, r => r.surface === "dirt"],
];
const prizeIn = (rs: RunRecord[]) => rs.filter(r => r.place !== null && r.place <= 5).reduce((a, r) => a + (RACES.find(x => x.id === r.raceId)?.prize1 ?? 0) * ([1, .4, .25, .15, .1][r.place! - 1] ?? 0), 0);
/** GⅠの勝ちを大きい順に。1着の賞金、同じなら早い順 */
const okii = (rs: RunRecord[]) => [...rs].sort((a, b) => +isG1(b) - +isG1(a) || prizeIn([b]) - prizeIn([a]) || a.week - b.week);
/** 友達の馬なら、馬主と、その人の生産馬かどうか */
const nushiOf = (world: World, h: Horse): Pick<BumonSho, "nushi" | "seisan"> => {
  const no = h.ownerId ? world.owners.findIndex(o => o.id === h.ownerId) : -1;
  return no < 0 ? {} : { nushi: { no, name: world.owners[no]!.name }, ...(new RegExp(`^f\\d+-${h.ownerId}-`).test(h.id) && { seisan: true as const }) };
};
/** 部門ごとに、GⅠの勝ち数（地方の大レースは半分）→賞金で1頭。重賞を勝った馬がいなければ該当なし */
function bumonOf(world: World): NonNullable<Award["bumon"]> {
  const run = Object.values(world.horses).map(h => ({ h, age: world.year - h.birthYear, rs: h.records.filter(r => r.year === world.year && gr(r)) })).filter(x => x.rs.some(r => r.place === 1));
  return BUMON.map(([sho, uma, race]) => {
    const best = run.filter(x => uma(x.age, x.h.sex === "female")).map(x => { const rs = x.rs.filter(race), wins = rs.filter(r => r.place === 1); return { ...x, wins, ten: wins.filter(isG1).reduce((a, r) => a + (isChiho(r) ? 1 : 2), 0), prize: prizeIn(rs) }; })
      .filter(x => x.wins.length).sort((a, b) => b.ten - a.ten || b.prize - a.prize)[0];
    return best ? { sho, id: best.h.id, name: best.h.name, sex: best.h.sex, age: best.age, coat: coatOf(best.h), wins: okii(best.wins).map(r => r.name), ...nushiOf(world, best.h) } : { sho };
  });
}

/** 年の終わりの表彰。年度代表馬は中央と海外のGⅠの勝ち数（同じなら賞金）で選ぶ */
export function award(world: World): Award {
  const year = world.year, mine = world.log.filter(l => l.year === year);
  const of = (owner: string, f: (l: PlayLog) => number) => mine.filter(l => l.owner === owner).reduce((a, l) => a + f(l), 0);
  const prizeOf = (h: Horse) => prizeIn(h.records.filter(r => r.year === year));
  const best = Object.values(world.horses).map(h => {
    const g1 = winsOf(h).filter(r => r.year === year && isG1(r) && !isChiho(r));
    return { h, g1, prize: g1.length ? prizeOf(h) : 0 };
  }).filter(x => x.g1.length).sort((a, b) => b.g1.length - a.g1.length || b.prize - a.prize)[0];
  const owner = world.owners.map(o => ({ name: o.name, medals: of(o.id, l => l.prize ?? 0) })).sort((a, b) => b.medals - a.medals)[0];
  const tipster = world.owners.map(o => ({ name: o.name, bet: of(o.id, l => l.bet), pay: of(o.id, l => l.pay ?? 0) }))
    .filter(t => t.bet > 0).map(t => ({ name: t.name, rate: Math.round(t.pay / t.bet * 100) })).sort((a, b) => b.rate - a.rate)[0];
  return {
    year, ...(best && { horse: { id: best.h.id, name: best.h.name, sex: best.h.sex, coat: coatOf(best.h), g1: best.g1.map(r => r.name) }, age: year - best.h.birthYear, ...nushiOf(world, best.h) }),
    bumon: bumonOf(world),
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
