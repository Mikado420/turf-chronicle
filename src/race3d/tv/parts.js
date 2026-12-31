// 作り直したゲートと電光掲示板。本体の Stage に足して使う（元の部品は隠す）
import * as T from "three";
const P_ = 1.15; // 1頭分の幅
export class Geo { // 箱と丸棒をためる。u=横の向き、大きさはmで持ち、角の丸みと塗装のはげは材質の側で付ける
  constructor() { this.p = []; this.n = []; this.t = []; this.u = []; this.c = []; this.m = []; this.h = []; this.i = []; this.k = 0; }
  quad(o, U, V, N, hu, hv, col, m, ao, h, uv) { // 中心o、横U、縦V
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.p.push(o[0] + U[0] * a * hu + V[0] * b * hv, o[1] + U[1] * a * hu + V[1] * b * hv, o[2] + U[2] * a * hu + V[2] * b * hv); this.n.push(...N); this.t.push(...U);
      if (uv) this.u.push(uv[0] + (uv[2] - uv[0]) * (a + 1) / 2, uv[1] + (uv[3] - uv[1]) * (b + 1) / 2, hu, hv); else this.u.push(a * hu, b * hv, hu, hv);
      this.c.push(...col); this.m.push(m, typeof ao === "function" ? ao(o[1] + V[1] * b * hv) : ao); this.h.push(...(h || [0, 0, 0, 0])); }
    const k = this.k; this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); this.k += 4;
  }
  box(x0, x1, y0, y1, z0, z1, col, m = 0, ao = 1, h, skip = "") {
    const o = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], a = (x1 - x0) / 2, b = (y1 - y0) / 2, c = (z1 - z0) / 2, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], M = v => v.map(q => -q), A = (d, v) => o.map((q, i) => q + v[i] * d);
    if (!skip.includes("x")) { this.quad(A(a, X), Z, Y, X, c, b, col, m, ao, h); this.quad(A(-a, X), Z, Y, M(X), c, b, col, m, ao, h); }
    if (!skip.includes("z")) { this.quad(A(c, Z), X, Y, Z, a, b, col, m, ao, h); this.quad(A(-c, Z), X, Y, M(Z), a, b, col, m, ao, h); }
    this.quad(A(b, Y), X, Z, Y, a, c, col, m, 1, h); this.quad(A(-b, Y), X, Z, M(Y), a, c, col, m, .35, h);
  }
  tube(A, B, r, col, m = 0, ao = 1, h, s = 10, caps = true) {
    const d = B.map((q, i) => q - A[i]), L = Math.hypot(...d), D = d.map(q => q / L), r0 = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nn = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, U = nn(X(D, r0)), W = X(D, U), k = this.k;
    for (let j = 0; j <= s; j++) { const a = j / s * Math.PI * 2, N = U.map((q, i) => q * Math.cos(a) + W[i] * Math.sin(a)); for (const e of [0, 1]) { const o = e ? B : A, y = o[1] + N[1] * r; this.p.push(o[0] + N[0] * r, y, o[2] + N[2] * r); this.n.push(...N); this.t.push(...D); this.u.push((e - .5) * L, 0, L / 2, 9); this.c.push(...col); this.m.push(m, typeof ao === "function" ? ao(y) : ao); this.h.push(...(h || [0, 0, 0, 0])); } }
    for (let j = 0; j < s; j++) { const q = k + j * 2; this.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } this.k += (s + 1) * 2;
    if (caps) for (const [o, sg] of [[A, -1], [B, 1]]) { const k0 = this.k; for (let j = 0; j < s; j++) { const a = j / s * Math.PI * 2; this.p.push(...o.map((q, i) => q + (U[i] * Math.cos(a) + W[i] * Math.sin(a)) * r)); this.n.push(...D.map(q => q * sg)); this.t.push(...U); this.u.push(0, 0, 9, 9); this.c.push(...col); this.m.push(m, typeof ao === "function" ? ao(o[1]) : ao); this.h.push(...(h || [0, 0, 0, 0])); } for (let j = 1; j < s - 1; j++) this.i.push(k0, k0 + j, k0 + j + 1); this.k += s; }
  }
  build(f) { // f：この場の座標 → 競馬場の座標
    const g = new T.BufferGeometry(), n = this.p.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), G = new Float32Array(n * 3), H = new Float32Array(this.h);
    for (let i = 0; i < n; i++) { const a = f.p(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]), b = f.v(this.n[i * 3], this.n[i * 3 + 1], this.n[i * 3 + 2]), c = f.v(this.t[i * 3], this.t[i * 3 + 1], this.t[i * 3 + 2]); P.set(a, i * 3); N.set(b, i * 3); G.set(c, i * 3); if (H[i * 4 + 2]) { const q = f.p(H[i * 4], 0, H[i * 4 + 1]); H[i * 4] = q[0]; H[i * 4 + 1] = q[2]; H[i * 4 + 2] *= f.det; } }
    const A = (k, a, s) => g.setAttribute(k, new T.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s)); A("position", P, 3); A("normal", N, 3); A("aT", G, 3); A("aU", this.u, 4); A("aC", this.c, 3); A("aM", this.m, 2); A("aH", H, 4); g.setIndex(this.i); g._c = { k: 9 }; return g;
  }
}
const VS = `in vec3 aT,aC;in vec4 aU,aH;in vec2 aM;uniform float uOpen;uniform vec2 uBi,uBk;
void hg(inout vec3 p,inout vec3 n,inout vec3 t){if(aH.z!=0.){float a=aH.z*(aH.w>9.5?(abs(aH.w-10.-uBi.x)<.5?uBk.x:abs(aH.w-10.-uBi.y)<.5?uBk.y:0.):aH.w>.5?0.:uOpen);float c=cos(a),s=sin(a);mat2 M=mat2(c,-s,s,c);p.xz=aH.xy+M*(p.xz-aH.xy);n.xz=M*n.xz;t.xz=M*t.xz;}}`;
export const lin = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export const COL = { steel: lin("#8d969c"), dark: lin("#4b5358"), white: lin("#dfe3e2"), pad: lin("#5d676c"), padg: lin("#1f4a37"), green: lin("#0f5a3c"), gd: lin("#0a3b29"), galv: lin("#a9b0b2"), tyre: lin("#141516"), yel: lin("#d9a514"), mesh: lin("#2d3336") };
const CAPC = ["#f4f4f4", "#1a1a1a", "#d8303a", "#1f4fc4", "#f2cb1d", "#1f8a45", "#ef8420", "#f08fb4"];

export class Gate {
  constructor(st, stalls = 18) { this.st = st; this.n = stalls; this.open = { value: 0 }; this.idx = { value: new T.Vector2(-9, -9) }; this.back = { value: new T.Vector2() }; // idx/back：後ろの扉を開ける枠と、開き具合
    this.tex = this.sign(); }
  count(n) { if (n === this.n) return; this.n = n; this.kaku(); }
  /** 番号の絵を作り直し、前の絵は手放す */
  kaku() { const o = this.tex; this.tex = this.sign(); if (o) { o.dispose(); o.image.width = o.image.height = 0; } }
  sign() { const c = document.createElement("canvas"); c.width = 2304; c.height = 256; const x = c.getContext("2d"); const n = this.n, w = c.width / n;
    x.fillStyle = "#0d5237"; x.fillRect(0, 0, c.width, 256); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(255,255,255,.10)"); g.addColorStop(.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.22)"); x.fillStyle = g; x.fillRect(0, 0, c.width, 256);
    x.fillStyle = "#e9ecea"; x.fillRect(0, 14, c.width, 5); x.fillRect(0, 237, c.width, 5);
    for (let i = 0; i < n; i++) { const X = i * w; x.fillStyle = "#083524"; x.fillRect(X - 1.5, 22, 3, 212); x.fillStyle = "#f3f4f1"; x.beginPath(); x.roundRect(X + 21, 38, w - 42, 180, 9); x.fill(); x.fillStyle = "#101312"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `700 ${i > 8 ? 132 : 158}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`; x.fillText(String(i + 1), X + w / 2, 134); for (const [a, b] of [[29, 46], [w - 29, 46], [29, 210], [w - 29, 210]]) { x.fillStyle = "#8c9391"; x.beginPath(); x.arc(X + a, b, 3.2, 0, 7); x.fill(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; }
  geo() {
    const g = new Geo(), n = this.n, z0 = -.5 * P_, C = COL, F = 1.42, R = -1.62, zE = z0 + n * P_, inn = y => .30 + .62 * Math.min(1, Math.max(0, (y - .3) / 2.7));
    for (let i = 0; i <= n; i++) { const z = z0 + i * P_, end = i === 0 || i === n, ai = end ? y => .62 + .38 * Math.min(1, y / 2.5) : inn;
      g.box(F - .065, F + .065, 1.9, 3.02, z - .055, z + .055, C.white, 0, y => .6 + .4 * Math.min(1, (y - 1.5) / 1.2)); g.box(R - .055, R + .055, .12, 3.02, z - .05, z + .05, C.white, 0, ai);
      g.tube([F, .14, z], [F, 1.94, z], .105, C.steel, 1, y => .5 + .5 * Math.min(1, y / 1.6), 0, 16); for (const y of [.34, 1.02, 1.72]) g.tube([F, y, z], [F, y + .05, z], .118, C.dark, 1, .7, 0, 16); // 前の柱と帯
      g.tube([R, .3, z], [R, 1.86, z], .085, C.steel, 1, ai, 0, 14);
      g.box(R + .06, F - .10, .42, 1.30, z - .058, z + .058, C.pad, 2, ai, 0, "x"); // 当て布
      g.box(R + .06, F - .10, 1.30, 1.37, z - .035, z + .035, C.dark, 0, ai, 0, "x"); g.tube([R, 1.98, z], [F, 1.98, z], .062, C.galv, 1, ai); g.tube([R, .34, z], [F, .34, z], .05, C.steel, 1, .4);
      g.quad([(R + F) / 2, 1.67, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], (F - R) / 2 - .1, .30, C.mesh, 3, .8); for (const x of [-.72, .28]) g.tube([x, 1.34, z], [x, 1.98, z], .026, C.galv, 1, ai, 0, 8);
      g.box(R - .02, F + .05, 3.02, 3.12, z - .04, z + .04, C.white, 0, .95); g.tube([R + .1, 3.0, z], [-.35, 2.02, z], .02, C.galv, 1, .7, 0, 8);
      g.box(F - .16, F + .16, .05, .14, z - .10, z + .10, C.dark, 0, .5); g.box(R - .14, R + .14, .05, .14, z - .10, z + .10, C.dark, 0, .5);
      if (i < n) { const a = z + .115, b = z + P_ - .115, m = (a + b) / 2;
        for (const [h, e, s] of [[a, m - .012, 1], [b, m + .012, -1]]) { const H = [F + .03, h, s * 1.62, 0], x0 = F + .03, x1 = F + .16, q = (t, y) => [x0 + (x1 - x0) * t, y, h + (e - h) * t]; // 前の扉（2枚。少し前へ出た山形に閉まる）
          for (const y of [.80, 1.38, 1.92]) g.tube(q(0, y), q(1, y), .030, C.galv, 1, .85, H, 14); for (const t of [0, .5, 1]) g.tube(q(t, .80), q(t, 1.92), t === .5 ? .018 : .032, C.galv, 1, .85, H, 14);
          const D = [x1 - x0, 0, e - h], L = Math.hypot(...D), U = D.map(v => v / L), N = [-U[2] * -1, 0, U[0] * -1]; g.quad(q(.5, 1.36), U, [0, 1, 0], N, L / 2, .56, C.mesh, 3, .9, H);
          const A = q(.18, 1.02), B = q(.95, 1.02); g.tube([A[0] + .03, 1.12, A[2]], [B[0] + .03, 1.12, B[2]], .085, C.padg, 2, .85, H, 12); }
        for (const [h, e, s] of [[a, m - .01, -1], [b, m + .01, 1]]) { const Hb = [R - .075, h, s * 1.65, 10 + i]; g.box(R - .10, R - .05, .85, 1.75, Math.min(h, e), Math.max(h, e), C.pad, 2, .7, Hb); g.tube([R - .075, 1.79, h], [R - .075, 1.79, e], .03, C.galv, 1, .8, Hb, 8); } } }
    g.box(F - .06, F + .10, 3.10, 3.24, z0 - .35, zE + .35, C.white, 0, .95); g.box(R - .08, R + .08, 3.10, 3.28, z0 - .35, zE + .35, C.white, 0, .95); g.box(F + .02, F + .08, 3.22, 3.80, z0 - .02, zE + .02, C.gd, 0, .95, 0);
    g.sign = [F + .085, 3.51, (z0 + zE) / 2, (zE - z0) / 2, .285];
    for (let i = 0; i < n * 2; i++) { const a = z0 + i * P_ / 2, b = a + P_ / 2; g.tube([i % 2 ? F : R, 3.17, a], [i % 2 ? R : F, 3.17, b], .02, C.galv, 1, .9, 0, 6); } g.tube([-.1, 3.2, z0], [-.1, 3.2, zE], .035, C.galv, 1, .9, 0, 8);
    for (const [z, s] of [[z0 - .42, -1], [zE + .42, 1]]) { // 両はしの車輪と枠
      for (const x of [1.0, -1.15]) { g.tube([x, .39, z - .12], [x, .39, z + .12], .39, C.tyre, 5, .75, 0, 28); g.tube([x, .39, z - .13], [x, .39, z + .13], .22, C.steel, 1, .8, 0, 24); g.tube([x, .39, z - .14], [x, .39, z + .14], .12, C.dark, 1, .6, 0, 20); g.tube([x, .39, z - .155], [x, .39, z + .155], .07, C.dark, 1, .8, 0, 12); g.box(x - .07, x + .07, .5, 1.15, z - .26 * s - .05, z - .26 * s + .05, C.white, 0, .8); }
      g.box(-1.9, 1.75, 1.08, 1.24, z - .1, z + .1, C.white, 0, .85); g.box(-1.9, 1.75, .98, 1.08, z - .05, z + .05, C.yel, 6, .8); g.tube([-1.62, 1.24, z], [-1.62, 3.15, z], .045, C.galv, 1, .9); g.tube([1.42, 1.24, z], [1.42, 3.15, z], .045, C.galv, 1, .9); g.tube([-1.62, 1.3, z], [1.42, 3.1, z], .03, C.galv, 1, .9, 0, 8);
      for (let y = 1.45; y < 3; y += .3) g.tube([-1.62, y, z], [-1.22, y, z], .016, C.galv, 1, .9, 0, 6); g.tube([-1.22, 1.24, z], [-1.22, 3.15, z], .025, C.galv, 1, .9, 0, 8); }
    g.box(-2.6, -1.9, .62, .74, zE + .30, zE + .54, C.white, 0, .7); g.tube([-4.4, .55, zE + .42], [-2.5, .66, zE + .42], .05, C.yel, 6, .7); return g;
  }
  mat0() { const tk = this.st.tk, u = tk.u; u.uOpen = this.open; u.uBi = this.idx; u.uBk = this.back; u.uSign = { value: this.tex };
    return tk.mat(VS + `out vec3 vW,vN,vC,vT;out vec4 vU;flat out int vM;out float vA;void main(){vec3 p=position,n=normal,t=aT;hg(p,n,t);vW=p;vN=n;vT=t;vC=aC;vU=aU;vM=int(aM.x+.5);vA=aM.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      `in vec3 vW,vN,vC,vT;in vec4 vU;flat in int vM;in float vA;uniform sampler2D uNo,uSign;
float D_(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.14159*d*d);}
void main(){vec3 V=normalize(cameraPosition-vW),N=normalize(vN),U=normalize(vT);if(dot(N,V)<0.)N=-N;vec3 W=cross(N,U);vec3 c=vC;float ao=vA,rg=.42,f0=.05,met=0.;vec2 q=vU.zw-abs(vU.xy);
 vec3 n1=texture(uNo,vW.xz*.31+vW.y*.17).rgb,n2=texture(uNo,vec2(dot(vW.xz,vec2(.7,.7))*1.9,vW.y*.35)).rgb,n3=texture(uNo,vU.xy*3.1+vW.xz).rgb;
 if(vM==3){vec2 g=vU.xy/.060,a=abs(fract(g)-.5),w=fwidth(g);float r=.034,l=max(1.-smoothstep(r,r+w.x,.5-a.x),1.-smoothstep(r,r+w.y,.5-a.y));float far=smoothstep(.35,.9,max(w.x,w.y));l=mix(l,.13,far);if(l<fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*4375.5)*.98+.01)discard;rg=.5;f0=.10;c=vec3(.045,.05,.052);}
 else if(vM==4){vec3 s=texture(uSign,vU.xy).rgb;c=s*.88;rg=.34;}
 else if(vM<=1){float e=min(q.x,q.y),r=.016;if(vM==0){vec2 k=smoothstep(vec2(r),vec2(0.),q);N=normalize(N+U*sign(vU.x)*k.x*.9+W*sign(vU.y)*k.y*.9*(dot(W,cross(normalize(vN),U))>0.?1.:-1.));float wr=smoothstep(.014,.0,e)*smoothstep(.45,.62,n3.r);c=mix(c,vec3(.33,.32,.30),wr*.7);met=wr*.5;rg=.36;}else{met=.75;rg=.33;c=mix(c,vec3(.55,.57,.58),.35)*(.86+.28*n3.g);f0=.5;}
  float st=smoothstep(.50,.72,n2.g)*smoothstep(3.4,.4,vW.y-uGrd_())*.4;c=mix(c,vec3(.10,.075,.045),st*.55);c*=.88+.24*n1.r;rg+=.16*n3.b;}
 else if(vM==2){float sx=abs(fract(vU.x/.48)-.5)*.48,fx=fwidth(vU.x);float se=1.-smoothstep(.004,.010+fx,sx);N=normalize(N+U*sin(vU.x/.48*6.2832)*.10+(n3-.5)*.10);c*=(1.-.55*se)*(.80+.4*n1.g);rg=.62;f0=.04;float sc=smoothstep(.60,.74,texture(uNo,vW.xz*2.1+vW.y*1.3).r);c=mix(c,c*1.9+.015,sc*.35);}
 else if(vM==5){float a=atan(vN.y,dot(vN,normalize(vec3(uSun.z,0.,-uSun.x))));rg=.8;f0=.03;c*=.8+.6*step(.5,fract(a*9.));}
 else if(vM==6){c=mix(c,vec3(.02),step(.5,fract((vU.x+vU.y)/.34)));rg=.4;}
 float vis=smp(vW,normalize(vN)*sign(dot(vN,V)))*stnd(vW);float nl=max(dot(N,uSun),0.),nv=max(dot(N,V),.02);vec3 Hh=normalize(V+uSun);float nh=max(dot(N,Hh),0.),a=rg*rg;float F=f0+(1.-f0)*pow(1.-max(dot(V,Hh),0.),5.);float sp=D_(nh,a)*F*.25/max(.1,mix(nv,1.,.35));
 float gy=vW.y-uGrd_();float bo=ao*mix(.72,1.,smoothstep(0.,.5,gy));vec3 R=reflect(-V,N);vec3 en=mix(mix(uG2*(uSunC*.35+uSky*.4),uGnd*1.4,.4),mix(uHor,uZen,smoothstep(0.,.6,R.y)),smoothstep(-.12,.10,R.y));float fr=f0+(1.-f0)*pow(1.-nv,5.)*(1.-rg*.7);
 vec3 kd=c*(1.-met*.8);vec3 o=kd*(uSunC*nl*vis+mix(uGnd*1.15+uG2*uSunC*.18,uSky,N.y*.5+.5)*bo)+mix(vec3(1.),c*1.6,met)*(uSunC*sp*nl*vis+en*fr*mix(1.,.45,rg)*bo*bo);gl_FragColor=vec4(haze(o,vW),1.);${"\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n"}}`.replace(/uGrd_\(\)/g, "gGy(vW)").replace("float D_(", "uniform vec3 uG2;uniform vec4 uGrd;float gGy(vec3 w){return uGrd.z+uGrd.x*w.x+uGrd.y*w.z;}\nfloat D_("), { side: T.DoubleSide });
  }
  /** d1=1番の枠の、内ラチからの距離 */
  place(d1 = 1.6) { const { st } = this, tk = st.tk, c = tk.c, s = -c.D, o = c.at(s, 0, {}); this.off();
    const y0 = d => tk.gy(s, d), f = { p: (x, y, z) => { const d = d1 + z; return [o.x + o.hx * x + o.nx * d, y0(d) + y, o.z + o.hz * x + o.nz * d]; }, v: (x, y, z) => [o.hx * x + o.nx * z, y, o.hz * x + o.nz * z], det: Math.sign(o.hx * o.nz - o.hz * o.nx) };
    const L = this.geo(), S = L.sign; const det = f.det; L.quad([S[0], S[1], S[2]], [0, 0, -det], [0, 1, 0], [1, 0, 0], S[3], S[4], [1, 1, 1], 4, 1, 0, det > 0 ? [1, 0, 0, 1].map((q, i) => i % 2 ? q : 1 - (1 - q)) : [0, 0, 1, 1]); this.flip = det;
    const g = L.build(f), u = tk.u; u.uOpen = this.open; u.uBi = this.idx; u.uBk = this.back; u.uSign = { value: this.tex };
    this.mesh = tk.add(g, this.mat0(), 0);
    const sm = new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `uniform vec3 uSr,uSu,uSo,uSun;uniform vec4 uSz;out vec2 vQ;flat out int vM;` + VS + `void main(){vec3 p=position,n=normal,t=aT;hg(p,n,t);vec3 q=p-uSo;vQ=aU.xy;vM=int(aM.x+.5);gl_Position=vec4(dot(q,uSr)/uSz.x,dot(q,uSu)/uSz.y,-dot(q,uSun)/uSz.z,1.);}`, fragmentShader: `in vec2 vQ;flat in int vM;void main(){if(vM==3){vec2 a=abs(fract(vQ/.060)-.5);if(max(a.x,a.y)<.45)discard;}gl_FragColor=vec4(1.);}` });
    this.cast = new T.Mesh(g, sm); this.cast.frustumCulled = false; st.hs.cs.add(this.cast); return this;
  }
  off() { if (this.mesh) { this.st.tk.group.remove(this.mesh); this.st.hs.cs.remove(this.cast); this.mesh = null; } }
}

/** 電光掲示板：左は走っている映像、右はLEDの着順。骨組みと枠つき */
export class Board {
  constructor(st) { this.st = st; const rt = () => new T.WebGLRenderTarget(1056, 352, { type: T.HalfFloatType, samples: 4 }); this.A = rt(); this.B = rt(); this.cam = new T.PerspectiveCamera(20, 3, 1, 3000); this.cv = document.createElement("canvas"); this.cv.width = 212; this.cv.height = 144; this.tx = new T.CanvasTexture(this.cv); this.tx.colorSpace = T.SRGBColorSpace; this.tx.minFilter = this.tx.magFilter = T.NearestFilter; this.tx.generateMipmaps = false; this.live = { value: null }; }
  /** rows=[[馬番, 着差]…] */
  text(o) { const x = this.cv.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#000"; x.fillRect(0, 0, 212, 144); x.textBaseline = "middle"; const t = (s, X, Y, f, c, a = "left") => { x.font = f; x.fillStyle = c; x.textAlign = a; x.fillText(s, X, Y); }, J = n => `700 ${n}px "Noto Sans CJK JP","Noto Sans JP",sans-serif`, N = n => `700 ${n}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`, AM = "#ffb020", G = "#5dff6a", W = "#f4f4ea", R = "#ff4a34";
    t(o.head ?? "", 5, 11, J(15), W); if (o.state) { x.fillStyle = R; x.fillRect(162, 2, 46, 18); t(o.state, 185, 11.5, J(14), "#fff", "center"); }
    o.rows.forEach(([no, gap], i) => { const Y = 32 + i * 18.4; t(String(i + 1), 13, Y, N(18), G, "center"); t(String(no), 62, Y, N(23), AM, "center"); if (gap) t(gap, 142, Y, J(14), W, "center"); });
    t(o.foot?.[0] ?? "", 5, 131, J(14), W); t(o.foot?.[1] ?? "", 130, 131, N(22), AM, "center"); t(o.foot?.[2] ?? "", 208, 131, J(14), G, "right");
    const d = x.getImageData(0, 0, 212, 144), p = d.data; for (let i = 0; i < p.length; i += 4) { const m = Math.max(p[i], p[i + 1], p[i + 2]); if (m < 105) p[i] = p[i + 1] = p[i + 2] = 0; else { const k = 255 / m; p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; } } x.putImageData(d, 0, 0); this.tx.needsUpdate = true; }
  place() { const { st } = this, tk = st.tk, c = tk.c; this.off(); const o = c.at(c.lap - 55, (c.sand ? -16 : -40) - 24, {}), k = c.sand ? .78 : 1, y0 = tk.gxz(o.x, o.z), g = new Geo(), C = COL, W = 27.2, y1 = 3.4, y2 = 16.2, zf = 1.55, frm = lin("#23282c"), f2 = lin("#3a4146"), hs = lin("#c9cdcc"); this.o = { o, k, y0 };
    g.box(-W, W, y1, y2, -1.9, zf - .25, frm, 0, .85); for (const [a, b, e, d] of [[-W - .25, W + .25, y2 - .1, y2 + .55], [-W - .25, W + .25, y1 - .55, y1 + .05]]) g.box(a, b, e, d, -2.1, zf + .22, hs, 0, .95); for (const s of [-1, 1]) g.box(s > 0 ? W - .1 : -W - .35, s > 0 ? W + .35 : -W + .1, y1 - .55, y2 + .55, -2.1, zf + .22, hs, 0, .95);
    g.box(8.95, 9.35, y1, y2, zf - .3, zf + .12, f2, 0, .9); g.box(-W, W, y2 + .55, y2 + .62, -2.2, zf + .8, f2, 0, .9);
    for (let x = -W + 1; x <= W - .9; x += (2 * W - 2) / 8) { for (const z of [-1.5, .7]) g.box(x - .2, x + .2, -.4, y1 - .5, z - .2, z + .2, hs, 0, .75); g.tube([x, .2, -1.5], [x, y1 - .6, .7], .07, C.galv, 1, .7, 0, 8); if (x < W - 2) { const e = x + (2 * W - 2) / 8; g.tube([x, .3, .7], [e, y1 - .6, .7], .06, C.galv, 1, .75, 0, 8); g.tube([e, .3, .7], [x, y1 - .6, .7], .06, C.galv, 1, .75, 0, 8); } g.box(x - .55, x + .55, -.5, .22, -2.1, 1.3, lin("#8f908a"), 0, .8); }
    g.box(-W, W, y1 - .72, y1 - .64, zf - .1, zf + 1.1, f2, 0, .8); for (let x = -W; x <= W + .1; x += 1.7) g.tube([x, y1 - .66, zf + 1.05], [x, y1 + .34, zf + 1.05], .022, C.galv, 1, .9, 0, 6); for (const y of [.34, -.15]) g.tube([-W, y1 + y, zf + 1.05], [W, y1 + y, zf + 1.05], .024, C.galv, 1, .9, 0, 6); // 点検の通路と手すり
    for (let x = -W + 3; x < W; x += 6.8) { g.tube([x, y2 + .6, zf - .2], [x, y2 + 1.0, zf + 1.3], .04, C.galv, 1, .9, 0, 6); g.box(x - .28, x + .28, y2 + .92, y2 + 1.12, zf + 1.2, zf + 1.6, f2, 0, .9); }
    const f = { p: (x, y, z) => [o.x + x * k, y0 + y * k, o.z + z * k], v: (x, y, z) => [x, y, z], det: 1 }, u = tk.u; u.uOpen ??= { value: 0 }; u.uSign ??= { value: null }; u.uLive = this.live; u.uLed = { value: this.tx };
    if (!this.gm) this.gm = null; this.frame = tk.add(g.build(f), st.gate.mat0(), 0);
    const q = new T.BufferGeometry(), F = (a, b, m) => [[a, y1], [b, y1], [b, y2], [a, y2]].map(([x, y], i) => [...f.p(x, y, zf), [0, 1, 1, 0][i], [0, 0, 1, 1][i], m]), V = [...F(-W + .1, 8.95, 0), ...F(9.35, W - .1, 1)]; q.setAttribute("position", new T.Float32BufferAttribute(V.flatMap(v => v.slice(0, 3)), 3)); q.setAttribute("aV", new T.Float32BufferAttribute(V.flatMap(v => v.slice(3)), 3)); q.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); q._c = { k: 9 };
    this.face = tk.add(q, tk.mat(`in vec3 aV;out vec3 vW,vV;void main(){vW=position;vV=aV;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `in vec3 vW,vV;uniform sampler2D uLive,uLed,uNo;
vec3 tm(vec3 c){c*=.62;return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);}
void main(){vec3 V=normalize(cameraPosition-vW);vec2 u=vV.xy;vec3 e;float bl=.012;if(vV.z<.5){vec2 G=vec2(904.,320.),g=u*G,w=fwidth(g);vec2 k=(floor(g)+.5)/G;float fa=smoothstep(.35,1.1,max(w.x,w.y));vec3 a=texture(uLive,mix(k,u,fa)).rgb;a=tm(a);vec2 f=fract(g)-.5;float d=1.-smoothstep(.30,.44,length(f));vec3 dot3=a*d*2.1;e=mix(dot3,a,fa)*1.55;vec2 m=u*vec2(26.,9.2),mf=abs(fract(m)-.5);float se=smoothstep(.485,.498,max(mf.x,mf.y));e*=1.-.10*se;e*=.965+.07*fract(sin(dot(floor(m),vec2(12.9,78.2)))*4375.5);}
 else{vec2 G=vec2(212.,144.),g=u*G,w=fwidth(g);vec3 a=texture(uLed,(floor(g)+.5)/G).rgb;float fa=smoothstep(.30,.95,max(w.x,w.y));vec2 f=fract(g)-.5;float d=1.-smoothstep(.27,.44,length(f));vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5)*w*.6;s+=texture(uLed,(floor(g+o)+.5)/G).rgb*.25;}e=mix(a*d*2.6+vec3(.012,.011,.010)*d,s*1.0,fa)*1.35;e+=pow(s,vec3(1.5))*.10;}
 e*=mix(.62,1.,smoothstep(.05,.7,V.z));float fr=.03+.5*pow(1.-max(V.z,0.),5.);vec3 o=vec3(.010,.011,.013)*(uSunC*max(uSun.z,0.)+uSky)+uHor*fr*.35+e;gl_FragColor=vec4(haze(o,vW),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, { side: T.DoubleSide }), 0); return this; }
  off() { for (const k of ["frame", "face"]) if (this[k]) { this.st.tk.group.remove(this[k]); this[k] = null; } }
  /** 今のレースを、掲示板用のカメラで小さく描く。画面に映る前のコマを使う */
  shoot(eye, at, w) { const { st, cam } = this, r = st.r, d = eye.distanceTo(at); cam.fov = 2 * Math.atan(w / 3 / 2 / d) * 180 / Math.PI; cam.position.copy(eye); cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const t = this.A; this.A = this.B; this.B = t; const c = r.getRenderTarget(); st.tk.cull(cam); r.setRenderTarget(t); r.clear(); r.render(st.sc, cam); r.setRenderTarget(c); st.tk.cull(st.cam); this.live.value = t.texture; }
}
