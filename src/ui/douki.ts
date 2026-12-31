// 観戦をほかの人とそろえる計算と、ほかの人が先に進んでも最後まで見せるための控え（画面は App.tsx と Tv.tsx）
import type { World } from "../game/types";

/** 中継で実際に流す所（ダイジェストは間が飛ぶ） */
export function michi(start: number, parts: [number, number][], end: number): [number, number][] {
  const out: [number, number][] = [];
  let a = start;
  parts.forEach(([, b], k) => { const n = parts[k + 1]; if (n && n[0] > b + 0.2) { out.push([a, b]); a = n[0]; } });
  return [...out, [a, end]];
}
/** 流し始めて e 秒たったときの場面 */
export function iti(road: [number, number][], e: number): number {
  let left = Math.max(0, e);
  for (const [a, b] of road) { if (left <= b - a) return a + left; left -= b - a; }
  return road.at(-1)![1];
}
/** その場面まで、流し始めて何秒か */
export function keika(road: [number, number][], t: number): number {
  let sum = 0;
  for (const [a, b] of road) { if (t <= b) return sum + Math.max(0, t - a); sum += b - a; }
  return sum;
}

/** 発走前の印（n=見ている人（読み込み中も）、on=飛ばすを押した人、at=最初の人が見始めた時刻。端末の時計、ミリ秒） */
export interface Mae { n: number; on: number; at?: number }
/** これより遅れて開いた人は、初めから見せる（ほかの人が、前のレースを飛ばして先に見始めたときなど） */
const OKURE = 20;
/** 遅れて開いた人が、流し始めて何秒の所から見るか。ほかの人が発走まで飛ばしていても、本馬場入場は飛ばさない */
export function saisho(mae: Mae | undefined, now: number): number {
  const late = mae?.at === undefined ? 0 : (now - mae.at) / 1000;
  return late < 1 || late > OKURE ? 0 : late;
}
/** 見ている途中で遅れたとき（behind 秒）、みんなの所へ進むか。発走前に大きく遅れたら、続きから見せる */
export const susumu = (behind: number, mae: boolean): "mama" | "awase" | "tsuzuki" => (behind <= 2 ? "mama" : mae && behind > OKURE ? "tsuzuki" : "awase");

/** 見ている途中の人の控え。end=自分は見終わった、kekka=その週の結果 */
export interface Mite { key: string; race: World; kekka?: World; end: boolean }
/** 新しい物が届くたびに呼ぶ。null なら、いまの段階の画面を出す。done=見終えたことがサーバーに届いている */
export function tsugi(m: Mite | null, now: World | null, done: boolean): Mite | null {
  const key = now ? `${now.year}-${now.week}` : "";
  if (!m) return now?.phase === "race" && !done ? { key, race: now, end: false } : null;
  if (now && key === m.key && now.phase === "result" && m.kekka !== now) m = { ...m, kekka: now };
  if (!m.end || !now) return m;
  if (key === m.key && now.phase === "race") return done ? null : m; // 見終えたことが届くのを待つ
  if (key === m.key && now.phase === "result") return null;
  return m.kekka ? m : null; // もう次の週。結果だけは見せる
}
/** 自分がまだ見ている間に、ほかの人が先へ進んだか */
export const sakiHe = (m: Mite, now: World | null): boolean => !!now && !m.end && !(now.phase === "race" && `${now.year}-${now.week}` === m.key);
