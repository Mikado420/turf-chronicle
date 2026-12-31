// 1走の、画面に見えるくわしい成績（異名と特性の条件に使う）
import { frame, rank } from "../core/calendar";
import type { Horse, Note, RunMore } from "../core/types";
import { oddsNow } from "./baken";
import { MEIBA } from "./data";
import type { RaceResult, WeekRace, World } from "./types";

const STARS = new Set(MEIBA.filter(m => m.futatsuna).map(m => m.id));
export const SANKAN = [["皐月賞", "日本ダービー", "菊花賞"], ["桜花賞", "オークス", "秋華賞"]];
export const isTriple = (h: Horse): boolean => SANKAN.some(set => set.every(name => h.records.some(r => r.place === 1 && r.name === name)));
const lastRun = (h: Horse) => h.records.filter(r => r.status !== "scratch" && r.status !== "exclude").at(-1);
const wonG1 = (h: Horse) => h.records.some(r => r.place === 1 && rank(r.grade) === 1 && /^(G|Jpn)/.test(r.grade));

/** 馬番ごとの、くわしい成績。成績を書き込む前に呼ぶ。コースの一番時計（world.best）も新しくする */
export function details(w: WeekRace, world: World, result: RaceResult, gap: number): RunMore[] {
  const { race } = w, graded = /^(G|Jpn)/.test(race.grade), odds = oddsNow(world, w);
  const ran = w.entries.map((_, i) => !w.scratched.includes(i) && !w.excluded.includes(i));
  const horses = w.entries.map(e => world.horses[e.horseId]!), place = result.place;
  const winner = place.indexOf(1), key = `${race.course}|${race.surface}|${race.distance}`;
  const time = winner < 0 ? undefined : result.time[winner]!, old = world.best?.[key];
  const record = time !== undefined && old !== undefined && time < old;
  if (time !== undefined && (old === undefined || time < old)) (world.best ??= {})[key] = time;
  const field = ran.filter(Boolean).length;
  return w.entries.map((_, i) => {
    if (!ran[i]) return {};
    const h = horses[i]!, p = place[i] ?? null, win = p === 1, corners = result.corners[i]!;
    const others = horses.map((x, k) => ({ x, k })).filter(o => o.k !== i && ran[o.k]);
    const notes: Note[] = result.events.flatMap(x => (x.i === i && x.type !== "stop" && x.type !== "fall" && x.type !== "stray" && x.type !== "fade" && x.type !== "pull" ? [x.type] : []));
    if (result.inquiry?.demoted && result.inquiry.by === i) notes.push("demoted");
    return {
      course: race.course, going: w.going, field, waku: frame(i + 1, w.entries.length), body: h.body, ...(lastRun(h)?.body === undefined && { bodyDiff: h.bodyDiff }), // 前走の体重が残っていない馬（過去を書き足した架空馬）は、増減も残す
     
      ...(odds?.pop[i] && { pop: odds.pop[i], odds: odds.win[i] }),
      ...(notes.length && { notes: [...new Set(notes)] }),
      ...(win && { beat: gap }), ...(win && record && { record }),
      ...(result.ties.some(t => t.includes(i)) && { tie: true }),
      ...(h.pref >= 3.5 && corners.length && corners.every(c => c === 1) && { oonige: true }),
      ...(p !== null && p <= 3 && { top: others.filter(o => (place[o.k] ?? 99) <= 3).map(o => o.x.id) }),
      ...(!win && winner >= 0 && { winner: horses[winner]!.id }),
      ...(win && graded && { over: others.map(o => o.x.id) }),
      ...(win && graded && others.some(o => STARS.has(o.x.id)) && { stars: true }),
      ...(win && others.some(o => odds?.pop[o.k] === 1 && wonG1(o.x)) && { fav: true }),
      ...(win && others.some(o => isTriple(o.x)) && { triple: true }),
      ...(result.passed?.includes(i) && { passed: true }),
    };
  });
}
