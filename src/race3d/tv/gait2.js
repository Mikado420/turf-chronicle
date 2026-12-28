// 馬の動き（2026-12-28 作り直し）。足先の通り道・球節・ひじの振りを、京都の中継の返し馬を1/30秒ごとに測った値から作り、
// 歩き・返し馬（約7m/秒）・全力（15m/秒〜）の3つを速さで混ぜる。着いている足は、地面の速さと同じだけ後ろへ動く（滑らない）
import { Gait } from "../gait.js";
const TAU = Math.PI * 2, RD = Math.PI / 180, cl = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, N = 128;
/** 折れ線の値 [[位置,値]…] を、なめらかな表にする（行き過ぎない3次） */
const tab = K => { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); const T = new Float32Array(N + 1); let j = 0; for (let q = 0; q <= N; q++) { const x = q / N; while (j < n - 2 && x > K[j + 1][0]) j++; const h = K[j + 1][0] - K[j][0], t = (x - K[j][0]) / h, t2 = t * t, t3 = t2 * t; T[q] = (2 * t3 - 3 * t2 + 1) * K[j][1] + (t3 - 2 * t2 + t) * h * m[j] + (3 * t2 - 2 * t3) * K[j + 1][1] + (t3 - t2) * h * m[j + 1]; } return T; };
const at = (T, x) => { x = cl(x, 0, 1) * N; const i = Math.min(N - 1, x | 0); return T[i] + (T[i + 1] - T[i]) * (x - i); };
// X：離れてから着くまでの、前への進み（0→1）　Y：足先の高さ[m]　P：球節から下の角度（鉛直から、前が＋）　E：ひじ／ももの振り　S：着いている間　W：浮いている間
const F = {
  walk: { X: tab([[0, 0], [.12, .03], [.3, .24], [.5, .56], [.7, .88], [.85, 1.02], [1, 1]]), Y: tab([[0, 0], [.15, .085], [.35, .125], [.55, .10], [.8, .055], [1, 0]]), PS: tab([[0, 30], [.18, 42], [.5, 47], [.78, 36], [.92, 12], [1, -12]]), PW: tab([[0, -12], [.2, -52], [.38, -58], [.6, -22], [.82, 14], [1, 30]]), ES: tab([[0, 17], [.5, 0], [1, -15]]), EW: tab([[0, -15], [.35, 2], [.75, 22], [1, 17]]) },
  cant: { X: tab([[0, 0], [.13, -.06], [.23, .02], [.32, .14], [.42, .34], [.52, .55], [.62, .75], [.71, .94], [.80, 1.07], [.90, 1.10], [1, 1]]), Y: tab([[0, 0], [.14, .11], [.24, .18], [.36, .205], [.5, .19], [.62, .16], [.72, .125], [.82, .095], [.92, .05], [1, 0]]), PS: tab([[0, 42], [.2, 53], [.5, 55], [.75, 38], [.9, 10], [1, -15]]), PW: tab([[0, -15], [.14, -82], [.25, -88], [.33, -80], [.43, -56], [.53, -40], [.62, -26], [.72, 5], [.82, 32], [.92, 44], [1, 42]]), ES: tab([[0, 40], [.18, 30], [.4, 10], [.6, -3], [1, -16]]), EW: tab([[0, -16], [.16, -16], [.3, -8], [.45, 2], [.6, 14], [.75, 28], [.9, 40], [1, 40]]) },
  gal: { X: tab([[0, 0], [.10, -.05], [.2, -.01], [.32, .12], [.44, .33], [.56, .62], [.66, .88], [.76, 1.08], [.86, 1.13], [.94, 1.09], [1, 1]]), Y: tab([[0, 0], [.12, .22], [.23, .45], [.34, .54], [.45, .49], [.56, .38], [.66, .30], [.77, .225], [.87, .13], [.95, .045], [1, 0]]), PS: tab([[0, 45], [.2, 60], [.5, 66], [.75, 45], [.9, 12], [1, -18]]), PW: tab([[0, -18], [.12, -88], [.24, -112], [.35, -108], [.46, -78], [.56, -48], [.66, -10], [.76, 26], [.86, 44], [1, 45]]), ES: tab([[0, 44], [.2, 33], [.45, 10], [.65, -4], [1, -18]]), EW: tab([[0, -18], [.15, -16], [.3, -6], [.45, 6], [.6, 18], [.75, 34], [.88, 45], [1, 44]]) } };
const Hh = {
  walk: { X: tab([[0, 0], [.12, .04], [.3, .26], [.5, .57], [.7, .87], [.86, 1.01], [1, 1]]), Y: tab([[0, 0], [.16, .075], [.36, .11], [.58, .09], [.82, .045], [1, 0]]), PS: tab([[0, 28], [.18, 40], [.5, 44], [.78, 30], [.92, 5], [1, -18]]), PW: tab([[0, -18], [.2, -46], [.4, -40], [.62, -8], [.84, 18], [1, 28]]), ES: tab([[0, 41], [.5, 26], [1, 11]]), EW: tab([[0, 11], [.3, 22], [.7, 43], [1, 41]]) },
  cant: { X: tab([[0, 0], [.13, -.07], [.22, -.10], [.32, -.06], [.42, .10], [.52, .28], [.62, .48], [.72, .69], [.81, .85], [.91, .97], [1, 1]]), Y: tab([[0, 0], [.13, .12], [.22, .20], [.33, .25], [.45, .24], [.56, .20], [.66, .155], [.78, .12], [.9, .065], [1, 0]]), PS: tab([[0, 45], [.18, 54], [.5, 50], [.75, 24], [.9, 0], [1, -20]]), PW: tab([[0, -20], [.13, -48], [.23, -66], [.33, -74], [.44, -44], [.54, -26], [.64, -4], [.74, 20], [.84, 37], [.93, 46], [1, 45]]), ES: tab([[0, 46], [.35, 34], [.7, 18], [1, 6]]), EW: tab([[0, 6], [.2, 9], [.4, 26], [.6, 41], [.8, 50], [1, 46]]) },
  gal: { X: tab([[0, 0], [.10, -.05], [.2, -.05], [.32, .06], [.45, .28], [.58, .54], [.7, .78], [.82, .95], [.92, 1.01], [1, 1]]), Y: tab([[0, 0], [.12, .19], [.24, .36], [.37, .42], [.5, .36], [.63, .26], [.76, .17], [.88, .085], [1, 0]]), PS: tab([[0, 45], [.18, 58], [.5, 56], [.75, 26], [.9, 0], [1, -24]]), PW: tab([[0, -24], [.13, -66], [.25, -88], [.37, -78], [.5, -46], [.62, -14], [.74, 14], [.85, 36], [1, 45]]), ES: tab([[0, 48], [.35, 35], [.7, 17], [1, 4]]), EW: tab([[0, 4], [.18, 9], [.38, 30], [.58, 46], [.8, 54], [1, 48]]) } };
const GX = 9;
const HF = tab([[0, -18], [.3, -10], [.7, -5], [1, -20]]);
/** 1完歩の長さ[m] */
const stride = v => v < 3 ? .95 + .5 * v : 1.46 + .33 * v;
Gait.freq = v => v / stride(v);
const mix2 = (a, b, k) => a + (b - a) * k;
export class Gait2 extends Gait {
  pose(st, w, out, o) {
    const v = st.v, walk = v < 3, k = ss(7, 15, v), g = walk ? 0 : 1, ph = st.phase, run = cl((v - 6) / 9, 0, 1), L = stride(v), R = st.lead < 0;
    const off = walk ? { hL: 0, fL: .25, hR: .5, fR: .75 } : (() => { const m = [0, .19 + (.13 - .19) * k, .335 + (.36 - .335) * k, .535 + (.50 - .535) * k]; return R ? { hL: m[0], hR: m[1], fL: m[2], fR: m[3] } : { hR: m[0], hL: m[1], fR: m[2], fL: m[3] }; })();
    const { rz, ry, rx, ix } = this, S = (q, p) => Math.sin(TAU * (ph * q - p)), C = (q, p) => Math.cos(TAU * (ph * q - p)); rz.fill(0); ry.fill(0); rx.fill(0);
    // 胴と首：前脚が着くころに沈み、浮いている間がいちばん高い。首は後ろ脚が着くと起き、前脚で支えると下がる
    const bob = g ? .034 * C(1, .92) - .050 - .025 * k : .010 * C(2, .1) - .030, pit = g * .050 * C(1, .47), tuck = g * (.075 + .055 * k) * C(1, .98) + (walk ? .018 * S(2, 0) : 0);
    rz[ix.spine] = pit; rz[ix.pelvis] = tuck - pit * .4; rx[ix.spine] = walk ? .020 * S(1, .1) : 0; rx[ix.pelvis] = walk ? .030 * S(1, .35) : 0;
    const nod = g * -(.105 - .02 * k) * C(1, .19) + (walk ? .040 * S(2, .18) : 0), nl = walk ? -.16 : -.10 - .26 * k; rz[ix.neck1] = nl - nod - pit * .6; rz[ix.neck2] = (walk ? -.10 : -.07 - .04 * k) - nod * .35; rz[ix.neck3] = -.02; rz[ix.head] = (walk ? -.02 : -.12 + .50 * k) + nod * .75;
    ry[ix.neck1] = st.look || 0; ry[ix.neck2] = (st.look || 0) * .6;
    const tt = st.time * (walk ? 1.7 : 5) + st.seed, tl = walk ? -.08 : -.42 - .30 * run; rz[ix.tail1] = tl - pit; rz[ix.tail2] = (walk ? -.03 : -.12) + .09 * g * S(1, .2); rz[ix.tail3] = (walk ? .02 : .10) + .12 * g * S(1, .36); rz[ix.tail4] = (walk ? .04 : .14) + .15 * g * S(1, .52); ry[ix.tail1] = .10 * Math.sin(tt); rx[ix.tail2] = (walk ? .10 : .06) * Math.sin(tt - .7); rx[ix.tail3] = (walk ? .12 : .10) * Math.sin(tt - 1.4);
    // 騎手：歩くときは背を起こし、返し馬では腰を浮かせて軽く起こす
    // （歩きと駆け足の境目で姿勢が1コマで変わると頭が飛ぶので、0.35秒ほどかけて移す。場所が変わったときは待たない）
    const tw = walk ? 1 : 0, far = st._jx === undefined || Math.hypot(st.x - st._jx, st.z - st._jz) > 3, dtj = st.time - (st._jt ?? -9); st._jw = far ? tw : st._jw + (tw - st._jw) * cl(dtj * 5, 0, 1); st._jx = st.x; st._jz = st.z; st._jt = st.time; const jw = st._jw;
    // kamae：愛馬の結果などで、騎手の体を起こす動きを弱める（0〜1。ふだんは0）
    const ka = 1 - (this.kamae || 0), up = mix2(.30 * (1 - k), .78, jw) * ka; rz[ix.jt] = -pit * 1.1 + g * .045 * S(1, .40) + up; rz[ix.jh] = g * -.02 - pit * .2 - mix2(.26 * (1 - k), .66, jw) * ka;
    const cr = Math.cos(w.roll || 0), sr = Math.sin(w.roll || 0), cy = Math.cos(w.yaw), sy = Math.sin(w.yaw), D = this.D, B = this.b;
    const place = (i, dy, az) => { const [, p, h] = B[i], a = az === undefined ? rz[i] : az, c = Math.cos(a), s = Math.sin(a), cb = Math.cos(ry[i]), sb = Math.sin(ry[i]), ca = Math.cos(rx[i]), sa = Math.sin(rx[i]);
      const r = [c * cb, c * sb * sa - s * ca, c * sb * ca + s * sa, s * cb, s * sb * sa + c * ca, s * sb * ca - c * sa, -sb, cb * sa, cb * ca], t = [h[0] - r[0] * h[0] - r[1] * h[1] - r[2] * h[2], h[1] + dy - r[3] * h[0] - r[4] * h[1] - r[5] * h[2], h[2] - r[6] * h[0] - r[7] * h[1] - r[8] * h[2]], z = i * 12;
      if (p < 0) { for (let q = 0; q < 3; q++) { D[z + q * 4] = r[q * 3]; D[z + q * 4 + 1] = r[q * 3 + 1]; D[z + q * 4 + 2] = r[q * 3 + 2]; D[z + q * 4 + 3] = t[q]; } return; }
      const m = p * 12; for (let q = 0; q < 3; q++) { const a0 = D[m + q * 4], a1 = D[m + q * 4 + 1], a2 = D[m + q * 4 + 2]; for (let e = 0; e < 3; e++) D[z + q * 4 + e] = a0 * r[e] + a1 * r[3 + e] + a2 * r[6 + e]; D[z + q * 4 + 3] = a0 * t[0] + a1 * t[1] + a2 * t[2] + D[m + q * 4 + 3]; } };
    const legB = this.legB || (this.legB = new Set(this.legs.flatMap(l => l.i.slice(l.f ? 0 : 1)))); for (let i = 0; i < this.n; i++) if (!legB.has(i)) place(i, B[i][1] < 0 ? bob : 0);
    const pt = (i, x, y) => { const z = i * 12; return [D[z] * x + D[z + 1] * y + D[z + 3], D[z + 4] * x + D[z + 5] * y + D[z + 7]]; };
    for (const q of this.legs) { const f = q.f, Q = f ? F : Hh, A = walk ? Q.walk : Q.cant, Z = walk ? Q.walk : Q.gal, val = (n, x) => { const a = at(A[n], x); return k > 0 && !walk ? a + (at(Z[n], x) - a) * k : a; };
      const duty = walk ? (f ? .58 : .62) : (f ? .335 : .35) + ((f ? .212 : .216) - (f ? .335 : .35)) * k, sw = Math.min(duty * L, f ? 1.36 : 1.44), t = (((ph - off[q.id]) % 1) + 1) % 1, mid = (f ? (walk ? .515 : .475 + .02 * k) : (walk ? -.575 : -.62 + .0 * k)) * (q.km || 1), td = mid + sw / 2, lo = mid - sw / 2, on = t < duty;
      let sx, y = 0, P, E, ho, lift = 0; const a = q.a, [l0, l1, l2, l3, l4, l5] = q.l, a5 = a[5];
      if (on) { const u = t / duty; sx = td - sw * u; P = val("PS", u); E = val("ES", u); ho = a5 - ss(.74, 1, u) * 55 * RD; }
      else { const u = (t - duty) / (1 - duty); sx = lo + sw * val("X", u); y = val("Y", u); P = val("PW", u); E = val("EW", u); ho = (P + at(HF, u) - 90) * RD; }
      const par = f ? ix.spine : ix.pelvis, pa = Math.atan2(D[par * 12 + 4], D[par * 12]); let s0, s1, ex = 0, ey = 0, dx, dy, d, j, k0, pas, fx, fy, cx, cY; const mx = (l2 + l3) * .9985;
      const foot = () => { cx = sx - Math.cos(ho) * l5; cY = y - Math.sin(ho) * l5; pas = (P - 90) * RD; fx = cx - Math.cos(pas) * l4; fy = cY - Math.sin(pas) * l4; }; foot();
      const up2 = e0 => { if (f) { s0 = a[0] + pa + (E * .16) * RD + e0 * .35; j = pt(par, q.J[0][0], q.J[0][1]); k0 = [j[0] + Math.cos(s0) * l0, j[1] + Math.sin(s0) * l0]; s1 = a[1] + pa * .5 + E * RD + e0; } else { s0 = 0; k0 = pt(par, q.J[1][0], q.J[1][1]); s1 = (E - 90) * RD + pa * .5 + e0; }
        ex = k0[0] + Math.cos(s1) * l1; ey = k0[1] + Math.sin(s1) * l1; dx = fx - ex; dy = fy - ey; return d = Math.hypot(dx, dy); };
      const d0 = up2(0), uw = on ? 1 : (z => Math.max(1 - ss(0, .18, z), ss(.75, 1, z)))((t - duty) / (1 - duty)); if (d0 > mx && uw > 0) { let es = Math.atan2(fy - k0[1], fx - k0[0]) - s1; es = cl(Math.atan2(Math.sin(es), Math.cos(es)), -.7, .7); up2(es * cl((d0 - mx) * 7, 0, 1) * uw); } // 届かないぶんに応じて、上の骨を足先のほうへ振る（急に動かさない）
      if (d > mx && uw > 0) { // それでも届かないとき：着くころは球節を寝かせ、離れるころはかかとを上げる
        const lateS = on ? t / duty > .5 : (t - duty) / (1 - duty) < .5, P1 = P, h1 = ho, tr = x => { if (lateS) { P = P1 - x * 34; ho = h1 - x * 42 * RD; } else P = P1 + x * 30; foot(); dx = fx - ex; dy = fy - ey; return d = Math.hypot(dx, dy); }; const d1 = d - mx; let x = cl(d1 * GX, 0, 1); tr(x * uw); x = cl(x + Math.max(0, d - mx) * GX * .8, 0, 1); tr(x * uw); }
      if (f && on) { const P0 = P, want = mx * .985, m2 = x => { P = P0 + x; foot(); dx = fx - ex; dy = fy - ey; return d = Math.hypot(dx, dy); }, uu = t / duty, X = Math.max(0, 76 - P0) * ss(0, .15, uu) * (1 - ss(.45, .85, uu)); if (d < want) { if (m2(X) > want) { let lo2 = 0, hi = X; for (let i = 0; i < 9; i++) { const c = (lo2 + hi) / 2; if (m2(c) < want) lo2 = c; else hi = c; } m2(hi); } } } // 体を支える前脚は、ひざを伸ばし、球節で沈む
      if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; } const mn = Math.abs(l2 - l3) + .06; if (d < mn) { dx *= mn / d; dy *= mn / d; d = mn; }
      const ba = Math.atan2(dy, dx), of = Math.acos(cl((l2 * l2 + d * d - l3 * l3) / (2 * l2 * d), -1, 1)), m = f ? ba + of : ba - of, kx = ex + Math.cos(m) * l2, ky = ey + Math.sin(m) * l2, lw = Math.atan2(ey + dy - ky, ex + dx - kx), ps = Math.atan2(cY - (ey + dy), cx - (ex + dx));
      const ab = [s0, s1, m, lw, ps, ho]; let pd = pa; for (let i = f ? 0 : 1; i < 6; i++) { const de = ab[i] - a[i]; let r = de - pd; r = Math.atan2(Math.sin(r), Math.cos(r)); place(q.i[i], 0, r); pd = de; } }
    for (let i = 0; i < this.n; i++) { const z = i * 12, x = o + i * 12; for (let e = 0; e < 4; e++) { const X = D[z + e], y0 = D[z + 4 + e], z0 = D[z + 8 + e], Y = y0 * cr + z0 * sr, Z = z0 * cr - y0 * sr; out[x + e] = cy * X + sy * Z + (e === 3 ? w.x : 0); out[x + 4 + e] = Y + (e === 3 ? w.y : 0); out[x + 8 + e] = -sy * X + cy * Z + (e === 3 ? w.z : 0); } }
  }
}
