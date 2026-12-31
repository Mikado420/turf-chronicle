// 再現の回。史実の着順を先に決め、部品（history.js＝寄せる補正、settle.ts＝着順に合わせる、bond.ts＝70%とつながり）を run.ts につなぐ
import { rank } from "../core/calendar";
import { course, prepare, simulate, type Runner, type SimResult } from "../core/sim";
// @ts-ignore 型のない部品
import { castRoles, toHistory } from "../core/sim/history.js";
// @ts-ignore
import { CFG } from "../core/sim/race-sim.js";
import { CONFIG } from "../config";
import links from "../data/links.json";
import { holds, MEIJIKKYO, needsOf, relive } from "./bond";
import type { SaigenHorse } from "./data";
import { calendarOf, planOf } from "./koyomi";
import { replay } from "./replay";
import { mix } from "./seed";
import type { Fate } from "./settle";
import type { WeekRace, World } from "./types";

type Rec = Pick<SaigenHorse, "o"> & Partial<SaigenHorse>;
const K = CONFIG.koyomi;
const pastOf = (w: WeekRace, year: number) => planOf(year).races.get(w.race.id)?.past;

/** このレースを史実どおりにするか。周が変われば、抽選もやり直す */
export function isRelive(w: WeekRace, world: World): boolean {
  const past = pastOf(w, world.year), { lap } = calendarOf(world.year);
  return !!past && past.H.some(h => h.id && w.entries.some(e => e.horseId === h.id)) && relive(lap === 1 ? world.seed : world.seed >= 2 ** 32 ? world.seed + lap : mix(world.seed, lap), past.key);
}

const FAR = 10; // これより離れて負けた馬は、ここまでで止める（中継に映るうちにゴールさせる）
/** 着順ごとの秒差。記録のない着順は前後からおぎなう（試作の fateOf と同じ） */
function gaps(rec: (Rec | null)[]): number[] {
  const T: number[] = [0, 0], first = rec.find(h => h?.o === 1);
  for (const h of rec) if (h && h.o > 1 && h.mg != null) T[h.o] = Math.min(h.mg, FAR);
  // 前の着順のほうが大きく離れている、という食い違いは記録の書き間違い。いちばん多く食い違う物から外す
  const at = () => T.map((_, o) => o).filter(o => o > 1 && T[o] !== undefined), odd = (o: number) => at().filter(z => (z - o) * (T[z]! - T[o]!) < 0 && Math.abs(T[z]! - T[o]!) > 0.05).length;
  for (let k = at().reduce((a, o) => (odd(o) >= odd(a) ? o : a), 0); k && odd(k); k = at().reduce((a, o) => (odd(o) >= odd(a) ? o : a), 0)) delete T[k];
  // 2着の記録がないときは、勝ち馬の「2着との差」を使う。ほかの着順の差より大きいものは書き間違いとみなす
  if (T[2] === undefined && first?.mg && first.mg > 0 && !T.slice(3).some(t => t !== undefined && t < first.mg!)) T[2] = Math.min(first.mg, FAR);
  let a = 1;
  for (let o = 2; o <= 30; o++) if (T[o] !== undefined) {
    for (let z = a + 1; z < o; z++) T[z] = T[a]! + ((T[o]! - T[a]!) * (z - a)) / (o - a);
    a = o;
  }
  for (let z = a + 1; z <= 30; z++) T[z] = T[z - 1]! + 0.14;
  for (let z = 2; z <= 30; z++) T[z] = Math.max(T[z]!, T[z - 1]! + 0.03);
  return T;
}

/** 走る前の値と、先に決めた着順。raw＝寄せる前の値（倍率と同じ）。並びは alive の順 */
export function fated(w: WeekRace, world: World, alive: number[], raw: Runner[], risk: number[]): { runners: Runner[]; risk: number[]; fate: Fate } {
  const past = pastOf(w, world.year)!, H = past.H as Rec[], ids = alive.map(i => w.entries[i]!.horseId), N = ids.length, race = { ...w.race, going: w.going };
  const mine = ids.map(id => world.horses[id]!.kind === "player"), rec: (Rec | null)[] = ids.map(id => H.find(h => h.id === id) ?? null);
  // いない馬（代役）の役は、残りの馬のうち強い順に当てる
  const power = (k: number) => Object.values(raw[k]!.stats).reduce((a, b) => a + b, 0), rest = rec.map((_, k) => k).filter(k => !rec[k] && !mine[k]).sort((a, b) => power(b) - power(a));
  const place: number[] = rec.map(h => h?.o ?? 0), used = new Set(place), free: number[] = [], stopped = rec.map((_, k) => k).filter(k => rec[k] && !(rec[k]!.o > 0));
  for (let o = 1; free.length < rest.length + stopped.length; o++) if (!used.has(o)) free.push(o);
  for (const k of stopped) place[k] = free.pop()!;
  rest.forEach((k, i) => { place[k] = free[i]!; rec[k] = H.find(h => !h.id && h.o === place[k]) ?? null; });

  const real = rec.map((h, k) => !!h?.id && ids[k] === h.id);
  const base = raw.map((x, k): Runner => {
    const h = rec[k];
    return !h || h.kg == null ? x : { ...x, pref: h.pref ?? x.pref, flex: h.flex, fatigue: 0, weightDiff: -h.kg - (h.tk ?? 0) };
  });
  // 名馬を前に並べて役を当て、元の並びに戻す
  const line = [...ids.keys()].sort((a, b) => +real[b]! - +real[a]!), m = real.filter(Boolean).length, cast: Runner[] = [...base];
  if (rank(w.race.grade) === 1) (castRoles(line.map(k => base[k]), race, line.map(k => place[k]), (i: number) => i < m, line.slice(0, m).map(k => rec[k]!.p), w.seed) as Runner[]).forEach((x, i) => (cast[line[i]!] = x));
  mine.forEach((own, k) => { if (own) cast[k] = raw[k]!; });

  const calm = { risk: risk.map((x, k) => (mine[k] ? x : 0)) };
  const runners = toHistory(cast, race, rec, place, w.seed, 1, CFG, calm) as Runner[], T = gaps(rec);
  mine.forEach((own, k) => { if (own) runners[k] = raw[k]!; });
  // 途中でやめた馬には、ゴールの時刻を決めない
  const { status } = simulate(prepare(runners, race), w.seed, false, undefined, { risk: calm.risk });
  const goal = place.map((o, k): number | null => (mine[k] || status[k] !== "ok" ? null : T[o]!));
  if (mine.some(Boolean)) { // 愛馬は、寄せない計算での1番手（愛馬のほか）との差をそのまま使う。そこで途中でやめていたら、いちばん後ろ
    const own = simulate(prepare(raw, race), w.seed, false, undefined, { risk }), best = Math.min(...own.time.filter((_, k) => !mine[k] && own.status[k] === "ok")), last = Math.max(...goal.map(g => g ?? 0)) + 1;
    mine.forEach((x, k) => { if (x && status[k] === "ok") goal[k] = own.status[k] === "ok" ? own.time[k]! - best : last; });
  }
  return { runners, risk: calm.risk, fate: { goal, t6: rec.map(h => h?.t6 ?? null), ...(past.tm && { win: past.tm }) } };
}

/** 合わせた走りから、結果の数字（着順・時計・上がり・通過順）を取り直す。w は取消を抜いた並びで渡す */
export function settled(w: WeekRace, res: SimResult): SimResult {
  const rep = replay({ ...w, result: {} as WeekRace["result"] }, true)!, ok = rep.order.filter(i => rep.status[i] === "ok");
  const when = (i: number, s: number) => {
    const k = rep.frames.findIndex(f => f.s[i]! >= s);
    if (k < 1) return k ? Infinity : 0;
    const a = rep.frames[k - 1]!, b = rep.frames[k]!;
    return a.t + ((b.t - a.t) * (s - a.s[i]!)) / Math.max(1e-6, b.s[i]! - a.s[i]!);
  };
  const at = course({ ...w.race, going: w.going }).corners.map(x => x[1]).filter(x => x < rep.D).sort((a, b) => b - a);
  const pos = at.length !== res.pos.length ? res.pos : at.map((x, c) => {
    const t = rep.time.map((_, i) => when(i, rep.D - x));
    return t.map((v, i) => (res.pos[c]![i] ? 1 + t.filter(u => u < v).length : 0));
  });
  return { ...res, order: rep.order, time: rep.time, inquiry: null, ties: ok.slice(1).flatMap((k, i): [number, number][] => (rep.time[k] === rep.time[ok[i]!] ? [[ok[i]!, k]] : [])), pos,
    last3f: res.last3f.map((v, i) => (rep.status[i] === "ok" && rep.D >= 600 ? rep.time[i]! - when(i, rep.D - 600) : v)) };
}

const LINKED = new Set([...Object.values(links.links as Record<string, string[]>).flat(), ...Object.values(MEIJIKKYO).flat().flatMap(needsOf), ...Object.keys(MEIJIKKYO).map(k => k.replace("|", ""))]); // 名実況のあるレースは、CMの字幕でも使う
/** 名馬全頭が史実の着順で終わったか */
export const matches = (w: WeekRace, year: number): boolean => (pastOf(w, year)?.H ?? []).every(h => !h.id || !(h.o > 0) || w.result?.place[w.entries.findIndex(e => e.horseId === h.id)] === h.o);

/** 史実どおりに終わったレースを World に残す。鍵は、ゲームの年＋レース名 */
export function remember(w: WeekRace, world: World): void {
  const past = pastOf(w, world.year);
  if (past && matches(w, world.year)) (world.asHistory ??= []).push(world.year + past.key.slice(4));
}
/** 年の替わり目：前の年より古い分は、つながりに要るレースだけ残す。1周より前は捨てる */
export function forget(world: World): void {
  world.asHistory = world.asHistory?.filter(x => {
    const y = Number(x.slice(0, 4));
    return y >= world.year - 1 || (y > world.year - K.lap && LINKED.has(calendarOf(y).year + x.slice(4)));
  });
}
/** そのレースが史実どおりに終わったか。race は "1999有馬記念" の形で、今の周の年として見る。ゲームより前の年は史実のまま */
export const happened = (world: World, race: string): boolean => {
  const year = Number(race.slice(0, 4)), shift = world.year - calendarOf(world.year).year;
  return year < K.first || !!world.asHistory?.includes(year + shift + race.slice(4));
};
/** つながりの前提がすべて史実どおりに終わったか */
export const holdsIn = (world: World, race: string): boolean => holds(race, x => happened(world, x));
