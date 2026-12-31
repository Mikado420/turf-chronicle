// レースのCMの絵。カメラの式と進め方は cm.js、カット・速さ・手ぶれ・色は docs/mihon/keisan の見本（film9.py・comp11.py）と同じ。舞台は中継と同じ物を使う
import { setMonth } from "./kisetsu.js"; import { hidePost } from "./naoshi.js"; import { weather } from "./tenki.js"; import { kyaku, walkersOn } from "./mae.js"; /* x:40＝見本は13。ゴール板が大きくなり、カメラの前をふさぐため手前で撮る */ import { venue } from "../venues.js"; import { keep, sweep } from "./katazuke";
const { CK } = window, { st, g, W, H, GA } = CK, F30 = 1 / 30;
/** 注目馬のカット。決まった見本（docs/mihon/keisan/film9.py と、その元の clips2.py・film7.py・film8.py）の数字をそのまま使う。
    k=速さの倍率、x=ゴールまでの残り、me=主役 [残りとの差, 内からの距離, 速さ]、mate=並ぶ馬、gap=群れまでの間、c0→c1=カメラ [馬からの位置（前へ, 上へ, 外へ）, 見る所, 映る横幅, 横へずらす]、led=掲示板に生の映像を出す */
const HERO = [
  [{ k: .5, x: 120, me: [-1.5, 6.5, 17.6], gap: 3, c0: [[44, 2.4, 4], [0, 1.35, -.8], 8.6], c1: [[38, 2.3, 4], [0, 1.45, -.5], 7.2] },
    { k: .45, x: 60, me: [-.8, 6.6, 17.3], gap: 2, led: 1, c0: [[3.2, 1, 9], [-.6, 1.75, 0], 8.2], c1: [[4.2, 1, 9], [-.4, 1.8, 0], 7.2] },
    { k: .34, x: -3, me: [-1.4, 6.4, 17], gap: 2.4, c0: [[8, 1.7, -7], [.2, 1.6, 0], 6], c1: [[7, 1.7, -7.5], [.4, 1.65, 0], 5] }],
  [{ k: .25, x: 200, me: [0, 5, 17], mate: [1.5, 7.4, 17], gap: 8, c0: [[3.2, .3, 5.2], [-.35, 1.02, .3], 5.6], c1: [[2.5, .32, 5.3], [-.25, 1.05, .3], 5.1] },
    { k: .5, x: 110, me: [0, 5, 17.2], mate: [.3, 7.2, 16.9], gap: 9, c0: [[34, 1.9, 4], [0, 1.4, 1], 6.6], c1: [[28, 1.8, 4], [0, 1.45, .9], 5.6] },
    { k: .375, x: 40, me: [-1.2, 5, 17.2], mate: [1.2, 7.2, 16.7], gap: 11, c0: [[2.4, 2.5, -9], [-.5, 1.5, .6], 6.8], c1: [[3, 2.4, -9], [-.3, 1.55, .6], 6] }],
  [{ k: .45, x: 55, me: [-1, 9.6, 17.7], gap: .8, c0: [[9, 1.2, 6.4], [-.6, 1.45, 0], 7.6], c1: [[7, 1.1, 7], [-.2, 1.5, 0], 6.2] },
    { k: .3, x: 60, me: [0, 4.6, 16.8], gap: 14, c0: [[1.6, 2.4, -7], [1.2, 1.75, 0], 3.3, -.05], c1: [[2.2, 2.3, -7], [1.3, 1.8, 0], 2.9, -.05] }],
  [{ k: .5, x: 150, me: [-1.2, 6.2, 17.4], mate: [3.4, 8.6, 17], gap: 5, c0: [[40, 2.2, 3.4], [0, 1.35, -.9], 8.2], c1: [[33, 2, 3.4], [0, 1.42, -.6], 6.6] },
    { k: .39, x: 13, me: [-1.6, 6, 17.2], mate: [2, 8.2, 16.8], gap: 7, led: 1, c0: [[7.4, 1.15, 7], [-.35, 1.5, 0], 7], c1: [[5.6, 1.1, 7.6], [.1, 1.55, 0], 5.9] }],
  [{ k: .5, x: 105, me: [-.8, 7.6, 17.5], mate: [3.2, 5.2, 17], gap: 5, c0: [[5.5, .9, 8.6], [-.3, 1.5, 0], 8], c1: [[3.6, .95, 9], [0, 1.55, 0], 6.6] },
    { k: .315, x: -3, me: [-1.4, 6.4, 17], mate: [4, 9, 16.6], gap: 7, c0: [[8, 1.8, -7], [.2, 1.6, 0], 6], c1: [[6.6, 1.8, -7.6], [.4, 1.68, 0], 5] }],
];
/** 客席ごしのコース（最初）と、一人だけの後ろ姿（一言）。どちらも見本の d1・d9 */
const FAN = { k: .7, x: 146, me: [0, 6, 17.2], gap: 5 }, KOTO = { k: .26, x: 150, me: [0, 6, 16.6], gap: 45, c0: [[-7.5, 1.5, 1.4], [4, 1.75, 0], 5.6, -.1], c1: [[-6, 1.6, 1.8], [4, 1.8, 0], 5, -.1] };
/** ゲートの題字のカメラ（gatecam.py）。いちばん手前の馬の顔のすぐ横から、奥の馬の鼻と手前の馬の鼻が画面の決まった所に来る向きと画角を選ぶ。side=1 は大外から、-1 は最内から */
const SUN = [.7, .34, .5], KAN = 1.15, UCHI = 1.6;
function gateCam(n, side) {
  const x = 4.2 + .05 * (n - 12), lat = 1.7, dx = x - 1.95, far = Math.atan(dx / (lat + (n - 1) * KAN)), near = Math.atan(dx / lat); let best = [9, 0, 1];
  for (let i = 1; i < 900; i++) { const yaw = i / 900 * 1.4; if (yaw <= far || yaw >= near) continue; const h = Math.tan(yaw - far) / .77, e = Math.abs(Math.tan(near - yaw) / h - .5); if (e < best[0]) best = [e, yaw, h]; }
  const [, yaw, h] = best; return { p: [x - 2, 1.35, lat * side], at: [x - 2 - Math.sin(yaw) * 6, 1.52, (lat - Math.cos(yaw) * 6) * side], w: 12 * h };
}
/** 映画ふうの色（comp2.py の tv と tvg、kin.py の dark）。影は青緑、明るい所は暖かく。uCm：0 なし、1 ふつう、2 題字、uDk：暗くする度合い */
function iro() {
  const m = st.post?.fin; if (!m || m.uniforms.uCm) return m?.uniforms; const f = m.fragmentShader, z = f.lastIndexOf("}");
  Object.assign(m.uniforms, { uCm: { value: 0 }, uDk: { value: 0 } });
  m.fragmentShader = f.slice(0, z).replace("void main(){", `uniform float uCm,uDk;
vec3 iro(vec3 c,float sat,float g){c=clamp(mix(vec3(dot(c,vec3(.299,.587,.114))),c,sat),0.,1.)*255.;c=(vec3(2.,6.,14.)+vec3(22.,32.,32.)*min(c/50.,1.)+vec3(98.,88.,78.)*clamp((c-50.)/78.,0.,1.)+vec3(96.,86.,72.)*clamp((c-128.)/72.,0.,1.)+vec3(37.,38.,42.)*clamp((c-200.)/55.,0.,1.))/255.;c+=max(c-.647,0.)*.3;vec2 r=(v-.5)*2.;return c*g*1.1*clamp(1.04-.24*dot(r,r),.3,1.);}
void main(){`) + `
 if(uCm>0.){vec3 a=gl_FragColor.rgb;if(uCm<1.5)a=iro(a,.92,1.);else{a=iro(a,.9,.82)*.42+a*.6-.0157;a=a*(1.-uDk*.604)+dot(a,vec3(.299,.587,.114))*uDk*.204;}gl_FragColor.rgb=max(a,0.);}}`;
  m.needsUpdate = true; return m.uniforms;
}
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), cl = x => Math.min(1, Math.max(0, x));

export class CmPlay {
  /** o:{race,month,horses,stars:出走表の位置,ba:注目馬ごと・カットごとの舞台 {race,month,going,mate},cuts,px,info} */
  constructor(o) {
    this.o = o; this.no = -1; this.i = 0; this.gt = -.45; this.key = ""; const n = o.horses.length;
    this.now = { race: o.race, month: o.month, going: 0 }; setMonth(o.month); st.setRace({ race: o.race, month: o.month, going: 0, horses: o.horses, sel: 0 }); st.lv = 0; st.px = 0; st.setPixels(o.px);
    GA.count(n); CK.crew = null; this.u = iro(); this.F = { s: Array(n).fill(0), d: Array(n).fill(0), v: Array(n).fill(0), out: Array(n).fill(0), shot: "win" }; st.camera = f => this.camera(f); this.stage(this.now);
  }
  /** 舞台（競馬場・季節・天気）を替える。注目馬のカットは、勝ったときの競馬場で見せる */
  stage(b) {
    const v = venue(b.race), key = [v.key, b.month, b.going].join(); if (key === this.key) return; const first = !this.key; this.key = key;
    if (!first) keep(st.sc); setMonth(b.month); if (st.tk.key !== v.key) st.tk.build(v); CK.renew(); weather(st, b.race, b.month, b.going); hidePost(st); st.goalN.place(b.race, undefined, b.race === this.o.race ? this.o.info : {});
    const muki = v.dir > 0; if (this.muki !== muki || !this.ji) { this.ji = document.fonts.check('700 40px "Barlow Condensed"'); GA.kaku(); if (muki) this.flip(this.o.horses.length); this.muki = muki; } GA.place(UCHI); st.boardN?.place(); this.board(b.race); kyaku(); if (!first) { sweep(st.sc); st.tk.sweep(st.r); }
    if (st.post) st.post.has = false;
  }
  /** 左回りは番号の向きを直す（chukei.js と同じ） */
  flip(n) { const cv = GA.tex.image, w = cv.width / n, q = document.createElement("canvas"); q.width = cv.width; q.height = cv.height; const x = q.getContext("2d"); for (let i = 0; i < n; i++) { x.save(); x.translate((i + 1) * w, 0); x.scale(-1, 1); x.drawImage(cv, i * w, 0, w, cv.height, 0, 0, w, cv.height); x.restore(); } cv.getContext("2d").drawImage(q, 0, 0); q.width = q.height = 0; GA.tex.needsUpdate = true; }
  board(z) { const G = { G1: "GⅠ", Jpn1: "JpnⅠ" }[z.grade] ?? ""; st.boardN?.text({ course: z.course, r: 11, state: "", rows: [], turf: "良", dirt: "良", time: "", f4: "", f3: "", odds: this.o.horses.map(() => 0), info: { head: `${z.course} 第11競走`, name: z.name, grade: G, cond: `${z.surface === "turf" ? "芝" : "ダート"}${z.distance}m　${z.direction === "left" ? "左" : "右"}　${this.o.horses.length}頭`, foot: "" } }); }

  /** cm.js の Cine.camera と同じ式 */
  camera(f) {
    const C = f.cam, c = st.tk.c, o = st.o, tk = st.tk, h = st.H[C.h ?? 0], s = C.free ? C.s : h.s, d = C.free ? C.d : h.d; c.at(s, d, o); st.foc = s;
    const B = (v, t) => t.set(o.x + o.hx * v[0] + o.nx * v[2], tk.gy(s, d) + v[1], o.z + o.hz * v[0] + o.nz * v[2]); B(C.at, st.at); B(C.p, st.ps); st.ps.y = Math.max(st.ps.y, tk.gy(s, d) + .12);
    const dist = st.ps.distanceTo(st.at), hh = C.w * H / W, cam = st.cam; cam.fov = 2 * Math.atan(hh / 2 / dist) * 180 / Math.PI; cam.near = C.near ?? .3; cam.position.copy(st.ps); cam.up.set(0, 1, 0); cam.lookAt(st.at); cam.updateProjectionMatrix(); cam.setViewOffset(W, H, (C.ox ?? 0) * W, (C.oy ?? 0) * H, W, H);
  }
  /** 主役・並ぶ馬・群れを置く（clips2.py の pk）。ほかの注目馬は、画面に入らない後ろへ下げる */
  pack(q, hero, mate = -1) {
    const { F, o } = this, D = st.tk.c.D, put = (i, x, d, v) => { F.s[i] = D - x; F.d[i] = d; F.v[i] = v; }, n = F.s.length; let j = 3;
    let rest = F.s.map((_, i) => i).filter(i => i !== hero); if (q.mate) { mate = rest.includes(mate) ? mate : rest.find(i => !o.stars.includes(i)) ?? rest[0]; rest = rest.filter(i => i !== mate); put(mate, q.x + q.mate[0], q.mate[1], q.mate[2]); }
    put(hero, q.x + q.me[0], q.me[1], q.me[2]);
    for (const i of rest) { if (n > 11 && o.stars.includes(i)) { put(i, q.x + 60 + i, 3 + i % 5, 16); continue; } put(i, q.x + q.gap + j * 1.35 + (j * 5) % 3 * .5, 1.6 + (j * 2.6) % 10, 16.6 + (j * 3) % 4 * .05); j++; }
  }
  /** カットの始まりの並び */
  begin(c) {
    const { F, o } = this, b = c.kind === "uma" ? o.ba?.[c.h]?.[c.c] ?? this.now : this.now; this.stage(b); this.i = 0; F.shot = "win"; GA.open.value = 0; GA.back.value.set(0, 0);
    CK.set({ gate: c.kind === "gate", mob: true, live: null }); walkersOn(c.kind !== "gate"); st.setTime(); if (c.kind === "fan" && st.time === "dusk") st.r.toneMappingExposure *= 1.3; if (this.u) { this.u.uCm.value = c.kind === "gate" ? 2 : 1; this.u.uDk.value = 0; }
    if (c.kind === "uma") this.pack(HERO[c.h][c.c], o.stars[c.h], b.mate);
    else if (c.kind === "gate") { F.v.fill(0); F.s.fill(0); F.d.forEach((_, i) => { F.d[i] = UCHI + i * KAN; }); this.gt = -.45; this.gc = gateCam(F.s.length, st.tk.c.dir > 0 ? -1 : 1); this.sun(); }
    else this.pack(c.kind === "koto" ? KOTO : FAN, o.stars[0]);
  }
  /** ゲートの顔に日が当たる向き（見本の t6.py の SUN を、コースの向きに合わせて回す） */
  sun() { if (st.time !== "dusk" && st.time !== "noon") return; const c = st.tk.c, o = c.at(-c.D, 0, {}), k = c.dir > 0 ? -1 : 1, a = SUN[0], b = SUN[2] * k; st.hs.u.uSun.value.set(o.hx * a + o.nx * b, SUN[1], o.hz * a + o.nz * b).normalize(); }
  cam(c, q) {
    const i = this.i, z = c.kind === "uma" ? HERO[c.h][c.c] : c.kind === "koto" ? KOTO : null, mix = (a, b) => a + (b - a) * q; let C;
    if (z) C = { h: this.o.stars[c.kind === "uma" ? c.h : 0], p: lerp(z.c0[0], z.c1[0], q), at: lerp(z.c0[1], z.c1[1], q), w: mix(z.c0[2], z.c1[2]), ox: z.c0[3] ?? 0 }, c.kind === "koto" && (C.p[2] *= -st.tk.c.dir); // 一言は左に出すので、どちら回りでも馬は右
    else if (c.kind === "gate") return { free: 1, s: 2 - st.tk.c.D, d: st.tk.c.dir > 0 ? UCHI : UCHI + (this.o.horses.length - 1) * KAN, near: .08, ...this.gc };
    else C = { free: 1, s: mix(-120, -118), d: st.tk.c.w + 27, p: [0, 6.5, 0], at: [mix(-6, 4), 1.2, -52], w: mix(34, 30) };
    const w = C.w * .006; C.at = [C.at[0] + w * (Math.sin(i * .21) + .5 * Math.sin(i * .53 + 1)), C.at[1] + w * .8 * (Math.sin(i * .27 + 2) + .5 * Math.sin(i * .61)), C.at[2]]; return C;
  }
  /** カットの中を dt 秒進める */
  move(c, dt, q) {
    const { F } = this; const z = c.kind === "uma" ? HERO[c.h][c.c] : c.kind === "koto" ? KOTO : FAN; let e = dt * z.k; this.i += dt * 30;
    if (c.kind === "gate") { // 扉が開いて .235 秒からスロー（film9.py と同じ）
      e = 0; for (let left = dt; left > 1e-6;) { const r = this.gt < .235 ? 1 : Math.max(.036, 1 - (this.gt - .235) / .02), x = Math.min(left, F30 / 4); this.gt += r * x; e += r * x; left -= x; }
      GA.open.value = cl(this.gt / .12); F.v.forEach((_, i) => { const j = ((i * 7) % 5 - 2) / 2, x = this.gt - .03 - .012 * (j + 1); F.v[i] = x <= 0 ? 0 : 15 * (1 - Math.exp(-x / .5)) * (1 + .02 * j); });
      if (this.u) this.u.uDk.value = 1 - (1 - cl((this.sec - .7) / .4)) ** 3; this.sun();
    }
    F.s.forEach((s, i) => { F.s[i] = s + F.v[i] * e; }); F.cam = this.cam(c, q); if (z.led) this.led(c); st.step(e, F, Math.max(dt, .001));
  }
  /** 掲示板の生の映像（内の柵の高い所から、主役を斜め前に見る） */
  led(c) { const T = st.tk.c, h = this.o.stars[c.h], s = this.F.s[h] - T.D, d = this.F.d[h], o = T.at(s, d, {}), y = st.tk.gy(s, d), B = (f, u, z) => [o.x + o.hx * f + o.nx * z, y + u, o.z + o.hz * f + o.nz * z]; CK.set({ gate: false, mob: true, live: [B(12, 9, 34), B(-1.2, 1.3, 0), 13] }); }
  /** t 秒の絵を描く */
  show(t, dt) {
    const L = this.o.cuts, j = Math.max(0, L.filter(c => c.a <= t).length - 1), c = L[j]; if (c.kind === "black") { this.no = -1; return; }
    const long = c.b - c.a, u = Math.min(long, t - c.a); this.sec = u;
    if (j !== this.no) { // 切り替え：描かずに、始まりからここまで進める
      this.no = j; this.begin(c); const draw = st.draw; st.draw = () => {}; try { if (c.kind !== "gate") for (let k = 0; k < 4; k++) this.move(c, F30, 0); this.i = 0; for (let x = F30; x < u; x += F30) this.move(c, F30, x / long); } finally { st.draw = draw; }
      if (c.kind === "uma" && HERO[c.h][c.c].led) this.move(c, F30, u / long); /* 掲示板の映像は、1つ前のコマのカメラで馬を選ぶ */ if (st.post) st.post.has = false; dt = F30;
    }
    this.move(c, dt, u / long); CK.nuru(st.canvas); CK.dasu(false);
  }
  close() { delete st.camera; if (this.u) this.u.uCm.value = 0; st.cam.up.set(0, 1, 0); GA.open.value = 0; CK.set({ gate: true, mob: true, live: null }); }
}
