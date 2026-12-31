// 見せる走りを作る。着順・タイム・通過順位・できごとは計算で決まっているので、
// 先を全部見通して、そこへ自然にたどり着くなめらかな走りに直す（結果は変えない）
import type { SimEvent } from "../core/sim";

type Frame = { t: number; s: number[]; d: number[] };
export interface Fixed { D: number; alive: number[]; time: number[]; status: ("ok" | "stop" | "fall")[]; events: SimEvent[] }

const LAST = 620, STRAIGHT = 18; // 直線（ゴールまでm）では、前が詰まって一瞬だけ落ちた速さを、この秒数の幅でならす
const LEN = 2.4, REACH = 3.5, WIDE = 1.0; // 馬の長さ、よけ始める前後の間、並ぶときの横の間（m）
/** 細かい揺れを消す強さ。およそ period 秒より短い揺れが消える */
const stiff = (period: number, dt: number, order: number) => (period / (2 * Math.PI * dt)) ** (2 * order);

/** Σw(x-y)² + Σλ(xのorder階の差)² を最小にする x。at は「2点の間のここを必ず通る」 */
function fit(y: Float64Array, w: Float64Array, lam: Float64Array, order: 2 | 3, at?: { i: number; k: number; v: number; w: number }): Float64Array {
  const n = y.length, B = order, c = order === 2 ? [1, -2, 1] : [-1, 3, -3, 1], A = Array.from({ length: B + 1 }, () => new Float64Array(n)), b = new Float64Array(n);
  for (let i = 0; i < n; i++) { A[0]![i] = w[i]! + 1e-9; b[i] = w[i]! * y[i]!; }
  for (let i = 0; i + order < n; i++) for (let p = 0; p <= order; p++) for (let q = 0; q <= p; q++) A[p - q]![i + p]! += lam[i]! * c[p]! * c[q]!;
  if (at) { const { i, k, v, w: W } = at; A[0]![i]! += W * (1 - k) ** 2; A[0]![i + 1]! += W * k * k; A[1]![i + 1]! += W * k * (1 - k); b[i]! += W * (1 - k) * v; b[i + 1]! += W * k * v; }
  // 帯の行列のコレスキー分解。A[j][i] は (i, i-j) の値
  for (let i = 0; i < n; i++) for (let j = Math.min(B, i); j >= 0; j--) {
    let x = A[j]![i]!; for (let m = j + 1; m <= Math.min(B, i); m++) x -= A[m]![i]! * A[m - j]![i - j]!;
    A[j]![i] = j ? x / A[0]![i - j]! : Math.sqrt(Math.max(1e-12, x));
  }
  for (let i = 0; i < n; i++) { let x = b[i]!; for (let j = 1; j <= Math.min(B, i); j++) x -= A[j]![i]! * b[i - j]!; b[i] = x / A[0]![i]!; }
  for (let i = n - 1; i >= 0; i--) { let x = b[i]!; for (let j = 1; j <= B && i + j < n; j++) x -= A[j]![i + j]! * b[i + j]!; b[i] = x / A[0]![i]!; }
  return b;
}

export function flow(raw: Frame[], r: Fixed): Frame[] {
  const n = raw.length, dt = raw[1]!.t - raw[0]!.t, T = (k: number) => raw[k]!.t, H = r.alive, S = new Map<number, Float64Array>(), L = new Map<number, Float64Array>();
  const stop = (i: number) => (r.status[i] === "ok" ? Infinity : (r.events.find(e => e.i === i && (e.type === "stop" || e.type === "fall"))?.t ?? 0));
  const column = (key: "s" | "d", i: number) => Float64Array.from(raw, f => f[key][i]!);

  // 前後：速さの細かい上げ下げを消す。ゴールの時刻は1頭ずつ守り、真後ろの馬は前の馬に重ならないようにする
  const long = H.map(i => {
    const y = column("s", i), off = stop(i), w = new Float64Array(n), lam = new Float64Array(n), soft = stiff(9, dt, 3), tame = stiff(STRAIGHT, dt, 3), u = (r.time[i]! - T(0)) / dt, a = Math.min(n - 2, Math.max(0, Math.floor(u)));
    for (let k = 0; k < n; k++) { w[k] = T(k) < 0.6 || T(k) >= off ? 400 : 1; lam[k] = T(k) < 5 ? soft * 0.004 : T(k) < 12 ? soft * 0.1 : T(k) > off - 2 ? 0.05 : y[k]! > r.D - LAST ? tame : soft; }
    return { i, y, w, lam, side: column("d", i), goal: r.status[i] === "ok" ? { i: a, k: u - a, v: r.D, w: 1e7 } : undefined };
  });
  for (const h of long) S.set(h.i, fit(h.y, h.w, h.lam, 3, h.goal));
  const line: [number, number, number][] = []; // [後ろ, 前, コマ]
  for (let a = 0; a < long.length; a++) for (let b = 0; b < long.length; b++) if (a !== b) for (let k = 4; k < n; k++) { const g = long[b]!.y[k]! - long[a]!.y[k]!; if (g > 2.3 && g < 4.5 && Math.abs(long[a]!.side[k]! - long[b]!.side[k]!) < 0.95) line.push([a, b, k]); }
  for (let round = 0; round < 25; round++) {
    const w = long.map(h => h.w.slice()), y = long.map((h, q) => h.y.map((v, k) => v * w[q]![k]!)); let worst = 0;
    for (const [a, b, k] of line) {
      const x = S.get(long[a]!.i)![k]!, z = S.get(long[b]!.i)![k]!, lack = 2.65 - (z - x); if (lack < -0.15) continue;
      worst = Math.max(worst, lack); const push = Math.max(0, lack) * 0.55, q = 3 * (1 + round / 6);
      w[a]![k]! += q; y[a]![k]! += q * (x - push); w[b]![k]! += q; y[b]![k]! += q * (z + push);
    }
    if (worst < 0.05) break;
    long.forEach((h, q) => S.set(h.i, fit(y[q]!.map((v, k) => v / w[q]![k]!), w[q]!, h.lam, 3, h.goal)));
  }
  for (const x of S.values()) for (let k = 1; k < n; k++) x[k] = Math.max(x[k]!, x[k - 1]!); // 後ろには下がらない

  // 横：行ったり来たりを消し、並ぶ馬とは横の間をとる
  const lam = new Float64Array(n).fill(stiff(17, dt, 2)), base = new Map<number, Float64Array>(), still = new Map<number, Float64Array>();
  for (const i of H) {
    const y = column("d", i), off = stop(i), w = new Float64Array(n);
    for (let k = 0; k < n; k++) w[k] = T(k) < 1.5 ? 300 : T(k) >= off ? 300 : 1;
    base.set(i, y); still.set(i, w); L.set(i, fit(y, w, lam, 2));
  }
  // どちら側を通るかは、並んでいる間ずっと同じにする
  const pairs: { i: number; j: number; k: number; need: number; side: number }[] = [];
  for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) {
    const i = H[a]!, j = H[b]!, si = S.get(i)!, sj = S.get(j)!, di = base.get(i)!, dj = base.get(j)!, off = Math.min(stop(i), stop(j));
    const g = (k: number) => Math.abs(si[k]! - sj[k]!), near = (k: number, len: number) => k < n && T(k) < off && g(k) < len;
    for (let k = 0; k < n; k++) {
      if (!near(k, LEN)) continue; // 横に並んだひと続きの間を1つの組にし、前後の近づく所と離れる所を足す
      let e = k, sum = 0; while (near(e, LEN)) { sum += (di[e]! - dj[e]!) * (LEN + 0.1 - g(e)); e++; }
      const side = sum >= 0 ? 1 : -1, add = (m: number) => pairs.push({ i, j, k: m, side, need: WIDE * (g(m) <= LEN ? 1 : (REACH - g(m)) / (REACH - LEN)) });
      for (let m = k; m < e; m++) add(m);
      for (let m = k - 1; m >= 0 && k - m < 8 && g(m) >= LEN && near(m, REACH); m--) add(m);
      for (let m = e; e - m > -8 && g(m) >= LEN && near(m, REACH); m++) add(m);
      k = e;
    }
  }
  const W = new Map(H.map(i => [i, new Float64Array(n)])), Y = new Map(H.map(i => [i, new Float64Array(n)])), PUSH = 6;
  for (let round = 0; round < 70; round++) {
    for (const i of H) { const w = W.get(i)!, y = Y.get(i)!, w0 = still.get(i)!, y0 = base.get(i)!; for (let k = 0; k < n; k++) { w[k] = w0[k]!; y[k] = w0[k]! * y0[k]!; } }
    for (const p of pairs) {
      const a = L.get(p.i)![p.k]!, b = L.get(p.j)![p.k]!, gap = (a - b) * p.side, lack = p.need - gap; if (lack < -0.25) continue;
      const push = Math.max(0, lack) * 0.55 * p.side, wi = W.get(p.i)!, wj = W.get(p.j)!, q = PUSH * (1 + round / 8);
      wi[p.k]! += q; Y.get(p.i)![p.k]! += q * (a + push); wj[p.k]! += q; Y.get(p.j)![p.k]! += q * (b - push);
    }
    for (const i of H) { const w = W.get(i)!, y = Y.get(i)!, x = L.get(i)!; for (let k = 0; k < n; k++) { if (x[k]! < 1) { w[k]! += 30; y[k]! += 30 * 1.02; } y[k]! /= w[k]!; } L.set(i, fit(y, w, lam, 2)); }
  }
  return raw.map((f, k) => ({ t: f.t, s: f.s.map((v, i) => S.get(i)?.[k] ?? v), d: f.d.map((v, i) => { const x = L.get(i)?.[k]; return x === undefined ? v : Math.max(0.9, x); }) }));
}
