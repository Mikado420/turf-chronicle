// 騎手の腕。元の形には腕の骨が無く、肩は上半身、手は馬の首に付いていたため、上半身を起こすと腕が引き伸ばされていた。
// 上腕と前腕の骨を左右に足し、肩と手の位置から、ひじの曲がりを計算する（長さは変わらない）
const S0 = s => [.455, 2.012, s * .200], E0 = s => [.500, 1.800, s * .256], H0 = s => [.650, 1.852, s * .098];
const ss = (a, b, x) => (x = Math.min(1, Math.max(0, (x - a) / (b - a)))) * x * (3 - 2 * x), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** 足した骨の数（上腕左右、前腕左右） */
export const NU = 4;
/** 形のデータの、腕・手・手綱の点を、足した骨へ付け直す。nb＝足す前の骨の数 */
export function tsukeru(j, b, nb) {
  if (j._ude) return; j._ude = 1; const ix = Object.fromEntries(j.bones.map((q, i) => [q[0], i])), JT = ix.jt;
  for (const key of ["jock0", "gear0", "all1", "all2"]) {
    const q = j.meshes[key], P = new Int16Array(b, q.p, q.n * 4), A = new Uint8Array(b, q.a, q.n * 4), SI = new Uint8Array(b, q.si, q.n * 4), SW = new Uint8Array(b, q.sw, q.n * 4);
    for (let i = 0; i < q.n; i++) {
      const p = [0, 1, 2].map(e => P[i * 4 + e] / 32767 * 2.5), az = Math.abs(p[2]), r = p[2] > 0 ? 1 : 0, s = r ? 1 : -1, part = A[i * 4]; let W;
      if (key === "jock0" || (key !== "gear0" && [13, 14, 17].includes(part))) {
        if (p[0] < .36 || p[1] < 1.735 || p[1] > 2.12 || (p[0] > .56 && p[1] > 1.93) || (p[1] < 1.79 && p[0] < .42)) continue; // 首と、ももは除く
        const S = S0(s), E = E0(s), H = H0(s), u = nrm(sub(E, S)), f = nrm(sub(H, E)), t = dot(sub(p, S), u);
        const sh = ss(1.93, 1.87, p[1]), ude = Math.max(ss(.530, .570, p[0]) * ss(1.945, 1.915, p[1]), ss(.135 - .025 * sh, .185 - .025 * sh, az) * Math.max(ss(.36, .40, p[0]), sh)), ua = ude * ss(-.085, .060, t); if (ua < .01) continue;
        const e = ss(-.040, .040, dot(sub(p, E), nrm([u[0] + f[0], u[1] + f[1], u[2] + f[2]]))); W = [[nb + r, ua * (1 - e)], [nb + 2 + r, ua * e], [JT, 1 - ua]];
      } else if (part === 4 && p[1] > 1.45 && p[0] < 1.10) { const k = ss(1.06, .70, p[0]); if (k < .01) continue; let o = [0, 1, 2].map(e => [SI[i * 4 + e], SW[i * 4 + e] / 255]).sort((x, y) => y[1] - x[1]).slice(0, 2); const z = (o[0][1] + o[1][1]) || 1; W = [[nb + 2 + (p[0] < .6 ? (p[2] > 0 ? 1 : 0) : r), k], ...o.map(([a, w]) => [a, w / z * (1 - k)])]; }
      else continue;
      W.sort((a, b) => b[1] - a[1]); const w = W.map(q => Math.round(q[1] * 255)); w[0] += 255 - w[0] - w[1] - w[2]; for (let e = 0; e < 4; e++) { SI[i * 4 + e] = e < 3 ? W[e][0] : 0; SW[i * 4 + e] = e < 3 ? w[e] : 0; }
    }
  }
}
const P = (B, o, i, p) => { const k = o + i * 12; return [0, 4, 8].map(r => B[k + r] * p[0] + B[k + r + 1] * p[1] + B[k + r + 2] * p[2] + B[k + r + 3]); };
/** 向き a を b へ回す行列を、3×3 の R に掛ける */
const mawasu = (a, b, R) => { a = nrm(a); b = nrm(b); const v = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = dot(a, b), k = 1 / (1 + Math.max(c, -.999)), M = [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k], O = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) O.push(M[i * 3] * R[j] + M[i * 3 + 1] * R[3 + j] + M[i * 3 + 2] * R[6 + j]); return O; };
const mv = (R, p) => [0, 3, 6].map(r => R[r] * p[0] + R[r + 1] * p[1] + R[r + 2] * p[2]);
/** 1頭ぶん。B＝骨の行列の並び、o＝その馬の先頭、nb＝足す前の骨の数 */
export function mageru(B, o, nb, ix) {
  const J = o + ix.jt * 12, RJ = [0, 1, 2, 4, 5, 6, 8, 9, 10].map(e => B[J + e]), z = o + ix.spine * 12, sc = Math.hypot(RJ[0], RJ[3], RJ[6]) || 1;
  const tate = Math.min(1, Math.max(0, (RJ[3] - B[z + 4]) / sc * 2.2)); // 上半身を起こしている度合い
  for (let r = 0; r < 2; r++) {
    const s = r ? 1 : -1, s0 = S0(s), e0 = E0(s), h0 = H0(s), S = P(B, o, ix.jt, s0), Er = P(B, o, ix.jt, e0), Hs = P(B, o, ix.spine, h0), Hn = P(B, o, ix.neck1, h0), l1 = len(sub(Er, S)), l2 = len(sub(h0, e0)) * sc;
    let H = Hs.map((q, i) => .35 * q + .65 * Hn[i]), d = sub(H, S), L = len(d); const mx = (l1 + l2) * (.965 - .085 * tate); if (L > mx) { H = S.map((q, i) => q + d[i] * mx / L); L = mx; } d = nrm(sub(H, S));
    const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L)))); let q = sub(Er, S).map(v => v / l1), side = [RJ[2] * s, RJ[5] * s, RJ[8] * s].map(v => v / sc); q = q.map((v, i) => v * (1 - .75 * tate) + tate * ((i === 1 ? -.75 : 0) + side[i] * .30)); const k = dot(q, d); q = nrm(q.map((v, i) => v - d[i] * k));
    const u = d.map((v, i) => v * Math.cos(a) + q[i] * Math.sin(a)), E = S.map((v, i) => v + u[i] * l1), R1 = mawasu(sub(Er, S), u, RJ), f = sub(H, E), R2 = mawasu(mv(R1, sub(h0, e0)), f, R1);
    for (const [i, R, p, q0] of [[nb + r, R1, S, s0], [nb + 2 + r, R2, E, e0]]) { const m = o + i * 12, t = mv(R, q0); for (let e = 0; e < 3; e++) { B[m + e * 4] = R[e * 3]; B[m + e * 4 + 1] = R[e * 3 + 1]; B[m + e * 4 + 2] = R[e * 3 + 2]; B[m + e * 4 + 3] = p[e] - t[e]; } }
  }
}
