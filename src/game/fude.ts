// ニュースの文を書く道具：言い回しの回し方、馬の肩書き、着差の言い方、2頭の過去の対戦
// 書かないもの：異名、隠す値、実在の人の言葉や評価、亡くなったこと・事故
import { ageOf } from "../core/calendar";
import type { Horse, RunRecord } from "../core/types";
import { mix } from "./seed";
import type { NewsArticle, World } from "./types";

export interface Item extends NewsArticle { key: string; score: number; keep?: boolean /* 10大ニュースの候補 */ }

/** 同じ号の中で、同じ言い回しと同じ切り口をくり返さないための控え */
export interface Fude { (key: string, list: string[]): string; tags: Map<string, number> }
export function fudeOf(world: World): Fude {
  const n = new Map<string, number>(), f = ((key: string, list: string[]) => { const k = n.get(key) ?? mix(world.year, world.week, key) % 997; n.set(key, k + 1); return list[k % list.length]!; }) as Fude;
  f.tags = new Map();
  return f;
}
/** 話の種。tag=切り口、p=面白さ、t=文 */
export interface Tane { tag: string; p: number; t: string }
/** 面白い順に n 個。この号で使った切り口は後回し */
export function erabu(f: Fude, list: (Tane | false | undefined | null | "")[], n: number, min = 0): Tane[] {
  const a = list.filter((x): x is Tane => !!x && !!x.t), out: Tane[] = [];
  while (out.length < n) {
    const best = a.filter(x => !out.some(o => o.tag === x.tag)).map(x => ({ x, p: x.p - (f.tags.get(x.tag) ?? 0) * 12 })).sort((p, q) => q.p - p.p)[0];
    if (!best || best.p < min) break;
    out.push(best.x); f.tags.set(best.x.tag, (f.tags.get(best.x.tag) ?? 0) + 1);
  }
  return out;
}

const GRADE: Record<string, number> = { G1: 100, Jpn1: 90, G2: 70, Jpn2: 65, G3: 55, Jpn3: 50, OP: 30, L: 30 };
export const gradeScore = (g: string): number => GRADE[g] ?? 10;
export const gradeText = (g: string): string => g.replace(/^(G|Jpn)(\d)$/, (_, a, n) => a + ["Ⅰ", "Ⅱ", "Ⅲ"][+n - 1]);
export const graded = (r: { grade: string }) => /^(G|Jpn)\d$/.test(r.grade);
export const top = (r: { grade: string }) => r.grade === "G1" || r.grade === "Jpn1";
export const ran = (h: Horse): RunRecord[] => h.records.filter(r => r.status === "ok" || r.status === "stop" || r.status === "fall");
export const winsOf = (h: Horse): RunRecord[] => ran(h).filter(r => r.place === 1);
export const ownerName = (world: World, id?: string): string => world.owners.find(o => o.id === id)?.name ?? "";
export const surf = (s: string) => (s === "turf" ? "芝" : "ダート");
const SEX = { male: "牡", female: "牝", gelding: "セ" } as const;
export const sexAge = (h: Horse, year: number) => `${SEX[h.sex as keyof typeof SEX] ?? ""}${ageOf(h, year)}`;
export const who = (world: World, h: Horse) => (h.kind === "player" ? `${ownerName(world, h.ownerId)}さんの${h.name}` : h.name);
export const sec = (t: number) => t.toFixed(1).replace(".", "秒");
export const weeksBetween = (a: { year: number; week: number }, b: { year: number; week: number }) => (b.year - a.year) * 52 + b.week - a.week;
export const tally = (a: RunRecord[]) => `${a.length}戦${a.filter(r => r.place === 1).length}勝`;
export const cornersOf = (r: RunRecord) => r.corners.filter(c => c > 0);
export const same = (a: RunRecord, b: RunRecord) => a.year === b.year && a.week === b.week && a.name === b.name;

/** 着差を文にする */
export const gapText = (m: string): string => (m === "大差" ? "大" : /^\d/.test(m) ? `${m.replace(" ", "と")}馬身` : m || "ハナ");
export const lengths = (m: string): number => (m === "大差" ? 12 : /^\d/.test(m) ? parseFloat(m) || 0 : 0);
/** 秒の差。0秒1より小さければ「わずかな差」 */
export const secGap = (t: number) => (t < 0.05 ? "わずかな" : `${sec(t)}`);

export type Style = "nige" | "mae" | "naka" | "ushiro";
export const styleOf = (c: number[], n: number): Style => (!c.length ? "naka" : c[0] === 1 && c.at(-1) === 1 ? "nige" : c.at(-1)! <= Math.max(3, n * 0.3) ? "mae" : c.at(-1)! <= n * 0.62 ? "naka" : "ushiro");

const short = (n: string) => n.replace(/（.*?）/g, "").replace("日本ダービー", "ダービー");
/** 「桜花賞馬エルプス」「GⅠ3勝のハイセンス」。until を書けば、その走りより前の勝ちだけで決める */
export function crown(h: Horse, until?: RunRecord): string {
  const all = winsOf(h), i = until ? all.findIndex(r => same(r, until)) : -1, w = (i >= 0 ? all.slice(0, i) : all).filter(top), g1 = w.filter(r => r.grade === "G1");
  if (["皐月賞", "日本ダービー", "菊花賞"].every(n => w.some(r => r.name === n))) return "三冠馬";
  if (g1.length >= 3) return `GⅠ${g1.length}勝の`;
  const r = g1.at(-1) ?? w.at(-1), n = r ? short(r.name) : "";
  return !n ? "" : /[賞念ー]$|オークス$/.test(n) ? `${n}馬` : `${n}の勝ち馬`;
}
export const crownName = (world: World, h: Horse, until?: RunRecord) => { const c = crown(h, until); return h.kind === "player" ? who(world, h) : c + h.name; };

/** 走りの前まで続いていた、勝ち（負け）の数 */
export function streakAt(h: Horse, r: RunRecord): { win: number; lose: number; prev?: RunRecord; back: number } {
  const a = ran(h), i = a.findIndex(x => same(x, r)), prev = a[i - 1];
  let win = 0, lose = 0;
  while (i - win >= 0 && a[i - win]!.place === 1) win++;
  while (i - 1 - lose >= 0 && a[i - 1 - lose]!.place !== 1) lose++;
  return { win, lose, back: prev ? weeksBetween(prev, r) : 0, ...(prev && { prev }) };
}
/** 2頭がその前にいちばん近く戦ったレース */
export function mae(a: Horse, b: Horse, before?: RunRecord): { a: RunRecord; b: RunRecord } | undefined {
  for (const r of [...ran(a)].reverse()) {
    if (before && weeksBetween(r, before) <= 0) continue;
    const q = b.records.find(x => same(x, r) && x.status === "ok");
    if (q?.place && r.place && r.status === "ok" && graded(r)) return { a: r, b: q };
  }
  return undefined;
}
export const placeText = (r: RunRecord) => (r.status === "ok" && r.place ? `${r.place}着` : "途中で走るのをやめる結果");
/** 「約5か月ぶり」 */
export const months = (weeks: number) => `約${Math.max(1, Math.round(weeks / 4.35))}か月`;
