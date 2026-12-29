// 世間の評価。人気と倍率は、画面で見える戦績を主に、強さを少しだけ混ぜて決める（ユーザーの指示）。レースの結果には使わない
import { CONFIG } from "../config";
import { ageOf } from "../core/calendar";
import type { Horse, Race, RunRecord } from "../core/types";
import type { WeekRace, World } from "./types";

const H = CONFIG.hyoka;
/** 相手の強さの目安（総合力の点）。条件戦は、昔の名前（4歳新馬、900万下など）からも読む */
function levelOf(r: RunRecord): number {
  const at = H.level[r.grade];
  if (at) return at;
  if (/新馬|未勝利|未出走/.test(r.name)) return H.level.maiden!;
  const man = Number(/(\d+)万/.exec(r.name)?.[1] ?? 0), kachi = /^([123])勝/.exec(r.name)?.[1];
  return kachi ? H.level[`c${kachi}`]! : man ? H.level[man <= 500 ? "c1" : man <= 1000 ? "c2" : "c3"]! : H.level.op!;
}
/** 1走の点。勝てば相手より上、負ければ着差の分だけ下 */
function runPoint(r: RunRecord): number {
  const b = levelOf(r);
  if (!r.place) return b - H.stop;
  return r.place === 1 ? b + H.win + Math.min(r.beat ?? 0, 1) * H.beat : b + H.top - Math.min(r.margin, H.far) * H.sec * 1600 / Math.max(1000, r.distance);
}
/** 戦績から見た点。新しい走りと、今日に近い条件の走りを重く見る。走っていない馬は低く見る */
export function hyokaPoint(h: Horse, race: Pick<Race, "surface" | "distance">, year: number): number {
  const runs = h.records.filter(r => r.status !== "scratch" && r.status !== "exclude"), wins = runs.filter(r => r.place === 1);
  let sum = H.none.weight * (H.none.point + Math.min(2, ageOf(h, year) - 2) * H.none.age), all: number = H.none.weight;
  runs.slice(-H.runs).reverse().forEach((r, k) => {
    const w = H.old ** k * (r.surface === race.surface ? 1 : H.other) * Math.exp(-Math.abs(r.distance - race.distance) / H.distance);
    sum += w * runPoint(r); all += w;
  });
  const big = Math.min(4, wins.reduce((a, r) => a + (H.big[/^(?:G|Jpn)([123])$/.exec(r.grade)?.[1] ?? ""] ?? 0), 0));
  return H.k.recent * (sum / all) + H.k.big * big + H.k.rate * (wins.length / Math.max(3, runs.length)) - (wins.length ? 0 : H.k.zero);
}

/** 強さから出した勝つ割合（base）を、戦績を主にした割合に直す関数。i は出走表の番号の並び */
export function hyokaOf(w: WeekRace, world: World): (base: number[]) => number[] {
  const point = w.entries.map(e => hyokaPoint(world.horses[e.horseId]!, w.race, world.year));
  return base => {
    const z = base.map((b, i) => H.sharp * (point[i]! + H.k.base * Math.log(Math.max(1e-6, b)))), top = Math.max(...z), v = z.map(x => Math.exp(x - top)), all = v.reduce((a, b) => a + b, 0);
    return v.map(x => x / all);
  };
}
