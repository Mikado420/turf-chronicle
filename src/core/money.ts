import { CONFIG as C } from "../config"; import type { Bet, BetType } from "./types"; import type { SimResult } from "./sim";
export const weekStart = (m: number) => Math.max(C.medal.floor, m + C.medal.weekly);
/** その週に賭けられる合計。10枚の1点は賭けられるが、手持ちは超えない */
export const betLimit = (m: number) => Math.max(0, Math.min(Math.floor(m / 10) * 10, Math.max(C.medal.minBet, Math.floor((m * C.medal.betRate) / 10) * 10)));
/** 賞金の内訳。keep=前回の賞金以降にたまった預託料（超えた分は請求しない） */
export function prize(prize1: number, place: number, keep: number) { const gross = Math.round(prize1 * (C.prizeShare[place - 1] ?? 0)), cut = Math.round(gross * C.medal.cut), fee = Math.min(gross - cut, keep); return { gross, cut, fee, net: gross - cut - fee }; }
/** 着順。同着は同じ順位。中止は null */
export function placesOf(res: SimResult): (number | null)[] { const p: (number | null)[] = Array(res.order.length).fill(null); let last = 0; res.order.forEach((h, k) => { if (res.status[h] !== "ok") return; const prev = res.order[k - 1]; last = prev !== undefined && res.ties.some(t => t[0] === prev && t[1] === h) ? last : k + 1; p[h] = last; }); return p; }
/** 賭け方ごとの、選ぶ頭数と、着順の順に当てるかどうか */
export const BET_TYPES: Record<BetType, { size: number; ordered: boolean }> = { win: { size: 1, ordered: true }, place: { size: 1, ordered: false }, quinella: { size: 2, ordered: false }, wide: { size: 2, ordered: false }, exacta: { size: 2, ordered: true }, trio: { size: 3, ordered: false }, trifecta: { size: 3, ordered: true } };
/** 組の鍵（"2-5"）。順を問わない賭け方は、番号の小さい順 */
export const comboKey = (type: BetType, horses: number[]) => (BET_TYPES[type].ordered ? horses : [...horses].sort((a, b) => a - b)).join("-");
/** 倍率の表。馬単と3連単は、保存した表（組の鍵）でも odds() の関数でもよい */
export interface PayTable { places: number; win: number[]; place: number[]; quinella: Record<string, number>; wide?: Record<string, number>; trio?: Record<string, number>; exacta?: Record<string, number> | ((i: number, j: number) => number); trifecta?: Record<string, number> | ((i: number, j: number, l: number) => number) }
/** その組の倍率。表にないときは 0 */
export function oddsOf(od: PayTable, type: BetType, horses: number[]): number {
  if (type === "win" || type === "place") return od[type][horses[0]!] ?? 0;
  const t = od[type];
  return (typeof t === "function" ? (t as (...h: number[]) => number)(...horses) : t?.[comboKey(type, horses)]) ?? 0;
}
/** ほかの客が買っている分（枚）。格と賭け方で決まる */
export const uriteOf = (grade: string, type: BetType): number => (C.odds.urite[/^(?:G|Jpn)([123])$/.exec(grade)?.[1] ?? "other"]!) * (C.odds.kake[type] ?? 1);
/** 買う前が o 倍の組に on 枚を足したあとの倍率。売上と、その組に入っている分の両方に足して割り直す。0.1 刻み（四捨五入）で、下は1.0倍 */
export function kasane(o: number, on: number, urite: number): number {
  if (!o || on <= 0) return o;
  const { back } = C.odds, x = (back * (urite + on)) / ((back * urite) / o + on);
  return Math.min(o, Math.max(1, Math.round(x * 10) / 10));
}
/** 全員の賭けを足した倍率の表。買われた組だけが下がり、ほかの組は変えない */
export function withFriends<T extends PayTable>(od: T, bets: Bet[], grade: string): T {
  if (!bets.length) return od;
  const sum = new Map<string, { type: BetType; horses: number[]; on: number }>(), next = { ...od } as T & Record<BetType, unknown>;
  for (const { type, horses, amount } of bets) { const k = `${type}:${comboKey(type, horses)}`, x = sum.get(k); if (x) x.on += amount; else sum.set(k, { type, horses, on: amount }); }
  for (const { type, horses, on } of sum.values()) {
    const t = od[type], o = oddsOf(od, type, horses);
    if (!t || typeof t === "function" || !o) continue;
    if (next[type] === t) Object.assign(next, { [type]: Array.isArray(t) ? [...t] : { ...t } });
    (next[type] as Record<string, number>)[comboKey(type, horses)] = kasane(o, on, uriteOf(grade, type));
  }
  return next;
}
/** 着順の上から k 頭の並び。同着はどちらが先でもよいので、当たる並びがすべて出る */
function tops(place: (number | null)[], k: number): number[][] {
  if (!k) return [[]];
  const walk = (used: number[]): number[][] => {
    if (used.length === k) return [used];
    const left = place.flatMap((p, i) => (p !== null && !used.includes(i) ? [{ i, p }] : [])), best = Math.min(...left.map(x => x.p));
    return left.filter(x => x.p === best).flatMap(x => walk([...used, x.i]));
  };
  return walk([]);
}
/** 当たりの組の鍵。複勝と、ワイド（3着まで）は別に数える */
export function winningKeys(type: BetType, place: (number | null)[]): string[] {
  const { size } = BET_TYPES[type], lists = tops(place, type === "wide" ? 3 : size);
  const sets = type === "wide" ? lists.flatMap(([a, b, c]) => [[a!, b!], [a!, c!], [b!, c!]]) : lists;
  return [...new Set(sets.map(s => comboKey(type, s)))];
}
export interface Settled { bet: Bet; refund: boolean; pay: number; odds: number }
/** 払い戻し。out=取消・除外の馬。馬の番号と place は、取消馬を抜く前の番号で渡す。同着は当たりの組の数で割る */
export function settle(bets: Bet[], place: (number | null)[], od: PayTable, out: number[] = []): Settled[] {
  const at = (n: number) => place.filter(p => p === n).length;
  return bets.map(bet => { const h = bet.horses; if (h.some(i => out.includes(i))) return { bet, refund: true, pay: bet.amount, odds: 1 }; let o = 0, div = 1;
    if (bet.type === "place") { const p = place[h[0]!] ?? 99; if (p <= od.places) { o = oddsOf(od, "place", h); const n = at(p), room = od.places - p + 1; div = n > room ? n / room : 1; } }
    else { const keys = winningKeys(bet.type, place); if (keys.includes(comboKey(bet.type, h))) { o = oddsOf(od, bet.type, h); div = bet.type === "wide" ? Math.max(1, keys.length / 3) : keys.length; } }
    if (!o) return { bet, refund: false, pay: 0, odds: 0 }; const x = Math.max(1, Math.floor((o / div) * 10 + 1e-6) / 10); return { bet, refund: false, pay: Math.round(bet.amount * x), odds: x }; }); }
