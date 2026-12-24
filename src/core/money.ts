import { CONFIG as C } from "../config"; import type { Bet } from "./types"; import type { Odds, SimResult } from "./sim";
export const weekStart = (m: number) => Math.max(C.medal.floor, m + C.medal.weekly);
/** その週に賭けられる合計。10枚の1点は賭けられるが、手持ちは超えない */
export const betLimit = (m: number) => Math.max(0, Math.min(Math.floor(m / 10) * 10, Math.max(C.medal.minBet, Math.floor((m * C.medal.betRate) / 10) * 10)));
/** 賞金の内訳。keep=前回の賞金以降にたまった預託料（超えた分は請求しない） */
export function prize(prize1: number, place: number, keep: number) { const gross = Math.round(prize1 * (C.prizeShare[place - 1] ?? 0)), cut = Math.round(gross * C.medal.cut), fee = Math.min(gross - cut, keep); return { gross, cut, fee, net: gross - cut - fee }; }
/** 着順。同着は同じ順位。中止は null */
export function placesOf(res: SimResult): (number | null)[] { const p: (number | null)[] = Array(res.order.length).fill(null); let last = 0; res.order.forEach((h, k) => { if (res.status[h] !== "ok") return; const prev = res.order[k - 1]; last = prev !== undefined && res.ties.some(t => t[0] === prev && t[1] === h) ? last : k + 1; p[h] = last; }); return p; }
export interface Settled { bet: Bet; refund: boolean; pay: number; odds: number }
/** 払い戻し。out=取消・除外の馬。馬の番号と place は、取消馬を抜く前の番号で渡す */
export function settle(bets: Bet[], place: (number | null)[], od: Odds, out: number[] = []): Settled[] {
  const first = place.filter(p => p === 1).length, at = (n: number) => place.filter(p => p === n).length, places = od.places;
  return bets.map(bet => { const h = bet.horses, P = h.map(i => place[i] ?? 99); if (h.some(i => out.includes(i))) return { bet, refund: true, pay: bet.amount, odds: 1 }; let o = 0, div = 1;
    if (bet.type === "win" && P[0] === 1) { o = od.win[h[0]!]!; div = first; } else if (bet.type === "place" && P[0]! <= places) { o = od.place[h[0]!]!; const n = at(P[0]!), room = places - P[0]! + 1; div = n > room ? n / room : 1; }
    else if (bet.type === "quinella") { const [a, b] = [...P].sort((x, y) => x - y) as [number, number]; const hit = first >= 2 ? a === 1 && b === 1 : a === 1 && b === 2; if (hit) { o = od.quinella[[...h].sort((x, y) => x - y).join("-")]!; div = first >= 2 ? (first * (first - 1)) / 2 : at(2); } }
    if (!o) return { bet, refund: false, pay: 0, odds: 0 }; const x = Math.max(1.1, Math.floor((o / div) * 10 + 1e-6) / 10); return { bet, refund: false, pay: Math.round(bet.amount * x), odds: x }; }); }
