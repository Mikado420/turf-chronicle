// 架空馬の過去の戦績。架空馬は重賞しか走らせないので、出走が決まったときに、その前の走り（条件戦・オープン）を強さに合わせて書き足す
import { CONFIG } from "../config";
import { RACES, ageOf, conditionRaces, eligible, racesOfWeek, rank, wins } from "../core/calendar";
import { statsNow, total } from "../core/horse";
import { prize } from "../core/money";
import { normal } from "../core/sim";
import type { Horse, RunRecord } from "../core/types";
import { absWeek, pickIndex, seeded } from "./seed";
import type { World } from "./types";

const P = CONFIG.rivals.past, C = CONFIG.rivals;
type R = () => number;
const CLASSES = ["maiden", "c1", "c2", "c3"], NAMES = Object.fromEntries(conditionRaces().map(r => [r.grade, r.name]));
const split = (abs: number) => ({ year: Math.floor((abs - 1) / 52), week: ((abs - 1) % 52) + 1 });
const between = ([lo, hi]: readonly number[], r: R) => lo! + Math.floor(r() * (hi! - lo! + 1));
/** 実際にある競馬場と距離の組 */
const COURSES = [...new Map(RACES.filter(r => +r.age[0]! < 5).map(r => [`${r.course}${r.surface}${r.distance}`, { course: r.course, surface: r.surface, distance: r.distance }])).values()];
const placeKey = (x: { year: number; week: number; name: string; place: number | null }) => `${x.year}|${x.week}|${x.name}|${x.place}`;

/** 1走分。強さと相手の強さから、着順・着差・上がり・位置取り・人気を決める。near=相手の平均よりここまでしか強くないことにする */
function run(h: Horse, abs: number, won: number, taken: Set<string>, r: R, near = Infinity): { record: RunRecord; prize1: number } {
  const { year, week } = split(abs), real = total(statsNow(h, year, week)), surface = h.aptitude.dirt > h.aptitude.turf ? "dirt" as const : "turf" as const;
  const cls = CLASSES[won], suits = (x: { surface: string; distance: number }) => x.surface === surface && x.distance >= h.aptitude.minDistance && x.distance <= h.aptitude.maxDistance;
  // 世界が始まる前の年だけは、重賞も走っている（始まったあとの重賞は、出走馬が決まっているため）
  const big = !cls && year < CONFIG.koyomi.first && r() < P.graded ? racesOfWeek(week).filter(x => suits(x) && eligible(h, x, year)) : [], race = big[Math.floor(r() * big.length)];
  const places = COURSES.filter(suits), at = race ?? places[Math.floor(r() * places.length)] ?? { course: surface === "dirt" ? "中山" : "東京", surface, distance: Math.round((h.aptitude.minDistance + h.aptitude.maxDistance) / 400) * 200 };
  const level = race ? P.level[`g${rank(race.grade)}`]! : P.level[cls ?? "op"]!, field = between(P.field, r), power = Math.min(real, level + near);
  const mine = power + normal(r) * P.noise, rivals = Array.from({ length: field - 1 }, () => { const real = level + normal(r) * P.spread; return { real, day: real + normal(r) * P.noise }; });
  const best = Math.max(...rivals.map(x => x.day)), sec = P.sec * (at.distance / 1800);
  let place = 1 + rivals.filter(x => x.day > mine).length;
  const name = race?.name ?? (cls ? (won === 0 && !h.records.length ? "新馬" : NAMES[cls]!) : "オープン");
  if (race) while (place < field && taken.has(placeKey({ year, week, name, place }))) place++; // 同じレースの同じ着順は1頭だけ
  const seen = power + normal(r) * P.guess, late = P.last3f[surface] + (at.distance - 1600) / 2000 - (mine - level) * 0.06 + (h.pref - 1.5) * 0.25 + normal(r) * 0.35;
  const spot = () => Math.min(field, Math.max(1, Math.round(1 + (field - 1) * Math.min(1, Math.max(0, (3 - h.pref) / 3.4 + normal(r) * 0.08))))), first = spot(), turns = at.distance < 1500 ? 2 : at.distance < 2000 ? 3 : 4;
  const record: RunRecord = {
    raceId: "", name, grade: race?.grade ?? cls ?? "", year, week, surface, distance: at.distance, place, status: "ok",
    margin: place === 1 ? 0 : Math.round(Math.min(4.5, Math.max(0.1, (best - mine) * sec)) * 10) / 10,
    corners: Array.from({ length: turns }, (_, k) => Math.min(field, Math.max(1, first + (k ? Math.round(normal(r) * 0.8) : 0)))), last3f: Math.round(late * 10) / 10, last3fRank: 0,
    course: at.course, going: pickIndex(P.going, r), field, pop: 1 + rivals.filter(x => x.real > seen).length, ...(place === 1 && { beat: Math.round(Math.max(0, (mine - best) * sec) * 10) / 10 }),
  };
  if (race) taken.add(placeKey(record));
  return { record, prize1: race?.prize1 ?? (cls ? CONFIG.conditionPrize[cls]! : P.openPrize) };
}

const DEBUT = /新馬|未勝利|未出走|メイクデビュー/;
/** 名馬で、元の記録にデビューのころが無いもの（約1,230頭のうち95頭）に、最初の記録より前の走りを足して5走にする。強さと、ある記録は変えない */
function fillLegend(world: World, h: Horse, now: number): void {
  const old = h.records, first = old[0], miss = P.enough - old.length;
  if (miss <= 0 || old.some(r => DEBUT.test(r.name))) return;
  const r = seeded(world.seed, h.id, "past"), from = absWeek({ year: h.birthYear + 2, week: P.debut }), weeks: number[] = [];
  for (let at = (first ? absWeek(first) : now) - between(P.gap, r); at >= from && weeks.length < miss; at -= between(P.gap, r)) weeks.unshift(at);
  if (!weeks.length) return;
  const need = Math.min(weeks.length, ageOf(h, world.year) <= 2 ? 1 : 2); // 重賞に出るまでに勝っている
  let made: RunRecord[] = [], money = 0;
  for (let k = 0; k < 30; k++) {
    made = []; money = 0; let won = 0;
    for (const at of weeks) { const x = run({ ...h, records: made }, at, won, new Set(), r, P.near); made.push(x.record); won += +(x.record.place === 1); if (x.record.place! <= 5) money += prize(x.prize1, x.record.place!, 0).gross; }
    if (won >= need && won <= need + 1) break; // 勝ちすぎの戦績にもしない
  }
  h.records = [...made, ...old]; h.earnings += money;
  if (!first) h.lastRun = Math.max(h.lastRun, weeks.at(-1)!);
}

/** 出走する架空馬に、足りない過去の戦績を書き足す。強さ・ケガ・出られるレースは変えない */
export function fillPast(world: World, field: Horse[]): void {
  const now = absWeek(world); let taken: Set<string> | undefined;
  for (const h of field) {
    if (h.kind === "legend") fillLegend(world, h, now);
    if (h.kind !== "fictional") continue;
    const last = h.records.at(-1), age = ageOf(h, world.year), r = seeded(world.seed, now, h.id, "past"), from = absWeek({ year: h.birthYear + 2, week: P.debut });
    if (last && h.records.length >= P.enough && now - absWeek(last) < P.long) continue;
    // 前に走った週から、間隔をあけて今週の前まで。はじめての馬は、デビューまでさかのぼる
    const start = last ? Math.max(absWeek(last) + C.minGap + 1, h.restUntil + 1) : from, count = last ? 1 : between(P.runs[Math.min(5, age)]!, r), weeks: number[] = [];
    for (let at = now - between(P.gap, r); at >= start && weeks.length < count; at -= r() < P.breakRate ? between(P.break, r) : between(P.gap, r)) weeks.unshift(at);
    if (!weeks.length && !last && now - C.minGap >= from) weeks.push(now - C.minGap);
    if (!weeks.length) continue;
    taken ??= new Set(Object.values(world.horses).flatMap(x => x.records.filter(q => q.place && q.year < CONFIG.koyomi.first && /^(G|Jpn)/.test(q.grade)).map(placeKey)));
    const old = h.records, need = last ? 0 : Math.min(weeks.length, age <= 3 ? 1 : 2); // 重賞に出る馬なので、勝ち星が足りない戦績は作り直す
    for (let k = 0; ; k++) {
      const mark = new Set(taken); let won = wins(h), money = 0;
      h.records = [...old];
      for (const at of weeks) { const x = run(h, at, won, mark, r); h.records.push(x.record); won += +(x.record.place === 1); if (x.record.place! <= 5) money += prize(x.prize1, x.record.place!, 0).gross; }
      if (won < need && k < 30) continue;
      taken = mark; h.earnings += money; break;
    }
    h.lastRun = Math.max(h.lastRun, weeks.at(-1)!);
  }
}
