// 史実に寄せる補正。記録（着順 o・着差 mg・残り600mの通過 t6・台本 script）に近づくよう、同じ種で何度か走らせて力と位置を調整する
import { prepare, simulate, rng, CFG } from "./race-sim.js";
import { course } from "./courses.js";
export const HIS = { iter: 12, full: .75, half: .5, limit: 90, near: .35, shift: 4 }; // 4回に3回はしっかり、残りは半分だけ寄せる。shift＝愛馬が不利にも有利にもならないための底上げ（kg）
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
// 人気ごとの1着・2着・3着の出やすさ（%の目安）。勝ち馬役の架空馬の人気を決めるのに使う
const POP = [[33, 19, 13.5, 9.5, 7, 5.5, 4, 3, 2, 1.5, 1, .6, .4, .3, .2, .15, .1, .1], [19, 17.5, 14, 11, 9, 7.5, 6, 4.5, 3.5, 2.5, 2, 1.3, 1, .6, .4, .2, .15, .1], [13.5, 14, 13, 11.5, 10, 8.5, 7, 6, 4.5, 3.5, 2.7, 2, 1.5, 1, .7, .4, .3, .2]];
/** 見かけの力。能力の平均に、芝・ダートと距離の合わなさ、斤量を点に直して足したもの */
export function look(h, race) { const s = h.stats, D = course(race).D, a = h.aptitude, out = Math.max(0, (a.minDistance || 0) - D, D - (a.maxDistance || 9999)); return (s.speed + s.stamina + s.burst + s.guts + s.power) / 5 - (1 - a[race.surface]) * 40 - Math.min(9, out / 200 * 1.05) * 3.3 - (h.weightDiff || 0) * HIS.kgPt; }
HIS.kgPt = 1.2;
/** 1〜3着が名馬でないとき、その着順の架空馬を、史実で勝ちそうな人気になる強さにする。pops＝名馬の史実の人気 */
export function castRoles(runners, race, place, isReal, pops, seed) {
  const r = rng((seed ^ 0x51a7) >>> 0), n = runners.length, taken = new Set(pops.filter(Boolean)), out = runners.slice();
  for (let q = 1; q <= 3; q++) { const i = place.indexOf(q); if (i < 0 || isReal(i)) continue;
    let T = 0; for (let k = 1; k <= n; k++) if (!taken.has(k)) T += POP[q - 1][k - 1]; let u = r() * T, p = n; for (let k = 1; k <= n; k++) if (!taken.has(k)) { u -= POP[q - 1][k - 1]; if (u <= 0) { p = k; break; } } taken.add(p);
    const L = out.map((h, j) => j === i ? null : look(h, race)).filter(x => x !== null).sort((a, b) => b - a), want = p === 1 ? L[0] + .8 : p > L.length ? L[L.length - 1] - .8 : (L[p - 2] + L[p - 1]) / 2, d = want - look(out[i], race);
    if (d > 0) { const h = out[i], s = {}; for (const k in h.stats) s[k] = Math.min(85, h.stats[k] + d); out[i] = { ...h, stats: s, role: p }; } else out[i] = { ...out[i], role: p }; }
  return out;
}
/** 目標の秒差。記録のない着順は、前後からおぎなう */
function gaps(rec) { const T = [0, 0]; for (const h of rec) if (h && h.o > 1 && h.mg != null) T[h.o] = Math.min(h.mg, 1.2 + .13 * h.o); const w = rec.find(h => h && h.o === 1 && h.mg > 0); if (w && T[2] === undefined) T[2] = Math.min(w.mg, 2.5); if (w && T[3] !== undefined && T[3] < T[2]) T[2] = T[3]; let a = 1; for (let o = 2; o <= 20; o++) if (T[o] !== undefined) { for (let z = a + 1; z < o; z++) T[z] = T[a] + (T[o] - T[a]) * (z - a) / (o - a); a = o; } for (let z = a + 1; z <= 20; z++) T[z] = T[z - 1] + .14; for (let z = 2; z <= 20; z++) T[z] = Math.max(T[z], T[z - 1] + .05); return T; }
/** runners と同じ並びの rec（名馬の記録。架空馬と愛馬は null）と place（目標の着順。愛馬と途中でやめる馬は 0）から、寄せたあとの runners を返す */
export function toHistory(runners, race, rec, place, seed, part = 1, C = CFG, ev = false) {
  const n = runners.length, L = course(race).D, live = [...Array(n).keys()].filter(i => place[i] > 0), T = gaps(rec), moved = i => rec[i] && rec[i].sc && ["M", "S", "T", "F", "B", "W"].some(z => rec[i].sc[z]);
  let pref = runners.map(h => h.pref), flex = runners.map(h => h.flex || 0); const K = live.filter(i => rec[i] && rec[i].t6 != null && !moved(i));
  rec.forEach((h, i) => { const c = h && h.sc; if (!c) return; if (c.S) { pref[i] = 4; flex[i] = 0; } else if (c.M) { pref[i] = cl(3 - 3 * c.M[2], 0, 3); flex[i] = 0; } });
  if (K.length >= 3) { const mn = Math.min(...K.map(i => rec[i].t6)), top = Math.max(...K.filter(i => rec[i].t6 === mn).map(i => cl(pref[i], 1.5, 3))); for (const i of K) if (pref[i] < 3.5) { pref[i] = cl(top - (rec[i].t6 - mn) / .6, 0, 3); flex[i] = 0; } }
  const dress = (kg, pf) => runners.map((h, i) => ({ ...h, real: 1, weightDiff: (h.weightDiff || 0) - kg[i], pref: pf[i], flex: flex[i], ...(rec[i] && rec[i].sc && { script: rec[i].sc }) }));
  let kg = new Array(n).fill(0), best = kg, bp = pref.slice(), bs = 1e9; const tt = live.reduce((a, i) => a + T[place[i]], 0) / live.length;
  for (let it = 0; it <= HIS.iter; it++) { const s = simulate(prepare(dress(kg, pref), race, C), seed, false, C, ev); let sc = 0, z = 0;
    for (const i of s.order) if (place[i]) { z++; if (rec[i] || place[i] <= 3) sc += Math.abs(z - place[i]) * (place[i] <= 3 ? 3 : 1) + (place[i] === 1 && z > 1 ? 6 : 0); }
    { const ok = live.filter(i => s.status[i] === "ok"), mid = ok.reduce((a, i) => a + s.time[i] - T[place[i]], 0) / Math.max(1, ok.length); for (const i of ok) if (rec[i] || place[i] <= 3) sc += .5 * Math.max(0, Math.abs(s.time[i] - mid - T[place[i]]) - HIS.near); } // 着順が合っていても、大差なら寄せ続ける
    if (sc < bs) { bs = sc; best = kg.slice(); bp = pref.slice(); if (!sc) break; }
    const tw = live.reduce((a, i) => a + s.time[i], 0) / live.length; kg = kg.map((k, i) => place[i] ? cl(k + .85 * ((s.time[i] - tw) - (T[place[i]] - tt)) / (3.8e-5 * L), -HIS.limit, HIS.limit) : 0);
    if (K.length >= 3) { const t6 = K.map(i => s.time[i] - s.last3f[i]), a = t6.reduce((x, y) => x + y) / K.length, b = K.reduce((x, i) => x + rec[i].t6, 0) / K.length; pref = pref.slice(); K.forEach((i, z) => { if (pref[i] < 3.5) pref[i] = cl(pref[i] + .6 * ((t6[z] - a) - (rec[i].t6 - b)), -.5, 3.2); }); } }
  return dress(best.map((k, i) => place[i] ? k * part + HIS.shift * (place.some((p, j) => !p && !rec[j]) ? 1 : 0) : 0), bp);
}
/** 案2：4回に3回はしっかり寄せ、残りは半分だけ寄せる */
export const strength = seed => rng((seed ^ 0x2b1d) >>> 0)() < HIS.full ? 1 : HIS.half;
