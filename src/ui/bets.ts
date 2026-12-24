// 印の切り替えと、印どおりの買い目
import { CONFIG } from "../config";
import type { Bet } from "../core/types";
import type { Mark } from "../game/types";

export const MARKS: Mark[] = ["◎", "○", "▲", "△", ""];
const LIMIT: Record<string, number> = { "◎": 1, "○": 1, "▲": 1, "△": 3 };
export const BET_LABEL = { win: "単勝", place: "複勝", quinella: "馬連" } as const;

/** 次の印。ほかの馬で埋まっている印は飛ばす。marks の鍵は 0 からの番号 */
export function nextMark(marks: Record<number, Mark>, n: number): Mark {
  for (let k = marks[n] ? MARKS.indexOf(marks[n]!) + 1 : 0; k < MARKS.length - 1; k++) {
    const m = MARKS[k]!;
    if (Object.entries(marks).filter(([i, v]) => +i !== n && v === m).length < LIMIT[m]!) return m;
  }
  return "";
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
export const sum = (bets: Bet[]): number => bets.reduce((a, b) => a + b.amount, 0);
