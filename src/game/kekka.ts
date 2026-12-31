// 終わったレースの結果（成績表のレースを押したときに出す）。走らせた週に残し、残していない古いレースは、馬ごとの戦績を集めて組み立てる
import { CONFIG } from "../config";
import { frame } from "../core/calendar";
import { BET_TYPES, settle, winningKeys } from "../core/money";
import type { BetType, Horse, RunRecord } from "../core/types";
import { oddsNow } from "./baken";
import { nameOfHorse } from "./bokujo-gamen";
import { MEIBA } from "./data";
import { jockeyName } from "./hito";
import { newName } from "./namae";
import { seeded, shuffle } from "./seed";
import { ageNow } from "./sewa";
import type { RaceResult, WeekRace, World } from "./types";

/** 残す形の1頭。並びは馬番の順：[名前, 性齢, 着順（無ければ0）, 走りの状態, 時計, 上がり, 通過順, 人気, 単勝, 騎手の番号] */
type Uma = [string, string, number, RunRecord["status"], number, number, number[], number, number, string];
type Harai = [BetType, string, number]; // 賭け方、組（馬番）、倍率
type Hozon = [raceId: string, uma: Uma[], harai: Harai[]];

export interface KekkaRow { name: string; sa: string; place: number | null; status: RunRecord["status"]; /** 馬番 */ n?: number; waku?: number; time?: number; margin?: number; last3f?: number; corners: number[]; pop?: number; win?: number; jockey?: string }
/** size=出走頭数、time=勝ち時計、all=全馬の分がある */
export interface KekkaView { rows: KekkaRow[]; size?: number; time?: number; all: boolean; pay: { type: BetType; kumi: string; rate: number }[] }

const SEX = { male: "牡", female: "牝", gelding: "セ" } as const;
const round = (x: number) => Math.round(x * 10) / 10;
const weekKey = (x: { year: number; week: number }) => `${x.year}-${x.week}`;
const graded = (g: string) => /^(G|Jpn)\d$/.test(g);

/** 走り終えたレースを1つ残す。文字にしておくと、毎回の写し（structuredClone）が重くならない */
export function saveKekka(world: World, w: WeekRace, result: RaceResult): void {
  const od = oddsNow(world, w), out = [...w.scratched, ...w.excluded];
  const uma = w.entries.map((e, i): Uma => {
    const h = world.horses[e.horseId]!, status = w.scratched.includes(i) ? "scratch" : w.excluded.includes(i) ? "exclude" : result.status[i]!, ok = status === "ok";
    return [h.name, SEX[h.sex] + ageNow(world, h), result.place[i] ?? 0, status, ok ? round(result.time[i]!) : 0, ok ? round(result.last3f[i]!) : 0, result.corners[i]!.slice(-4), od?.pop[i] ?? 0, od?.win[i] ?? 0, e.jockey ?? ""];
  });
  const harai = !od ? [] : (Object.keys(BET_TYPES) as BetType[]).flatMap(type => {
    const kumi = type === "place" ? result.place.flatMap((p, i) => (p !== null && p <= od.places ? [[i]] : [])) : winningKeys(type, result.place).map(k => k.split("-").map(Number));
    return settle(kumi.map(horses => ({ type, horses, amount: 100 })), result.place, od, out).flatMap((s): Harai[] => (s.odds ? [[type, s.bet.horses.map(i => i + 1).join("-"), s.odds]] : []));
  });
  const all = (world.kekka ??= {}), key = weekKey(world);
  if (!all[key]) for (const k of Object.keys(all)) if (Number(k.split("-")[0]) < world.year - CONFIG.kekka.years) delete all[k];
  all[key] = JSON.stringify([...(all[key] ? JSON.parse(all[key]) as Hozon[] : []), [w.race.id, uma, harai] satisfies Hozon]);
}

const byPlace = (a: KekkaRow, b: KekkaRow) => (a.place ?? 99) - (b.place ?? 99) || (a.n ?? 99) - (b.n ?? 99);

/** 残してあるレース。条件戦は同じ週に同じ名前がいくつもあるので、その馬がいるものを選ぶ */
function saved(world: World, h: Horse, r: RunRecord): KekkaView | undefined {
  const text = world.kekka?.[weekKey(r)], hit = text && (JSON.parse(text) as Hozon[]).find(x => x[0] === r.raceId && x[1].some(u => u[0] === h.name));
  if (!hit) return;
  const [, uma, harai] = hit, time = uma.find(u => u[2] === 1)?.[4];
  return {
    all: true, size: uma.filter(u => u[3] !== "scratch" && u[3] !== "exclude").length, ...(time && { time }), pay: harai.map(([type, kumi, rate]) => ({ type, kumi, rate })),
    rows: uma.map(([name, sa, place, status, t, last3f, corners, pop, win, jockey], i): KekkaRow => ({
      name, sa, place: place || null, status, n: i + 1, waku: frame(i + 1, uma.length), corners,
      ...(t && { time: t, ...(time && place && { margin: round(Math.max(0, t - time)) }) }), ...(last3f && { last3f }), ...(pop && { pop }), ...(win && { win }), ...(jockey && { jockey: jockeyName(jockey) }),
    })).sort(byPlace),
  };
}

/** 馬ごとの戦績から集める。もういない馬の分は出ない。名前だけでは決まらない条件戦は、その馬の分だけ */
function gathered(world: World, h: Horse, r: RunRecord): KekkaView {
  const big = graded(r.grade), named = big || !!r.raceId || !/^(新馬|未勝利|オープン|\d勝クラス)$/.test(r.name);
  const same = (x: RunRecord) => x.name === r.name && x.year === r.year && (x.week === r.week || (big && Math.abs(x.week - r.week) <= 8));
  const rows: KekkaRow[] = [], add = (name: string, sa: string, x: RunRecord) => rows.push({
    name, sa, place: x.place, status: x.status, corners: x.corners.slice(-4), ...(x.waku && { waku: x.waku }), ...(x.place && { margin: round(x.margin) }),
    ...(x.status === "ok" && x.last3f && { last3f: round(x.last3f) }), ...(x.pop && { pop: x.pop }), ...(x.odds && { win: x.odds }), ...(x.jockey && { jockey: jockeyName(x.jockey) }),
  });
  add(h.name, SEX[h.sex] + (h.fixedAge ?? r.year - h.birthYear), r);
  if (named) {
    for (const x of Object.values(world.horses)) { const q = x.id !== h.id && x.records.find(same); if (q) add(x.name, SEX[x.sex] + (x.fixedAge ?? r.year - x.birthYear), q); }
    for (const [id, list] of Object.entries(world.guests ?? {})) { const q = !world.horses[id] && list.find(same), name = q && nameOfHorse(world, id); if (q && name) add(name, "", q); }
  }
  const win = !rows.some(x => x.place === 1) && nameOfHorse(world, r.winner);
  if (win) rows.push({ name: win, sa: "", place: 1, status: "ok", corners: [] });
  const time = big ? world.shiryo?.races[r.raceId]?.find(x => x[0] === r.year)?.[3] : undefined, ran = rows.filter(x => x.status !== "scratch" && x.status !== "exclude").length;
  return { rows: rows.sort(byPlace), ...(r.field && { size: r.field }), ...(time && { time }), all: !!r.field && ran >= r.field, pay: [] };
}

/** 架空馬の条件戦は、着順だけを書き足した走りで、相手の馬がいない（kako.ts）。その走りと食い違わないように、相手を作って並べる。種が同じなので、いつ見ても同じ */
function filled(world: World, h: Horse, r: RunRecord): KekkaView {
  const n = r.field!, key = [world.seed, "kekka", h.id, r.year, r.week] as const, x = seeded(...key), at = r.place! - 1, names = new Set([...MEIBA, ...Object.values(world.horses)].map(m => m.name)), noise = (k: number) => (x() + x() - 1) * k;
  // 勝ち馬との差：自分より上はその差まで、下はその差から。勝った走りは、2着につけた差から
  const up = Array.from({ length: Math.max(0, at - 1) }, () => x() * r.margin).sort((a, b) => a - b);
  let last = at ? r.margin : 0;
  const down = Array.from({ length: n - r.place! }, (_, i) => (last += !at && !i ? r.beat ?? 0.1 : x() * 0.35)), margin = [...(at ? [0, ...up, r.margin] : [0]), ...down].map(round);
  // 番号を1つずつ配る。自分の分は決まっている（人気と、位置取り）
  const deal = (own?: number): number[] => { const rest = shuffle(Array.from({ length: n }, (_, i) => i + 1).filter(v => v !== own), x); return Array.from({ length: n }, (_, i) => (i === at && own ? own : rest.pop()!)); };
  const ban = deal(), pop = deal(r.pop), spot = Array.from({ length: n }, () => x() * n);
  const corners = r.corners.map(own => { // 前のコーナーから少しずつ動く
    const order = spot.map((v, i) => ({ i, v: (spot[i] = Math.max(0, v + noise(1.5))) })).filter(o => o.i !== at).sort((a, b) => a.v - b.v).map(o => o.i);
    order.splice(Math.min(n, Math.max(1, own)) - 1, 0, at);
    return margin.map((_, i) => order.indexOf(i) + 1);
  });
  const rows = margin.map((m, i): KekkaRow => {
    const base = { place: i + 1, status: "ok" as const, n: ban[i]!, waku: frame(ban[i]!, n), margin: m, pop: pop[i]!, corners: corners.map(c => c[i]!) };
    if (i === at) return { ...base, name: h.name, sa: SEX[h.sex] + (r.year - h.birthYear), last3f: r.last3f, corners: r.corners.slice(-4) };
    const o = seeded(...key, i), sex = o() < 0.3 ? "female" : o() < 0.06 ? "gelding" : "male", age = r.year - h.birthYear;
    // 上がり：後ろから来て前と近い馬ほど速い
    const last3f = round(r.last3f + (m - r.margin) * 0.7 - ((base.corners.at(-1) ?? 0) - (r.corners.at(-1) ?? 0)) * 0.08 + (o() - 0.5) * 0.4);
    return { ...base, name: newName(sex === "female", names, o), sa: SEX[sex] + (age <= 3 ? age : Math.max(4, age + Math.floor(o() * 3) - 1)), last3f };
  });
  return { rows, size: n, all: true, pay: [] };
}

/** その馬の1走の、レースの結果。その走りがなければ null */
export function kekkaOf(world: World, horseId: string, run: Pick<RunRecord, "year" | "week" | "name">): KekkaView | null {
  const h = world.horses[horseId], r = h?.records.find(x => x.year === run.year && x.week === run.week && x.name === run.name);
  return h && r ? saved(world, h, r) ?? (h.kind === "fictional" && !r.raceId && !graded(r.grade) && r.field && r.place ? filled(world, h, r) : gathered(world, h, r)) : null;
}
