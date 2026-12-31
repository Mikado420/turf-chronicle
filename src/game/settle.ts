// 再現の回。先に決めた着順・着差（goal）、勝ち時計（win）、残り600mの通過（t6）に、走りのほうを合わせる。
// 1. レース全体の流れ：発走から残り600mまでと、そこからゴールまでを、史実の時計になるように伸び縮みさせる（速い流れ・遅い流れ、上がりの速さが史実に近づく）
// 2. 1頭ずつの差：残り1200mから少しずつ時刻をずらすので、急に速くなったりしない
type Frame = { t: number; s: number[]; d: number[] };
export interface Fate { goal: (number | null)[]; t6: (number | null)[]; /** 史実の勝ち時計（秒）。距離の違う年などは無い */ win?: number } // goal は勝ち馬のゴールを0とした秒、t6 は残り600mを通った時刻（win があれば発走からの秒、なければ馬どうしの差だけを使う）。null は決めない（愛馬・途中でやめた馬）
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const RATE = [0.92, 1.09] as const, BLEND = 8, MOVE = 1.4; // 全体を伸び縮みさせる幅、流れが変わる所をなめらかにする秒、1頭だけでずらす最大の秒

const TURN = 6; // 1頭のずらし方が変わる所をなめらかにする秒
/** 0 から先を、一定の割合で増やす（曲がり目だけなめらか） */
const hinge = (x: number) => (x <= -TURN / 2 ? 0 : x >= TURN / 2 ? x : (x + TURN / 2) ** 2 / (2 * TURN));
/** 時刻の対応。x6 までは r1 倍、そこからは r2 倍で進み、境目は BLEND 秒かけて変わる */
function warp(x6: number, r1: number, r2: number): (x: number) => number {
  const a = x6 - BLEND / 2;
  return x => { const u = clamp((x - a) / BLEND, 0, 1); return r1 * x + (r2 - r1) * (BLEND * (u ** 3 - u ** 4 / 2) + Math.max(0, x - a - BLEND)); };
}

export function settle(raw: Frame[], D: number, time: number[], fate: Fate): { frames: Frame[]; time: number[]; when: (t: number) => number } {
  const n = time.length, K = [...Array(n).keys()].filter(i => fate.goal[i] != null && time[i]! > 0), mid0 = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
  const at = (i: number, s: number) => { let k = raw.findIndex(f => f.s[i]! >= s); if (k < 1) k = Math.max(1, k < 0 ? raw.length - 1 : 1); const a = raw[k - 1]!, b = raw[k]!; return a.t + (b.t - a.t) * Math.min(1, Math.max(0, (s - a.s[i]!) / Math.max(1e-6, b.s[i]! - a.s[i]!))); };
  const t0 = raw[0]!.t, step = raw[1]!.t - t0, last = raw.length - 1, pos = (i: number, t: number) => { const u = Math.max(0, (t - t0) / step), k = Math.min(last - 1, Math.floor(u)), a = raw[k]!.s[i]!, b = raw[k + 1]!.s[i]!; return a + (b - a) * (u - k); };
  const six = K.filter(i => fate.t6[i] != null), base0 = mid0(K.map(i => time[i]! - fate.goal[i]!)); // 全体のずれがいちばん小さくなる時計
  // 全体の流れ
  let G = (x: number) => x;
  if (fate.win) {
    const goal = mid0(K.map(i => fate.goal[i]!)), w = fate.win, q = w / base0, near = six.filter(i => fate.t6[i]! > 0 && fate.t6[i]! < w && Math.abs(fate.t6[i]! / at(i, D - 600) / q - 1) < 0.12); // 記録の間違いは使わない
    const x6 = near.length ? mean(near.map(i => at(i, D - 600))) : 0, r1 = near.length && x6 > BLEND ? clamp(mean(near.map(i => fate.t6[i]!)) / x6, ...RATE) : clamp(q, ...RATE);
    if (x6 > BLEND) { let r2 = r1; for (let k = 0; k < 5; k++) r2 = clamp(r2 + (w + goal - warp(x6, r1, r2)(base0 + goal)) / Math.max(1, base0 + goal - x6), ...RATE); G = warp(x6, r1, r2); } else G = x => x * r1;
  }
  const inv = (y: number): number => { let a = Math.min(t0, y - 60), b = Math.max(raw[last]!.t, y) + 60; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (G(m) < y) a = m; else b = m; } return (a + b) / 2; };
  const fin = time.map(t => (t > 0 ? G(t) : t)), base = mid0(K.map(i => fin[i]! - fate.goal[i]!)), win = fate.win && Math.abs(fate.win - base) < 1.5 ? fate.win : base;
  const T = fin.map((t, i) => (K.includes(i) ? win + fate.goal[i]! : t)), own = !!fate.win && win === fate.win; // own=発走からの秒がそのまま使える
  const now6 = mean(six.map(i => G(at(i, D - 600)))), rec6 = mean(six.map(i => fate.t6[i]!)), use6 = own || six.length >= 3;
  const plan = new Map(K.map(i => {
    const from = G(at(i, Math.max(200, D - 1200))), mid = G(at(i, D - 600)), e = T[i]! - fin[i]!, m = fate.t6[i] == null || !use6 ? e * .5 : clamp((own ? fate.t6[i]! : now6 + fate.t6[i]! - rec6) - mid, -MOVE, MOVE);
    return [i, { from, mid, end: fin[i]!, m, e }];
  }));
  // 元の時刻 x に、流れとずれを合わせた時刻を対応させ、逆に引く
  const count = Math.max(raw.length, Math.ceil((G(raw[last]!.t) - t0) / step) + 1), frames: Frame[] = Array.from({ length: count }, (_, k) => ({ t: t0 + k * step, s: raw[0]!.s.slice(), d: raw[0]!.d.slice() })), back = frames.map(f => inv(f.t));
  const tail = (i: number, x: number) => (x > raw[last]!.t ? raw[last]!.s[i]! + (raw[last]!.s[i]! - raw[last - 1]!.s[i]!) * ((x - raw[last]!.t) / step) : pos(i, x));
  const side = (i: number, x: number) => { const u = clamp((x - t0) / step, 0, last), k = Math.min(last - 1, Math.floor(u)), a = raw[k]!.d[i]!, b = raw[k + 1]!.d[i]!; return a + (b - a) * (u - k); };
  for (let i = 0; i < n; i++) {
    const p = plan.get(i), k1 = p ? p.m / Math.max(TURN, p.mid - p.from) : 0, k2 = p ? (p.e - p.m) / Math.max(TURN, p.end - p.mid) : 0;
    const shift = !p ? () => 0 : (y: number) => k1 * hinge(y - p.from) + (k2 - k1) * hinge(y - p.mid); // 終わりぎわに元の速さへ戻すと、失速してから伸び直したように見える
    let y = t0;
    frames.forEach((f, k) => { while (y + shift(y) < f.t) y += .1; const w = y - .1, u = w + shift(w), z = p && y > t0 ? w + .1 * clamp((f.t - u) / Math.max(1e-6, y + shift(y) - u), 0, 1) : y, x = p ? inv(z) : back[k]!; f.s[i] = tail(i, x); f.d[i] = side(i, x); });
  }
  // ずらしたことで同じ場所に重なる馬は、外へよける。どちらが外かは、並んでいる間は変えない
  const all = [...Array(n).keys()].filter(i => time[i]! > 0), add = new Array(n).fill(0), first = Math.min(...K.map(i => T[i]!)), starts = Math.min(...[...plan.values()].map(p => p.from));
  for (const f of frames) { if (f.t > first + 12 || f.t <= starts) continue; const o = all.filter(i => !Number.isNaN(f.s[i]!)).sort((a, b) => f.d[a]! + add[a] - f.d[b]! - add[b]), placed: number[] = [];
    for (const i of o) { let need = f.d[i]! + Math.max(0, add[i] - .25 * step); for (let z = 0; z < 4; z++) for (const j of placed) if (Math.abs(f.s[i]! - f.s[j]!) < 3 && Math.abs(need - f.d[j]!) < 1.05) need = f.d[j]! + 1.05; add[i] = need - f.d[i]!; f.d[i] = need; placed.push(i); } }
  return { frames, time: T, when: G };
}
