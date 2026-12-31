// 印の選び方と、印どおりの買い目、表で選んだ欄の組み合わせ
import { CONFIG } from "../config";
import { BET_TYPES, comboKey } from "../core/money";
import type { Bet, BetType } from "../core/types";
import type { Mark } from "../game/types";

export const MARKS: Mark[] = ["◎", "○", "▲", "△", ""];
const LIMIT: Record<string, number> = { "◎": 1, "○": 1, "▲": 1, "△": 3 };
export const BET_LABEL: Record<BetType, string> = { win: "単勝", place: "複勝", quinella: "馬連", wide: "ワイド", exacta: "馬単", trio: "3連複", trifecta: "3連単" };
export const BET_COLOR: Record<BetType, string> = { win: "#555eb0", place: "#b0655e", quinella: "#885a98", wide: "#2f8a8c", exacta: "#a8842c", trio: "#3f76a8", trifecta: "#c0702e" }; // 馬単・3連は仮の色
/** 買い目の番号の書き方。着順の順に当てる賭け方は矢印 */
export const comboText = (type: BetType, horses: number[]) => horses.map(i => i + 1).join(BET_TYPES[type].ordered ? " → " : " - ");

/** 1着・2着・3着の欄で選んだ馬（0から）でできる組。同じ馬が重なる組と、同じ馬券は除く */
export function combos(type: BetType, legs: number[][]): number[][] {
  const { size, ordered } = BET_TYPES[type];
  let out: number[][] = [[]];
  for (let k = 0; k < size; k++) out = out.flatMap(c => (legs[k] ?? []).filter(i => !c.includes(i)).map(i => [...c, i]));
  const seen = new Map(out.map(c => [comboKey(type, c), ordered ? c : [...c].sort((a, b) => a - b)]));
  return [...seen.values()];
}

/** 印のメニューに並べる物。from=今その印が付いているほかの馬（選ぶと、こちらへ移る）、full=もう付けられない（△は3頭まで）。marks の鍵は 0 からの番号 */
export function markMenu(marks: Record<number, Mark>, n: number): { mark: Mark; from?: number; full?: boolean }[] {
  return MARKS.map(mark => {
    const has = mark ? Object.entries(marks).filter(([i, v]) => +i !== n && v === mark).map(([i]) => +i) : [];
    if (!mark || has.length < LIMIT[mark]!) return { mark };
    return LIMIT[mark] === 1 ? { mark, from: has[0]! } : { mark, full: true };
  });
}

/** 単勝◎、馬連◎−○・◎−▲・◎−△。total は合計の枚数で、点数で割る。◎がなければ空 */
export function markBets(marks: Record<number, Mark>, total: number, out: number[] = []): Bet[] {
  const of = (m: Mark) => Object.keys(marks).map(Number).filter(i => marks[i] === m && !out.includes(i)).sort((a, b) => a - b);
  const top = of("◎")[0];
  if (top === undefined) return [];
  const others = [...of("○"), ...of("▲"), ...of("△")];
  const amount = Math.max(CONFIG.medal.minBet, Math.floor(total / (others.length + 1) / 10) * 10);
  return [{ type: "win", horses: [top], amount }, ...others.map((i): Bet => ({ type: "quinella", horses: [top, i].sort((a, b) => a - b), amount }))];
}
/** 金額を±100・±1,000動かす。100の倍数にそろえ、いちばん下は minBet（10枚。そこから+100で100枚に戻る） */
export const ugokasu = (amount: number, d: number): number => Math.max(CONFIG.medal.minBet, (d > 0 ? Math.floor : Math.ceil)((amount + d) / 100) * 100);
export const sum = (bets: Bet[]): number => bets.reduce((a, b) => a + b.amount, 0);
