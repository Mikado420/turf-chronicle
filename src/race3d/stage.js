// 3Dの舞台。1つだけ作って使い回す。位置は計算（game/replay.ts）のものをそのまま受け取り、ここでは動きを作らない
import * as T from "three";
import { Horses, noiseTexture, clothAtlas } from "./horses.js";
import { Track, TIMES, loadKit } from "./track.js";
import { Post } from "./post.js";
import { venue, timeOf } from "./venues.js";
import horseUrl from "./assets/horse-model.json?url"; import kitUrl from "./assets/kit.json?url";
import t1 from "./assets/t1.webp?url"; import t2 from "./assets/t2.webp?url"; import t3 from "./assets/t3.webp?url"; import t4 from "./assets/t4.webp?url"; import t5 from "./assets/t5.webp?url";
import tree from "./assets/e_tree.webp?url"; import hedge from "./assets/e_hedge.webp?url"; import gnd from "./assets/e_gnd.webp?url"; import blade from "./assets/e_blade.webp?url"; import crowd from "./assets/e_crowd.webp?url"; import pano from "./assets/e_pano.webp?url"; import cloud from "./assets/e_cloud.webp?url";

// 60コマ/秒を保つための段階：[3Dの絵の細かさ, 輪郭のなめらかさ, 仕上げ 2=全部 1=ぼけと流し撮りなし 0=なし]
const LV = [[1, 4, 2], [.93, 4, 2], [.87, 4, 2], [.81, 4, 2], [.75, 4, 2], [.75, 0, 2], [.75, 0, 1], [.7, 0, 0], [.58, 0, 0]];
const cost = l => { const [q, m, x] = LV[l]; return .25 + .75 * q * q * (m ? 1 : .7) * (x === 2 ? 1 : x === 1 ? .93 : .72); };
const near_ = d => [30, 60, 72, 75, 80, 90, 100, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - 1000 / d) < Math.abs(a - 1000 / d) ? b : a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), INK = c => (["#f4f4f4", "#f2cb1d", "#f08fb4"].includes(c) ? "#111" : "#fff");
const W = 844, H = 390, A = W / H;

export class Stage {
  constructor() {
    this.canvas = document.createElement("canvas");
    const r = this.r = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, stencil: true, powerPreference: "high-performance" });
    r.toneMapping = T.ACESFilmicToneMapping; r.info.autoReset = false;
    this.post = r.extensions.has("EXT_color_buffer_float") || r.extensions.has("EXT_color_buffer_half_float") ? new Post(r) : null;
    this.sc = new T.Scene(); this.cam = new T.PerspectiveCamera(20, A, .3, 3200); this.at = new T.Vector3(); this.ps = new T.Vector3(); this.o = {}; this.o2 = {};
    this.lv = 0; this.hz = 60; this.px = 1; this.tm = 0; this.time = "noon"; this.shot = ""; this.eye = {};
    this.K = { t: 0, n: 0, low: 0, good: 0, wait: 30, up: 99, skip: 0, f0: 0, no: 0, hold: 0, from: 0, now: 0, cx: 0, mem: {}, ok: {}, lim: {} };
    this.canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.lost = true; this.onLost?.(); });
  }

  static async load() {
    const s = new Stage(), tl = new T.TextureLoader(), get = async u => (await fetch(u)).json();
    const tx = async (u, rep) => { const t = await tl.loadAsync(u); t.flipY = false; t.anisotropy = rep ? 8 : 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
    const [j, kit, a1, a2, a3, a4, a5, tr, he, gn, bl, cr, pa, cl] = await Promise.all([get(horseUrl), loadKit(() => get(kitUrl)), tx(t1), tx(t2), tx(t3), tx(t4), tx(t5), tx(tree), tx(hedge, 1), tx(gnd, 1), tx(blade, 1), tx(crowd), tx(pano, 1), tx(cloud, 1)]);
    cr.wrapS = T.RepeatWrapping; bl.wrapT = pa.wrapT = T.ClampToEdgeWrapping;
    const b = Uint8Array.from(atob(j.b64), c => c.charCodeAt(0)).buffer, noise = noiseTexture();
    s.hs = new Horses({ j, b }, { t1: a1, t2: a2, t3: a3, t4: a4, t5: a5, noise, atlas: null }, 18);
    s.tk = new Track(kit.kit, kit.bin, { tree: tr, hedge: he, gnd: gn, blade: bl, crowd: cr, pano: pa, cloud: cl }, noise);
    Object.assign(s.tk.u, s.hs.shU); s.sc.add(s.tk.group); s.sc.add(s.hs.group);
    return s;
  }

  /** レースを組み立てる。horses は馬番の順で、抜けた馬は null。sel=「愛馬」「騎手」のカメラで追う馬 */
  setRace({ race, month, going, horses, sel }) {
    const v = venue(race), tk = this.tk; this.time = timeOf(race, month, going); this.sel = sel; this.list = horses; this.tm = 0;
    this.hs.reset(clothAtlas(horses.map(h => h ?? { no: "", name: "" })));
    this.H = horses.map(h => { const x = this.hs.add({ coat: h?.coat ?? "鹿毛", star: h?.star, stripe: h?.stripe, hana: h?.hana, kata: h?.kata, socks: h?.socks, silk: h?.silk ?? ["#fff", "#fff", 0], cap: h?.cap ?? "#fff", cloth: "#2a2468" }); x.off = !h; return x; });
    if (tk.key !== v.key) tk.build(v);
    this.setTime(); this.shot = ""; this.bo = ""; this.bt = 9; this.eye = {};
    const { K } = this; K.mem = {}; K.lim = {}; K.ok = {}; K.skip = .6;
    this.size();
  }
  setTime() {
    const t = TIMES[this.time], u = this.hs.u; this.tk.time(this.time); u.uSun.value.set(...t.sun).normalize(); u.uSunC.value.setRGB(...t.c); u.uSky.value.setRGB(...t.sky); u.uGnd.value.setRGB(...t.gnd); u.uHor.value.setRGB(...t.hor); u.uFog.value = t.fog; u.uSh.value.w = t.sh; this.r.toneMappingExposure = t.exp;
  }
  fx() { return this.post ? LV[this.lv][2] : 0; }
  /** px=画面の1単位（844×390の1）あたりの実際の画素数 */
  setPixels(px) { px = Math.min(px, 2.2); if (Math.abs(px - this.px) > .01) { this.px = px; this.size(); } }
  size() { this.pr = this.px * (this.fx() ? 1 : LV[this.lv][0]); this.r.setPixelRatio(this.pr); this.r.setSize(W, H, false); if (this.post) this.post.has = false; this.K.skip = .4; }

  /** 全部の物を1回描いておく（レース中に初めて映った瞬間に止まらないように） */
  warm(f) {
    const L = []; this.tk.group.traverse(e => { if (e.frustumCulled) { L.push(e); e.frustumCulled = false; } });
    for (const m of ["tv", "win", "low"]) this.step(0, { ...f, shot: m });
    for (const e of L) e.frustumCulled = true; if (this.post) this.post.has = false; this.tk.sweep(); this.shot = ""; this.eye = {};
  }

  /** 1コマ。f={ s, d, v：進んだ距離・内からの距離・速さ（馬番の順）, out：止まった馬 0/1中止/2落馬, shot：カメラ } */
  step(dt, f, raw = dt) {
    const tk = this.tk, c = tk.c, o = this.o, hs = this.hs, X = this.fx(), D = c.D; this.tm += dt;
    let lead = -1e9; this.H.forEach((h, i) => { if (!h.off && !f.out[i]) lead = Math.max(lead, f.s[i]); });
    this.H.forEach((h, i) => {
      if (h.off || (f.out[i] && lead - f.s[i] > 70)) { h.x = 1e5; h.z = 0; h.y = 0; h.v = 0; return; }
      if (f.out[i] === 2) hs.fall(h);
      const s = f.s[i] - D, d = f.d[i]; c.at(s, d, o); h.x = o.x; h.z = o.z; h.y = tk.gy(s, d); h.yaw = Math.atan2(-o.hz, o.hx); h.g = tk.slope(s); h.v = f.v[i] < .6 ? 0 : f.v[i]; h.lead = c.dir; h.s = s; h.d = d;
      let k = 0; for (let j = -2; j <= 2; j++) k += c.at(s + j * 9, 0, this.o2).k / 5; h.roll = c.dir * Math.atan(h.v * h.v * k / 9.8) * .72; // 遠心力とつり合うように内へ倒す
    });
    const cut = f.shot !== this.shot; if (cut) { this.shot = f.shot; this.eye = {}; if (this.post) this.post.has = false; }
    this.camera(f, lead - D, dt);
    const at = this.at, ps = this.ps, S = this.shot, close = S === "me" || S === "jk" || S === "win" || S === "low", foc = this.foc;
    hs.flat = X === 0; tk.dst.visible = X > 0 && S !== "sky"; tk.clod.visible = S !== "sky"; tk.tuft.visible = close && !c.sand && this.lv < 6; tk.gate.visible = lead < 160;
    tk.update(dt, foc, close ? { x: at.x + (ps.x - at.x) * .2, y: 0, z: at.z + (ps.z - at.z) * .2 } : { x: at.x, y: 0, z: at.z }, this.H, 24);
    hs.lodBias = 1; hs.update(dt, this.cam, H * this.pr); tk.cull(this.cam);
    if ((this.bt += dt) > 3) { this.bt = 0; this.board(); }
    this.draw(raw);
  }
  /** 場内の大型映像に、今の上位5頭を映す */
  board() { const O = this.H.filter(h => !h.off).sort((a, b) => b.s - a.s).slice(0, 5), k = O.map(h => h.i).join(); if (k === this.bo) return; this.bo = k; this.tk.screen(O.map(h => this.list[h.i]).map(h => [h.no, h.name, h.cap, INK(h.cap)])); }

  camera(f, q, dt) {
    const c = this.tk.c, tk = this.tk, o = this.o, at = this.at, ps = this.ps, S = this.shot, E = this.eye, live = this.H.filter(h => !h.off && !f.out[h.i]).sort((a, b) => b.s - a.s);
    const P = (s, d, y, out) => { c.at(s, d, o); return out.set(o.x, tk.gy(s, d) + y, o.z); };
    const ease = (k, v, sp = 1.6) => (E[k] = E[k] === undefined || dt === 0 ? v : E[k] + (v - E[k]) * (1 - Math.exp(-sp * dt))); // 急に動かさない
    let w = 20, near = .3; this.foc = q;
    if (S === "gate") { // 発走：内側の斜め前から
      const mean = live.reduce((a, h) => a + h.s, 0) / live.length, n = this.H.length, s = Math.max(-c.D - 1, mean); this.foc = -c.D + 6;
      P(s + 1.5, (1 + n * 1.15) / 2, 1.2, at); P(-c.D + 30, -11, 4.2, ps); w = 10 + n * 1.05;
    } else if (S === "low") { // 向正面：内側の低い所から、先頭のあたり
      const s = ease("s", q - 5.6, 3); this.foc = s; P(s, 3.5, 1.35, at); P(s + 4, -11.5, 2.7, ps); w = 17;
    } else if (S === "me" || S === "jk" || S === "win") {
      const h = S === "win" ? live[0] : this.H[this.sel].x > 9e4 ? live[0] : this.H[this.sel]; this.foc = h.s;
      const out = E.side ??= S === "win" || h.d > 6 ? 1 : -1, [p, a, z] = { me: [[2.5, 2.2, 11 * out], [.3, 1.35, 0], 9.5], jk: [[4.3, 2.75, 4.7], [.4, 1.8, 0], 2.3], win: [[10.5, 2.3, 4.6], [.3, 1.5, 0], 6.6] }[S];
      c.at(h.s, h.d, o); const B = (v, t) => t.set(h.x + o.hx * v[0] + o.nx * v[2], h.y + v[1], h.z + o.hz * v[0] + o.nz * v[2]); B(a, at); B(p, ps); w = z; ps.y = Math.max(ps.y, h.y + .4);
    } else {
      // スタンドの上から隊列を追う。直線では先頭争いに寄る
      const run = this.home = -q < c.run && -c.D < -c.run - 30, k = run ? Math.min(live.length, 7) : live.length, back = live[k - 1]?.s ?? q, span = ease("span", clamp(q - back, run ? 7 : 14, run ? 24 : 46), 1.1), s = q - span * .46 + 1.5; this.foc = s;
      const md = ease("d", live.slice(0, Math.min(k, 9)).reduce((a, h) => a + h.d, 0) / Math.max(1, Math.min(k, 9)), 1); c.at(s, 0, o); P(s, run || o.nz > .9 ? md : 5, 1, at); c.at(s, 0, o);
      if (S === "sky") { const hx = o.hx, hz = o.hz, nx = o.nx, nz = o.nz; ps.set(at.x - hx * 45 + nx * 62, at.y + 74, at.z - hz * 45 + nz * 62); w = 34 + span; near = 5; }
      else { ps.set((-c.st / 2 + c.run - 30) * c.dir, c.h(0) + 27, c.r + c.w + 21); const vx = at.x - ps.x, vz = at.z - ps.z, l = Math.hypot(vx, vz), cr = Math.abs(o.hx * vz - o.hz * vx) / l; w = (run ? 9 : 12) + span * cr + (1 - cr) * 9; near = 2; }
    }
    const d = ps.distanceTo(at), hh = Math.max(w / A, w * .42), cam = this.cam; cam.fov = 2 * Math.atan(hh / 2 / d) * 180 / Math.PI; cam.near = near; cam.position.copy(ps); cam.lookAt(at); cam.updateProjectionMatrix();
    cam.setViewOffset(W, H, 0, S === "low" || S === "sky" || (S === "tv" && !this.home) ? 26 : S === "tv" ? -16 : 0, W, H); // 下の情報帯の分だけ上へ
  }

  dim(l) { return [Math.round(W * this.pr * LV[l][0]), Math.round(H * this.pr * LV[l][0])]; }
  draw(raw) {
    const X = this.fx(), r = this.r, hs = this.hs, p = hs.shU.uPn.value, t = TIMES[this.time], post = this.post, S = this.shot, { ps, at, lv } = this;
    r.info.reset(); p.set(...t.pn); if (!X) p.x = 0; hs.shadowPass(r);
    if (!X) { r.setRenderTarget(null); r.render(this.sc, this.cam); return; }
    const [q, ms] = LV[lv], [w, h] = this.dim(lv), [w0, h0] = this.dim(0), d = ps.distanceTo(at), F = { jk: [d + 3.2, .95, 1], me: [d + 7, .42, .85], win: [d + 9, .42, .85], low: [d + 9, .40, .8], gate: [d + 16, .3, .7], tv: [d + 30, 1.1, .9], sky: [1, 0, 0] }[S];
    post.shp = q < 1 ? .17 : 0; post.size(w, h, ms, w0, h0);
    post.render(this.sc, this.cam, { look: t.look, dof: X > 1 ? F : [1, 0, 0], bokeh: S === "jk" ? 6 : 4, mb: X > 1 && S !== "sky" && S !== "gate" && this.foc > this.tk.c.cut + 60 ? Math.min(1, .011 / Math.max(raw, .004)) : 0, sun: hs.u.uSun.value, cs: this.tk.u.uCs.value, grd: this.tk.u.uGrd.value, t: this.tm });
  }

  /** 毎コマ step を呼ぶ。next(秒) は次のコマの f を返し、null なら描かない */
  start(next) {
    this.stop(); let last = 0, lr = 0, fz = 0, sk = 0; const D = [], K = this.K;
    const loop = now => {
      this.raf = requestAnimationFrame(loop); const d = now - lr; lr = now;
      if (D.length < 16) { D.push(d); if (D.length === 16) this.hz = near_([...D].sort((a, b) => a - b)[6]); } // 画面の更新間隔を測る
      else if (d > 3 && d < 800 / this.hz) { if (++fz > 20) { this.hz = near_(d); fz = 0; } } else fz = 0;
      if (++sk < this.skipN()) return; sk = 0; // 120Hzの画面は1回おきに描いて60で止める
      let raw = last ? (now - last) / 1000 : 0; last = now; if (raw > .25) K.skip = .5; if (raw > 1.2) raw = .016; // 長く止まっていたのは、別の画面を見ていたとき
      this.slow = Math.max(0, (this.slow || 0) + (raw > .12 || (raw > .07 && this.lv >= LV.length - 2) ? raw : -raw * 2)); // 毎秒8コマに届かない状態が続いたら、2Dに任せる
      if (this.slow > 6) { this.slow = 0; this.onSlow?.(); return; }
      const f = next(raw); if (!f) return;
      this.onCut(f.shot); this.step(raw, f); this.keep(raw);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); }

  /* 60コマ/秒を保つ仕組み（企画書10章）。0.5秒ごとに数え、足りなければ段階を下げる。戻すのは主にカメラが変わる瞬間だけ */
  skipN() { return Math.max(1, Math.floor(this.hz / 60 + .1)); }
  level(n) { n = this.fixed ?? n; if (n === this.lv) return; const a = LV[this.lv], K = this.K; this.lv = n; if (!!a[2] !== !!LV[n][2] || !LV[n][2]) this.size(); K.low = K.good = 0; K.ok[this.kc] = 0; K.skip = .25; }
  lim(c) { const e = this.K.lim[c]; return e && this.K.now < e.t ? e.l : 0; }
  onCut(shot) {
    if (this.kc === shot) return; const K = this.K; K.mem[this.kc] = this.lv; this.kc = shot; K.t = K.n = 0; K.f0 = K.no = 0;
    const kept = l => !!(this.post?.pool && LV[l] && this.post.pool.some(e => e.k === this.dim(l).join("x") + "x" + LV[l][1]));
    let n = K.mem[shot] ?? this.lv; if ((K.ok[shot] || 0) >= 8 && n > this.lim(shot)) { n--; K.ok[shot] = 0; } n = clamp(n, 0, LV.length - 1);
    if (!kept(n) && n < 4) { if (kept(n + 1)) n++; else if (this.lv > n && this.lv <= n + 2) n = this.lv; }
    if (this.lv > n && !LV[this.lv][2] && LV[n][2]) { if (K.now < K.cx) n = this.lv; else K.cx = K.now + 60; } this.level(n); K.low = K.good = 0; K.skip = .25;
  }
  keep(dt) {
    const K = this.K, MAX = LV.length - 1; if (document.hidden) return; K.now += dt; K.up += dt; K.hold -= dt; if (K.skip > 0) { K.skip -= Math.min(dt, .1); K.t = K.n = 0; return; } K.t += dt; K.n++; if (K.t < .5) return;
    const f = K.n / K.t, T0 = Math.min(60, this.hz / this.skipN()), lv = this.lv; K.t = K.n = 0; this.fps = f;
    if (f < T0 * .965) {
      K.good = 0; K.low++;
      if ((K.low >= 2 || f < T0 * .85) && lv < MAX && K.hold < 0) {
        if (!K.f0) K.from = lv; else if (f < K.f0 * 1.03) { if (++K.no >= 2) { K.no = K.f0 = 0; K.hold = 60; this.level(K.from); return; } } else K.no = 0; // 下げても速くならないなら、画素以外が原因
        const e = K.lim[this.kc] || (K.lim[this.kc] = { d: 30 }); e.d = Math.min(480, e.d * 2); if (K.up < 20) K.wait = Math.min(240, K.wait * 2);
        let n = lv + 1; while (n < Math.min(MAX, lv + 2) && cost(n) / cost(lv) > f / T0 * .97) n++; K.f0 = f; e.l = lv + 1; e.t = K.now + e.d; this.level(n);
      }
    } else { K.low = 0; K.f0 = 0; K.no = 0; K.good += .5; K.ok[this.kc] = (K.ok[this.kc] || 0) + .5; if (lv > this.lim(this.kc) && K.good >= K.wait) { this.level(lv - 1); K.up = 0; } }
  }
}
