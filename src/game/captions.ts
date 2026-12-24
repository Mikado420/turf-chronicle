// 実況の文を、出す時刻の順に作る。字幕と声の両方に使う
import calls from "../data/calls.json";
import { rng } from "../core/sim";
import { positions, standings, stoppedAt, timeAt, type Replay } from "./replay";

export type Key = keyof typeof calls;
/** say=声の並び。文字は決まった文、数字は馬（0からの馬番）。hot=直線の熱い声。must=前の声を止めてでも言う */
export interface Cue { t: number; text: string; say: (string | number)[]; hot: boolean; must: boolean }
export interface Call { name: (i: number) => string; race?: string; mine?: number }

const HOT = new Set<Key>(["straight", "lead", "take", "chase", "out", "in", "battle", "away", "near", "goal", "close", "win", "nose"]);
const MUST = new Set<Key>(["start", "stop", "fall", "goal", "close"]);
/** 「◯番手」の文 */
export const placeCall = (n: number): string => `${n}番手の位置`;
export const raceCall = (race: string): string => calls.race[0]!.replace("{r}", race);
export const isHot = (k: Key): boolean => HOT.has(k);

/** 文の型を、決まった文と馬に分ける。先頭の「、」は、声の間（ま）になる */
export const cut = (form: string): string[] => form.split(/(\{[hbn]\})/).filter(x => !/^[！。]*$/.test(x));
/** 声のファイルを探すときの文 */
export const bare = (x: string): string => x.replace(/^[、。]/, "");

/** 声にかかるおよその秒。1音ずつ数え、漢字は2音とみる */
const sec = (text: string, hot: boolean): number => 0.12 + [...text].reduce((a, c) => a + (/[ァィゥェォャュョ！、。]/.test(c) ? 0.3 : /[\u4e00-\u9fff0-9]/.test(c) ? 2 : 1), 0) * (hot ? 0.108 : 0.128);

/** used は場面ごとに直前に使った文。レースをまたいで渡すと、同じ文が続かない */
export function captions(r: Replay, seed: number, who: Call, used: Record<string, string>): Cue[] {
  const rand = rng(seed), out: Cue[] = [], { name, mine } = who;
  /** 言い終わる時刻を返す */
  const say = (key: Key, t: number, h?: number, b?: number, n?: string): number => {
    let list: string[] = calls[key];
    if (key === "start" && r.events.some(e => e.type === "late")) list = list.slice(0, 3); // 出遅れがあるときは「そろった」と言わない
    if (list.length > 1) list = list.filter(x => x !== used[key]);
    const form = list[Math.floor(rand() * list.length)]!, fill = (x: string) => (x === "{h}" ? name(h!) : x === "{b}" ? name(b!) : x === "{n}" ? n! : x);
    used[key] = form;
    const text = key === "race" ? raceCall(who.race!) : form.replace(/\{[hbn]\}/g, fill), hot = isHot(key);
    out.push({ t, text, say: key === "race" ? [text] : cut(form).map(x => (x === "{h}" ? h! : x === "{b}" ? b! : fill(x))), hot, must: MUST.has(key) });
    return t + sec(text, hot);
  };

  const line = timeAt(r, r.corner4), turn = timeAt(r, r.corner3), near = timeAt(r, r.D - 200), bends = r.run <= r.D;
  const cross = r.order.filter(i => r.status[i] === "ok").sort((a, b) => r.time[a]! - r.time[b]!), win = cross[0], end = win === undefined ? r.end : r.time[win]!;
  // 決まった時刻に言うこと（競走中のできごと）
  const events = r.events.filter(e => e.type in calls).map(e => ({ key: e.type as Key, t: Math.max(1.6, e.t), h: e.i, b: e.by })).filter(e => e.t < end - 3).sort((a, b) => a.t - b.t);
  let free = say("start", 0);
  /** できごとを先に言い、そのあとで次の文に進む */
  const news = () => { while (events.length && events[0]!.t <= free + 0.6) { const e = events.shift()!; if (free - e.t < 5 || e.key === "stop" || e.key === "fall") free = say(e.b === undefined && e.key === "bump" ? "hampered" : e.key, Math.max(free, e.t), e.h, e.b); } };
  const talk = (key: Key, h?: number, b?: number, n?: string) => { news(); free = say(key, free, h, b, n); };
  if (who.race) talk("race");

  // 隊列：先頭から読み、愛馬の位置と最後方で終わる。前に読んだときから間をあける
  const order = (until: number, full: boolean) => {
    const at = standings(r, free); if (!at.length) return;
    const list: [Key, number][] = [["o1", 0], ["o2", 1], ["o3", 2], ...(full ? ([["o4", 3], ["mid", Math.floor(at.length / 2)], ["last", at.length - 1]] as [Key, number][]) : [])], told = new Set<number>();
    for (const [key, k] of list) {
      const h = standings(r, free)[k];
      if (h === undefined || told.has(h) || (key === "mid" && k < 4) || (key === "last" && k < 6)) continue;
      if (free + 2.2 > until) return;
      told.add(h); talk(key, h);
    }
    const p = mine === undefined ? -1 : standings(r, free).indexOf(mine);
    if (p > 2 && !told.has(mine!) && free + 2.6 < until) talk("mine", mine, undefined, placeCall(p + 1));
  };
  free = Math.max(free, Math.min(7, line - 6));
  const calm = bends ? line : timeAt(r, r.D * 0.55);
  let full = true, called = false;
  while (free < calm - 3) {
    if (bends && !called && free > turn && calm - free > 4) { called = true; talk("corner", standings(r, free)[0]); free += 0.6; continue; }
    const was = free; order(called || !bends ? calm : Math.max(free + 6, Math.min(calm, turn + 1)), full); full = !full;
    free = Math.max(free, was + 1) + 2.4;
  }

  // 直線：先頭、追う馬、入れ替わりを短く重ねる。ゴールの文は必ず間に合わせる
  free = Math.max(Math.min(free, calm + 1), calm);
  let lead = standings(r, free)[0], said = false, turnNo = 0, level = false; // level=いま「並んだ」「突き放す」と言ったところ
  if (lead !== undefined && end - free > 3) talk(bends ? "straight" : "lead", lead);
  while (lead !== undefined && end - free > 1.9) {
    news(); if (end - free <= 1.9) break;
    if (!said && free >= near - 0.3) { said = true; if (free - near < 0.9) { talk("near"); continue; } }
    const at = standings(r, free), p = positions(r, free), [a, b] = at; if (a === undefined) break;
    const gap = b === undefined ? 99 : p.s[a]! - p.s[b]!, before = standings(r, Math.max(0, free - 2)), gain = (i: number) => before.indexOf(i) - at.indexOf(i);
    const mover = at.slice(1, 6).filter(i => gain(i) > 0).sort((x, y) => gain(y) - gain(x))[0] ?? b;
    if (a !== lead) { lead = a; talk("take", a); }
    else if (b !== undefined && gap < 1.2 && end - free < 9 && !level) { talk("battle", a, b); level = true; continue; }
    else if (gap > 7 && end - free < 9 && !level) { talk("away", a); level = true; continue; }
    else if (turnNo++ % 2 === 0 && mover !== undefined) { const side = p.d[mover]! - p.d[a]!; talk(side > 1.6 ? "out" : side < -1.6 ? "in" : "chase", mover); }
    else talk("lead", a);
    level = false; free += 0.15;
  }
  if (win !== undefined) {
    const second = cross[1], close = second !== undefined && r.time[second]! - end < 0.06;
    free = say(close ? "close" : "goal", end - 0.15, win) + 0.7;
    free = say(close ? "nose" : "win", free, win) + 0.4;
    if (second !== undefined) say("second", free, second);
  }
  return out.filter(c => c.say.every(x => typeof x === "string" || stoppedAt(r, x, c.t - 3) === null || c.must)).sort((x, y) => x.t - y.t);
}
