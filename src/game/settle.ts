// 再現の回。先に決めた着順・着差（goal）と残り600mの通過（t6）に、走りのほうを合わせる。残り1200mから少しずつ時刻をずらすので、急に速くなったりしない
type Frame = { t: number; s: number[]; d: number[] };
export interface Fate { goal: (number | null)[]; t6: (number | null)[] } // goal は勝ち馬のゴールを0とした秒、t6 は残り600mを通った時刻（馬どうしの差だけを使う）。null は決めない（愛馬・途中でやめた馬）
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export function settle(raw: Frame[], D: number, time: number[], fate: Fate): { frames: Frame[]; time: number[] } {
  const n = time.length, K = [...Array(n).keys()].filter(i => fate.goal[i] != null && time[i]! > 0), off = K.map(i => time[i]! - fate.goal[i]!).sort((a, b) => a - b), base = off[off.length >> 1]!; // 全体のずれがいちばん小さくなる時計
  const T = time.map((t, i) => (K.includes(i) ? base + fate.goal[i]! : t)), at = (i: number, s: number) => { let k = raw.findIndex(f => f.s[i]! >= s); if (k < 1) k = Math.max(1, k < 0 ? raw.length - 1 : 1); const a = raw[k - 1]!, b = raw[k]!; return a.t + (b.t - a.t) * Math.min(1, Math.max(0, (s - a.s[i]!) / Math.max(1e-6, b.s[i]! - a.s[i]!))); };
  const step = raw[1]!.t - raw[0]!.t, last = raw.length - 1, pos = (i: number, t: number) => { const u = Math.max(0, (t - raw[0]!.t) / step), k = Math.min(last - 1, Math.floor(u)), a = raw[k]!.s[i]!, b = raw[k + 1]!.s[i]!; return a + (b - a) * (u - k); };
  const six = K.filter(i => fate.t6[i] != null), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), now6 = mean(six.map(i => at(i, D - 600))), rec6 = mean(six.map(i => fate.t6[i]!)), use6 = six.length >= 3;
  const plan = K.map(i => { const from = at(i, Math.max(200, D - 1200)), mid = at(i, D - 600), e = T[i]! - time[i]!, m = fate.t6[i] == null || !use6 ? e * .5 : Math.max(-.9, Math.min(.9, now6 + fate.t6[i]! - rec6 - mid)); return { i, from, mid, end: time[i]!, m, e }; });
  const frames = raw.map(f => ({ ...f, s: f.s.slice() }));
  for (const p of plan) { // 元の時刻 τ に、ずらした時刻 τ+ずれ を対応させ、逆に引く
    const shift = (x: number) => (x < p.mid ? p.m * ease((x - p.from) / (p.mid - p.from)) : p.m + (p.e - p.m) * ease((x - p.mid) / (p.end - p.mid)));
    let x = raw[0]!.t; for (const f of frames) { while (x + shift(x) < f.t) x += .02; f.s[p.i] = pos(p.i, x); }
  }
  // ずらしたことで同じ場所に重なる馬は、外へよける。どちらが外かは、並んでいる間は変えない
  const all = [...Array(n).keys()].filter(i => time[i]! > 0), add = new Array(n).fill(0), win = Math.min(...K.map(i => T[i]!));
  for (const f of frames) { if (f.t > win + 12 || !plan.some(p => f.t > p.from)) continue; const o = all.filter(i => !Number.isNaN(f.s[i]!)).sort((a, b) => f.d[a]! + add[a] - f.d[b]! - add[b]), placed: number[] = [];
    for (const i of o) { let need = f.d[i]! + Math.max(0, add[i] - .25 * step); for (let z = 0; z < 4; z++) for (const j of placed) if (Math.abs(f.s[i]! - f.s[j]!) < 3 && Math.abs(need - f.d[j]!) < 1.05) need = f.d[j]! + 1.05; add[i] = need - f.d[i]!; f.d[i] = need; placed.push(i); } }
  return { frames, time: T };
}
