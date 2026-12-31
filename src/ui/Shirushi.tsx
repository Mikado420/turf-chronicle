// レース中の「自分の印」。左上の札（道中は何番手かの一覧、直線は1行）と、映っている馬の頭の上の印
import { useMemo } from "react";
import type { Mark } from "../game/types";
import { standings, stoppedAt, timeAt, type Replay } from "../game/replay";
import type { RaceView } from "../game/view";
import type { Show } from "../race3d/tv";
import { MARKS } from "./bets";
import { WAKU } from "./bu/kit";
import { frame } from "./format";

export interface Jirushi { i: number; /** 中継の中の番号（取消をのぞいた順） */ k: number; no: number; waku: number; name: string; mark: Mark }
export const jirushiOf = (view: RaceView, r: Replay): Jirushi[] => view.entries.flatMap((e, i) => (e.mark && r.alive.includes(i) ? [{ i, k: r.alive.indexOf(i), no: e.n, waku: frame(e.n, view.entries.length), name: e.horse.name, mark: e.mark }] : []))
  .sort((a, b) => MARKS.indexOf(a.mark) - MARKS.indexOf(b.mark) || a.no - b.no);

const IRO: Record<string, string> = { "◎": "#ff5a4a", "○": "#5fb2ff", "▲": "#ffd34d", "△": "#dfe5ea" };
/** 印の形。字の書体で大きさが変わらないよう、線で描く */
export function Katachi({ m, s, c = IRO[m] }: { m: Mark; s: number; c?: string }) {
  return <svg width={s} height={s} viewBox="0 0 20 20" fill="none" stroke={c} strokeWidth="2.6">{m === "▲" || m === "△" ? <path d="M10 3L18 17H2Z" fill={m === "▲" ? c : "none"} strokeLinejoin="round" /> : <circle cx="10" cy="10" r="7.6" />}{m === "◎" && <circle cx="10" cy="10" r="3.4" fill={c} stroke="none" />}</svg>;
}
const Ban = ({ j }: { j: Jirushi }) => <b className="ban" style={{ background: WAKU[j.waku], color: [1, 5, 8].includes(j.waku) ? "#111" : "#fff" }}>{j.no}</b>;

/** 左上の札。4コーナーを過ぎたら、1行にたたむ */
export function InFuda({ list, r, t }: { list: Jirushi[]; r: Replay; t: number }) {
  const line = useMemo(() => timeAt(r, r.corner4), [r]);
  if (!list.length || t < -12) return null; // 枠入りのころから出す
  const O = standings(r, t), ban = (j: Jirushi) => O.indexOf(j.i) + 1, yet = t < 2; // 発走してすぐは横一線なので、順位は出さない
  if (t >= line) return <div className="in ichi">{[...list].sort((a, b) => (ban(a) || 99) - (ban(b) || 99)).map(j => <span key={j.i}><em>{ban(j) || "止"}</em><Katachi m={j.mark} s={18} /><Ban j={j} /></span>)}</div>;
  return <div className="in">{list.map(j => <p key={j.i}><Katachi m={j.mark} s={17} /><Ban j={j} /><span>{j.name}</span><em>{yet ? "" : ban(j) || ""}<small>{yet ? "" : ban(j) ? "番手" : "中止"}</small></em></p>)}</div>;
}

/** 頭の上の印を、いまの絵に合わせて動かす。毎コマ呼ぶので、React を通さず直接書く */
export function ukaberu(box: HTMLElement | null, s: Show, list: Jirushi[], r: Replay) {
  if (!box) return;
  const line = s.t >= timeAt(r, r.corner4), put: [number, number][] = [], names: [number, number, number][] = [];
  list.forEach((j, n) => {
    const e = box.children[n] as HTMLElement | undefined, p = s.t < -1 || stoppedAt(r, j.i, s.t) !== null ? null : s.atama(j.k);
    if (!e) return;
    if (!p) { e.style.opacity = "0"; return; }
    // 遠い絵では小さく。近くの印と重なるときは、上へずらす
    const z = Math.min(1, Math.max(0.65, p.h / 90)), w = 32 * z; let y = p.y;
    for (let k = 0; k < 6; k++) { const hit = put.find(([a, b]) => Math.abs(a - p.x) < w * 0.9 && Math.abs(b - y) < w * 0.9); if (!hit) break; y = hit[1] - w * 0.95; }
    put.push([p.x, y]);
    const half = j.name.length * 6.6 + 7, ny = y - w - 10, na = e.firstElementChild as HTMLElement, free = line && p.h > 60 && !names.some(([a, b, c]) => Math.abs(a - p.x) < half + c && Math.abs(b - ny) < 20) && !put.some(([a, b], q) => q < put.length - 1 && Math.abs(a - p.x) < half + 10 && b > ny - 8 && b - 32 < ny + 10);
    if (free) names.push([p.x, ny, half]);
    na.style.visibility = free ? "visible" : "hidden";
    e.style.opacity = "1"; e.style.transform = `translate(${p.x.toFixed(1)}px,${y.toFixed(1)}px)`;
    (e.lastElementChild as HTMLElement).style.transform = `scale(${z.toFixed(2)})`;
  });
}
export const Atama = ({ list }: { list: Jirushi[] }) => <>{list.map(j => <div key={j.i} className="ata"><small>{j.name}</small><i><Katachi m={j.mark} s={32} /></i></div>)}</>;
