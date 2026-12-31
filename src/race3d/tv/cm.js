// CM用のカメラと撮影。本体の Stage を使い、カメラだけを差し替える
import { Stage } from "../stage.js"; import { TIMES } from "../track.js"; import { Gate } from "./parts.js"; import { Board } from "./board.js"; import "/src/ui/race-fonts.css"; import RACES from "../../data/races.json";
const ALL = Array.isArray(RACES) ? RACES : RACES.races; let race = ALL.find(r => r.name === "有馬記念");
export const HERO = [
  { no: 1, name: "グラスワンダー", coat: "栗毛", cap: "#f4f4f4", silk: ["#1f4fc4", "#f2cb1d", 1], star: 1, stripe: 0.014 },
  { no: 2, name: "スペシャルウィーク", coat: "黒鹿毛", cap: "#151515", silk: ["#7b1f2b", "#f4f4f4", 2], star: 1, stripe: 0.014, socks: [0, 0, .2, 0] },
  { no: 3, name: "テイエムオペラオー", coat: "栗毛", cap: "#d8303a", silk: ["#e0b23a", "#20304f", 4], star: 0, stripe: 0.014 }];
const CO = ["鹿毛", "黒鹿毛", "芦毛", "鹿毛", "青鹿毛", "栗毛", "鹿毛", "黒鹿毛", "鹿毛"], CAP = ["#1f4fc4", "#f2cb1d", "#1f8a45", "#ef8420", "#f08fb4", "#f4f4f4", "#151515", "#d8303a", "#1f4fc4"], SI = ["#5bb8e0", "#e8622a", "#1c8f8a", "#c8a020", "#304070", "#a03040", "#e0e0e0", "#207040", "#604080"];
const PACK = CO.map((c, i) => ({ no: i + 4, name: "", coat: c, cap: CAP[i], silk: [SI[i], SI[(i + 4) % 9], i % 6] }));
class Cine extends Stage {
  camera(f) { const C = f.cam; if (!C) return super.camera(f, 0, 0);
    const c = this.tk.c, o = this.o, tk = this.tk, h = this.H[C.h ?? 0], fw = C.free; const s = fw ? (C.rel !== undefined ? -C.rel : C.s - c.D) : h.s, d = fw ? C.d : h.d; c.at(s, d, o); this.foc = s;
    const B = (v, t) => t.set(o.x + o.hx * v[0] + o.nx * v[2], tk.gy(s, d) + v[1], o.z + o.hz * v[0] + o.nz * v[2]); B(C.at, this.at); B(C.p, this.ps); this.ps.y = Math.max(this.ps.y, tk.gy(s, d) + .12);
    const dist = this.ps.distanceTo(this.at), W = 844, H = 390, hh = C.w * H / W, cam = this.cam; cam.fov = 2 * Math.atan(hh / 2 / dist) * 180 / Math.PI; cam.near = .08; cam.position.copy(this.ps); cam.up.set(Math.sin(C.roll ?? 0) * o.hx, Math.cos(C.roll ?? 0), Math.sin(C.roll ?? 0) * o.hz); cam.lookAt(this.at); cam.updateProjectionMatrix(); cam.setViewOffset(W, H, (C.ox ?? 0) * W, (C.oy ?? 0) * H, W, H); }
}
const st = Object.setPrototypeOf(await Stage.load(), Cine.prototype); document.body.append(st.canvas); st.canvas.style.width = "844px";
let F = null; await document.fonts.load('700 40px "Barlow Condensed"').catch(() => 0);
const G = st.gate = new Gate(st), BD = st.boardN = new Board(st); st.newp = false;
st.draw = function (raw) { if (this.newp) { this.tk.gate.visible = false; G.mesh.visible = F.gate !== 0; G.cast.visible = G.mesh.visible; if (F.live) { const hp = 390 * this.pr; this.hs.update(0, BD.cam, 352); this.hs.shadowPass(this.r); const h = this.H[F.live.h ?? 0], o = this.tk.c.at(h.s, h.d, {}), L = F.live, B = (v) => this.at.clone().set(o.x + o.hx * v[0] + o.nx * v[2], h.y + v[1], o.z + o.hz * v[0] + o.nz * v[2]); BD.shoot(B(L.p), B(L.at), L.w); this.hs.update(0, this.cam, hp); } } Stage.prototype.draw.call(this, raw); };
window.parts = (o) => { st.newp = true; if (o.n) G.count(o.n); G.place(o.d1 ?? 1.6); BD.place(); G.open.value = 0; if (o.text) BD.text(o.text); }; window.oldp = () => { st.newp = false; G.off(); BD.off(); }; window.door = v => { G.open.value = v; }; window.live = L => { F.live = L; };
window.setup = (o) => { if (o.race) { race = ALL.find(r => r.name === o.race); if (!race) throw Error('レース ' + o.race); } if (o.rel) { o.hs = o.hs.map(h => [race.distance - h[0], ...h.slice(1)]); } window.D = race.distance; // time, hs:[[s,d,v]...], cam
  st.setRace({ race, month: 12, going: 0, horses: [...HERO, ...Array.from({ length: (o.hs.length || 12) - 3 }, (_, i) => PACK[i] ?? { ...PACK[(i * 4 + 1) % 9], no: i + 4, silk: [SI[(i * 2) % 9], SI[(i * 5 + 3) % 9], (i * 3) % 6] })].map((h, i) => ({ ...h, ...(o.ov?.[i] ?? {}) })), sel: 0 }); if (o.time) st.time = o.time; if (o.tweak) TIMES[st.time] = { ...TIMES[st.time], ...o.tweak }; st.setTime(); st.lv = 0; st.px = 0; st.setPixels(o.px ?? 1280 / 844);
  F = { s: o.hs.map(h => h[0]), d: o.hs.map(h => h[1]), v: o.hs.map(h => h[2]), out: o.hs.map(h => h[3] ?? 0), shot: "win" }; };
window.go = (dt, cam, n = 1, shot = "win") => { for (let k = 0; k < n; k++) { F.s = F.s.map((s, i) => s + F.v[i] * dt); if (window.acc) F.v = F.v.map((v, i) => Math.min(17, v + acc * dt * (1 + (i * 7 % 5) * .03))); F.cam = cam; F.shot = shot; st.step(dt, F); } const g = st.r.getContext(); g.finish(); return st.canvas.toDataURL("image/jpeg", .93); };
window.D = race.distance; window.ready = true;

window.setv = v => { F.v = v; };

// 手前の馬だけを抜くための絵：カメラから z メートルの所に、赤紫の板を立てる
import * as T3 from "three";
let MT = null; window.matte = z => { if (MT) { st.sc.remove(MT); MT = null; } if (z) { MT = new T3.Mesh(new T3.PlaneGeometry(200, 120), new T3.ShaderMaterial({ vertexShader: `void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `void main(){gl_FragColor=vec4(1.6,0.,1.6,1.);}`, side: T3.DoubleSide })); MT.frustumCulled = false; MT.userData.z = z; MT.onBeforeRender = () => {}; st.sc.add(MT); } };
const d0 = st.draw; st.draw = function (raw) { if (MT) { this.cam.updateMatrixWorld(); const f = new T3.Vector3(); this.cam.getWorldDirection(f); MT.position.copy(this.cam.position).addScaledVector(f, MT.userData.z); MT.quaternion.copy(this.cam.quaternion); MT.updateMatrixWorld(); } d0.call(this, raw); };
window.bare = () => { const M = st.hs.meshes; for (const k of ["j0", "g0"]) st.hs.group.remove(M[k].e); for (const k of ["c1", "c2"]) M[k].e.geometry = M.b0.g; const m = M.b0.e.material; m.fragmentShader = m.fragmentShader.replace("if(girth(vR,c))", "if(false)"); m.needsUpdate = true; }; // 牧場用：騎手、鞍、腹帯を外す
window.noj = () => { const M = st.hs.meshes; st.hs.group.remove(M.j0.e); M.c1.e.geometry = M.b0.g; M.c2.e.geometry = M.b0.g; };
