// 中継の字幕を、出す時刻の順に作る
import lines from "../data/lines.json";
import { rng } from "../core/sim";
import { standings, timeAt, type Replay } from "./replay";

export interface Cue { t: number; text: string }

// lines.json の race.* にその場面の文がないときの予備
const SPARE: Record<string, string[]> = {
  start: ["スタートしました", "各馬いっせいに飛び出しました"],
  lead: ["先頭は{h}、続いて{b}", "{h}がハナを切ります"],
  mid: ["中間地点、先頭は{h}", "流れの中で{h}が引っ張ります"],
  corner: ["第3コーナー、{h}が先頭", "各馬の動きが出てきました。先頭は{h}"],
  straight: ["さあ直線、{h}が先頭", "直線に向いて{h}、追う{b}"],
  last: ["残り200、{h}が粘る、{b}が迫る", "残り200を切って{h}"],
  goal: ["{h}、先頭でゴールイン", "勝ったのは{h}"],
  late: ["{h}、出遅れました", "{h}は出脚がつきません"],
  boxed: ["{h}は前が塞がっています", "{h}、進路がありません"],
  bump: ["{h}と{b}がぶつかりました", "{h}、接触があります"],
  hampered: ["{h}の進路が狭くなりました", "{h}、不利を受けました"],
  shoe: ["{h}、落鉄のようです", "{h}の蹄鉄が外れた模様です"],
  stop: ["{h}、競走を中止しました"],
  fall: ["{h}、落馬しました"],
};
const DATA = lines.race as unknown as Record<string, string | string[] | undefined>;

/** used は場面ごとに直前に使った文。レースをまたいで渡すと、同じ文が続かない */
export function captions(r: Replay, seed: number, name: (i: number) => string, used: Record<string, string>): Cue[] {
  const rand = rng(seed), out: Cue[] = [];
  const say = (key: string, t: number, h?: number, b?: number) => {
    const all = [DATA[key] ?? SPARE[key] ?? []].flat();
    const list = all.length > 1 ? all.filter(x => x !== used[key]) : all;
    const text = list[Math.floor(rand() * list.length)];
    if (!text) return;
    used[key] = text;
    out.push({ t, text: text.replaceAll("{h}", h === undefined ? "" : name(h)).replaceAll("{b}", b === undefined ? "" : name(b)) });
  };
  const scene = (key: string, t: number) => { const [h, b] = standings(r, t); say(key, t, h, b); };
  const half = timeAt(r, r.D / 2), turn = timeAt(r, r.corner3), line = timeAt(r, r.corner4), near = timeAt(r, r.D - 200);
  say("start", 0);
  scene("lead", Math.min(half / 2, 12));
  scene("mid", half);
  if (turn > half + 4) scene("corner", turn);
  scene("straight", line);
  if (near > line + 3) scene("last", near);
  const winner = standings(r, r.end)[0];
  if (winner !== undefined) say("goal", r.time[winner]!, winner);
  for (const e of r.events) if (e.type !== "bleed" && e.type !== "fib") say(e.type, e.t, e.i, e.by);
  return out.sort((a, b) => a.t - b.t);
}
