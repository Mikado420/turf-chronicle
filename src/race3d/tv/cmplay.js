// レースのCMの絵。カメラの式と進め方は cm.js、カットの速さと手ぶれは docs/mihon/keisan/film9.py と同じ。舞台は中継と同じ物を使う
import { setMonth } from "./kisetsu.js"; import { hidePost } from "./naoshi.js"; import { weather } from "./tenki.js"; import { kyaku, walkersOn } from "./mae.js";
const { CK } = window, { st, g, W, H, GA } = CK, S0 = -150, F30 = 1 / 30;
/** カット：k=速さの倍率、own=馬に付くカメラ [前へ, 上へ, 外へ]、world=置いたままのカメラ [ゴール板からの距離, 内からの距離, 高さ]。c0→c1 へ少しずつ動く */
const HERO = [
  [{ k: .5, p: [[5.2, .55, -4.6], [4.4, .6, -4.4]], at: [[.5, 1.25, 0], [.4, 1.3, 0]], w: [5.8, 5.4], jk: 0 }, { k: .45, p: [[4.6, 2.5, -4.4], [4.1, 2.45, -4.6]], at: [[.55, 1.85, 0], [.5, 1.85, 0]], w: [2.7, 2.4], jk: 1 }, { k: .34, p: [[8.6, 1.7, -4.2], [7.8, 1.6, -4]], at: [[.3, 1.45, -.4], [.3, 1.45, -.4]], w: [6.2, 5.4], jk: 0 }],
  [{ k: .5, p: [[2.4, .8, -4.5], [3.4, .85, -4.4]], at: [[.2, 1.25, 0], [.2, 1.25, 0]], w: [6.2, 5.7], jk: 0 }, { k: .45, p: [[5.4, 2.1, -2.2], [5, 2.1, -2.3]], at: [[.9, 1.7, 0], [.9, 1.7, 0]], w: [2.6, 2.3], jk: 1 }, { k: .34, p: [[9.6, 2.2, -4.5], [8.6, 2, -4.4]], at: [[.3, 1.2, .1], [.3, 1.2, .1]], w: [6.9, 6.2], jk: 0 }],
  [{ k: .5, p: [[6.4, .6, -3.2], [5.6, .65, -3.4]], at: [[.6, 1.35, 0], [.6, 1.35, 0]], w: [5.4, 5], jk: 0 }, { k: .38, p: [[7.4, 1.8, -4.5], [6.6, 1.7, -4.5]], at: [[.3, 1.45, -.4], [.3, 1.45, -.4]], w: [6.4, 5.6], jk: 0 }],
  [{ k: .5, p: [[4.2, 2.5, -4.8], [3.8, 2.4, -4.9]], at: [[.5, 1.75, 0], [.5, 1.75, 0]], w: [3.2, 2.8], jk: 1 }, { k: .38, p: [[10, 1.2, -3.6], [9, 1.15, -3.4]], at: [[.3, 1.4, -.4], [.3, 1.4, -.4]], w: [6.4, 5.5], jk: 0 }],
  [{ k: .5, p: [[3.4, .9, -4.4], [4.4, .95, -4.3]], at: [[.3, 1.25, 0], [.3, 1.25, 0]], w: [6, 5.5], jk: 0 }, { k: .315, p: [[8, 2.1, -4.4], [7.2, 1.9, -4.3]], at: [[.3, 1.3, -.2], [.3, 1.3, -.2]], w: [6.6, 5.9], jk: 0 }],
];
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), cl = x => Math.min(1, Math.max(0, x));

export class CmPlay {
  /** o:{race,month,horses,stars:出走表の位置,cuts,px,info} */
  constructor(o) {
    this.o = o; this.no = -1; this.i = 0; this.gt = -.45; const n = o.horses.length;
    setMonth(o.month); st.setRace({ race: o.race, month: o.month, going: 0, horses: o.horses, sel: 0 }); weather(st, o.race, o.month, 0);
    st.lv = 0; st.px = 0; st.setPixels(o.px); hidePost(st); st.goalN.place(o.race); st.goalN.draw(o.race, o.info);
    GA.count(n); GA.tex = GA.sign(); if (o.race.direction !== "right") this.flip(n); GA.place(1.6); CK.crew = null; st.boardN?.place(); this.board(); kyaku();
    this.F = { s: Array(n).fill(0), d: Array(n).fill(0), v: Array(n).fill(0), out: Array(n).fill(0), shot: "win" }; st.camera = f => this.camera(f);
  }
  /** 左回りは番号の向きを直す（chukei.js と同じ） */
  flip(n) { const cv = GA.tex.image, w = cv.width / n, q = document.createElement("canvas"); q.width = cv.width; q.height = cv.height; const x = q.getContext("2d"); for (let i = 0; i < n; i++) { x.save(); x.translate((i + 1) * w, 0); x.scale(-1, 1); x.drawImage(cv, i * w, 0, w, cv.height, 0, 0, w, cv.height); x.restore(); } cv.getContext("2d").drawImage(q, 0, 0); GA.tex.needsUpdate = true; }
  board() { const z = this.o.race, G = { G1: "GⅠ", Jpn1: "JpnⅠ" }[z.grade] ?? ""; st.boardN?.text({ course: z.course, r: 11, state: "", rows: [], turf: "良", dirt: "良", time: "", f4: "", f3: "", odds: this.o.horses.map(() => 0), info: { head: `${z.course} 第11競走`, name: z.name, grade: G, cond: `${z.surface === "turf" ? "芝" : "ダート"}${z.distance}m　${z.direction === "left" ? "左" : "右"}　${this.o.horses.length}頭`, foot: "" } }); }

  /** cm.js の Cine.camera と同じ式 */
  camera(f) {
    const C = f.cam, c = st.tk.c, o = st.o, tk = st.tk, h = st.H[C.h ?? 0], s = C.free ? C.s : h.s, d = C.free ? C.d : h.d; c.at(s, d, o); st.foc = s;
    const B = (v, t) => t.set(o.x + o.hx * v[0] + o.nx * v[2], tk.gy(s, d) + v[1], o.z + o.hz * v[0] + o.nz * v[2]); B(C.at, st.at); B(C.p, st.ps); st.ps.y = Math.max(st.ps.y, tk.gy(s, d) + .12);
    const dist = st.ps.distanceTo(st.at), hh = C.w * H / W, cam = st.cam; cam.fov = 2 * Math.atan(hh / 2 / dist) * 180 / Math.PI; cam.near = C.near ?? .3; cam.position.copy(st.ps); cam.up.set(0, 1, 0); cam.lookAt(st.at); cam.updateProjectionMatrix(); cam.setViewOffset(W, H, (C.ox ?? 0) * W * c.dir, (C.oy ?? 0) * H, W, H);
  }
  /** 主役の馬の近くに2頭、うしろに群れを置く */
  pack(hero, near = [[-1.6, 2.2], [-4.4, 3.4]]) {
    const { F } = this, stars = this.o.stars, rest = F.s.map((_, i) => i).filter(i => i !== hero).sort((a, b) => stars.includes(a) - stars.includes(b) || (a * 7) % 5 - (b * 7) % 5 || a - b), D = st.tk.c.D;
    const put = (i, s, d, v) => { F.s[i] = D + S0 + s; F.d[i] = d; F.v[i] = v; }; put(hero, 0, 5, 17);
    rest.forEach((i, k) => { if (k < 2) put(i, near[k][0], 5 + near[k][1], 16.9 - k * .1); else { const q = k - 2; put(i, -10 - 2.9 * (q >> 2) - (q % 4) * .7, 3 + (q % 4) * 1.9 + (q >> 2) % 2 * .6, 16.7 - (q % 3) * .1); } });
  }
  /** カットの始まりの並び */
  begin(c) {
    const { F, o } = this, D = st.tk.c.D; this.i = 0; F.shot = "win"; CK.set({ gate: c.kind === "gate", mob: true, live: null }); walkersOn(true); GA.open.value = 0; GA.back.value.set(0, 0);
    if (c.kind === "uma") { this.pack(o.stars[c.h]); if (HERO[c.h][c.c].jk) F.shot = "jk"; }
    else if (c.kind === "koto") this.pack(o.stars[0], [[-1.2, 2.2], [1.6, 4.4]]);
    else if (c.kind === "gate") { F.s.fill(0); F.v.fill(.1); F.d.forEach((_, i) => { F.d[i] = 1.6 + i * 1.15; }); F.shot = "gate"; this.gt = -.45; }
    else F.s.forEach((_, i) => { F.s[i] = D - 420; F.d[i] = 2 + i; F.v[i] = 0; });
  }
  cam(c, q) {
    const w0 = st.tk.c.w, D = st.tk.c.D, i = this.i, n = this.o.horses.length; let C;
    if (c.kind === "uma") { const z = HERO[c.h][c.c]; C = { h: this.o.stars[c.h], p: lerp(...z.p, q), at: lerp(...z.at, q), w: z.w[0] + (z.w[1] - z.w[0]) * q }; if (!z.jk && c.h) { C.at[1] -= .14; C.w *= 1.07; } /* 足もとまで入れる */ }
    else if (c.kind === "koto") C = { h: this.o.stars[0], p: lerp([15, 1.1, -5], [13.5, 1.05, -4.8], q), at: [-1, 1.7, 1.2], w: 12 - q };
    else if (c.kind === "gate") C = { free: 1, s: -D, d: 1.6 + (n - 1) * .575, p: lerp([15, 1.5, -5.5], [13.8, 1.45, -5], q), at: [1.4, 1.75, 0], w: 13.6 - 1.2 * q, ox: -.17 };
    else C = { free: 1, s: -52, d: w0, p: lerp([7, 2.7, -9], [6, 2.6, -9], q), at: [0, 3, 8], w: 11 - .8 * q };
    if (c.kind !== "gate") { const w = C.w * .006; C.at = [C.at[0] + w * (Math.sin(i * .21) + .5 * Math.sin(i * .53 + 1)), C.at[1] + w * .8 * (Math.sin(i * .27 + 2) + .5 * Math.sin(i * .61)), C.at[2]]; }
    return C;
  }
  /** カットの中を dt 秒進める */
  move(c, dt, q) {
    const { F } = this; let e = dt * (c.kind === "uma" ? HERO[c.h][c.c].k : c.kind === "koto" ? .26 : 1); this.i += dt * 30;
    if (c.kind === "gate") { // 扉が開いて .235 秒からスロー（film9.py と同じ）
      e = 0; for (let left = dt; left > 1e-6;) { const r = this.gt < .235 ? 1 : Math.max(.036, 1 - (this.gt - .235) / .02), x = Math.min(left, F30 / 4); this.gt += r * x; e += r * x; left -= x; }
      GA.open.value = cl(this.gt / .12); F.v.forEach((_, i) => { F.v[i] = this.gt < .03 + (i * 7 % 5) * .012 ? .1 : 4 + 20 * (this.gt - .03) * (1 + (i * 7 % 5) * .03); });
    }
    F.s.forEach((s, i) => { F.s[i] = s + F.v[i] * e; }); F.cam = this.cam(c, q); st.step(e, F, Math.max(dt, .001));
  }
  /** t 秒の絵を描く */
  show(t, dt) {
    const L = this.o.cuts, j = Math.max(0, L.filter(c => c.a <= t).length - 1), c = L[j]; if (c.kind === "black") { this.no = -1; return; }
    const long = c.b - c.a, u = Math.min(long, t - c.a);
    if (j !== this.no) { // 切り替え：描かずに、始まりからここまで進める
      this.no = j; this.begin(c); const draw = st.draw; st.draw = () => {}; try { if (c.kind !== "gate") for (let k = 0; k < 4; k++) this.move(c, F30, 0); this.i = 0; for (let x = F30; x < u; x += F30) this.move(c, F30, x / long); } finally { st.draw = draw; }
      if (st.post) st.post.has = false; dt = F30;
    }
    this.move(c, dt, u / long); const k = CK.out.width / W; g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingQuality = "high"; g.drawImage(st.canvas, 0, 0, W, H);
  }
  close() { delete st.camera; st.cam.up.set(0, 1, 0); GA.open.value = 0; CK.set({ gate: true, mob: true, live: null }); }
}
