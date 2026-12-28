// 実況の文を、出す時刻の順に作る（2Dと3Dの字幕）
import styles from "../data/styles.json";
import calls from "../data/calls.json";
import { CONFIG } from "../config";
import { rng } from "../core/sim";
import { happenings } from "./happen";
import { positions, standings, stoppedAt, timeAt, type Replay } from "./replay";

export type Key = keyof typeof calls;
/** say=文の部分の並び。文字は決まった文、数字は馬（0からの馬番）。hot=直線の熱い言葉。must=馬が止まったあとでも言う */
export interface Cue { t: number; text: string; say: (string | number)[]; hot: boolean; must: boolean }
/** 名場面。when: O出遅れ L大逃げ M仕掛け W逸走 S直線 Gゴール T競走中止（事実を伝えた後に言う） P発走の紹介のあと A勝った直後 C勝負どころで先頭 X先頭を譲ったとき。その馬がそのとおりに動いたときだけ使う。pos は直線のどのあたりか（0〜1。流れのある名レースだけ）、top は先頭のときだけ、won はその馬が勝つときだけ。{b} は相手 */
export interface Scene { when: "O" | "L" | "M" | "W" | "S" | "G" | "T" | "P" | "A" | "C" | "X"; h: number; b?: number; text: string; pos?: number; top?: boolean; won?: boolean }
/** pop=馬ごとの人気。feat=勝てば言える記録（その馬が勝ったときだけ使う） */
export interface Call { name: (i: number) => string; race?: string; mine?: number; pop?: number[]; g1?: boolean; scenes?: Scene[]; tone?: Tone; view?: View; feat?: Record<number, "twice" | "two" | "triple" | "unbeaten"> }

/** 口調。std＝ふつう hot＝熱い。隊列の伝え方は front＝前から順に gap＝馬身の差も言う fav＝人気の馬を中心に */
export type Tone = "std" | "hot"; export type View = "front" | "gap" | "fav";
const TONES: Record<string, Partial<Record<Key, string[]>>> = styles, pick = <T,>(r: number, list: [T, number][]): T => { for (const [x, p] of list) if ((r -= p) < 0) return x; return list[0]![0]; };
/** 1レースの間は同じ人が話すように、口調と伝え方はレースごとに1回だけ決める */
export const toneOf = (seed: number, g1: boolean, flowing: boolean): { tone: Tone; view: View } => { const r = rng((seed ^ 0x70e5) >>> 0); return { tone: pick<Tone>(r(), flowing ? [["hot", .6], ["std", .4]] : g1 ? [["hot", .6], ["std", .4]] : [["std", .65], ["hot", .35]]), view: pick<View>(r(), [["front", .4], ["gap", .3], ["fav", .3]]) }; };
/** 馬身の差の文。ほとんど差がないときは null */
export const lengthCall = (m: number): string | null => { const n = m / 2.4; return n < .4 ? null : n < .8 ? "半馬身" : n < 1.25 ? "1馬身" : n < 1.75 ? "1馬身半" : n < 5.5 ? `${Math.round(n)}馬身` : n < 9 ? "6、7馬身" : "10馬身近く"; };
const HOT = new Set<Key>(["shock", "shockfall", "shocklead", "shockfav", "shockmine", "startfall", "stray", "clear", "regain", "straight", "lead", "take", "chase", "out", "in", "battle", "away", "near", "goal", "close", "win", "nose", "favback", "minego", "drop", "three", "crowd", "wire", "rear", "runaway", "hang", "minewin", "favwin", "upset", "g1win", "twice", "two", "triple", "unbeaten"]);
const LATE = .6; // これより小さい出遅れ（秒）は言わない
const MUST = new Set<Key>(["shock", "shockfall", "shocklead", "shockfav", "shockmine", "startfall", "crowd2", "resume", "aftstop", "aftfall", "start", "stop", "fall", "goal", "close", "wire", "rear", "runaway", "hang", "minewin"]);
/** 「59秒8」の文 */
export const clockCall = (sec: number): string => `${Math.floor(sec)}秒${Math.floor(sec * 10) % 10}`;
/** 着順の文 */
export const rankCall = (n: number): string => `${n}着`;
/** 「◯番手」の文 */
export const placeCall = (n: number): string => `${n}番手の位置`;
export const raceCall = (race: string): string => calls.race[0]!.replace("{r}", race);
export const isHot = (k: Key): boolean => HOT.has(k);

/** 文の型を、決まった文と馬に分ける。先頭の「、」は、声の間（ま）になる */
export const cut = (form: string): string[] => form.split(/(\{[hbn]\})/).filter(x => !/^[！。]*$/.test(x));
/** 声のファイルを探すときの文 */
export const bare = (x: string): string => x.replace(/^[、。]/, "");
/** 言うのにかかるおよその秒。1音ずつ数え、漢字は2音とみる */
const sec = (text: string, hot: boolean): number => 0.12 + [...text].reduce((a, c) => a + (/[ァィゥェォャュョ！、。]/.test(c) ? 0.3 : /[\u4e00-\u9fff0-9]/.test(c) ? 2 : 1), 0) * (hot ? 0.108 : 0.128);

/** 流れの遅い・速いの境目（前半1000mの速さ÷全体の速さ） */
const PACE = [0.985, 1.03];

/** used は場面ごとに直前に使った文。レースをまたいで渡すと、同じ文が続かない */
export function captions(r: Replay, seed: number, who: Call, used: Record<string, string>): Cue[] {
  const rand = rng(seed), out: Cue[] = [], { name, mine } = who, fav = who.pop ? who.pop.indexOf(1) : -1, left = [...(who.scenes ?? [])], flowing = left.some(x => x.pos !== undefined), way = toneOf(seed, !!who.g1, flowing), tone = who.tone ?? way.tone, view = who.view ?? way.view;
  /** 言い終わる時刻を返す */
  let ban: RegExp | null = null; // いまの状況に合わない言い方
  const say = (key: Key, t: number, h?: number, b?: number, n?: string): number => {
    let list: string[] = TONES[tone]?.[key] ?? calls[key];
    if (key === "start" && r.events.some(e => e.type === "late" || (e.type === "fall" && e.t < 6))) list = list.slice(0, 3); // 出遅れがあるときは「そろった」と言わない
    if (ban) { const ok = list.filter(x => !ban!.test(x)); if (ok.length) list = ok; }
    const last = (used[key] ?? "").split("|").filter(Boolean); if (list.length > 1) { const old = last.filter(x => list.includes(x)).slice(-Math.min(list.length - 1, Math.ceil(list.length * .8))); list = list.filter(x => !old.includes(x)); } // 最近使った文は避ける
    const form = list[Math.floor(rand() * list.length)]!, fill = (x: string) => (x === "{h}" ? name(h!) : x === "{b}" ? name(b!) : x === "{n}" ? n! : x);
    used[key] = [...last, form].slice(-6).join("|");
    const text = key === "race" ? raceCall(who.race!) : form.replace(/\{[hbn]\}/g, fill), hot = isHot(key);
    out.push({ t, text, say: key === "race" ? [text] : cut(form).map(x => (x === "{h}" ? h! : x === "{b}" ? b! : fill(x))), hot, must: MUST.has(key) });
    return t + sec(text, hot);
  };

  /** 名場面の文を言う。1つの文は1回だけ */
  // 名場面の言葉に馬の名前（略した名前も）が入っているか。入っていなければ、前にその馬を呼ぶ文を足す
  const named = (text: string, h: number) => text.includes("{h}") || [...Array(Math.max(1, name(h).length - 2))].some((_, i) => text.includes(name(h).slice(i, i + 3)));
  const scene = (when: Scene["when"], h: number, t: number, ok: (x: Scene) => boolean = () => true): number | null => {
    const k = left.findIndex(x => x.when === when && x.h === h && ok(x)); if (k < 0) return null;
    const x = left.splice(k, 1)[0]!, hot = "SGMAX".includes(when), text = x.text.replace(/\{h\}/g, name(h)).replace(/\{b\}/g, x.b === undefined ? "" : name(x.b));
    out.push({ t, text, say: cut(x.text).map(y => (y === "{h}" ? h : y === "{b}" ? x.b! : y)), hot, must: when === "G" }); return t + sec(text, hot);
  };
  const line = timeAt(r, r.corner4), turn = timeAt(r, r.corner3), near = timeAt(r, r.D - 200), bends = r.run <= r.D;
  const cross = r.order.filter(i => r.status[i] === "ok").sort((a, b) => r.time[a]! - r.time[b]!), win = cross[0], end = win === undefined ? r.end : r.time[win]!;
  const notable = (i: number, t: number) => i === mine || (who.pop?.[i] ?? 99) <= 4 || standings(r, t).indexOf(i) < 4 || cross.indexOf(i) >= 0 && cross.indexOf(i) < 3; // 上位の馬と人気の馬だけ「前が塞がった」と言う
  // 決まった時刻に言うこと（競走中のできごと）
  const events = [...r.events.filter(e => e.type in calls && e.type !== "pull" && !(e.type === "boxed" && !notable(e.i, e.t)) && !(e.type === "late" && (e as { w?: number }).w! < LATE && !left.some(x => x.when === "O" && x.h === e.i))).map(e => ({ key: e.type as Key, t: Math.max(1.6, e.t), h: e.i, b: e.by })), ...happenings(r).filter(e => !(flowing && e.t > line)).map(e => ({ key: e.key as Key, t: e.t, h: e.h!, b: e.b }))].filter(e => e.t < end - 3 && !(e.key !== "fall" && r.events.some(f => f.type === "fall" && (f.i === e.h && f.t < 8 || (e.key === "hampered" || e.key === "bump") && Math.abs(f.t - e.t) < 3)))).sort((a, b) => a.t - b.t || Number(left.some(x => x.when === "O" && x.h === b.h)) - Number(left.some(x => x.when === "O" && x.h === a.h)));
  let free = say("start", 0);
  /** できごとを先に言い、そのあとで次の文に進む */
  /** 競走中止と落馬。気づいて動揺し、事実を伝え、場内の様子を言ってから、レースに戻る */
  const accident = (key: "stop" | "fall", h: number, t: number) => {
    const at = standings(r, Math.max(0, t - 1.5)), lead = at[0] === h, room = () => end - free; free = Math.max(free, t);
    if (room() > 3.5) free = say(h === mine ? "shockmine" : key === "fall" ? (t < 6 ? "startfall" : "shockfall") : lead ? "shocklead" : h === fav ? "shockfav" : "shock", free, h) + .25;
    if (room() > 2) free = say(key, free, h) + .3;
    const told = scene("T", h, free + .5); if (told !== null) { free = told + .4; return; } // 名実況があるときは、余計なことを言わない
    if (room() > 12) free = say("crowd2", free) + .4;
    if (room() > 9) free = say("resume", free, standings(r, free)[0]!) + .2;
  };
  const news = () => { while (events.length && events[0]!.t <= free + 0.6) { const e = events.shift()!; if (e.key === "stop" || e.key === "fall") { accident(e.key, e.h, e.t); continue; } if (e.t > line && e.key === "boxed" && e.h !== mine && flowing) continue; if (free - e.t < 5) { const now = Math.max(free, e.t); free = scene(e.key === "late" ? "O" : e.key === "stray" ? "W" : "L", e.key === "late" || e.key === "stray" ? e.h : -1, now) ?? say(e.b === undefined && e.key === "bump" ? "hampered" : e.key, now, e.h, e.b); } } };
  const talk = (key: Key, h?: number, b?: number, n?: string) => { news(); free = say(key, free, h, b, n); };
  if (who.race) talk("race"); { const x = left.find(q => q.when === "P"); if (x) free = scene("P", x.h, free) ?? free; }

  // 隊列：先頭から読み、愛馬の位置と最後方で終わる。前に読んだときから間をあける
  let round = 0; // 隊列を読んだ回数
  const order = (until: number, full: boolean) => {
    const at = standings(r, free); if (!at.length) return;
    const list: [Key, number][] = [[round ? "o1" : "o1a", 0], [round ? "o2" : "o2a", 1], [round ? "o3" : "o3a", 2], ...(full ? ([["o4", 3], ["mid", Math.floor(at.length / 2)], ["last", at.length - 1]] as [Key, number][]) : [])], told = new Set<number>();
    const stars = view === "fav" && full && !!who.pop && round % 4 === 0;
    for (const [key, k] of list) {
      const h = standings(r, free)[k];
      if (h === undefined || told.has(h) || (key === "mid" && k < 4) || (key === "last" && k < 6)) continue;
      if (free + 2.2 > until) return;
      if (stars && k > 0 && key !== "last") continue; // 人気の馬を中心に伝える
      const P = k > 0 ? positions(r, free).s : null; if (P && k < 4 && P[at[k - 1]!]! - P[h]! > 4.5) ban = /ぴったり|差がな|差のない|マーク|すぐ後ろ|直後/; // 離れているときは「すぐ後ろ」と言わない
      told.add(h); talk(key, h); ban = null;
      if (view === "gap" && k === 1) { const p = positions(r, free), n = lengthCall(p.s[at[0]!]! - p.s[h]!); if (n && free + 1.8 < until && standings(r, free)[0] === at[0]) talk("gap", undefined, undefined, n); }
      if (stars && who.pop && k === 0) for (const q of [1, 2, 3]) { const i = who.pop.indexOf(q), z = i < 0 ? -1 : standings(r, free).indexOf(i); if (z < 0 || told.has(i) || i === mine || free + 2.8 > until) continue; told.add(i); talk(q === 1 ? "fav" : q === 2 ? "fav2" : "fav3", i, undefined, placeCall(z + 1)); }
    }
    const f = fav < 0 ? -1 : standings(r, free).indexOf(fav);
    if (full && round !== 2 && round < 5 && f > 2 && fav !== mine && !told.has(fav) && free + 2.8 < until) { told.add(fav); talk("fav", fav, undefined, placeCall(f + 1)); }
    const p = mine === undefined ? -1 : standings(r, free).indexOf(mine);
    if (p > 2 && !told.has(mine!) && free + 2.6 < until) talk("mine", mine, undefined, placeCall(p + 1));
  };
  free = Math.max(free, Math.min(7, line - 6));
  const calm = bends ? line : timeAt(r, r.D * 0.55);
  let full = true, called = false, shape = false, ticked = r.D < 1600 || !bends;
  const lap = 2 * r.straight + 2 * Math.PI * r.R, stand = bends && r.D > lap + 250 ? timeAt(r, r.D - lap - 150) : Infinity, behind = bends && r.corner3 - r.straight > 250 ? timeAt(r, r.corner3 - r.straight + 60) : Infinity, spots: [Key, number][] = [["stand", stand], ["back", behind]];
  const moved = new Set<number>(), t1000 = timeAt(r, 1000), pace = t1000 / 1000 / (end / r.D);
  /** 3秒前より大きく順位を上げた馬（直線より前） */
  const riser = (): number | undefined => {
    const now = standings(r, free), was = standings(r, Math.max(0, free - 4)), need = Math.max(3, Math.round(now.length * .28));
    return now.filter(i => !moved.has(i) && now.indexOf(i) < now.length * .6 && was.indexOf(i) - now.indexOf(i) >= need).sort((a, b) => was.indexOf(b) - now.indexOf(b) - was.indexOf(a) + now.indexOf(a))[0];
  };
  const mid = (until: number): boolean => { // 隊列のあいまに言うこと。言ったら true
    const now = standings(r, free), was = standings(r, Math.max(0, free - 5)), star = left.find(x => x.when === "M" && free > line * .5 && now.indexOf(x.h) >= 0 && (was.indexOf(x.h) - now.indexOf(x.h) >= (now.indexOf(x.h) < 4 ? 1 : 2)));
    const m = star ? star.h : free > 14 ? riser() : undefined; if (m !== undefined) { moved.add(m); news(); free = scene("M", m, free) ?? say("move", free, m); return true; }
    const k = spots.findIndex(x => free >= x[1]); if (k >= 0) { const [key, at] = spots.splice(k, 1)[0]!; if (free - at < 7 && until - free > 4) { talk(key, standings(r, free)[0]); return true; } }
    if (!ticked && free >= t1000 - .3) { ticked = true; if (free - t1000 < 6 && until - free > 4) { talk("passed", undefined, undefined, clockCall(t1000)); talk(pace > PACE[1]! ? "slow" : pace < PACE[0]! ? "fast" : "even"); return true; } }
    if (!shape && free > Math.max(18, line * .45)) { const at = standings(r, free), p = positions(r, free).s, gap = at.length > 2 ? p[at[0]!]! - p[at[1]!]! : 0, pair = at.length > 3 ? p[at[1]!]! - p[at[2]!]! : 0, all = at.length ? p[at[0]!]! - p[at[at.length - 1]!]! : 0; shape = true;
      if (gap > 13 || pair > 16 || (gap > 4 && left.some(x => x.when === "L" && x.h === at[0]))) { news(); free = scene("L", at[0]!, free) ?? say("solo", free, at[0]); return true; }
      if (gap > 7) { talk("free", at[0]); return true; }
      if (all < 22) { talk("pack"); return true; } if (all > 60) { talk("long"); return true; } }
    return false;
  };
  while (free < calm - 3) {
    if (mid(calm)) { free += 0.5; continue; }
    if (bends && !called && free > turn && calm - free > 4) { called = true; { const top = standings(r, free)[0]!; news(); const c = left.find(x => x.when === "C" && standings(r, free).indexOf(x.h) <= 2); free = (c && scene("C", c.h, free)) ?? say("corner", free, top); } free += 0.6; continue; }
    const was = free; order(called || !bends ? calm : Math.max(free + 6, Math.min(calm, turn + 1)), full); full = !full; if (++round >= 2 && calm - free > 14) { free += 1.2; if (!mid(calm)) { if (events.some(e => e.key === "pull" && e.t < free) || r.events.some(e => e.type === "pull" && e.t < free)) ban = /折り合い/; talk("keep"); ban = null; }; }
    const rest = Math.max(free, was + 1) + 2.4; while (free < rest) { if (mid(calm)) break; free += 0.4; } free = Math.max(free, Math.min(rest, was + 1));
  }

  // 直線：先頭、追う馬、入れ替わりを短く重ねる。ゴールの文は必ず間に合わせる
  free = Math.max(Math.min(free, calm + 1), calm);
  const early = standings(r, line), first = early[0];
  let lead = standings(r, free)[0], said = false, dropped = false, back = false, go = false, crowd = false, turnNo = 0, level = false; // level=いま「並んだ」「突き放す」と言ったところ
  if (lead !== undefined && end - free > 3) talk(bends ? "straight" : "lead", lead);
  while (lead !== undefined && end - free > 1.9) {
    news(); if (end - free <= 1.9) break;
    if (!said && free >= near - 0.3) { said = true; if (free - near < 0.9) { talk("near"); continue; } }
    const at = standings(r, free), p = positions(r, free), [a, b] = at; if (a === undefined) break;
    const gap = b === undefined ? 99 : p.s[a]! - p.s[b]!, before = standings(r, Math.max(0, free - 2)), gain = (i: number) => before.indexOf(i) - at.indexOf(i);
    const mover = at.slice(1, 6).filter(i => gain(i) > 0).sort((x, y) => gain(y) - gain(x))[0] ?? b;
    const s3 = at[2] === undefined ? 99 : p.s[a]! - p.s[at[2]]!, s6 = at[5] === undefined ? 99 : p.s[a]! - p.s[at[5]]!;
    const flow = left.filter(x => x.when === "S" && x.pos !== undefined), due = (x: Scene) => free >= line + (end - line - 2.5) * x.pos! * .92; // 流れのある名レース：書いた順に、間を空けすぎずに言う
    const next = flow.find(x => due(x) && (!x.won || x.h === win) && (x.top ? x.h === a : at.indexOf(x.h) >= 0 && at.indexOf(x.h) <= 5) && end - free > sec(x.text, true) + .4);
    if (next) { for (const x of flow) { if (x === next) break; if (due(x)) left.splice(left.indexOf(x), 1); } }
    const star = next ?? left.find(x => x.pos === undefined && (x.when === "L" ? x.h === a : x.when === "S" && (at.indexOf(x.h) <= 2 || free < line + 4) && (x.b === undefined || at.indexOf(x.b) <= 2))); // 名場面の馬が前にいるとき
    const gone = left.find(x => x.when === "X" && at.indexOf(x.h) > 0); if (gone && end - free > 3) { free = scene("X", gone.h, free)! + .15; lead = a; continue; }
    if (star && star.when === "S" && end - free > sec(star.text, true) + 3 && !named(star.text, star.h) && !out.at(-1)?.text.includes(name(star.h))) { const side = p.d[star.h]! - p.d[a]!; free = say(star.h === a ? (a === lead ? "lead" : "take") : side > 1.6 ? "out" : side < -1.6 ? "in" : "chase", free, star.h) + .1; lead = a; }
    if (star && (next || end - free > 3.2)) { free = scene(star.when, star.h, free, x => x === star)! + 0.15; lead = a; level = false; continue; }
    if (!back && fav >= 0 && free < line + 5 && at.indexOf(fav) >= at.length * .5) { back = true; talk("favback", fav); }
    else if (a === lead && !go && mine !== undefined && mine !== a && at.indexOf(mine) <= 4 && gain(mine) > 0) { go = true; talk("minego", mine); }
    else if (a === lead && !dropped && first !== undefined && first !== a && at.indexOf(first) >= 4) { dropped = true; talk("drop", first); }
    else if (s3 < 1.8 && end - free < 7 && !level) { talk("three"); level = true; continue; }
    else if (!crowd && s6 < 5 && end - free < 9 && !level) { crowd = true; talk("crowd"); level = true; continue; }
    else if (a !== lead) { lead = a; talk("take", a); }
    else if (b !== undefined && gap < 1.2 && end - free < 9 && !level) { talk("battle", a, b); level = true; continue; }
    else if (gap > 7 && end - free < 9 && !level) { talk("away", a); level = true; continue; }
    else if (turnNo++ % 2 === 0 && mover !== undefined && !(flowing && end - free < 7 && at.indexOf(mover) > 1)) { const side = p.d[mover]! - p.d[a]!; talk(side > 1.6 ? "out" : side < -1.6 ? "in" : "chase", mover); }
    else talk("lead", a);
    level = false; free += 0.15;
  }
  if (win !== undefined) {
    const second = cross[1], gap = second === undefined ? 9 : r.time[second]! - end, close = gap < 0.06, at = early.indexOf(win), half = standings(r, timeAt(r, r.D * .5));
    const how: Key = win === mine ? "minewin" : gap > .8 ? "runaway" : first === win && half[0] === win ? "wire" : at >= early.length * .55 ? "rear" : gap < .12 && at <= 1 ? "hang" : "goal", star = (x: Scene) => x.b === undefined || cross[1] === x.b;
    const pop = who.pop?.[win] ?? 0, feat = who.feat?.[win];
    if (close) { free = say("close", end - 0.15) + 0.6; free = say("nose", free, win) + 0.4; free = (scene("G", win, free, star) ?? free) + 0.4; free = scene("A", win, free) ?? free; }
    else { const g = scene("G", win, end - 0.15, star), full = g === null || out.at(-1)!.text.includes(name(win)); free = (g ?? say(how, end - 0.15, win)) + (full ? 0.6 : 0.3); if (!full && left.some(x => x.when === "A" && x.h === win)) free = say("win", free, win) + 0.3; free = scene("A", win, free) ?? say(feat ?? (g !== null ? "win" : pop === 1 && rand() < .6 ? "favwin" : pop >= 8 ? "upset" : who.g1 ? "g1win" : "win"), free, win) + 0.4; }
    for (let more; (more = left.find(x => x.when === "A" && x.h === win)); ) { const y = more; free = scene("A", win, free + .25, x => x === y) ?? free; } // 続きの言葉
    if (second !== undefined) free = say("second", free, second) + 0.4;
    for (const e of r.events.filter(e => (e.type === "stop" || e.type === "fall") && !(who.scenes ?? []).some(x => x.when === "T" && x.h === e.i)).slice(0, 1)) free = say(e.type === "fall" ? "aftfall" : "aftstop", free, e.i) + .4;
    const f = fav < 0 ? -1 : cross.indexOf(fav); if (f >= 5) say("favlost", free, fav, undefined, rankCall(f + 1));
  }
  return out.filter(c => c.say.every(x => typeof x === "string" || stoppedAt(r, x, c.t - 3) === null || c.must)).sort((x, y) => x.t - y.t);
}

/** t秒に出す字幕。1つの文は hold 秒以上出し、次の文に入れ替える。次がなければ stay 秒で消す */
export function jimaku(cues: Cue[], t: number): string | undefined {
  let at = -Infinity, text: string | undefined;
  for (const c of cues) { const start = Math.max(c.t, at + CONFIG.jimaku.hold); if (start > t) break; at = start; text = c.text; }
  return t - at < CONFIG.jimaku.stay ? text : undefined;
}
