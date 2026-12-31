import raw from "../data/races.json"; import { CONFIG } from "../config"; import type { Horse, Race } from "./types";
export const RACES = raw as unknown as Race[];
const byWeek = new Map<number, Race[]>(), byId = new Map(RACES.map(r => [r.id, r])); for (const r of RACES) byWeek.set(r.week, [...(byWeek.get(r.week) ?? []), r]);
const RANK = (g: string) => (g.endsWith("1") ? 1 : g.endsWith("2") ? 2 : 3);
export const rank = RANK;
/** その週の重賞。GⅠ・JpnⅠが最後に来る順 */
export const racesOfWeek = (w: number) => [...(byWeek.get(w) ?? [])].sort((a, b) => RANK(b.grade) - RANK(a.grade));
export const raceById = (id: string) => byId.get(id) ?? conditionRaces().find(r => r.id === id);
/** 名前のない条件戦。cls: maiden c1 c2 c3 */
export function conditionRaces(week = 0): Race[] { const n: Record<string, string> = { maiden: "未勝利", c1: "1勝クラス", c2: "2勝クラス", c3: "3勝クラス" }; return Object.entries(CONFIG.conditionPrize).flatMap(([c, p]) => CONFIG.conditionRaces.map(([course, surface, track, distance]) => ({ id: `${c}-${surface[0]}${distance}`, name: n[c]!, grade: c, week, label: "", course, surface, track, distance, direction: course === "東京" ? "left" : "right", max: 16, age: "2+", sex: "any" as const, weight: "fixed" as const, prize1: p }))); }
export const ageOf = (h: Horse, year: number) => h.fixedAge ?? year - h.birthYear;
export const wins = (h: Horse) => h.records.filter(r => r.place === 1).length;
export const classOf = (h: Horse) => ["maiden", "c1", "c2", "c3"][Math.min(3, wins(h))]!;
/** 年齢・性別の条件。愛馬の重賞は1勝以上が必要 */
export function eligible(h: Horse, race: Race, year: number): boolean {
  const a = ageOf(h, year), n = +race.age[0]!, up = race.age.endsWith("+"); if (up ? a < n : a !== n) return false;
  if (race.sex === "female" && h.sex !== "female") return false; if (race.sex === "maleFemale" && h.sex === "gelding") return false;
  return race.grade in CONFIG.conditionPrize ? classOf(h) === race.grade : h.kind !== "player" || wins(h) > 0; }
/** 馬番(1始まり)から枠番 */
export function frame(n: number, size: number): number {
  if (size <= 8) return n;
  const base = Math.floor(size / 8), small = 8 - (size % 8);
  return n <= small * base ? Math.ceil(n / base) : small + Math.ceil((n - small * base) / (base + 1));
}
export const monthOf = (race: Race) =>+(race.label.match(/^(\d+)月/)?.[1] ?? 1);
const CUT: Record<string, number[]> = { a: [3, 3, 2, 2, 1, 1, 1], b: [4, 3, 3, 2, 2, 1, 1], c: [4, 4, 3, 3, 2, 2, 1], d: [5, 4, 4, 3, 3, 2, 2] }; // 3歳の減量 6〜12月
/** 背負う重さ(kg)。est=世間が見た総合力、avg=出走馬の平均、g1=過去1年のGⅠ・JpnⅠ勝ち数 */
export function carried(h: Horse, race: Race, year: number, est = 0, avg = 0, g1 = 0): number {
  const a = ageOf(h, year), f = h.sex === "female", m = monthOf(race); if (a === 2) return m >= 10 ? (f ? 55 : 56) : 55; if (race.age === "3") return f ? 55 : 57;
  let w = f ? 56 : 58; if (a === 3 && m >= 6) { const d = race.distance; w -= CUT[d < 1400 ? "a" : d <= 1600 ? "b" : d < 2200 ? "c" : "d"]![m - 6]!; } else if (a === 3) w -= 4;
  if (race.weight === "handicap") w += Math.max(-CONFIG.handicap.max, Math.min(CONFIG.handicap.max, Math.round((est - avg) * CONFIG.handicap.perPoint * 2) / 2));
  if (race.weight === "allowance") w += Math.min(CONFIG.allowanceG1.max, g1 * CONFIG.allowanceG1.per); return Math.max(49, w); }
/** 出走馬を決める順：優先出走権 → 獲得賞金 */
export const entryOrder = (race: Race) => (a: Horse, b: Horse) => +b.rights.includes(race.id) - +a.rights.includes(race.id) || b.earnings - a.earnings;
export function pickGoing(month: number, r: () => number): number { const p = CONFIG.goingRate.wetMonths.includes(month) ? CONFIG.goingRate.wet : CONFIG.goingRate.base; let x = r(); for (let i = 0; i < 4; i++) if ((x -= p[i]!) < 0) return i; return 0; }
