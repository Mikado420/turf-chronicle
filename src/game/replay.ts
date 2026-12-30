// 終わったレースを同じ種で走らせ直し、観戦で使う位置を取り出す。着順やタイムは計算のまま、見せる走りだけを flow.ts でなめらかに直す
import { course, prepare, simulate, type SimEvent } from "../core/sim";
// @ts-ignore 型のない部品
import { CFG } from "../core/sim/race-sim.js";
import { flow } from "./flow";
import { settle, type Fate } from "./settle";
import type { WeekRace } from "./types";

/** s と d の並びは 0 からの馬番。出ていない馬は NaN */
export interface Replay {
  D: number; run: number; R: number; left: boolean; straight: number;
  corner3: number; corner4: number; // 通過する地点（進んだ距離）
  alive: number[]; order: number[]; time: number[]; status: ("ok" | "stop" | "fall")[]; events: SimEvent[];
  frames: { t: number; s: number[]; d: number[] }[]; end: number;
}

export function replay(w: WeekRace, plain = false, fate: Fate | undefined = w.input?.fate): Replay | null { // plain=true は、直す前の計算どおりの位置（確認用）
  if (!w.input || !w.result) return null;
  const n = w.entries.length, alive = w.entries.map((_, i) => i).filter(i => !w.scratched.includes(i) && !w.excluded.includes(i));
  const race = { ...w.race, going: w.going }, { runners, risk } = structuredClone(w.input);
  const res = simulate(prepare(runners, race), w.seed, true, w.input.v ? undefined : { ...CFG, ease: 0 }, { risk });
  const spread = <T>(v: ArrayLike<T>, empty: T): T[] => { const a = Array<T>(n).fill(empty); alive.forEach((i, k) => (a[i] = v[k]!)); return a; };
  const c = course(race), back = (k: number) => alive[k]!;
  // 直線の長さは、向こう正面がある長い距離の形から取る
  const far = course({ ...race, distance: 4000 }).corners, at = (no: number) => far.find(x => x[0] === no)?.[1] ?? 0;
  const passed = (no: number, fallback: number) => { const m = c.corners.filter(x => x[0] === no).map(x => x[1]); return c.D - (m.length ? Math.min(...m) : fallback); };
  let time = spread(res.time, 0); const status = spread(res.status, "ok" as const), events = res.events.map(e => ({ ...e, i: back(e.i), ...(e.by !== undefined && { by: back(e.by) }),
    ...(e.type === "boxed" && { t: res.trace!.find(f => f.s[e.i]! >= e.s)?.t ?? e.t }) })); // 前が塞がったのは直線。計算の記録は時刻が0なので、場所から求める
  let raw = res.trace!.map(f => ({ t: f.t, s: spreadOut(spread(f.s, NaN), f.t), d: spread(f.d, NaN) })); if (fate) { const x = settle(raw, c.D, time, fate); raw = x.frames; time = x.time; for (const e of events) e.t = x.when(e.t); } const frames = plain ? raw : flow(raw, { D: c.D, alive, time, status, events });
  return {
    D: c.D, left: c.left, ...(far.length ? { run: c.run, R: c.R, straight: Math.max(c.run, at(2) - at(3)) } : { run: c.D + 30, R: 60, straight: c.D + 90 }), // 直線だけのコースは、長い直線の輪として描く
    corner3: passed(3, Math.min(c.D, c.run + Math.PI * Math.max(0, c.R))), corner4: passed(4, 600),
    alive, order: fate ? res.order.map(back).sort((a, b) => (status[a] === "ok" ? time[a]! : 1e9) - (status[b] === "ok" ? time[b]! : 1e9)) : res.order.map(back), time, status, events, frames,
    end: Math.max(frames[frames.length - 1]!.t, ...alive.filter(i => status[i] === "ok").map(i => time[i]!)) + 1,
  };
}

/** 時刻 t の位置。コマの間は直線でつなぐ */
export function positions(r: Replay, t: number): { s: number[]; d: number[] } {
  const F = r.frames;
  let lo = 0, hi = F.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (F[m]!.t <= t) lo = m; else hi = m - 1; }
  const a = F[lo]!, b = F[lo + 1] ?? a, k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
  const mix = (x: number[], y: number[]) => x.map((v, i) => v + (y[i]! - v) * k);
  return { s: mix(a.s, b.s), d: mix(a.d, b.d) };
}

const OPEN = 6; // 発走から、計算どおりの差に開くまでの秒
/** 計算では先頭の馬だけが1コマ早く加速するので、発走直後は真ん中の馬より前の差を縮めて見せる（着順は変わらない） */
function spreadOut(s: number[], t: number): number[] {
  if (t >= OPEN) return s;
  const run = s.filter(v => !Number.isNaN(v)).sort((a, b) => a - b), mid = run[run.length >> 1] ?? 0, k = Math.max(0, t) / OPEN;
  return s.map(v => (v > mid ? mid + (v - mid) * k : v));
}

/** 3Dと観戦用の、なめらかな位置と速さ。0.5秒ごとの点を曲線でつなぎ、ゴールのあとはそのまま走らせる */
export function smooth(r: Replay, t: number): { s: number[]; d: number[]; v: number[] } {
  const F = r.frames, n = F.length, step = F[1]!.t - F[0]!.t, u = (t - F[0]!.t) / step, i = Math.min(n - 1, Math.max(0, Math.floor(u)));
  const at = (k: number) => F[Math.min(n - 1, Math.max(0, k))]!, s: number[] = [], d: number[] = [], v: number[] = [];
  for (let h = 0; h < F[0]!.s.length; h++) {
    if (u >= n - 1) { const last = at(n - 1).s[h]!, w = Math.max(0, last - at(n - 2).s[h]!) / step; s.push(last + w * (t - at(n - 1).t)); d.push(at(n - 1).d[h]!); v.push(w); continue; }
    const curve = (key: "s" | "d") => {
      const p0 = at(i - 1)[key][h]!, p1 = at(i)[key][h]!, p2 = at(i + 1)[key][h]!, p3 = at(i + 2)[key][h]!, k = Math.max(0, u - i), m1 = i ? (p2 - p0) / 2 : 0, m2 = i + 2 < n ? (p3 - p1) / 2 : p2 - p1, a = 2 * p1 - 2 * p2 + m1 + m2, b = -3 * p1 + 3 * p2 - 2 * m1 - m2;
      return [((a * k + b) * k + m1) * k + p1, u < 0 ? 0 : ((3 * a * k + 2 * b) * k + m1) / step] as const;
    };
    const [x, w] = curve("s"); s.push(x); v.push(Math.max(0, w)); d.push(curve("d")[0]);
  }
  return { s, d, v };
}

/** 中止・落馬した時刻。まだ走っていれば null */
export function stoppedAt(r: Replay, i: number, t: number): number | null {
  if (r.status[i] === "ok") return null;
  const at = r.events.find(e => e.i === i && (e.type === "stop" || e.type === "fall"))?.t ?? 0;
  return t >= at ? at : null;
}

/** 時刻 t の順位。ゴールした馬は到達順、残りは進んだ距離の順。中止した馬は入れない */
export function standings(r: Replay, t: number): number[] {
  const { s } = positions(r, t), done = (i: number) => r.status[i] === "ok" && t >= r.time[i]!;
  return r.alive.filter(i => stoppedAt(r, i, t) === null).sort((a, b) =>
    done(a) && done(b) ? r.time[a]! - r.time[b]! || r.order.indexOf(a) - r.order.indexOf(b) : done(a) ? -1 : done(b) ? 1 : s[b]! - s[a]!);
}

/** 進んだ距離が s になった時刻（先頭の馬で見る） */
export function timeAt(r: Replay, s: number): number {
  return r.frames.find(f => r.alive.some(i => f.s[i]! >= s))?.t ?? r.end;
}

/** 見せる区間（レースの秒）。ダイジェストは発走4秒、中盤5秒、第4コーナーからゴールまで */
export function segments(r: Replay, watch: "digest" | "full"): [number, number][] {
  if (watch === "full") return [[0, r.end]];
  const last = timeAt(r, r.corner4), mid = Math.max(4, Math.min(last - 5, last / 2 - 2.5));
  return [[0, 4], [mid, Math.min(last, mid + 5)], [last, r.end]];
}
