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
/** 全員の賭けを足した倍率の表。同じ組への合計が still 枚を超えた組だけ、超えた分に比例して下がる（full 枚以上で move 下がって止まる）。ほかの組は変えない */
export function withFriends<T extends PayTable>(od: T, bets: Bet[]): T {
  const { still, full, move } = C.odds, next = { ...od }, sum = new Map<string, number>();
  for (const b of bets) { const k = `${b.type}:${comboKey(b.type, b.horses)}`; sum.set(k, (sum.get(k) ?? 0) + b.amount); }
  const heavy = [...sum].filter(([, on]) => on > still).map(([k]) => k);
  if (!heavy.length) return od;
  for (const type of Object.keys(BET_TYPES) as BetType[]) {
    if (!heavy.some(k => k.startsWith(`${type}:`))) continue;
    const at = (o: number, key: string) => {
      const on = sum.get(`${type}:${key}`) ?? 0;
      if (!o || on <= still) return o;
      const down = move * Math.min(1, (on - still) / (full - still));
      return Math.max(1.1, Math.ceil(o * (1 - down) * 10 - 1e-6) / 10); // 0.1 刻み。move より多く下げないよう切り上げる
    };
    if (type === "win" || type === "place") next[type] = od[type].map((o, i) => at(o, String(i)));
    else { const t = od[type]; if (t && typeof t !== "function") Object.assign(next, { [type]: Object.fromEntries(Object.entries(t).map(([k, o]) => [k, at(o, k)])) }); }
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
    if (!o) return { bet, refund: false, pay: 0, odds: 0 }; const x = Math.max(1.1, Math.floor((o / div) * 10 + 1e-6) / 10); return { bet, refund: false, pay: Math.round(bet.amount * x), odds: x }; }); }
