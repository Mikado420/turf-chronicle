// 走りから拾うできごと。計算の結果は変えず、位置の動きに本当に出ているものだけを言葉にする
import { positions, standings, timeAt, type Replay } from "./replay";
export type Hap = "ease" | "pull" | "change" | "detached" | "bunch" | "wide" | "labor" | "tight" | "clear" | "regain" | "recover";
export interface Happening { key: Hap; t: number; h?: number; b?: number }
const RANK: Hap[] = ["regain", "recover", "pull", "wide", "labor", "detached", "change", "clear", "tight", "bunch", "ease"]; // めずらしい順。多すぎるときは前のものを残す
export function happenings(r: Replay, most = 4): Happening[] {
  const out: Happening[] = [], end = r.time[r.order[0]!]!, line = timeAt(r, r.corner4), turn = timeAt(r, r.corner3), S = (t: number) => positions(r, t), O = (t: number) => standings(r, t), bends = r.run <= r.D && line - turn > 5;
  const late = new Set(r.events.filter(e => e.type === "late" && !((e as { w?: number }).w! < .6)).map(e => e.i)), stray = new Set(r.events.filter(e => e.type === "stop" || e.type === "fall" || e.type === "stray" || e.type === "fade").map(e => e.i)), len = (t: number) => { const o = O(t), p = S(t); return p.s[o[0]!]! - p.s[o[Math.floor(o.length * .8)]!]!; };
  { const a = O(5), b = O(16), h = a.slice(1, 5).find(i => b.indexOf(i) - a.indexOf(i) >= 4 && !stray.has(i)); if (h !== undefined && a.length > 8) out.push({ key: "ease", t: 13, h }); } // 前に出たあとで控えた馬
  { const e = r.events.find(x => x.type === "pull"); if (e && O(e.t).indexOf(e.i) > 0) out.push({ key: "pull", t: e.t, h: e.i }); }
  { let was = O(11)[0]!; for (let t = 12; t < line - 4; t += 1) { const h = O(t)[0]!; if (h !== was && O(t + 3)[0] === h) { out.push({ key: "change", t: t + .5, h }); break; } if (O(t + 1)[0] === h) was = h; } }
  for (let t = 18; t < turn; t += 2) { const o = O(t), p = S(t), z = o.length; if (z > 6 && p.s[o[z - 2]!]! - p.s[o[z - 1]!]! > 11 && !stray.has(o[z - 1]!)) { out.push({ key: "detached", t, h: o[z - 1]! }); break; } }
  if (bends) {
    if (len(turn) > 14 && len(line - 1) < len(turn) * .7) out.push({ key: "bunch", t: turn + (line - turn) * .55 });
    const t = turn + (line - turn) * .5, p = S(t), q = S(t + 2.5), o = O(t), dd = o.map(i => p.d[i]!), top = Math.max(...dd);
    const w = o.filter((i, k) => k < o.length * .7 && p.d[i]! > 7.2 && q.d[i]! > 6.5 && p.d[i] === top); if (w.length) out.push({ key: "wide", t, h: w[0]! });
    const a = O(turn), b = O(line), c = a.slice(0, 6).map(i => [i, b.indexOf(i) - a.indexOf(i)] as const).filter(([i, d]) => d >= 4 && !stray.has(i)).sort((x, y) => y[1] - x[1])[0]; if (c) out.push({ key: "labor", t: line - 2.6, h: c[0] });
    const x = turn + (line - turn) * .25, u = S(x), v = O(x); const tight = v.find((i, k) => k > 1 && k < v.length - 2 && v.some(j => j !== i && u.s[j]! - u.s[i]! > 1.5 && u.s[j]! - u.s[i]! < 3.6 && Math.abs(u.d[j]! - u.d[i]!) < .9) && v.some(j => j !== i && Math.abs(u.s[j]! - u.s[i]!) < 1.6 && u.d[j]! - u.d[i]! > .6 && u.d[j]! - u.d[i]! < 1.7) && u.d[i]! < 2.2); if (tight !== undefined) out.push({ key: "tight", t: x, h: tight });
  }
  for (const e of r.events) if (e.type === "boxed" && e.t < end - 9) for (let t = e.t + 2; t < end - 4; t += 1) { const k = O(e.t).indexOf(e.i), m = O(t).indexOf(e.i); if (k - m >= 3) { if (!out.some(q => q.key === "clear")) out.push({ key: "clear", t, h: e.i }); break; } }
  { let a = O(line + 1)[0]!, was = -1; for (let t = line + 1.5; t < end - 2.5; t += .5) { const h = O(t)[0]!; if (h !== a) { if (h === was) { out.push({ key: "regain", t, h, b: a }); break; } was = a; a = h; } } }
  for (const i of late) if (!stray.has(i)) { const a = O(12).indexOf(i), t = line - 1.5, m = O(t).indexOf(i); if (a > O(12).length * .6 && a - m >= 5) { out.push({ key: "recover", t: Math.max(turn, t - 3), h: i }); break; } }
  const seen = new Set<number>(); return out.sort((a, b) => RANK.indexOf(a.key) - RANK.indexOf(b.key)).filter(q => q.h === undefined || (!seen.has(q.h) && seen.add(q.h))).slice(0, most).sort((a, b) => a.t - b.t);
}
