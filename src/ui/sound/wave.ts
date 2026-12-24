// 声の波形の細工（計算だけ）
export const RATE = 24000;

/** 前後の無音を切る */
export function trim(a: Float32Array, rate = RATE, edge = 0.012): Float32Array {
  const pad = Math.round(rate * 0.015); let i = 0, j = a.length - 1;
  while (i < j && Math.abs(a[i]!) < edge) i++;
  while (j > i && Math.abs(a[j]!) < edge) j--;
  return a.slice(Math.max(0, i - pad), Math.min(a.length, j + pad * 2));
}

/** 声のある所の大きさをそろえる（voice/make.py の level と同じ大きさ） */
export function level(a: Float32Array, to = 0.11): Float32Array {
  let sum = 0, n = 0;
  for (let i = 0; i + 480 <= a.length; i += 480) { let e = 0; for (let k = 0; k < 480; k++) e += a[i + k]! ** 2; e /= 480; if (e > 4e-5) { sum += e; n++; } }
  const g = n ? to / Math.sqrt(sum / n) : 1;
  return a.map(v => Math.max(-0.95, Math.min(0.95, v * g)));
}

/** 高さを変えずに rate 倍の速さにする。似た形の所を探して重ねる */
export function faster(a: Float32Array, rate: number): Float32Array {
  const W = 720, H = W / 2, S = 240, n = Math.floor((a.length - W - S) / (H * rate));
  if (n < 2 || rate <= 1) return a;
  const out = new Float32Array(n * H + W), win = Float32Array.from({ length: W }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / W));
  let from = 0;
  for (let k = 0; k <= n; k++) {
    if (k) {
      const want = Math.round(k * H * rate), next = from + H; let best = -Infinity, at = want;
      for (let p = Math.max(0, want - S); p <= Math.min(a.length - W, want + S); p += 2) { let c = 0; for (let i = 0; i < H; i += 3) c += a[p + i]! * a[next + i]!; if (c > best) { best = c; at = p; } }
      from = Math.min(at, a.length - W);
    }
    for (let i = 0; i < W && k * H + i < out.length; i++) out[k * H + i]! += a[from + i]! * (k === 0 && i < H ? 1 : win[i]!);
  }
  return out;
}

/** 音の並びを、少しずつ重ねて1本にする */
export function overlap(parts: Float32Array[], n = Math.round(RATE * 0.012)): Float32Array {
  const out = new Float32Array(Math.max(0, parts.reduce((s, p) => s + p.length - n, n))); let at = 0;
  for (const p of parts) { for (let i = 0; i < p.length && at + i < out.length; i++) { const up = at === 0 ? 1 : Math.min(1, i / n), down = Math.min(1, (p.length - i) / n); out[at + i]! += p[i]! * Math.min(up, down); } at += p.length - n; }
  return out;
}
