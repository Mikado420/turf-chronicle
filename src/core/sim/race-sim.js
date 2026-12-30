// レースの模擬。0.5秒ごとに全馬の速さ・脚の残り・位置を進め、ゴールした順が着順になる。
import { course } from "./courses.js";
// 数値は実際の集計に合うように決めた（check.mjs で比べられる）
export const CFG = {
  dt: 0.5, // 1歩の時間（秒）
  sigma: 49.74, // 酸素で出せる力の上限（W/kg）
  e0: 2778, // ためてある脚（J/kg）
  ramp: 11, // 息が上がりきるまでの速さ（秒）
  k: 4.4, // 速さが上がると必要な力が増える度合い
  need: 70.39, // 秒速17mで必要な力（W/kg）
  slope: 4.962, // 上り坂1%で増える力
  bend: 0.7848, // コーナーで増える力
  // 能力の役割：距離（短い＝スピード、長い＝スタミナ）、流れ（遅い＝瞬発力、速い＝根性）、馬場（重い・坂・ダート＝パワー）
  sp: 0.0225, spS: 0.0085, // スピード1点で増える脚と、減る持久力（短い距離ほど得になる）
  st: 0.0116, stE: 0.0142, // スタミナ1点で増える持久力と、減る脚（長い距離ほど得になる）
  vb: 0.001116, // 瞬発力1点で上がる最高速
  gr: 0.016, duel: 0.0002, // 根性1点で減る失速と、並んでいるときに楽になる度合い
  pw: 0.04, pwG: 0.042, pwD: 0.0032, // パワー1点で減る負担：坂、重い馬場、ダート
  dirtSp: 0.5, // ダートでスピードが効く割合
  flow: 0.028, // 流れの遅い・速いの目安と、それで瞬発力・根性の効き目が変わる幅
  vmax: 18.27, // 直線の最高速の目安（m/s・芝）
  vmaxDirt: 17.19, // 同・ダート
  dirt: 1.234, // ダートで増える力
  fade: 0.04664, // 追い出してからの失速
  draft: 0.0705, // 前に馬がいるときに減る力
  kick: 0.1526, // 追い出しの前のめり度
  gap: 37.55, // 先頭から最後方までの長さの目安（m・16頭）
  slack: [0,0.022],
  slackSd: 0.028, // 先頭の抑え方のばらつき
  press: 0.1808, // 競りかけられたときに速くなる幅
  dash: 0.075,
  lim: 0.01392, // 道中に無理をする上限
  squeeze: 0.8743, // 3〜4コーナーで隊列が縮まる割合
  wave: 0.01, // 調子の波1の影響
  leg: 0.01985, // その日の伸びのばらつき
  lateP: 0.15, // 出遅れの割合（少しでも遅れた馬を含む）
  slackT: [[1000,-0.009891],[1200,-0.01526],[1600,0.004993],[2000,0.002249],[2400,-0.0004955],[3200,-0.01598]], // 距離ごとの先頭の抑え方（芝）
  slackD: [[1000,-0.009425],[1200,-0.009659],[1600,-0.006126],[1800,0.0006403],[2100,-0.00221],[2400,-0.007061]], // 同・ダート
  dashT: [[1000,0.1086],[1200,0.1036],[1600,0.09857],[2400,0.1086],[3200,0.1136]], // 距離ごとの発走後の速さ
  prefSd: 0.4622, // 位置取りの好みのばらつき
  solo: 30, soloV: .6, soloKeep: .3, soloE: .08, // 大逃げ（pref 3.5以上）：後ろとの差m（短い距離では小さく）、差を広げる速さm/s、4コーナーで残る差の割合、離して走る余分な力（差が大きい日ほど重い）
  flexP: .3, flexLoss: .006, // 自在先行・自在差し：得意な位置のとなりで走る割合と、そのときの損。自在（flex 2）はどこでも損がない
  legV: 0.008013, // 最高速のばらつき
  kr: 0.6566, // 直線の長さが追い出しに効く割合
  k0: 231.9, // 追い出しの基準（ゴールまでm）
  kp: 35, // 後ろの馬が早く動く幅
  dash0: 180,
  dashL: 170,
  bendV: 0.005049, // コーナーで下がる最高速
  settle: 420, // 先頭争いが終わる目安（m）
  wide: 0.02349, // 先頭争いで外の馬が不利になる度合い
  look: 50,
  side: 0.4229,
  tuck: 0.6902,
  bu: 0.0032, // 瞬発力1点で直線が楽になる度合い
  comp: 4, // 遅い流れで隊列が詰まる度合い
  compAt: 0,
  chase: 0.75, // 先行馬のうち、遅いときに早めに並びかける割合
  chaseX: 1173, // 並びかけ始める所（ゴールまでm）
  chaseV: -0.02, // どのくらい遅いと並びかけるか
  chaseL: 0.055, // 直線が長いコースで並びかけやすくなる幅
  gu: 0.7, // 根性が脚の残り少ないときに効く度合い
  own: 0.05484, // 先頭が自分の実力で流れを決める割合
  drift: 0.8075, // 長い距離で位置取りが入れ替わる度合い
  wl: 0.15, // 外を回る距離の損（芝）
  wlD: 0.427, // 同・ダート
  cut: 1.9, // 発走後に内へ寄る速さ（m/s）
  dirtOut: 1.846, // ダートで外を通る幅
  fpow: 0.1351,
  legE: 0.01092, // 脚の量のばらつき
  xs: 0.038, // ダートの内で砂をかぶる負担
  gateT: 2.9, // 発走の加速
  pull: 2.101, // かかったときに使う力
  runup: 0.7, // 計時が始まるまでの秒
  ease: 0.11, easeFrom: 3, easeMax: 2.8, easeAt: 480, // 大きく離した先頭の馬が流す：1m多く離すごとに落とす速さ、流し始める差m、落とす速さの上限m/s、流し始める所（ゴールまでm）
};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const GOING = { turf: [[1, 1], [1.038, .990], [1.087, .973], [1.160, .952]], dirt: [[1, 1], [.991, 1.003], [.970, 1.010], [.961, 1.013]] };
const ln17 = Math.log(17);
/** 走る前の下ごしらえ。weight=基準との斤量差(kg)、going=0良〜3不良 */
export function prepare(hs, race, C = CFG) {
  const c = course(race), n = hs.length, go = GOING[race.surface][race.going || 0], dirt = race.surface === "dirt";
  const F = () => new Float64Array(n), o = { c, n, dirt, sig: F(), e0: F(), vm: F(), need: F(), up: F(), ve: F(), grit: F(), duel: F(), vb: F(), acc: F(), burst: F(), pref: F(), flex: F(), gate: F(), temper: F(), nimble: F(), pack: F(), wave: F(), thread: F(), lean: F(), mood: F() };
  for (let i = 0; i < n; i++) {
    const h = hs[i], s = h.stats, t = h.traits || {}, soft = (go[0] - 1) * (dirt ? 0 : 1);
    let q = 1 - (1 - (dirt ? h.aptitude.dirt : h.aptitude.turf)) * .12 - Math.max(0, (h.fatigue || 0) - 30) * .0006 - (h.weightDiff || 0) * .004 * 475 / (h.bodyWeight || 475);
    { const ap = h.aptitude, out = Math.max(0, (ap.minDistance || 0) - c.D, c.D - (ap.maxDistance || 9999)); q -= Math.min(.09, out / 200 * .0105); } // 得意な距離の外
    q += (t.hand || 0) * (c.left ? 1 : -1) * .004 + (t.wet || 0) * (race.going || 0) * .004;
    const S = (s.speed - 70) * (dirt ? C.dirtSp : 1), T = s.stamina - 70; o.sig[i] = C.sigma * (1 + C.st * T - C.spS * S) * q; o.e0[i] = C.e0 * Math.max(.3, 1 + C.sp * S - C.stE * T) * q;
    o.vm[i] = (dirt ? C.vmaxDirt : C.vmax) * go[1] * (1 + (q - 1) * .3); o.vb[i] = C.vb * (s.burst - 70);
    o.need[i] = C.need * (dirt ? C.dirt * (1 - C.pwD * (s.power - 70)) : 1) * (go[0] - soft * C.pwG * (s.power - 70));
    o.up[i] = C.slope * (1 - C.pw * (s.power - 70)); o.grit[i] = (s.guts - 70) * C.gr; o.duel[i] = (s.guts - 70) * C.duel; o.acc[i] = .32 * (1 + .012 * (s.burst - 70));
    o.burst[i] = (s.burst - 70) * C.bu; o.pref[i] = h.pref; o.flex[i] = h.flex || 0; o.gate[i] = t.gate || 0; o.temper[i] = Math.max(0, .5 + .5 * (t.temper || 0)); o.nimble[i] = t.nimble || 0; o.pack[i] = t.pack || 0; o.wave[i] = h.wave || 0; o.thread[i] = t.thread || 0; o.lean[i] = t.lean || 0; o.mood[i] = 1 + (t.mood || 0);
    let v = 16.5; for (let k = 0; k < 7; k++) { const T = c.D / v + 1, P = (o.sig[i] * Math.max(1, T - C.ramp * .62) + o.e0[i] * .97 - 210) / T; v = 17 * Math.pow(P / (o.need[i] * 1.035), 1 / C.k); }
    o.ve[i] = v;
  }
  o.real = hs.some(h => h.real); o.sc = hs.map(h => h.script || null); o.scripted = o.sc.some(Boolean);
  o.solo = C.solo * clamp((c.D - 600) / 1400, .3, 1); o.slackMean = o.slack0 = interp(dirt ? C.slackD : C.slackT, c.D); o.dash = interp(C.dashT, c.D); o.hard = 1 + .25 * (race.going || 0) * (dirt ? 0 : 1); // 重い馬場ほど、粘りの勝負になる
  return o;
}
function interp(t, x) { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; }
// アクシデントの起こりやすさ（1頭・1走あたり）。中止は合計で約0.37%（中央の平地の実績）になるように置いた
export const EV = { stop: .0025, fall: .0010, fib: .0003, bleed: .0015, bump: .012, shoe: .004, scratch: .002, exclude: .0015, inquiry: .25, demote: .09, tie: .0006 };
/** 発走前：取消（準備中に分かる）と除外（締切後、発走の直前）。どちらも馬券は返還する */
export function scratches(n, seed, E = EV) { const r = rng((seed ^ 0x5ca7c4) >>> 0), out = []; for (let i = 0; i < n; i++) { const u = r(); if (u < E.scratch) out.push({ i, type: "scratch" }); else if (u < E.scratch + E.exclude) out.push({ i, type: "exclude" }); } return n - out.length >= 5 ? out : out.slice(0, Math.max(0, n - 5)); }
/** 走っている間のアクシデントを先に決める。risk は馬ごとの倍率（疲れなど。1がふつう） */
function plan(p, seed, risk, E) { const r = rng((seed ^ 0xacc1de) >>> 0), D = p.c.D, L = []; for (let i = 0; i < p.n; i++) { const u = r(), a = r(), b = r(), k = risk ? risk[i] : 1, ok = k > 0 ? 1 : 0; let x = E.stop * k; // 倍率0の馬は、体の異常と落馬が起きない
    if (u < x) L.push({ i, type: "stop", at: D * (.25 + .72 * Math.sqrt(a)) }); else if (u < (x += E.fall * ok)) L.push({ i, type: "fall", at: a < .4 ? 4 + 25 * b : D * (.1 + .85 * b) });
    else if (u < (x += E.fib * ok)) L.push({ i, type: "fib", at: D * (.5 + .35 * a) }); else if (u < (x += E.bleed * ok)) L.push({ i, type: "bleed", at: D * (.5 + .4 * a) });
    else if (u < (x += E.bump)) L.push({ i, type: "bump", at: a < .35 ? 15 + 120 * b : a < .6 ? D - 900 + 400 * b : D - 420 + 330 * b, w: r() }); else if (u < (x += E.shoe)) L.push({ i, type: "shoe", at: D * a * .7 }); } return L; }
/** 1レースを走らせる。trace=trueなら0.5秒ごとの全馬の位置も返す（中継と2D表示に使う） */
const START = .3; // 発走の合図までの間。出る早さの差は、1コマ（0.5秒）より細かく反映する
export function simulate(p, seed, trace = false, C = CFG, ev = false) { // ev: true でアクシデントあり（{ risk: [...] } で馬ごとの倍率）。倍率の計算では使わない
  const r = rng(seed), { c, n, dirt } = p, D = c.D, dt = C.dt, F = () => new Float64Array(n);
  const s = F(), d = F(), v = F(), e = F(), t0 = F(), sig = F(), vm = F(), gap = F(), Xk = F(), lane = F(), tk = F(), fin = F(), t600 = F(), side = F(), gap2 = F(), chase = F(), s0 = F(), v0 = F(), limit = F(), late = new Uint8Array(n), big = F();
  const ord = new Int32Array(n), NC = c.corners.length, cross = Array.from({ length: NC }, F), laps = [];
  const slack = p.slackMean + C.slackSd * normal(r), sp = C.gap * (1 + .12 * normal(r)) * Math.sqrt(n / 16);
  let front = 0; for (let i = 0; i < n; i++) if (p.pref[i] >= 2.5) front++; // 前へ行きたい馬の数。自在の馬は、少なければ前、多ければ後ろを選びやすい
  for (let i = 0; i < n; i++) {
    let base = p.pref[i], off = 0; if (p.flex[i]) { const u = r(), q = front <= 1 ? .7 : front >= 4 ? .3 : .5; if (p.flex[i] === 2) base = u < q ? (u < q / 2 ? 3 : 2) : u < (1 + q) / 2 ? 1 : 0; else if (u < C.flexP) { base += u < C.flexP * q ? 1 : -1; off = C.flexLoss; } }
    const day = p.wave[i] * C.wave * p.mood[i] + C.leg * p.mood[i] * normal(r) - off, z = normal(r), pf = clamp(base + C.prefSd * z, -.3, 3.4), solo = p.pref[i] >= 3.5; if (solo) big[i] = p.solo * clamp(1 + .3 * z, .5, 1.6); const Q = p.sc[i]; if (Q && Q.S) big[i] = Q.S * (1 + .1 * z);
    sig[i] = p.sig[i] * (1 + day); e[i] = p.e0[i] * (1 + day + C.legE * normal(r)); vm[i] = p.vm[i] * (1 + day * .35 + C.legV * normal(r));
    d[i] = 1 + i * 1.15; ord[i] = i; lane[i] = 1 + Math.abs(normal(r)) * 1.3 + (dirt ? C.dirtOut : 0);
    const u = r(), pl = clamp(C.lateP * Math.exp(-.7 * p.gate[i]), .02, .6); t0[i] = START + .12 * r() - .04 * p.gate[i];
    if (u < pl * .12) { t0[i] += .9 + .8 * r(); late[i] = 2; } else if (u < pl) { t0[i] += .2 + .45 * r(); late[i] = 1; }
    gap[i] = solo ? -6 : sp * Math.max(0, 3 - pf) / 3; gap2[i] = gap[i] + (sp * clamp(3 - 1.35 - normal(r), 0, 3.2) / 3 - gap[i]) * C.drift * clamp((D - 1400) / 1000, 0, 1); limit[i] = p.ve[i] * (1 + day * .3); if (Q && Q.S) { t0[i] = START; late[i] = 0; } if (Q && Q.L) { t0[i] = START + Q.L * (.9 + .2 * r()); late[i] = 2; }
    if (Q && Q.M) { gap[i] = gap2[i] = sp * Q.M[2]; } if (solo) gap2[i] = gap[i]; chase[i] = pf > 1.2 && pf < 2.75 && r() < C.chase ? 1 : 0;
    Xk[i] = clamp(c.run * C.kr + C.k0 + 45 * normal(r) + (3 - pf) * C.kp * (c.run < 400 ? 1 : .3), 330, Math.min(820, D * .55)); if (Q && Q.K) Xk[i] = Q.K * (1 + .04 * normal(r));
  }
  const long = clamp((c.run - 300) / 200, 0, 1); let mean = 0; for (let i = 0; i < n; i++) mean += limit[i] / n; // 流れは、そのレースの水準に合わせて騎手が作る
  const acd = ev ? plan(p, seed, ev.risk, ev.rates || EV) : p.scripted ? [] : null; if (acd && p.scripted) p.sc.forEach((q, i) => { if (!q) return; for (let k = acd.length - 1; k >= 0; k--) if (acd[k].i === i) acd.splice(k, 1); const w = (x, g) => acd.push({ i, type: g, at: Math.max(3, D - x) }); if (q.T) w(q.T, "stop"); if (q.F) w(q.F, "fall"); if (q.B) w(q.B, "fade"); }); // 台本のアクシデントは必ず起こす
  const mvd = new Uint8Array(n), wt = F(); const log = [], fret = F(), FRET = 28, out = new Uint8Array(n), gone = new Uint8Array(n), tOut = F(), box = F();
  function hit(x, i, t) { // アクシデントが起きた瞬間
    const e0 = { i, type: x.type, t: (t - C.runup) * (c.scale || 1), s: s[i] };
    if (x.type === "stop") { out[i] = 1; tOut[i] = t; }
    else if (x.type === "fall") { out[i] = 2; gone[i] = 1; v[i] *= .75; for (let j = 0; j < n; j++) { const q = s[i] - s[j], y = Math.abs(d[i] - d[j]); if (j !== i && !out[j] && q > 0 && q < 7 && y < 1.2) { v[j] = Math.max(5, v[j] - 2.2); e[j] = Math.max(0, e[j] - 70); log.push({ i: j, type: "hampered", t: e0.t, s: s[j], by: i }); } } }
    else if (x.type === "fade") { sig[i] *= .72; vm[i] *= .86; limit[i] *= .86; e[i] *= .35; } else if (x.type === "fib") { sig[i] *= .78; vm[i] *= .90; e[i] *= .4; } else if (x.type === "bleed") { sig[i] *= .92; vm[i] *= .97; e[i] *= .75; } else if (x.type === "shoe") { sig[i] *= .996; vm[i] *= .998; }
    else if (x.type === "bump") { let by = -1, m = 3.2; for (let j = 0; j < n; j++) if (j !== i && !out[j]) { const q = Math.abs(s[j] - s[i]), y = Math.abs(d[j] - d[i]); if (q < 4 && y < m) { m = y; by = j; } } if (by < 0) return; e0.by = by; e0.w = x.w; v[i] = Math.max(4, v[i] - .5 - 1.1 * x.w); e[i] = Math.max(0, e[i] - 40 - 60 * x.w); }
    log.push(e0);
  }
  // fs/fk＝道中の流れ（前の集団の速さの平均）、wB・wG＝その流れでの瞬発力と根性の効き目
  let left = n, t = 0, nextLap = 200, fs = 0, fk = 0; const wB = F(), wG = F(); const tr = trace ? [] : null;
  const slope = C.slope;
  while (left > 0 && t < 400) {
    for (let a = 1; a < n; a++) { const i = ord[a]; let b = a - 1; while (b >= 0 && s[ord[b]] < s[i]) { ord[b + 1] = ord[b]; b--; } ord[b + 1] = i; }
    // 先頭に立つ気のある馬を基準にする。並びが決まったあとは、実際に先頭の馬
    let L = ord[0]; if (acd) for (let b = 0; b < n; b++) if (!out[ord[b]]) { L = ord[b]; break; }
    if (s[L] < C.settle) { let m = 1e9; for (let b = 0; b < n; b++) { const j = ord[b], q = s[ord[0]] - s[j]; if (q > 18) break; if (t + dt <= t0[j] || out[j]) continue; const w = gap[j] + q * 1.6 + (d[j] - 1) * C.wide; if (w < m) { m = w; L = j; } } }
    let lead = 0; if (big[L]) { const X = D - s[L]; lead = big[L] * clamp((s[L] - 250) / 650, 0, 1) * (1 - (1 - C.soloKeep) * clamp((1000 - X) / 500, 0, 1)); } // 大逃げの馬には付いていかず、後ろの馬だけで流れを作る
    const sL = s[L], vL = v[L]; { const j = big[L] && n > 1 ? ord[1] : L; if (s[j] > 300 && s[j] < D - 650) { fs += v[j] / (1 + p.dash * Math.exp(-Math.max(0, s[j] - C.dash0) / C.dashL) - p.slack0 * Math.min(1, s[j] / 700)); fk++; } } s0.set(s); v0.set(v); // 全馬を同じ瞬間の位置で判断させる
    if (tr) tr.push({ t: (t - C.runup) * c.scale, s: Float32Array.from(s), d: Float32Array.from(d), v: Float32Array.from(v), e: Float32Array.from(e, (x, i) => x / p.e0[i]) });
    const ramp = t < C.ramp * 3 ? 1 - .62 * Math.exp(-t / (C.ramp * .62)) * 1 : 1;
    for (let a = 0; a < n; a++) {
      const i = ord[a]; if (t + dt <= t0[i]) continue;
      if (acd) { for (const x of acd) if (x.i === i && !x.done && s[i] >= x.at) { x.done = 1; hit(x, i, t); } }
      if (out[i] === 1) { // 異常で止まる：速度を落としながら外へ出る
        const y = t - tOut[i]; v[i] = Math.max(0, v[i] - (y < 2.5 ? .9 : 2.2) * dt); s[i] += v[i] * dt; d[i] += 1.4 * dt; if (y > 2.5) gone[i] = 1; if (v[i] <= .1 && !fin[i]) { fin[i] = 1e6 - s[i]; left--; } continue; }
      if (gone[i]) { if (!fin[i]) { fin[i] = 1e6 - s[i]; left--; } v[i] = Math.max(9, v[i] - .5 * dt); s[i] += v[i] * dt; d[i] = Math.min(22, d[i] + .9 * dt); continue; } // 騎手が落ちた馬は、外を流して走る
      const X = D - s[i], ix = X > 0 ? (X / 10) | 0 : 0, k = c.curve[ix], g = c.grade[ix]; let tgt, nd = p.need[i], moving = p.sc[i] && p.sc[i].M && X <= p.sc[i].M[0] && X > p.sc[i].M[1], kicking = X < Xk[i] && !moving;
      if (X <= 0) { v[i] = Math.max(13, v[i] - .5 * dt); s[i] += v[i] * dt; continue; }
      const bendV = 1 - (C.bendV - .004 * p.nimble[i]) * k * 150;
      // 前後の馬
      const wd = p.thread[i] ? .78 : 1; let blk = -1, bg = 1e9, dr = 0, inF = 1, outF = 1;
      for (let b = a - 1; b >= 0; b--) { const j = ord[b], q = s0[j] - s0[i]; if (q > 14) break; if (gone[j]) continue; const y = d[j] - d[i], ay = y < 0 ? -y : y;
        if (ay < .95 * wd) { if (q < bg) { bg = q; blk = j; } } if (ay < 1.3 && q < 9 && q > 1.5) dr = 1; if (q < (p.thread[i] ? 1.2 : 2.6)) { if (y >= .3 && y < 1.9) outF = 0; if (y <= -.3 && y > -1.9) inF = 0; } }
      for (let b = a + 1; b < n; b++) { const j = ord[b], q = s0[i] - s0[j]; if (q > (p.thread[i] ? 1.2 : 2.6)) break; if (gone[j]) continue; const y = d[j] - d[i]; if (y >= .3 && y < 1.9) outF = 0; if (y <= -.3 && y > -1.9) inF = 0; }
      if (d[i] < 1.95) inF = 0;
      if (!kicking) {
        const mid = s[i] < 700 ? s[i] / 700 : 1, dash = p.dash * Math.exp(-Math.max(0, s[i] - C.dash0) / C.dashL);
        if (i === L) { tgt = (limit[i] * C.own + mean * (1 - C.own)) * (1 + dash - slack * mid);
          if (n > 1) { const j = ord[a === 0 ? 1 : 0]; if (Math.abs(sL - s0[j]) < 4 && gap[j] < C.gap * .14) tgt += C.press * (s[i] < 600 ? 2 : 1); if (lead && sL - s0[j] < lead) tgt += C.soloV * clamp((lead - sL + s0[j]) / 6, 0, 1); } }
        else { let G = gap[i]; if (s[i] > 500) G += (gap2[i] - G) * clamp((s[i] - 500) / Math.max(200, D - 1300), 0, 1); const f = s[i] < 400 ? s[i] / 400 : 1; if (X < 1000) G *= 1 - (1 - C.squeeze) * clamp((1000 - X) / 500, 0, 1);
          if (!inF && d[i] > lane[i] + 1 && s[i] < 1000) G += C.tuck * (d[i] - lane[i] - 1); // 内に入れない馬は、少し下げて入る場所を探す
          if (s[i] > 500) G *= clamp(1 + C.comp * (vL / mean - 1 - C.compAt), .35, 1.3); // 遅い流れなら前との差を詰め、速い流れなら無理に付いていかない
          G *= f; if (!big[i]) G += lead; const er = sL - s[i] - G; tgt = vL + clamp(er * .055, -.9, 1.1);
          const cap = limit[i] * (1 + Math.max(C.lim, dash * 1.12)); if (tgt > cap) tgt = cap;
          if (chase[i] && X < C.chaseX && vL < mean * (1 + C.chaseV + C.chaseL * long)) tgt = Math.max(tgt, Math.min(cap, vL + clamp((sL - s[i] - 1) * .08, 0, .8))); // 遅いと見た先行馬は、早めに並びかけて楽をさせない
          if (gap[i] < 1 && s[i] < 450) tgt = Math.min(cap, vL + .35); }
        const Q = p.sc[i]; if (Q && Q.M && X <= Q.M[0]) { // 台本の時間帯は、残りの距離で目標の位置へ着くように速さを決める
          const M = Q.M; let tail = s0[ord[n - 1]], f0 = s0[ord[0]]; for (let b = n - 1; b > 0; b--) if (!out[ord[b]] && !gone[ord[b]]) { tail = s0[ord[b]]; break; } for (let b = 0; b < n; b++) if (!big[ord[b]] && !out[ord[b]]) { f0 = s0[ord[b]]; break; }
          const mo = M[3] <= .02 ? f0 + 1.5 : f0 - (f0 - Math.min(tail, f0 - 8)) * M[3], T = Math.max(3, (X - M[1]) / 17), need = (mo - s0[i]) / T; if (X > M[1] || need > 0) { tgt = Math.max(tgt, Math.min(limit[i] * 1.12, (i === ord[0] ? v0[ord[n > 1 ? 1 : 0]] : vL) + clamp(need * 1.25, -.3, 3.4))); mvd[i] = 1; } }
        tgt *= bendV;
      } else {
        if (tk[i] === 0) { const w = fk ? clamp((1 - fs / fk / mean - .015 * clamp((D - 2400) / 800, 0, 1)) / C.flow, -1, 1) : 0; wB[i] = (.1 + .55 * (1 + w) ** 2) * clamp((D - 900) / 900, .3, 1); wG[i] = (.05 + .32 * (1 - w) ** 3) * clamp((D - 900) / 700, .3, 1) * (1 - .5 * clamp((D - 1800) / 1400, 0, 1)) * p.hard * (dirt ? .5 : 1); } // 流れが遅かったら瞬発力、速かったら根性が効く
        tk[i] += dt; const M = 1 + C.bend * k * 150 * .10, avail = sig[i] + 0, dh = (c.height(0) - c.height(X)) / X * 100, hill = slope * dh * (dh > 0 ? 1 : .5);
        let near = 0; if (X < 400) for (let b = Math.max(0, a - 3); b < Math.min(n, a + 4); b++) { const j = ord[b]; if (j !== i && !gone[j] && Math.abs(s0[j] - s0[i]) < 2 && Math.abs(d[j] - d[i]) < 3) near = 1; }
        const eff = (1 - wB[i] * p.burst[i] * clamp((v[i] - 15.6) / 1.4, 0, 1.4)) * (1 - near * p.duel[i]) * (1 - wG[i] * p.grit[i] * C.gu * clamp(1.3 - e[i] / p.e0[i] * 4, 0, 1)); // 瞬発力は速いほど、根性は脚がなくなるほど効く
        nd = p.need[i] * eff;
        let u = v[i]; for (let q = 0; q < 3; q++) { const P = avail - hill + (e[i] - 60) * u / X; u = .5 * u + .5 * 17 * Math.pow(Math.max(20, P) / (nd * M), 1 / C.k); }
        const fade = C.fade * Math.max(.1, 1 - wG[i] * p.grit[i]) * Math.pow(tk[i] / 30, 1.6 + C.fpow), top = vm[i] * (1 - .003 * p.lean[i] * (X < 400 ? 1 : 0)) * (1 + wB[i] * p.vb[i]) * (1 - fade) * bendV * (1 - .016 * Math.max(0, g) + .004 * Math.max(0, -g));
        tgt = Math.min(top, u * (1 + C.kick * clamp((X - 150) / 400, -.4, 1)));
      }
      if (C.ease && !p.real && X < C.easeAt && a === 0 && n > 1) { let j = -1; for (let b = 1; b < n; b++) if (!out[ord[b]] && !gone[ord[b]]) { j = ord[b]; break; } if (j >= 0) { const far = s0[i] - s0[j] - C.easeFrom - X * .012; if (far > 0) tgt = Math.max(tgt - Math.min(C.easeMax, far * C.ease) * clamp((C.easeAt - X) / 120, 0, 1), Math.min(tgt, v0[j] - 1.2)); } }
      if (e[i] <= 0) tgt = Math.min(tgt, 17 * Math.pow(sig[i] * .93 / nd, 1 / C.k));
      // 前が詰まったとき
      let mv = 0; const spread = (X < Xk[i] + C.look || p.sc[i] && p.sc[i].M && X <= p.sc[i].M[0] + 60) && i !== L; // 追い出しの少し前から、抜け出せる進路を探す
      if (blk >= 0 && bg < (spread ? 10 : 6) && (spread || tgt > v0[blk] + .25)) {
        // 横に最大4頭分まで見て、前がいちばん空いている進路へ。遠いほど損
        let best = clamp(bg, 0, 12), to = 0;
        for (let m = -3; m <= 4; m++) { if (m === 0) continue; const y0 = d[i] + m * 1.05; if (y0 < .95) continue; let free = 12;
          for (let b = a - 1; b >= 0; b--) { const j = ord[b], q = s0[j] - s0[i]; if (q > 12) break; if (gone[j]) continue; const y = d[j] - y0; const W = .9 * wd; if (y < W && y > -W && (v0[j] < v0[i] + .5 || q < 2.6)) { if (q < free) free = q; } }
          free -= Math.abs(m) * C.side + (m > 0 ? k * 150 * .5 * m : 0); if (free > best + .6) { best = free; to = m; } }
        if (to > 0 ? outF : to < 0 ? inF : 0) mv = Math.sign(to) * (moving ? 2.2 : spread ? 1.3 : .8); else if (to !== 0 && kicking && bg < 4.2 && tgt > v0[blk] + .3) box[i] += dt; // 横に馬がいて出られない
      } else if (!spread && inF && d[i] > lane[i]) mv = -(s[i] < 60 ? 0 : s[i] < 500 ? C.cut : .5);
      if (blk >= 0 && bg < 6 && tgt > v0[blk] - .02) { const room = bg - 2.75; if (room < 1.5) tgt = Math.min(tgt, v0[blk] + room * .5 + (moving && room > .4 ? .5 : 0)); }
      { const Q = p.sc[i]; if (Q && Q.M && Q.M[3] < Q.M[2] - .1 && X <= Q.M[0] + 220 && X > Q.M[1]) { // 上がっていく馬は、少し前から外へ持ち出す
          let far = 0, c = 0; for (let b = a - 1; b >= 0; b--) { const j = ord[b]; if (s0[j] - s0[i] > 22) break; if (gone[j] || out[j]) continue; c++; if (d[j] > far) far = d[j]; }
          if (c && d[i] < Math.min(far + 1, 9)) { if (outF) mv = 1.9; else { mv = .5; if (blk >= 0) tgt = Math.min(tgt, Math.max(v0[i] - .25, vL - .9)); } } else if (mv < 0) mv = 0; } }
      { const Q = p.sc[i]; if (Q && Q.W && X < Q.W && wt[i] < 6) { if (!wt[i]) log.push({ i, type: "stray", t: (t - C.runup) * c.scale, s: s[i] }); wt[i] += dt; tgt = Math.min(tgt, 11.5); mv = 2.2; } }
      const acc = v[i] < 14.5 ? (19.5 - v[i]) / C.gateT : (s[i] < 350 ? .8 : p.acc[i]), first = s[i] === 0 && v[i] === 0 ? Math.min(1, (t + dt - t0[i]) / dt) : 1, dv = clamp(tgt - v[i], -(e[i] <= 0 ? .16 : .55) * dt, acc * dt) * first;
      const v1 = Math.max(0, v[i] + dv);
      // 使った力
      if (p.lean[i] && X < 400 && X > 60) mv += .35 * p.lean[i];
      let P = nd * Math.pow(v1 / 17, C.k) * (1 + (C.bend - .05 * p.nimble[i]) * k * 150 * .10);
      if (lead && i === L) P *= 1 + C.soloE * (big[i] / p.solo) ** 2;
      if (dr) P *= 1 - C.draft + (dirt ? C.xs * (d[i] < 3.2 ? 1.6 : .3) : 0) + (p.pack[i] < 0 ? -p.pack[i] * .012 : 0);
      if (!kicking && a > 0 && s[i] > 300) { const hold = limit[i] - v1 + .35; if (hold > 0) { P += p.temper[i] * hold * C.pull; if (log && s[i] < D * .55 && (fret[i] += p.temper[i] * hold * dt) > FRET) { fret[i] = -1e9; log.push({ i, type: "pull", t: (t - C.runup) * (c.scale || 1), s: s[i] }); } } } // かかり。見て分かるほど続いたら記録する
      P += (g > 0 ? p.up[i] : slope * .5) * g * v1 / 17 + (dv > 0 ? dv / dt * v1 * .9 : 0);
      e[i] = Math.min(p.e0[i] * 1.02, e[i] - (P - sig[i] * ramp) * dt); if (e[i] < 0) e[i] = 0;
      let s1 = s[i] + v1 * dt / (1 + Math.max(0, d[i] - 1) * k * (dirt ? C.wlD : C.wl)), d1 = Math.max(1, d[i] + mv * dt), v2 = v1;
      // 体が重ならないようにする：真後ろなら前の馬の手前で止め、横から重なるなら外（空いていなければ内）へ押し出す
      for (let q = 0; q < a; q++) { const j = ord[q], gs = s[j] - s1; if (gs > 2.5 || gs < -2.5 || s[j] >= D || gone[j]) continue; const y = d1 - d[j]; const w1 = .95 * wd; if (y >= w1 || y <= -w1) continue;
        if (gs > 1.6) { s1 = Math.max(s[i], s[j] - 2.5); v2 = Math.min(v2, v[j]); } else if (y >= 0 || d[j] < 1.95) d1 = Math.min(d[j] + w1, d1 + .5); else d1 = Math.max(1, d[j] - w1, d1 - .5); }
      for (let q = 0; q < NC; q++) { const y = D - c.corners[q][1]; if (s[i] < y && s1 >= y) cross[q][i] = t + dt * (y - s[i]) / (s1 - s[i]); }
      if (X > 600 && D - s1 <= 600) t600[i] = t + dt * (X - 600) / (s1 - s[i]);
      while (s1 >= nextLap && nextLap <= D) { laps.push(t + dt * (nextLap - s[i]) / (s1 - s[i])); nextLap += 200; }
      if (s1 >= D) { fin[i] = t + dt * X / (s1 - s[i]); left--; }
      s[i] = s1; v[i] = v2; d[i] = d1;
    }
    t += dt;
  }
  const order = Array.from(ord).sort((a, b) => fin[a] - fin[b]), E = ev ? ev.rates || EV : EV; let inquiry = null; const ties = [];
  if (acd) {
    for (let i = 0; i < n; i++) { if (t0[i] - START > .42) log.push({ i, type: "late", t: 0, s: 0, w: t0[i] - START }); if (box[i] >= 5 && !out[i]) log.push({ i, type: "boxed", t: 0, s: D - 300, w: box[i] }); }
    // 直線の接触で、ぶつけた馬が僅差で先着したら審議。不利がなければ先着していたと言える差なら降着
    for (const x of log) if (x.type === "bump" && D - x.s < 430 && !out[x.i] && !out[x.by]) { const g = (fin[x.i] - fin[x.by]) * (c.scale || 1), a = order.indexOf(x.by); if (g > 0 && g < E.inquiry + .1 * x.w && a < 5) { const dem = g < E.demote * (.4 + x.w); inquiry = { by: x.by, i: x.i, demoted: dem, was: a + 1 }; if (dem) { order.splice(a, 1); order.splice(order.indexOf(x.i) + 1, 0, x.by); } break; } }
    for (let k = 1; k < n; k++) { const a = order[k - 1], b = order[k]; if (!out[a] && !out[b] && Math.abs(fin[b] - fin[a]) * (c.scale || 1) < E.tie && !(inquiry && inquiry.demoted && (inquiry.by === a || inquiry.by === b))) ties.push([a, b]); }
  }
  const pos = cross.map(q => { const o = Array.from(ord).sort((a, b) => q[a] - q[b]), k = new Array(n); let z = 0; o.forEach(i => { k[i] = q[i] > 0 ? ++z : 0; }); return k; }); // 0は、そこまでに中止
  const OFF = C.runup, ts = c.scale; // 計測はゲートから数m先で始まる
  return { order, status: Array.from(out, x => x === 1 ? "stop" : x === 2 ? "fall" : "ok"), events: log, inquiry, ties, time: Array.from(fin, x => (x - OFF) * ts), last3f: Array.from(fin, (x, i) => (x - t600[i]) * ts), pos, laps: laps.map(x => (x - OFF) * ts), late, slack, trace: tr };
}
