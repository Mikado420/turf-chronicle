// 愛馬のケガ7種と、前触れの「脚部不安」。架空馬と名馬は horse.ts の軽い計算のまま
import { CONFIG } from "../config";
import { tsukareStep } from "./ikusei";
import type { Horse } from "./types";

const K = CONFIG.kega;
type R = () => number;
export const HEAVY = Object.keys(K.heavy);
export interface Kega { type: string; weeks: number; retire: boolean }

const span = ([a, b]: readonly number[], r: R) => a! + Math.floor(r() * (b! - a! + 1));

/** 休む週と引退を決めて、馬に書き込む */
export function injure(h: Horse, type: string, abs: number, r: R): Kega {
  const heavy = K.heavy[type], weeks = span((heavy ?? K.light[type] ?? K.fever).rest, r), retire = !!heavy && r() < heavy.retire;
  if (type === "屈腱炎") h.tendon = true;
  delete h.leg;
  if (retire) h.retired = true;
  else if (heavy) (h.serious ??= []).push(abs);
  h.hurt = { type, weeks };
  h.restUntil = Math.max(h.restUntil, abs + weeks);
  return { type, weeks, retire };
}

/** 無事に走り終えたあと。h.fatigue は、このレースの疲れを足す前の値で呼ぶ */
export function kegaAfterRun(h: Horse, age: number, abs: number, r: R): Kega | null {
  if (h.leg) { // 前触れのまま走った
    const type = h.leg.type;
    delete h.leg;
    if (r() < K.hit) return injure(h, type, abs, r);
  }
  const mult = K.mult[tsukareStep(h.fatigue)]!;
  for (const type of HEAVY) {
    const p = K.heavy[type]!.rate * mult * (type === "屈腱炎" && h.tendon ? K.recur : 1);
    if (r() < p * (1 - K.sign)) return injure(h, type, abs, r);
    if (!h.leg && r() < (p * K.sign) / K.hit) h.leg = { type, from: abs };
  }
  for (const [type, x] of Object.entries(K.light)) if (r() < x.rate && (x.until === undefined || age < x.until)) return injure(h, type, abs, r);
  return null;
}

/** レースの途中でやめたとき。無事・軽い・重いに分かれる（割合は afterStop と同じ） */
export function kegaAfterStop(h: Horse, how: "stop" | "fall", abs: number, r: R): Kega | null {
  const p = CONFIG.injury.after[how]!, u = r();
  return u < p[0]! ? null : injure(h, u < p[0]! + p[1]! ? "筋肉痛" : "骨折", abs, r);
}

/** 出走の直前の熱発。その週のレースを取り消す */
export const hasFever = (r: R): boolean => r() < K.fever.rate;

/** 週の初め。休みが明けたら、休養とケガの印を外す */
export function wake(h: Horse, abs: number): void {
  if (h.restUntil > abs) return;
  delete h.resting; delete h.hurt;
}
