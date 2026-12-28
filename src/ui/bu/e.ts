// 輪の中の絵と、勝負服（見本の bu.js のまま。式を変えない）
import { UMA } from "./atama";
import type { G2 } from "./kit";

const st = (g: G2, w = 1.7) => { g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.strokeStyle = g.fillStyle = "#f2f4f6"; };
const check = (g: G2) => { g.lineWidth = 2.8; g.lineJoin = g.lineCap = "round"; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(-6, .4); g.lineTo(-1.6, 5); g.lineTo(7, -5.4); g.stroke(); };
const uma = (g: G2) => { st(g); const p = new Path2D(UMA), q = g.createLinearGradient(0, -11, 0, 11); q.addColorStop(0, "#fff"); q.addColorStop(1, "#a9b1b9"); g.fillStyle = q; g.scale(.86, .86); g.fill(p); };

/** uma 愛馬／saku 牧場／news ニュース／hai 記録／maru 予想／ok 済み／batsu 閉じる／juji ケガ／ko 仔／coin 枚数／wa 配合／tsuchi セリ／koya 施設／boushi 騎手／hata 次走／tokei 時間／gu 馬具／hoshi 異名 */
export const E = {
  uma,
  saku: (g: G2) => { st(g, 1.9); g.beginPath(); for (const x of [-6.5, 0, 6.5]) { g.moveTo(x, -5); g.lineTo(x, 7); } g.stroke(); g.lineWidth = 2.3; g.beginPath(); g.moveTo(-10, -2.2); g.lineTo(10, -2.2); g.moveTo(-10, 3); g.lineTo(10, 3); g.stroke(); },
  news: (g: G2) => { st(g, 1.5); g.strokeRect(-7.5, -8, 12, 16); g.beginPath(); g.moveTo(4.5, -3.5); g.lineTo(8, -3.5); g.lineTo(8, 5.6); g.quadraticCurveTo(8, 8, 6.2, 8); g.lineTo(2, 8); g.stroke(); g.fillRect(-5, -5.6, 7, 4.4); g.lineWidth = 1.2; g.beginPath(); for (const y of [1.2, 3.4, 5.6]) { g.moveTo(-5, y); g.lineTo(2, y); } g.stroke(); },
  hai: (g: G2) => { st(g, 1.6); g.beginPath(); g.moveTo(-5.2, -8.6); g.lineTo(5.2, -8.6); g.quadraticCurveTo(5.6, 1, 0, 2.2); g.quadraticCurveTo(-5.6, 1, -5.2, -8.6); g.fill(); g.beginPath(); g.arc(-5.6, -4.8, 3, 1.2, 4.9); g.moveTo(8, -7.2); g.arc(5.6, -4.8, 3, -1.8, 1.9); g.stroke(); g.fillRect(-.9, 2, 1.8, 3.6); g.beginPath(); g.moveTo(-3.2, 5.2); g.lineTo(3.2, 5.2); g.lineTo(4.6, 8.8); g.lineTo(-4.6, 8.8); g.fill(); },
  maru: (g: G2) => { g.lineWidth = 2; g.strokeStyle = "#ffe9a8"; g.beginPath(); g.arc(0, 0, 8.6, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.stroke(); },
  ok: check,
  batsu: (g: G2) => { st(g, 2.6); g.beginPath(); g.moveTo(-5.5, -5.5); g.lineTo(5.5, 5.5); g.moveTo(5.5, -5.5); g.lineTo(-5.5, 5.5); g.stroke(); },
  juji: (g: G2) => { st(g, 1); g.fillRect(-2.6, -8.4, 5.2, 16.8); g.fillRect(-8.4, -2.6, 16.8, 5.2); },
  hiku: (g: G2) => { st(g, 1); g.fillRect(-7, -1.5, 14, 3); },
  tasu: (g: G2) => { st(g, 1); g.fillRect(-7, -1.5, 14, 3); g.fillRect(-1.5, -7, 3, 14); },
  ko: (g: G2) => { g.translate(1, 1.5); g.scale(.72, .72); uma(g); },
  coin: (g: G2) => { st(g, 1.6); for (const y of [5, 1, -3]) { g.beginPath(); g.ellipse(0, y, 7.6, 3.3, 0, 0, 7); g.fillStyle = "#17191d"; g.fill(); g.stroke(); } },
  wa: (g: G2) => { st(g, 2.1); g.beginPath(); g.arc(-3.6, 0, 5.4, 0, 7); g.stroke(); g.beginPath(); g.arc(3.6, 0, 5.4, 0, 7); g.stroke(); },
  tsuchi: (g: G2) => { st(g, 1.6); g.save(); g.rotate(-.7); g.fillRect(-4, -8.5, 8, 11); g.fillStyle = "#17191d"; g.fillRect(-4, -6, 8, 1.2); g.fillRect(-4, -1.2, 8, 1.2); g.fillStyle = "#f2f4f6"; g.fillRect(3.4, -4.2, 8, 2.4); g.restore(); g.fillRect(-8.5, 7, 11, 2.2); },
  koya: (g: G2) => { st(g, 1.7); g.beginPath(); g.moveTo(-9, -1.4); g.lineTo(-5.5, -7); g.lineTo(5.5, -7); g.lineTo(9, -1.4); g.closePath(); g.fill(); g.strokeRect(-7, -1, 14, 9); g.fillRect(-2.6, 2, 5.2, 6); },
  boushi: (g: G2) => { st(g, 1.4); g.beginPath(); g.arc(-.6, 1.6, 7.2, Math.PI, 0); g.lineTo(-7.8, 1.6); g.fill(); g.fillRect(-7.8, 2.2, 17, 2); g.beginPath(); g.moveTo(-5.4, 4.8); g.quadraticCurveTo(-3, 9, 1.5, 8.4); g.stroke(); },
  hata: (g: G2) => { st(g, 1.8); g.beginPath(); g.moveTo(-6, -9); g.lineTo(-6, 9); g.stroke(); g.beginPath(); g.moveTo(-5.2, -8.4); g.lineTo(8, -5); g.lineTo(-5.2, .6); g.fill(); },
  tokei: (g: G2) => { st(g, 1.7); g.beginPath(); g.arc(0, 1.2, 7.2, 0, 7); g.stroke(); g.fillRect(-1.6, -9.6, 3.2, 2.6); g.beginPath(); g.moveTo(0, 1.2); g.lineTo(3.4, -2.8); g.stroke(); },
  gu: (g: G2) => { st(g, 1.8); g.beginPath(); g.moveTo(-6, -7.5); g.quadraticCurveTo(-8.6, 6, 0, 8); g.quadraticCurveTo(8.6, 6, 6, -7.5); g.stroke(); for (const [x, y] of [[-6.6, -2], [-5, 3.6], [0, 6.2], [5, 3.6], [6.6, -2]] as const) { g.beginPath(); g.arc(x, y, .6, 0, 7); g.stroke(); } },
  hoshi: (g: G2) => { st(g, 1); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.6 : 8.6, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r + .6); } g.closePath(); g.fill(); },
};
export type EName = keyof typeof E;

const FUKU = "M-4-10L-9-8L-12 4L-8 5.5L-6.5 0V10H6.5V0L8 5.5L12 4L9-8L4-10Q0-7-4-10Z";
/** 勝負服（たすき1つ。大きく出すとき） */
export function shirt(g: G2, x: number, y: number, k: number, [a, b]: readonly [string, string]) {
  const S = new Path2D(FUKU);
  g.save(); g.translate(x, y); g.scale(k, k); g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 12; g.fillStyle = a; g.fill(S); g.restore(); g.clip(S);
  g.save(); g.fillStyle = b; g.rotate(.7); g.fillRect(-2.6, -16, 5.2, 32); g.restore();
  const q = g.createLinearGradient(-12, -8, 12, 8);
  for (const [i, c] of [[0, "rgba(255,255,255,.35)"], [.35, "rgba(255,255,255,.05)"], [.5, "rgba(0,0,0,.18)"], [.65, "rgba(255,255,255,.10)"], [1, "rgba(0,0,0,.35)"]] as const) q.addColorStop(i, c);
  g.fillStyle = q; g.fillRect(-13, -11, 26, 22); g.restore();
}
/** 勝負服（柄 p：0 無地、1 横縞、2 たすき、3 縦縞、4 水玉、5 上半分） */
export function fuku(g: G2, x: number, y: number, k: number, [a, b]: readonly [string, string], p: number) {
  const S = new Path2D(FUKU);
  g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = a; g.fill(S); g.save(); g.clip(S); g.fillStyle = b;
  if (p === 1) for (let i = -9; i < 10; i += 5) g.fillRect(-12, i, 24, 2.4);
  if (p === 2) { g.save(); g.rotate(.7); g.fillRect(-2.6, -16, 5.2, 32); g.restore(); }
  if (p === 3) for (let i = -9; i < 10; i += 5) g.fillRect(i, -12, 2.4, 24);
  if (p === 4) for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i % 4) * 5 - 8, (i / 4 | 0) * 6 - 5, 1.6, 0, 7); g.fill(); }
  if (p === 5) g.fillRect(-12, -10, 24, 7);
  const q = g.createLinearGradient(-12, -8, 12, 8);
  for (const [i, c] of [[0, "rgba(255,255,255,.3)"], [.5, "rgba(0,0,0,.12)"], [.65, "rgba(255,255,255,.08)"], [1, "rgba(0,0,0,.3)"]] as const) q.addColorStop(i, c);
  g.fillStyle = q; g.fillRect(-13, -11, 26, 22); g.restore(); g.lineWidth = .5; g.strokeStyle = "rgba(0,0,0,.5)"; g.stroke(S); g.restore();
}
