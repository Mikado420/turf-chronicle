// 愛馬の、まだ伝えていない返事（次走・予定・指示）と、予定の組みかえ
import { useRef } from "react";
import type { Policy } from "../../core/types";
import type { HorseView, World } from "../../game/types";
import { nextRows, yoteiView, type Kumi, type Shitagaki, type YoteiRow, type YoteiView } from "../miru";

/** まだ伝えていない返事。y=予定（触っていなければ無い）、told=伝え終わった */
export interface Draft { y?: Shitagaki; policy?: Policy; told?: boolean }

/** 触っていないときの形。次走が無い馬は、厩舎のすすめの1つめを仮に置く */
const moto = (world: World, h: HorseView, d: Draft): Shitagaki => {
  if (d.y) return d.y;
  if (h.yotei?.length) return {};
  const top = nextRows(world, h.id)[0];
  return top ? { next: top.race.id } : {};
};

export interface Yotei { rows: YoteiRow[]; konshu: boolean; /** 届くのを待っている（つないでいるとき） */ machi: boolean; /** 次走が、まだ決めていない厩舎のすすめ */ susume: boolean }
export function useYotei(world: World, h: HorseView, d: Draft): Yotei {
  const last = useRef<{ id: string; v: YoteiView } | null>(null), v = yoteiView(world, h.id, moto(world, h, d));
  if (v) last.current = { id: h.id, v };
  const now = v ?? (last.current?.id === h.id ? last.current.v : undefined);
  return { rows: now?.rows ?? [], konshu: now?.konshu ?? false, machi: !v, susume: !d.y && !h.yotei?.length };
}

const kumiOf = (rows: YoteiRow[]): Kumi[] => rows.map(r => ({ id: r.race.id, ...(r.rest && { rest: r.rest }) }));
/** 並びから、伝える形にする */
export function toY(rows: YoteiRow[], mato = rows.find(r => r.mato)?.race.id ?? null): Shitagaki {
  const [a, ...rest] = kumiOf(rows);
  return a ? { next: a.id, ...(a.rest !== undefined && { rest: a.rest }), list: rest, mato: rows.some(r => r.race.id === mato) ? mato : null } : { next: null, list: [], mato: null };
}
export const hazusu = (rows: YoteiRow[], i: number): Shitagaki => toY(rows.filter((_, k) => k !== i));
export const yasumi = (rows: YoteiRow[], i: number, rest: number): Shitagaki => { const y = toY(rows); if (!i) return { ...y, rest }; return { ...y, list: y.list!.map((k, n) => (n === i - 1 ? { id: k.id, ...(rest && { rest }) } : k)) }; };
/** レースを週の順に入れる。同じ週のレースと、前の条件戦は入れ替える */
export function ireru(rows: YoteiRow[], race: { id: string; ahead: number; joken: boolean }): Shitagaki {
  const left = rows.filter(r => r.ahead !== race.ahead && !(race.joken && r.joken)), at = left.filter(r => r.ahead < race.ahead).length, k = kumiOf(left);
  k.splice(at, 0, { id: race.id });
  const [a, ...list] = k, mato = left.find(r => r.mato)?.race.id ?? null;
  return { next: a!.id, ...(a!.rest !== undefined && { rest: a!.rest }), list, mato };
}

/** 騎手の候補を聞くときの次走 */
export const jisoOf = (world: World, h: HorseView, d: Draft): string | undefined => d.y?.next ?? h.yotei?.[0]?.id ?? nextRows(world, h.id)[0]?.race.id;
/** 走れるレースがあるか（休止中や、休みが長い馬は無い） */
export const hashireru = (world: World, h: HorseView): boolean => !!h.yotei?.length || (!h.paused && !!nextRows(world, h.id).length);
/** まだ伝えていない返事。画面を行き来しても、その週の間は残す */
export interface Drafts { shu: string; d: Record<string, Draft> }
export const shuOf = (w: World): string => `${w.year}-${w.week}`;
