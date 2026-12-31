// 中継に渡すレース：観戦の位置（replay.ts）を、中継の部品が読む形に直す。出ていない馬は入れない
import { trainerName } from "./hito";
import { nameOfHorse } from "./bokujo-gamen";
import { smooth, stoppedAt, type Replay } from "./replay";
import type { RunRecord } from "../core/types";
import type { World } from "./types";
import type { RaceView } from "./view";

/** 1コマ＝[進んだ距離, 内からの距離, 速さ]。並びは H と同じ */
export type TvFrame = [number[], number[], number[]];
export interface TvHorse {
  no: number; name: string; pop: number; odds: number; sex: "male" | "female"; gelding: boolean; age: number; weight: number; jockey: string;
  bw: number; bd?: number; last?: [string, number]; runs: number; wins: number; trainer: string; sire: string; dam: string;
}
export interface TvRace {
  race: RaceView["race"]; D: number; fps: number; F: TvFrame[]; H: TvHorse[]; order: number[]; time: number[];
  /** 止まった馬がいるときだけ、本当の位置と、もう映さない馬かを返す */
  halt?: (t: number, s: number[], d: number[], v: number[]) => { s: number[]; d: number[]; v: number[]; out: (0 | 1 | 2)[] };
  gone?: (t: number, i: number) => boolean;
}
const FPS = 20;
export const TV_AFTER = 16; // ゴールのあとに見せる秒

/** 札に出す馬体重。now（いま見せるレース）の結果が先に入っていると、h.body はもう走ったあとの値なので、レースの日の記録から出す。増減は前走の体重と比べる。前走の体重が無ければ、結果といっしょに残した増減を使う */
export function bataiju(h: { body: number; bodyDiff: number; records: RunRecord[] }, now?: RunRecord): { bw: number; bd?: number } {
  if (now?.body === undefined) return { bw: h.body, bd: h.bodyDiff };
  const at = h.records.indexOf(now), prev = h.records.slice(0, at).reverse().find(x => x.status !== "scratch" && x.status !== "exclude");
  const bd = prev?.body !== undefined ? now.body - prev.body : now.bodyDiff;
  return { bw: now.body, ...(bd !== undefined && { bd }) };
}

export function tvRace(world: World, view: RaceView, r: Replay): TvRace {
  const A = r.alive, pick = (a: number[]) => A.map(i => a[i]!), stopped = A.filter(i => r.status[i] !== "ok");
  const last = Math.max(...A.filter(i => r.status[i] === "ok").map(i => r.time[i]!)), first = Math.min(...A.filter(i => r.status[i] === "ok").map(i => r.time[i]!));
  const F: TvFrame[] = [];
  for (let k = 0, n = Math.ceil((first + TV_AFTER + 3) * FPS); k < n; k++) {
    const p = smooth(r, k / FPS - 1), t = k / FPS - 1;
    // 止まった馬は、カメラが引っぱられないように、群れの後ろにいることにしておく（映す所は halt が直す）
    if (stopped.length) { const tail = Math.min(...A.filter(i => r.status[i] === "ok").map(i => p.s[i]!)); for (const i of stopped) if (stoppedAt(r, i, t) !== null) p.s[i] = Math.max(p.s[i]!, tail - 1.5); }
    F.push([pick(p.s), pick(p.d), pick(p.v)]);
  }
  const H = A.map((i): TvHorse => {
    const e = view.entries[i]!, h = e.horse, raw = world.horses[h.id]!, own = world.owners.find(o => o.id === raw.ownerId), now = h.records.find(x => x.raceId === view.race.id && x.year === world.year && x.week === world.week), prev = [...h.records].reverse().find(x => x.place !== null && x !== now); // now=いま見せるレース。結果が先に入っているので、札には出さない
    return {
      no: e.n, name: h.name, pop: e.odds?.pop ?? 1, odds: e.odds?.win ?? 0, sex: raw.sex === "female" ? "female" : "male", gelding: h.sex !== "牡" && h.sex !== "牝", age: h.age, weight: e.weight, jockey: e.jockey ?? e.sub ?? "",
      ...bataiju(h, now), ...(prev && { last: [prev.name, prev.place!] as [string, number] }), runs: h.starts - (now && now.place !== null ? 1 : 0), wins: h.wins - (now?.place === 1 ? 1 : 0), trainer: trainerName(raw.trainerId ?? ""),
      sire: nameOfHorse(world, raw.sireId) || own?.sires?.[h.id] || "", dam: nameOfHorse(world, raw.damId),
    };
  });
  return {
    race: view.race, D: r.D, fps: FPS, F, H, order: r.order.map(i => A.indexOf(i)), time: A.map(i => (r.status[i] === "ok" ? r.time[i]! : last + 99)),
    ...(stopped.length && {
      gone: (t: number, i: number) => stoppedAt(r, A[i]!, t) !== null,
      halt: (t: number, s: number[], d: number[], v: number[]) => {
        const p = smooth(r, t), out = A.map((i): 0 | 1 | 2 => (stoppedAt(r, i, t) === null ? 0 : r.status[i] === "fall" ? 2 : 1));
        return { s: s.map((x, k) => (out[k] ? p.s[A[k]!]! : x)), d: d.map((x, k) => (out[k] ? p.d[A[k]!]! : x)), v: v.map((x, k) => (out[k] ? p.v[A[k]!]! : x)), out };
      },
    }),
  };
}
