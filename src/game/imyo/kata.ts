// 異名の条件を書くための道具。見るのは画面に見える成績と血統だけ
import { RACES } from "../../core/calendar";
import type { Horse, Note, Race, RunRecord } from "../../core/types";
import { monthAt } from "../koyomi";
import { absWeek } from "../seed";
import type { World } from "../types";

/** レース名をそろえる（史実の戦績はかっこなどが半角） */
export const N = (s: string) => s.normalize("NFKC");
const byName = new Map<string, Race>(RACES.map(r => [N(r.name), r]));
export const raceOf = (r: RunRecord) => byName.get(N(r.name));
/** 格のない昔の戦績は、今の同じ名前のレースの格で数える */
export const isG1 = (r: RunRecord) => (r.grade ? r.grade === "G1" || r.grade === "Jpn1" : !!raceOf(r)?.grade.endsWith("1"));
export const gr = (r: RunRecord) => /^(G|Jpn)/.test(r.grade) || (!r.grade && !!raceOf(r));
/** GⅠの勝ち数。地方の JpnⅠ と東京大賞典は、2つで1つと数える */
export function g1Count(wins: RunRecord[]): number {
  const g1 = wins.filter(isG1), half = g1.filter(r => r.name === "東京大賞典" || r.grade === "Jpn1").length;
  return g1.length - half + Math.floor(half / 2);
}
export const nar = ["大井", "川崎", "船橋", "浦和", "盛岡", "水沢", "門別", "旭川", "帯広", "金沢", "笠松", "名古屋", "園田", "姫路", "高知", "佐賀", "荒尾", "宇都宮", "足利", "高崎", "上山", "福山"];
export const courses = ["札幌", "函館", "福島", "新潟", "東京", "中山", "中京", "京都", "阪神", "小倉", ...nar];
export const month = (r: RunRecord) => monthAt(r.week);
/** その月の何週目か（0から） */
export const nth = (r: RunRecord) => { let n = 0; for (let w = r.week - 1; w >= 1 && monthAt(w) === month(r); w--) n++; return n; };
export const at = (r: RunRecord) => absWeek(r);
export const noted = (r: RunRecord, note: Note) => !!(r.notes?.includes(note) || r.note === note);
/** 勝ったときは2着との差、負けたときは勝ち馬との差（秒） */
export const gap = (r: RunRecord) => (r.place === 1 ? r.beat ?? 0 : r.margin);

export interface C {
  h: Horse; w?: World;
  A: RunRecord[];   // 着順のついた走り
  W: RunRecord[];   // 勝ち
  g1: RunRecord[];  // GⅠ級の勝ち
  G: RunRecord[];   // 重賞の勝ち
}
export type Test = (c: C) => boolean;
export function contextOf(h: Horse, w?: World): C {
  const A = h.records.filter(r => r.place !== null), W = A.filter(r => r.place === 1);
  return { h, ...(w && { w }), A, W, g1: W.filter(isG1), G: W.filter(gr) };
}

export const count = <T>(a: T[], f: (x: T) => unknown) => a.filter(x => f(x)).length;
/** いちばん長く続いた回数 */
export const run = <T>(a: T[], f: (x: T) => unknown) => { let k = 0, m = 0; for (const x of a) { k = f(x) ? k + 1 : 0; m = Math.max(m, k); } return m; };
/** そのレースを勝った年 */
export const years = (c: C, name: string) => c.W.filter(r => N(r.name) === N(name)).map(r => r.year);
export const won = (c: C, name: string) => years(c, name).length > 0;
export const nset = (c: C, ...names: string[]) => count(names, n => won(c, n));
export const sameYear = (c: C, ...names: string[]) => years(c, names[0]!).some(y => names.every(n => years(c, n).includes(y)));
/** 同じレースを n 年続けて勝った */
export const repeat = (wins: RunRecord[], n: number) => wins.some(a => Array.from({ length: n }, (_, i) => wins.some(b => N(b.name) === N(a.name) && b.year === a.year + i)).every(Boolean));
/** 条件に合う勝ちまで、負けていない */
export const unbeaten = (c: C, f: (r: RunRecord) => unknown) => { for (const r of c.A) { if (r.place !== 1) return false; if (f(r)) return true; } return false; };
export const age = (c: C, r: RunRecord) => r.year - c.h.birthYear;
