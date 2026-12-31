// 天気と馬場（2026-12-28 午後）。going：0 晴れ・良／1 くもり・稍重／2 雨・重／3 雨・不良。確認ページの圧縮後のコードから書き戻した
import * as T from "three"; import { TIMES } from "../track.js"; import { timeOf } from "../venues.js";
const C = TIMES.cloudy, N = TIMES.night;
TIMES.rain ??= { ...C, name: "雨", c: [.46, .48, .52], sky: [.74, .79, .87], gnd: [.17, .19, .15], hor: [.50, .54, .58], zen: [.33, .37, .42], cloud: 1, fog: .0011, exp: .95, sh: .10, pn: [.45, .5, .9, 1], look: { ...C.look, sat: .84, lo: [.95, 1, 1.06], bloom: .13 } };
TIMES.ncloud ??= { ...N, name: "夜 くもり", cloud: .8, fog: .0005, pn: [.62, .06, .7, .75] };
TIMES.nrain ??= { ...N, name: "夜 雨", c: [1.9, 1.98, 2.1], cloud: 1, hor: [.055, .065, .10], fog: .001, pn: [.5, .08, .9, 1], look: { ...N.look, bloom: .34, th: 1.05 } };
/** そのレースの空と、雨の強さ（0〜1） */
export function skyOf(race, month, going) { const t = timeOf(race, month, 0), n = t === "night"; return going < 1 ? [t, 0] : going < 2 ? [n ? "ncloud" : "cloudy", 0] : [n ? "nrain" : "rain", going > 2 ? 1 : .55]; }
let RAIN = null, K = 0;
/** 場面ごとに雨を出す・隠す（屋根の下など、競馬場でない所では隠す） */
export const rainOn = (st, on) => { if (RAIN) RAIN.visible = on && K > 0; };
/** 雨。カメラの前の箱の中を3,000本の線が落ち続ける */
export function rain(st, k) {
  K = k;
  if (!RAIN) {
    if (!k) return; const G = new T.InstancedBufferGeometry(), n = 3000, R = new Float32Array(n * 4); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n * 4; i++) R[i] = rnd();
    G.setAttribute("position", new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]); G.setAttribute("iR", new T.InstancedBufferAttribute(R, 4));
    const u = st.tk.u, v3 = () => ({ value: new T.Vector3() }), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: u.uT, uSky: u.uSky, uSunC: u.uSunC, uNight: u.uNight, uPx: { value: new T.Vector2(1 / 844, 1 / 390) }, uK: { value: 1 }, uF: v3(), uR: v3(), uZ: v3() },
      vertexShader: `in vec4 iR;uniform float uT,uK;uniform vec2 uPx;uniform vec3 uF,uR,uZ;out float vA;out vec2 q;void main(){float z=uZ.z*mix(.22,1.15,sqrt(iR.z)),X=uZ.x*z*2.3,Y=uZ.y*z*2.8,v=8.4+iR.w*1.4;vec3 U=normalize(cross(uR,uF));float y=(fract(iR.y-uT*v/Y)-.5)*Y,x=(fract(iR.x+iR.w*7.3-uT*.5/X)-.5)*X;vec3 p=cameraPosition+uF*z+uR*x+U*y,d=normalize(vec3(.10,1.,.03));float L=.13+.10*iR.w;mat4 M=projectionMatrix*viewMatrix;vec4 a=M*vec4(p,1.),b=M*vec4(p+d*L,1.);vec2 e=(b.xy/b.w-a.xy/a.w)/uPx,n=normalize(vec2(-e.y,e.x)+1e-5);vec4 o=position.y>.5?b:a;float t=z/uZ.z;o.xy+=n*position.x*mix(1.15,.5,t)*uPx*o.w;q=position.xy;vA=step(fract(iR.w*7.),.25+.75*uK)*mix(.30,.62,smoothstep(.2,.7,t));gl_Position=a.w<.2||b.w<.2?vec4(2.,2.,2.,1.):o;}`,
      fragmentShader: `uniform vec3 uSky,uSunC;uniform float uNight;in float vA;in vec2 q;void main(){float f=vA*(1.-q.x*q.x)*smoothstep(0.,.3,q.y)*smoothstep(1.,.5,q.y);if(f<.004)discard;gl_FragColor=vec4(mix(uSky*.95,uSunC*.42,uNight),f);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
    RAIN = new T.Mesh(G, m); RAIN.frustumCulled = false; RAIN.renderOrder = 20;
    RAIN.onBeforeRender = (r, sc, cam) => { const e = cam.matrixWorld.elements, q = m.uniforms, x = 1 / cam.projectionMatrix.elements[0], y = 1 / cam.projectionMatrix.elements[5]; q.uR.value.set(e[0], e[1], e[2]); q.uF.value.set(-e[8], -e[9], -e[10]); q.uZ.value.set(x, y, Math.min(260, Math.max(8, 4.6 / x))); m.uniformsNeedUpdate = true; };
    st.sc.add(RAIN);
  }
  RAIN.visible = k > 0; RAIN.material.uniforms.uK.value = k;
}
/** 空と雨をまとめて切り替える。返すのは空の名前 */
export function weather(st, race, month, going) { const [t, k] = skyOf(race, month, going); st.time = t; st.setTime(); rain(st, k); return TIMES[t].name; }
