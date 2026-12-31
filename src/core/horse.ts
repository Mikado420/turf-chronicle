import { CONFIG as C } from "../config"; import { normal } from "./sim"; import type { Runner } from "./sim"; import { BAD_TRAITS, GOOD_TRAITS, type GrowthType, type Horse, type Race, type SimTrait, type StatKey, type Stats, type Style, type Temper, type TraitName } from "./types"; import { ageOf, carried } from "./calendar"; import { gearForce, layoff, recover, tsukareStep } from "./ikusei";
type R = () => number; const KEYS: StatKey[] = ["speed", "stamina", "burst", "guts", "power"];
export const total = (s: Stats) => KEYS.reduce((a, k) => a + s[k], 0) / 5;
/** 総合力から5つの能力を作る。短い距離向きはスピード、長い距離向きはスタミナへ寄せる */
export function makeStats(level: number, min: number, max: number, r: R, sd = C.statSd, dirt = false): Stats {
  const lean = (0.5 - Math.min(1, Math.max(0, (Math.sqrt(min * max) - 1000) / 2000))) * 12, s = {} as Stats; let m = 0; for (const k of KEYS) m += (s[k] = sd * normal(r)) / 5;
  for (const k of KEYS) s[k] += level - m; s.speed += lean; s.stamina -= lean; if (dirt) s.power += 3; return s; }
const PAIRS = [["右回り巧者", "右回りが苦手"], ["左回り巧者", "左回りが苦手"], ["小回り巧者", "小回りが苦手"], ["大舞台に強い", "大歓声が苦手"], ["勢いに乗る", "負け癖"], ["休み明けに強い", "休み明けが苦手"], ["冬場に強い", "冬場が苦手"], ["夏場に強い", "夏場が苦手"], ["遠征に強い", "遠征が苦手"], ["ロケットスタート", "出遅れ癖"], ["馬群を割る", "馬群が苦手"]];
/** 反対の特性か。同時には持てない */
export const opposite = (a: string, b: string) => PAIRS.some(p => p.includes(a) && p.includes(b) && a !== b);
/** 割合の表から1つ選ぶ */
const draw = <K extends string>(t: Record<K, number>, r: R): K => { const k = Object.keys(t) as K[]; let u = r(); return k.find(x => (u -= t[x]) < 0) ?? k[k.length - 1]!; };
/** 生まれつきの特性（0〜2つ） */
export function makeTraits(r: R): TraitName[] { const n = +draw(Object.fromEntries(C.traits.innate.map((v, i) => [i, v])), r), all = [...GOOD_TRAITS.filter(t => t !== "○○巧者"), ...BAD_TRAITS] as TraitName[], out: TraitName[] = []; while (out.length < n) { const t = all[Math.floor(r() * all.length)]!; if (!out.includes(t) && !out.some(x => opposite(x, t))) out.push(t); } return out; }
export const pickTemper = (r: R): Temper => draw(C.temper as Record<Temper, number>, r);
/** 特性と気性を、レースの計算の個性に変える。書いていない特性の効き目はまだない */
export function traitValues(h: Pick<Horse, "traits" | "temper">): Partial<Record<SimTrait, number>> { return Object.assign({}, ...h.traits.map(t => C.traitForce[t]), C.temperForce[h.temper]); }
/** 脚質から、前へ行く好みと自在さ */
export function styleParts(s: Style): { pref: number; flex?: number } { const [pref, flex] = C.styles[s]!; return flex ? { pref, flex } : { pref }; }
export const styleOf = (h: { pref: number; flex?: number }): Style => h.pref >= 3.5 ? "大逃げ" : h.flex === 2 ? "自在" : h.flex ? h.pref >= 1.5 ? "自在先行" : "自在差し" : (["追込", "差し", "先行", "逃げ"] as const)[Math.min(3, Math.round(h.pref))]!;
export const pickGrowth = (r: R): { growth: GrowthType; long: boolean } => ({ growth: draw(Object.fromEntries(Object.entries(C.growth.types).map(([k, t]) => [k, t.share])) as Record<GrowthType, number>, r), long: r() < C.growth.longShare });
/** 成長の型の言葉（lines.json の growth の鍵） */
export const growthLine = (g: GrowthType) => (g === "早熟" || g === "早め" ? "early" : g === "普通" ? "normal" : "late");
/** 年齢による差（全盛期が0）。強くなりきると、しばらく続いてから衰える。long=成長力 */
export function growthCurve(type: GrowthType, age: number, long = false): number { const g = C.growth, t = g.types[type]!, [years, fall] = long ? t.long : t.plain; return age < t.peak ? -g.drop * Math.pow(Math.min(1.3, (t.peak - age) / (t.peak - g.debut)), g.pow) : -fall * Math.max(0, age - t.peak - years); }
export function statsNow(h: Horse, year: number, week: number): Stats { if (h.fixedAge !== undefined) return h.peak; const d = growthCurve(h.growth, ageOf(h, year) + (week - 1) / 52, h.long) + h.trained; return Object.fromEntries(KEYS.map(k => [k, h.peak[k] + d + (h.drill?.[k] ?? 0)])) as Stats; }
export const letter = (v: number) => C.letters.find(l => v >= l[0])![1];
/** 画面に出す評価。出走数が少ないほど幅が広い（例 "B〜D"）。本当の値は渡さない */
export function rating(v: number, starts: number, seed: number): string { const w = C.ratingSteps.find(s => starts >= s[0])![1], L = C.letters.map(l => l[1]), i = L.indexOf(letter(v)); if (w === 1) return L[i]!; const off = seed % w, a = Math.min(Math.max(0, i - off), L.length - w); return `${L[a]}〜${L[a + w - 1]}`; }
export const stopRisk = (h: Horse) => (h.kind === "legend" && (!C.legendAccidents || h.noAccident) ? 0 : Math.min(h.kind === "player" ? C.kega.stopMax : Infinity, 1 + Math.max(0, h.fatigue - C.fatigue.start) * C.injury.stopRisk));
/** レースの計算に渡す形。愛馬は、疲れ気味からだけ疲れが響き、久々・馬具・仕上げが加わる */
export function toRunner(h: Horse, race: Race, year: number, week: number, w?: number): Runner {
  const run: Runner = { stats: statsNow(h, year, week), aptitude: h.aptitude, pref: h.pref, flex: h.flex, fatigue: h.fatigue, wave: h.wave, weightDiff: (w ?? carried(h, race, year)) - (h.sex === "female" ? 56 : 58), bodyWeight: h.body, traits: traitValues(h) };
  if (h.kind !== "player") return run;
  const gear = gearForce(h, run.traits!), down = gear.stat - layoff(h, year * 52 + week);
  return { ...run, traits: gear.traits, fatigue: tsukareStep(h.fatigue) >= 2 ? h.fatigue : 0, wave: h.wave + (h.policy === "aim" ? C.wave.aim : 0) + (h.tune ?? 0), stats: down ? Object.fromEntries(KEYS.map(k => [k, run.stats[k] + down])) as Stats : run.stats }; }
/** 1週進める。abs=通しの週（年×52＋週）。愛馬の疲れは ikusei.ts */
export function stepWeek(h: Horse, abs: number, r: R, walk = 1): void {
  const F = C.fatigue, before = h.fatigue; h.fatigue = h.kind === "player" ? recover(h, abs, walk) : Math.min(100, Math.max(0, h.fatigue + (abs - h.lastRun <= F.afterWeeks ? F.restAfter : F.rest)));
  const k = C.wave.keep; h.wave = h.wave * k + Math.sqrt(1 - k * k) * normal(r); const g = Math.round((before - h.fatigue) / 6 + normal(r) * 1.5); h.body += g; h.bodyDiff += g; }
/** レースのあと。疲れを足し、馬体重の増減を今回の体重から数え直す */
export function afterRun(h: Horse, g1: boolean): void { const f = g1 ? C.fatigue.runG1 : C.fatigue.run, d = -Math.round((Math.min(100, h.fatigue + f) - h.fatigue) / 6); h.fatigue += f; h.body += d; h.bodyDiff = d; }
export type Injury = "none" | "light" | "heavy" | "retire";
/** 競走中止・落馬のあと。必ず引退ではなく、無事・軽い・重い・引退に分かれる（after の並び）。割合は、史実の名馬83回のうち44回が復帰し、半分ほどが5週以内だったことから置いた。名馬は史実の日程に従うので引退にしない */
export function afterStop(h: Horse, how: "stop" | "fall", r: R): { type: Injury; rest: number } { const I = C.injury, p = I.after[how]!, u = r(), k = u < p[0]! ? 0 : u < p[0]! + p[1]! ? 1 : u < p[0]! + p[1]! + p[2]! || h.kind === "legend" ? 2 : 3, span = (a: number, b: number) => a + Math.floor(r() * (b - a + 1)); return k === 0 ? { type: "none", rest: 0 } : k === 1 ? { type: "light", rest: span(I.lightRest[0]!, I.lightRest[1]!) } : k === 2 ? { type: "heavy", rest: span(I.longRest[0]!, I.longRest[1]!) } : { type: "retire", rest: 0 }; }
/** 無事に走り終えたあとのケガ */
export function injuryAfterRace(h: Horse, r: R): { type: Injury; rest: number } { const I = C.injury, x = Math.max(0, h.fatigue - C.fatigue.start), u = r(); const ret = h.kind === "legend" ? 0 : Math.max(0, h.fatigue - I.retireFrom) * I.retire; if (u < ret) return { type: "retire", rest: 0 }; if (u < ret + I.heavy[0]! + I.heavy[1]! * x) return { type: "heavy", rest: I.heavyRest }; if (u < ret + I.heavy[0]! + I.heavy[1]! * x + I.light[0]! + I.light[1]! * x) return { type: "light", rest: I.lightRest[0]! + Math.floor(r() * (I.lightRest[1]! - I.lightRest[0]! + 1)) }; return { type: "none", rest: 0 }; }
export function levelForPrice(price: number): number { const t = C.market.price; if (price <= t[0]![0]) return t[0]![1]; for (let i = 1; i < t.length; i++) if (price <= t[i]![0]) return t[i - 1]![1] + ((t[i]![1] - t[i - 1]![1]) * (price - t[i - 1]![0])) / (t[i]![0] - t[i - 1]![0]); return t[t.length - 1]![1]; }
