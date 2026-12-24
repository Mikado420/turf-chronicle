// レースの canvas の絵。上はコースの1周、下は先頭から50mの拡大
import { positions, stoppedAt, type Replay } from "../game/replay";

export const CANVAS = { w: 844, h: 390 };
// 枠の色（地、文字）
const FRAME = [["#fff", "#222"], ["#222", "#fff"], ["#d0021b", "#fff"], ["#1f5fd0", "#fff"], ["#ffd400", "#222"], ["#178a3a", "#fff"], ["#f57c00", "#fff"], ["#f58fb4", "#222"]] as const;
export interface Dot { n: number; frame: number; mine: boolean }
const OUT = 2.5, ZOOM = 50; // 内柵からの距離は見やすいように広げる

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, h: Dot, out: boolean, font = "sans-serif") {
  const [bg, fg] = FRAME[h.frame - 1]!;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = out ? "#999" : bg; g.fill();
  g.lineWidth = 1; g.strokeStyle = font === "sans-serif" ? "#333" : "#fff"; g.stroke();
  g.fillStyle = out ? "#fff" : fg; g.font = `700 ${out ? r + 6 : font === "sans-serif" ? r + 2 : r}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(out ? "×" : String(h.n), x, y + 0.5);
  if (h.mine) { g.beginPath(); g.arc(x, y, r + 2.5, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = "#ffbf00"; g.stroke(); }
}

/** 中継の隊列。先頭が進む向きに置き、近い馬は上下にずらす */
export const PACK = { w: 330, h: 62 };
export function drawPack(g: CanvasRenderingContext2D, r: Replay, t: number, now: { s: number[]; d: number[] }, horses: Dot[]) {
  g.clearRect(0, 0, PACK.w, PACK.h);
  const list = r.alive.filter(i => stoppedAt(r, i, t) === null).map(i => ({ i, s: now.s[i]!, d: now.d[i]! })).sort((a, b) => b.s - a.s);
  if (!list.length) return;
  const lead = list[0]!.s, span = Math.max(26, Math.min(58, lead - list[list.length - 1]!.s)), here = place(r, lead, 0), next = place(r, lead + 1, 0), dir = next[0] >= here[0] ? 1 : -1;
  const X = (s: number) => (dir > 0 ? PACK.w - 26 - ((lead - s) / span) * (PACK.w - 44) : 26 + ((lead - s) / span) * (PACK.w - 44));
  g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.lineJoin = "round";
  for (const k of [0, 5]) { const x = (dir > 0 ? PACK.w - 7 : 7) - dir * k; g.beginPath(); g.moveTo(x - dir * 5, 23); g.lineTo(x, 31); g.lineTo(x - dir * 5, 39); g.stroke(); }
  for (const h of [...list].reverse()) if (lead - h.s <= span + 1) dot(g, X(h.s), 11 + Math.min(11, Math.max(0, h.d - 1)) * 3.7, horses[h.i]!.mine ? 9.5 : 8, horses[h.i]!, false, "Michroma, sans-serif");
}

/** 残り距離と内からの距離を、コースの形の上の点（m）にする。直線は下 */
export function place(r: Replay, s: number, d: number): [number, number] {
  const S = r.straight, arc = Math.PI * r.R, lap = 2 * S + 2 * arc, rr = r.R + Math.max(0, d) * OUT;
  const x = ((((r.D - s - r.run) % lap) + lap) % lap);
  let p: [number, number];
  if (x < arc) p = [S / 2 + rr * Math.sin(x / r.R), rr * Math.cos(x / r.R)];
  else if (x < arc + S) p = [S / 2 - (x - arc), -rr];
  else if (x < 2 * arc + S) { const a = (x - arc - S) / r.R; p = [-S / 2 - rr * Math.sin(a), -rr * Math.cos(a)]; }
  else p = [-S / 2 + (x - 2 * arc - S), rr];
  return r.left ? [-p[0], p[1]] : p;
}

export function draw(g: CanvasRenderingContext2D, r: Replay, t: number, horses: Dot[]) {
  g.fillStyle = "#2f7d43"; g.fillRect(0, 0, CANVAS.w, CANVAS.h);
  const WIDE = 24; // 走路の幅（m）
  const half = r.straight / 2 + r.R + WIDE * OUT, k = Math.min(580 / (2 * half), 200 / (2 * (r.R + WIDE * OUT)));
  const cx = 320, cy = 145, to = (p: [number, number]): [number, number] => [cx + p[0] * k, cy + p[1] * k];
  // 走路
  const lap = 2 * r.straight + 2 * Math.PI * r.R;
  const loop = (d: number) => { g.beginPath(); for (let i = 0; i <= 200; i++) { const [x, y] = to(place(r, (lap * i) / 200, d)); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); };
  loop(WIDE / 2); g.lineWidth = WIDE * OUT * k + 12; g.strokeStyle = "#57a05f"; g.stroke();
  loop(0); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke();
  const goal = [to(place(r, r.D, 0)), to(place(r, r.D, WIDE))] as const;
  g.beginPath(); g.moveTo(...goal[0]); g.lineTo(...goal[1]); g.lineWidth = 3; g.strokeStyle = "#d0021b"; g.stroke();
  g.fillStyle = "#fff"; g.font = "700 11px sans-serif"; g.textAlign = "center"; g.textBaseline = "top"; g.fillText("ゴール", goal[1][0], goal[1][1] + 4);

  const now = positions(r, t), lead = Math.max(0, ...r.alive.filter(i => stoppedAt(r, i, t) === null).map(i => now.s[i]!));
  const list = r.alive.map(i => {
    const at = stoppedAt(r, i, t), p = at === null ? now : positions(r, at);
    return { i, out: at !== null, s: p.s[i]!, d: p.d[i]! };
  }).sort((a, b) => Number(!a.out) - Number(!b.out) || a.s - b.s);
  for (const h of list) { const [x, y] = to(place(r, h.s, h.d)); dot(g, x, y, 7.5, horses[h.i]!, h.out); }

  // 隊列の拡大。内柵が上
  g.fillStyle = "#1f5c31"; g.fillRect(0, 292, CANVAS.w, 98);
  g.fillStyle = "#fff"; g.fillRect(0, 298, CANVAS.w, 2);
  g.font = "500 10px sans-serif"; g.textBaseline = "bottom"; g.textAlign = "center";
  const X = (back: number) => (r.left ? 814 - back * (784 / ZOOM) : 30 + back * (784 / ZOOM));
  for (let m = 0; m <= ZOOM; m += 10) { g.fillStyle = "#ffffff55"; g.fillRect(X(m), 300, 1, 76); g.fillStyle = "#cfe3d2"; g.fillText(m ? `${m}m` : "先頭", X(m), 389); }
  for (const h of list) {
    const back = lead - h.s;
    if (back <= ZOOM) dot(g, X(Math.max(0, back)), 310 + Math.min(16, Math.max(0, h.d)) * 4, 9, horses[h.i]!, h.out);
  }
}
