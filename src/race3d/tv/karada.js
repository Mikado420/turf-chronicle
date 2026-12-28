// 仔馬〜3歳の体つきと毛色（2026-12-28 午後。確認ページの圧縮後のコードから書き戻した。名前と説明は付け直したもの）
// 月齢ごとの骨の太さ・長さの比から骨組みを作り直し、大人の形を骨ごとに縮めて描く。ひづめが地面に着くよう、後ろ脚の長さを合わせる
import * as T from "three"; import { COATS } from "../horses.js"; import { Gait2 } from "./gait2.js";
/** [月齢, 胴[長さ,高さ,幅], 腰[長さ,高さ,幅], 脚の長さ[上から5つ,太さ], 首[長さ,太さ,幅], 頭[長さ,高さ,幅], 尾[長さ,太さ], たてがみと尾の毛の長さ] */
const TUKI = [
  [1.5, [.555, .58, .53], [.545, .595, .52], [.65, .75, .835, .79, .60, .67], [.60, .50, .54], [.585, .69, .71], [.55, .72], .30],
  [5, [.69, .71, .65], [.68, .725, .645], [.76, .83, .895, .86, .74, .74], [.72, .64, .66], [.73, .77, .78], [.70, .80], .50],
  [13, [.87, .865, .78], [.87, .885, .79], [.92, .945, .97, .95, .90, .87], [.88, .775, .80], [.90, .905, .90], [.90, .92], .85],
  [26, [.955, .94, .895], [.955, .955, .90], [.98, .985, .995, .985, .97, .95], [.955, .895, .90], [.965, .96, .96], [1, 1], 1],
  [48, [1, 1, 1], [1, 1, 1], [1, 1, 1, 1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1], 1]];
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
const hiritsu = m => { let i = 0; while (i < TUKI.length - 2 && TUKI[i + 1][0] < m) i++; const k = Math.min(1, Math.max(0, (m - TUKI[i][0]) / (TUKI[i + 1][0] - TUKI[i][0]))); return TUKI[i].map((v, j) => mix(v, TUKI[i + 1][j], k)); };
/** 立ったときの足先の場所（前・後ろ） */
const ASHI = { f: [.545, 0], h: [-.605, 0] }, MEMO = new Map(), TMP = new Float32Array(12);
/** 骨組みを作る。B=大人の骨 [名前, 親, 場所]、m=月齢 */
function kumu(B, m) {
  const key = m.toFixed(1); if (MEMO.has(key)) return MEMO.get(key);
  const [, dou, koshi, ashi, kubi, atama, o, hair] = hiritsu(m), I = Object.fromEntries(B.map((b, i) => [b[0], i])), P = B.map(b => b[2]), n = B.length;
  // 骨の向き a に沿って l 倍、直角の向きに t 倍、幅を w 倍にする
  const nobasu = (a, l, t, w) => { const c = Math.cos(a), s = Math.sin(a); return [c * c * l + s * s * t, c * s * (l - t), c * s * (l - t), s * s * l + c * c * t, w]; }, ap = (M, x, y) => [M[0] * x + M[1] * y, M[2] * x + M[3] * y];
  const tate = kh => { // kh＝後ろ脚の長さの直し
    const M = [], N = [];
    for (let i = 0; i < n; i++) {
      const [name, pa, p] = B[i], v = name.replace(/[LR]$/, ""), next = { neck1: "neck2", neck2: "neck3", neck3: "head", tail1: "tail2", tail2: "tail3", tail3: "tail4" }[name], leg = /^(hum|fore|fcan|fpas|fhoo|fem|tib|hcan|hpas|hhoo)$/.test(v); let q;
      if (leg) { const lr = name.slice(-1), L = v[0] === "h" && v !== "hum" || v === "fem" || v === "tib" ? ["fem", "tib", "hcan", "hpas", "hhoo"] : ["hum", "fore", "fcan", "fpas", "fhoo"], j = L.indexOf(v), e = j < 4 ? P[I[L[j + 1] + lr]] : ASHI[L[0] === "hum" ? "f" : "h"], a = Math.atan2(e[1] - p[1], e[0] - p[0]), l = ashi[j] * (L[0] === "fem" ? kh : 1), t = j === 0 ? mix(dou[1], ashi[5], .35) : ashi[5] * (j === 4 ? .97 : 1); q = nobasu(a, l, t, j === 0 ? mix(dou[2], ashi[5], .4) : t); }
      else if (/^neck/.test(name)) { const e = P[I[next]], a = Math.atan2(e[1] - p[1], e[0] - p[0]), k = name[4] / 3; q = nobasu(a, kubi[0], mix(mix(dou[1], kubi[1], .55), kubi[1], k), kubi[2]); }
      else if (name === "head") q = nobasu(-.873, atama[0], atama[1], atama[2]);
      else if (/^tail/.test(name)) { const e = next ? P[I[next]] : [p[0] - .02, p[1] - .3]; q = nobasu(Math.atan2(e[1] - p[1], e[0] - p[0]), o[0], o[1], o[1]); }
      else q = name === "pelvis" ? [koshi[0], 0, 0, koshi[1], koshi[2]] : [dou[0], 0, 0, dou[1], dou[2]];
      M[i] = q; if (pa < 0) N[i] = [p[0] * dou[0], p[1], 0]; else { const e = P[pa], d = ap(M[pa], p[0] - e[0], p[1] - e[1]); N[i] = [N[pa][0] + d[0], N[pa][1] + d[1], N[pa][2] + (p[2] - e[2]) * M[pa][4]]; }
    }
    const saki = (b, t) => { const i = I[b + "L"], d = ap(M[i], t[0] - P[i][0], t[1] - P[i][1]); return [N[i][0] + d[0], N[i][1] + d[1]]; }; return { M, N, f: saki("fhoo", ASHI.f), h: saki("hhoo", ASHI.h) };
  };
  let lo = .7, hi = 1.4, R; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; R = tate(k); if (R.h[1] > R.f[1]) lo = k; else hi = k; }
  const up = -R.f[1], fy = P[I.foreL][1], q = (R.N[I.foreL][1] + up) / fy; for (const p of R.N) p[1] += up; R.f[1] += up; R.h[1] += up; // q＝前脚の長さの比。歩幅と速さをこれで合わせる
  const C = R.N.map(p => p.map(v => v / q)), g = new Gait2(B.map((b, i) => [b[0], b[1], C[i]]));
  for (const l of g.legs) { l.so = (l.f ? R.f : R.h).map(v => v / q); l.km = l.so[0] / (l.f ? ASHI.f : ASHI.h)[0]; const J = [...l.J, l.so]; l.l = J.slice(0, -1).map((p, i) => Math.hypot(J[i + 1][0] - p[0], J[i + 1][1] - p[1])); l.a = J.slice(0, -1).map((p, i) => Math.atan2(J[i + 1][1] - p[1], J[i + 1][0] - p[0])); }
  const out = { m, g, A: R.M.map((M, i) => { const [a, b, c, d, w] = M.map(v => v / q), p = P[i], t = C[i]; return [a, b, 0, t[0] - a * p[0] - b * p[1], c, d, 0, t[1] - c * p[0] - d * p[1], 0, 0, w, t[2] - w * p[2]]; }), q, hair, n, hk: (lo + hi) / 2, withers: q * (C[I.scapL][1] + (1.62 - P[I.scapL][1]) * dou[1] / q) };
  MEMO.set(key, out); return out;
}
/** 骨の計算と、毛の描き方に、体つきを差し込む（1回だけ） */
function ireru(st) {
  const hs = st.hs, G = hs.gait; if (G._karada) return; G._karada = 1; const moto = G.pose; hs._bones = G.b;
  G.pose = function (h, w, out, o) {
    const b = h.body; if (!b) return moto.call(this, h, w, out, o); const s = Object.create(h); s.v = h.v / b.q; b.g.pose(s, w, out, o); const q = b.q, c = [w.x, w.y, w.z];
    for (let i = 0; i < b.n; i++) { const k = o + i * 12, A = b.A[i]; for (let r = 0; r < 3; r++) { const x = out[k + r * 4], y = out[k + r * 4 + 1], z = out[k + r * 4 + 2], t = out[k + r * 4 + 3] - c[r]; for (let j = 0; j < 4; j++) TMP[r * 4 + j] = q * (x * A[j] + y * A[4 + j] + z * A[8 + j] + (j === 3 ? t : 0)) + (j === 3 ? c[r] : 0); } out.set(TMP, k); }
  };
  for (const k of ["h0", "h1"]) { const m = hs.meshes[k].e.material; if (m._kd) continue; m._kd = 1; m.fragmentShader = m.fragmentShader.replace("if(a<.25)discard;", "float hk=pc(9).a;if(hk>0.){hk=vR.x<0.?mix(.5,1.,hk):hk;if(vA.y>hk*(.8+.4*t.r))discard;}if(a<.25)discard;"); m.needsUpdate = true; }
}
/** 若い馬の体の毛並み：つやを弱める */
const tsuya = hs => { const m = hs.meshes.b0.e.material; if (m.fragmentShader.includes("pc(6).a")) return; m.fragmentShader = m.fragmentShader.replace("vec2 xy=(t.xy*2.-1.)*1.18;", "float yg=pc(6).a;vec2 xy=(t.xy*2.-1.)*1.18*(1.-yg);").replace("float ro=mix(.66,", "float ro=yg*.12+mix(.66,"); m.needsUpdate = true; };
const iro = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
/** 毛色。仔馬は脚と毛先が淡い。芦毛は、生まれたときの色 born から少しずつ白くなる */
function keiro(hs, h, coat, m, born = "鹿毛") {
  const D = hs.pal, set = (i, v) => D.set(v, (h.i * 12 + i) * 4), ko = Math.max(0, Math.min(1, (9 - m) / 6)); let c = COATS[coat]; if (!c) return;
  let a = iro(c[0]), b = iro(c[1]), leg = iro(c[3]), hi = c[4], ke = iro(c[5]), gr = c[6];
  if (coat === "芦毛" && m < 40) { const o = COATS[born], k = Math.max(0, Math.min(1, (m - 5) / 40)) ** 1.8, sumi = iro("#3d3b3f"); a = mix(mix(iro(o[0]), sumi, Math.min(1, k * 9)), a, k); b = mix(mix(iro(o[1]), iro("#5a585c"), Math.min(1, k * 9)), b, k); leg = mix(iro(o[3]), leg, k); ke = mix(iro(o[5]), iro("#2a292c"), k); hi = o[4]; gr = k * .6; c = o; }
  if (ko) { const u = mix(a, iro("#9a7350"), .42); leg = mix(leg, u, ko * .85); hi = mix(hi, .75, ko); a = mix(a, mix(a, iro("#8a6242"), .22), ko); ke = mix(ke, mix(ke, a, .45), ko); }
  set(0, [...a, h.i * .37 % 1]); set(1, [...b, c[2]]); set(2, [...leg, hi]); D[(h.i * 12 + 3) * 4 + 2] = gr; set(6, [...ke, 0]);
}
/** 馬 h を月齢 m の姿にする。m=0 で大人に戻す。coat を渡すと毛色も替える */
export function sodatsu(st, h, m, coat, born) {
  const hs = st.hs; ireru(st); h.body = m && m < 47 ? kumu(hs._bones, m) : null; const k = (h.i * 12 + 9) * 4 + 3; hs.pal[k] = h.body && h.body.hair < .99 ? h.body.hair : 0; if (coat) keiro(hs, h, coat, m || 60, born); tsuya(hs);
  hs.pal[(h.i * 12 + 6) * 4 + 3] = h.body ? Math.max(0, Math.min(.78, .78 * (30 - m) / 27)) : 0; hs.P.needsUpdate = true;
}
/** 鞍などを外したとき、馬具のうち頭の部分だけを残す（つながった形ごとに見て、頭より後ろの物を抜く） */
export function atamaDake(hs, on) {
  const g0 = hs.meshes.g0, g = g0.g; g0._i0 ??= g.index;
  if (on && !g0._i1) {
    const P = g.attributes.aP, K = g.attributes.aA, X = g0._i0.array, n = P.count, F = [...Array(n).keys()], oya = i => { while (F[i] !== i) i = F[i] = F[F[i]]; return i; }, S = {};
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map(j => P.array[i * 4 + j] >> 4).join(); if (k in S) F[oya(i)] = oya(S[k]); else S[k] = i; }
    for (let i = 0; i < X.length; i += 3) for (const j of [1, 2]) F[oya(X[i + j])] = oya(X[i]);
    const mn = {}; for (let i = 0; i < n; i++) { const r = oya(i); mn[r] = Math.min(mn[r] ?? 9, P.array[i * 4] / 32767 * 2.5); }
    const L = []; for (let i = 0; i < X.length; i += 3) { const r = oya(X[i]); if (K.array[X[i] * 4] === 5 || mn[r] < 1.05) continue; L.push(X[i], X[i + 1], X[i + 2]); } g0._i1 = new T.BufferAttribute(new Uint16Array(L), 1);
  }
  g.setIndex(on ? g0._i1 : g0._i0);
}
