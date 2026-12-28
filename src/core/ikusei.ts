// 愛馬の育成：疲れ、体質、久々、馬具、月1回の指示。数字は config.ts の ikusei・gear
import { CONFIG } from "../config";
import { ageOf } from "./calendar";
import type { Horse, Policy, SimTrait, StatKey } from "./types";

const I = CONFIG.ikusei;
const KEYS: StatKey[] = ["speed", "stamina", "burst", "guts", "power"];
type Force = Partial<Record<SimTrait, number>>;

/** 疲れの段：0元気 1ふつう 2疲れ気味 3限界 */
export const tsukareStep = (fatigue: number): number => I.steps.filter(x => fatigue >= x).length;

/** 体質の段：0とても丈夫 1丈夫 2ふつう 3弱い 4とても弱い */
export const healthStep = (v: number): number => [80, 74, 66, 60].filter(x => v < x).length;

/** 今の体質。3歳の秋から4歳の春にかけて、若いときの値から大人の値へ移る */
export function healthNow(h: Pick<Horse, "health" | "healthYoung" | "fixedAge" | "birthYear">, abs: number): number {
  if (h.fixedAge !== undefined) return h.health;
  const age = (abs - 1) / 52 - h.birthYear, t = Math.min(1, Math.max(0, (age - I.build.from) / (I.build.to - I.build.from)));
  return h.healthYoung + (h.health - h.healthYoung) * t;
}

/** 1週ぶん疲れを抜いた値。レースのすぐあとは抜けにくく、休養中は早い */
export function recover(h: Horse, abs: number, walk = 1): number { // walk=ウォーキングマシン（休養中だけ）
  const back = I.back[healthStep(healthNow(h, abs))]! * (h.resting ? I.restRate * walk : 1);
  const v = h.fatigue + (abs - h.lastRun <= I.afterWeeks ? I.afterWeek : I.week) * back + (h.resting ? 0 : I.order[h.policy ?? "auto"]!);
  return Math.min(100, Math.max(Math.min(I.floor, h.fatigue), v));
}

/** 走り方。close=接戦、easy=楽勝、trip=遠征（0なし 1国内 2海外） */
export interface Effort { g1: boolean; distance: number; close?: boolean; easy?: boolean; trip?: 0 | 1 | 2 }

/** 1走で増える疲れ */
export function runLoad(h: Horse, abs: number, e: Effort): number {
  const add = (e.g1 ? I.runG1 : I.run) + (e.close ? I.close.add : 0) + (e.easy ? I.easy.add : 0) + (e.distance >= I.long.from ? I.long.add : 0) + I.trip[e.trip ?? 0]!;
  return add * I.gain[healthStep(healthNow(h, abs))]!;
}

/** 走ったあとの疲れと馬体重 */
export function tire(h: Horse, abs: number, e: Effort): void {
  const before = h.fatigue;
  h.fatigue = Math.min(100, before + runLoad(h, abs, e));
  const d = -Math.round((h.fatigue - before) / 6);
  h.body += d; h.bodyDiff = d;
}

/** 久々で落ちる力。一度も走っていない馬には、かからない */
export function layoff(h: Horse, abs: number): number {
  if (h.traits.includes("休み明けに強い") || !h.records.some(r => r.status !== "scratch" && r.status !== "exclude")) return 0;
  return I.layoff.find(([weeks]) => abs - h.lastRun >= weeks)?.[1] ?? 0;
}

/** 馬具を付けたときの個性と、5つの能力への足し引き */
export function gearForce(h: Pick<Horse, "gear" | "temper" | "traits">, base: Force): { traits: Force; stat: number } {
  const G = CONFIG.gear, t: Force = { ...base };
  let stat = 0;
  if (h.gear === "メンコ") {
    if ((t.temper ?? 0) > 0) t.temper = t.temper! * G.calm;
    else if (h.temper === "素直") stat = G.dull;
  } else if (h.gear === "ブリンカー") {
    if (h.temper === "前向き") t.temper = (t.temper ?? 0) + G.push;
    if (t.mood) t.mood = 0;
    if (h.traits.includes("馬群が苦手")) t.pack = (t.pack ?? 0) + G.focus;
  } else if (h.gear === "シャドーロール") {
    if (h.traits.includes("物見癖")) stat = G.look;
    else t.gate = (t.gate ?? 0) + G.slow;
  } else if (h.gear === "リングハミ") {
    if (h.traits.includes("もたれ癖")) t.lean = 0;
    else stat = G.stiff;
  }
  return { traits: t, stat };
}

/** 能力の上乗せ。5つの平均は trainMax、1つは statMax まで */
export function addDrill(h: Horse, key: StatKey, value: number): void {
  const d = (h.drill ??= {}), sum = KEYS.reduce((a, k) => a + (d[k] ?? 0), 0) / 5 + h.trained, now = d[key] ?? 0;
  d[key] = now + Math.max(0, Math.min(value, I.statMax - now, (CONFIG.growth.trainMax - sum) * 5));
}

const AIM: Record<Policy, StatKey[]> = { auto: KEYS, speed: ["speed", "burst"], stamina: ["stamina", "guts", "power"], slow: KEYS, aim: KEYS };

/** 月の終わりの調教。休養中の馬と、疲れのたまった馬は伸びない */
export function drillMonth(h: Horse): void {
  const p = h.policy ?? "auto", M = I.monthly;
  const fit = (p === "speed" && h.aptitude.minDistance < 1800) || (p === "stamina" && h.aptitude.maxDistance >= 2000);
  const mean = (p === "auto" ? M.auto : fit ? M.fit : M.miss) * (h.boost ?? 1);
  if (h.resting || tsukareStep(h.fatigue) >= 3) return; // 飼葉などの効き目は、次に調教できる月まで残す
  delete h.boost;
  for (const k of AIM[p]) addDrill(h, k, (mean * 5) / AIM[p].length);
}

/** その年齢か（週の分も数える） */
export const exactAge = (h: Horse, year: number, week: number): number => ageOf(h, year) + (week - 1) / 52;
