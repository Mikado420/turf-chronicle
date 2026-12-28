import { CONFIG as C } from "../config"; import { normal } from "./sim"; import type { Runner } from "./sim"; import type { Horse, Policy, Race, StatKey, Stats, TraitKey } from "./types"; import { ageOf, carried } from "./calendar";
type R = () => number; const KEYS: StatKey[] = ["speed", "stamina", "burst", "guts", "power"], TR: TraitKey[] = ["gate", "temper", "nimble", "hand", "wet", "pack"];
export const total = (s: Stats) => KEYS.reduce((a, k) => a + s[k], 0) / 5;
/** 総合力から5つの能力を作る。短い距離向きはスピード、長い距離向きはスタミナへ寄せる */
export function makeStats(level: number, min: number, max: number, r: R, sd = C.statSd, dirt = false): Stats {
  const lean = (0.5 - Math.min(1, Math.max(0, (Math.sqrt(min * max) - 1000) / 2000))) * 12, s = {} as Stats; let m = 0; for (const k of KEYS) m += (s[k] = sd * normal(r)) / 5;
  for (const k of KEYS) s[k] += level - m; s.speed += lean; s.stamina -= lean; if (dirt) s.power += 3; return s; }
export const makeTraits = (r: R) => Object.fromEntries(TR.map(k => [k, normal(r)])) as Record<TraitKey, number>;
export function pickGrowth(r: R): Horse["growth"] { const x = r(), t = C.growth.types; return x < t.early![0] ? "early" : x < t.early![0] + t.normal![0] ? "normal" : "late"; }
/** 年齢による差（全盛期が0） */
export function growthCurve(type: Horse["growth"], age: number): number { const g = C.growth, tp = g.types[type]![1]; return age < tp ? -g.drop * Math.pow(Math.min(1.3, (tp - age) / (tp - g.debut)), g.pow) : -g.decline * (age - tp); }
export function statsNow(h: Horse, year: number, week: number): Stats { if (h.kind === "legend") return h.peak; const d = growthCurve(h.growth, ageOf(h, year) + (week - 1) / 52) + h.trained; return Object.fromEntries(KEYS.map(k => [k, h.peak[k] + d])) as Stats; }
export const letter = (v: number) => C.letters.find(l => v >= l[0])![1];
/** 画面に出す評価。出走数が少ないほど幅が広い（例 "B〜D"）。本当の値は渡さない */
export function rating(v: number, starts: number, seed: number): string { const w = C.ratingSteps.find(s => starts >= s[0])![1], L = C.letters.map(l => l[1]), i = L.indexOf(letter(v)); if (w === 1) return L[i]!; const off = seed % w, a = Math.min(Math.max(0, i - off), L.length - w); return `${L[a]}〜${L[a + w - 1]}`; }
export const stopRisk = (h: Horse) => (h.kind === "legend" && (!C.legendAccidents || h.noAccident) ? 0 : 1 + Math.max(0, h.fatigue - C.fatigue.start) * C.injury.stopRisk);
/** レースの計算に渡す形 */
export function toRunner(h: Horse, race: Race, year: number, week: number, w?: number): Runner { return { stats: statsNow(h, year, week), aptitude: h.aptitude, pref: h.pref, flex: h.flex, fatigue: h.fatigue, wave: h.wave, weightDiff: (w ?? carried(h, race, year)) - (h.sex === "female" ? 56 : 58), bodyWeight: h.body, traits: h.traits }; }
/** 1週進める。abs=通しの週（年×52＋週）、gap=次走までの週 */
export function stepWeek(h: Horse, abs: number, gap: number, r: R): void {
  const F = C.fatigue, p: Policy = h.policy ?? "slow", before = h.fatigue; h.fatigue += abs - h.lastRun <= F.afterWeeks ? F.restAfter : F.rest; if (h.kind === "player") h.fatigue += F.policy[p]!; if (gap >= F.idleGap) h.fatigue += F.idle; h.fatigue = Math.min(100, Math.max(0, h.fatigue));
  const k = C.wave.keep; h.wave = h.wave * k + Math.sqrt(1 - k * k) * normal(r); const g = Math.round((before - h.fatigue) / 6 + normal(r) * 1.5); h.body += g; h.bodyDiff += g; }
/** レースのあと。疲れを足し、馬体重の増減を今回の体重から数え直す */
export function afterRun(h: Horse, g1: boolean): void { const f = g1 ? C.fatigue.runG1 : C.fatigue.run, d = -Math.round((Math.min(100, h.fatigue + f) - h.fatigue) / 6); h.fatigue += f; h.body += d; h.bodyDiff = d; }
/** 月の終わりの育て方の上乗せ。fit=方針が馬に合っているか、tired=疲れが60を超えた週があったか */
export function trainMonth(h: Horse, fit: boolean, tired: boolean): void { const g = C.growth; h.trained = Math.min(g.trainMax, h.trained + (tired ? 0 : fit ? g.trainFit : g.trainMiss)); }
export type Injury = "none" | "light" | "heavy" | "retire";
/** 競走中止・落馬のあと。必ず引退ではなく、無事・軽い・重い・引退に分かれる（after の並び）。割合は、史実の名馬83回のうち44回が復帰し、半分ほどが5週以内だったことから置いた。名馬は史実の日程に従うので引退にしない */
export function afterStop(h: Horse, how: "stop" | "fall", r: R): { type: Injury; rest: number } { const I = C.injury, p = I.after[how]!, u = r(), k = u < p[0]! ? 0 : u < p[0]! + p[1]! ? 1 : u < p[0]! + p[1]! + p[2]! || h.kind === "legend" ? 2 : 3, span = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)); return k === 0 ? { type: "none", rest: 0 } : k === 1 ? { type: "light", rest: span(I.lightRest[0]!, I.lightRest[1]!) } : k === 2 ? { type: "heavy", rest: span(I.longRest[0]!, I.longRest[1]!) } : { type: "retire", rest: 0 }; }
/** 無事に走り終えたあとのケガ */
export function injuryAfterRace(h: Horse, r: R): { type: Injury; rest: number } { const I = C.injury, x = Math.max(0, h.fatigue - C.fatigue.start), u = r(); const ret = h.kind === "legend" ? 0 : Math.max(0, h.fatigue - I.retireFrom) * I.retire; if (u < ret) return { type: "retire", rest: 0 }; if (u < ret + I.heavy[0]! + I.heavy[1]! * x) return { type: "heavy", rest: I.heavyRest }; if (u < ret + I.heavy[0]! + I.heavy[1]! * x + I.light[0]! + I.light[1]! * x) return { type: "light", rest: I.lightRest[0]! + Math.floor(r() * (I.lightRest[1]! - I.lightRest[0]! + 1)) }; return { type: "none", rest: 0 }; }
export function levelForPrice(price: number): number { const t = C.market.price; if (price <= t[0]![0]) return t[0]![1]; for (let i = 1; i < t.length; i++) if (price <= t[i]![0]) return t[i - 1]![1] + ((t[i]![1] - t[i - 1]![1]) * (price - t[i - 1]![0])) / (t[i]![0] - t[i - 1]![0]); return t[t.length - 1]![1]; }
