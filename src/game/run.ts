import { CONFIG } from "../config";
import { rank } from "../core/calendar";
import { afterRun, afterStop, injuryAfterRace, stepWeek, stopRisk } from "../core/horse";
import { exactAge, tire, type Effort } from "../core/ikusei";
import { injure, kegaAfterRun, kegaAfterStop, wake } from "../core/kega";
import { placesOf, prize } from "../core/money";
import { prepare, simulate } from "../core/sim";
import type { Note, Race, RunRecord } from "../core/types";
import { planWeek } from "./entries";
import { closeKoyomi } from "./koyomi";
import { newYear } from "./rivals";
import { award } from "./imyo";
import { saveKekka } from "./kekka";
import { details } from "./seiseki";
import { runnerOf } from "./tokusei";
import { fated, isRelive, remember, settled } from "./saigen";
import { absWeek, seeded } from "./seed";
import { wakePause } from "./sewa";
import type { RaceResult, WeekRace, World } from "./types";

const NOTES: Note[] = ["bleed", "fib", "demoted", "bump", "hampered", "boxed", "late", "shoe"]; // 重い順。stop と fall は status に入る

/** 前の馬との秒差を着差の文字にする */
export function marginText(sec: number): string {
  const M = CONFIG.margins, m = M.find(x => sec < x[0]);
  if (m) return m[1];
  const n = 2 + Math.floor((sec - M[M.length - 1]![0]) / CONFIG.marginStep + 1e-9);
  return n > CONFIG.marginMax ? "大差" : String(n);
}

/** 取消・除外を抜いて走らせ、番号を元の馬番に戻す。抜けた馬は order に入らず place が null */
export function runRace(w: WeekRace, world: World): RaceResult {
  const n = w.entries.length, alive = w.entries.map((_, i) => i).filter(i => !w.scratched.includes(i) && !w.excluded.includes(i));
  const horses = alive.map(i => world.horses[w.entries[i]!.horseId]!);
  const runners = horses.map((_, k) => runnerOf(world, w, alive[k]!));
  const risk = horses.map(stopRisk);
  const again = isRelive(w, world), input = again ? fated(w, world, alive, runners, risk) : { runners, risk };
  w.input = { ...structuredClone(input), v: 2 };
  const watch = horses.some(h => h.kind === "player"); // 途中の位置が要るのは愛馬の条件だけ
  const raw = simulate(prepare(input.runners, { ...w.race, going: w.going }), w.seed, watch, undefined, { risk: input.risk });
  const res = again ? settled({ ...w, entries: alive.map(i => w.entries[i]!), scratched: [], excluded: [] }, raw) : raw;
  const spread = <T>(v: T[], empty: () => T): T[] => { const a = Array.from({ length: n }, empty); alive.forEach((i, k) => (a[i] = v[k]!)); return a; };
  const back = (k: number) => alive[k]!;

  const margin: string[] = Array(alive.length).fill("");
  let slowest = 0;
  res.order.forEach((k, at) => {
    if (res.status[k] !== "ok") return;
    const t = res.time[k]!, prev = res.order[at - 1];
    if (prev !== undefined) margin[k] = res.ties.some(x => x[0] === prev && x[1] === k) ? "同着" : res.inquiry?.demoted && k === res.inquiry.by ? "降着" : marginText(Math.max(0, t - slowest));
    slowest = Math.max(slowest, t);
  });
  const ok = alive.map((_, k) => k).filter(k => res.status[k] === "ok"), last3fRank = alive.map((_, k) => res.status[k] === "ok" ? 1 + ok.filter(j => res.last3f[j]! < res.last3f[k]!).length : 0);
  return {
    order: res.order.map(back), place: spread(placesOf(res), () => null), time: spread(res.time, () => 0), margin: spread(margin, () => ""),
    last3f: spread(res.last3f, () => 0), last3fRank: spread(last3fRank, () => 0), corners: spread(alive.map((_, k) => res.pos.map(p => p[k]!)), () => []),
    status: spread(res.status, () => "ok"), events: res.events.map(e => ({ ...e, i: back(e.i), ...(e.by !== undefined && { by: back(e.by) }) })),
    inquiry: res.inquiry && { ...res.inquiry, i: back(res.inquiry.i), by: back(res.inquiry.by) }, ties: res.ties.map(([a, b]) => [back(a), back(b)]),
    ...(res.trace && { passed: passed(res.trace, w.race.distance, placesOf(res)).map(back) }),
  };
}

/** 直線の入口では先頭でなく、直線で先頭に立ってから抜かれて負けた馬（toku5_run.mjs と同じ見方：残り320〜30m） */
function passed(trace: { s: Float32Array }[], distance: number, place: (number | null)[]): number[] {
  return place.flatMap((p, k) => {
    if (p === null || p === 1) return [];
    const straight = trace.filter(f => f.s[k]! >= distance - 320 && f.s[k]! < distance);
    const ahead = (f: { s: Float32Array }) => f.s.every((v, j) => j === k || v < f.s[k]!);
    return straight.length && !ahead(straight[0]!) && straight.some(f => f.s[k]! < distance - 30 && ahead(f)) ? [k] : [];
  });
}

/** 結果を全馬に反映する（成績・賞金・疲れ・ケガ・優先出走権） */
export function finishRace(w: WeekRace, world: World, result: RaceResult): void {
  w.result = result;
  remember(w, world);
  const { race } = w, abs = absWeek(world), r = seeded(w.seed, "finish"), I = CONFIG.injury;
  const best = Math.min(...result.order.filter(i => result.place[i] === 1).map(i => result.time[i]!));
  const gap = result.place.filter(p => p === 1).length > 1 ? 0 : Math.min(...result.order.filter(i => (result.place[i] ?? 0) > 1).map(i => result.time[i]!)) - best; // 勝ち馬と、次の馬の秒差
  const more = details(w, world, result, gap);
  saveKekka(world, w, result);
  w.entries.forEach((e, i) => {
    const h = world.horses[e.horseId]!, out = w.scratched.includes(i) ? "scratch" : w.excluded.includes(i) ? "exclude" : null;
    const status: RunRecord["status"] = out ?? result.status[i]!, place = result.place[i]!;
    const note = NOTES.find(k => k === "demoted" ? result.inquiry?.demoted && demotedHorse(result) === i : result.events.some(x => x.i === i && x.type === k));
    h.records.push({
      raceId: race.id, name: race.name, grade: race.grade, year: world.year, week: world.week, surface: race.surface, distance: race.distance, place, status,
      margin: place ? Math.max(0, result.time[i]! - best) : 0, corners: result.corners[i]!, last3f: result.last3f[i]!, last3fRank: result.last3fRank[i]!,
      ...(status === "ok" && note && { note }), ...more[i], ...(h.kind === "player" && e.jockey && { jockey: e.jockey }),
    });
    h.rights = h.rights.filter(x => x !== race.id);
    if (h.nextRace === race.id) delete h.nextRace;
    const own = h.kind === "player";
    if (own && out === "scratch" && !h.resting && !h.retired) { injure(h, "熱発", abs, r); return; } // 休養の返事で取り消した馬は、熱発ではない
    if (out) { h.restUntil = Math.max(h.restUntil, abs + CONFIG.scratchRest); return; }

    // ケガは、疲れを足す前の値で決める
    let rest = 0;
    if (own) {
      if (status === "ok") kegaAfterRun(h, exactAge(h, world.year, world.week), abs, r);
      else kegaAfterStop(h, status === "fall" ? "fall" : "stop", abs, r);
    } else {
      const injury = status === "ok" ? injuryAfterRace(h, r) : afterStop(h, status === "fall" ? "fall" : "stop", r);
      rest = injury.rest;
      if (injury.type === "retire") h.retired = true;
    }
    if (result.events.some(x => x.i === i && x.type === "bleed")) rest = Math.max(rest, I.bleedRest[Math.min(h.bleedCount++, I.bleedRest.length - 1)]!);
    if (result.events.some(x => x.i === i && x.type === "fib")) rest = Math.max(rest, I.fibRest);
    if (rest) h.restUntil = Math.max(h.restUntil, abs + rest);
    if (own) { tire(h, abs, effortOf(race, place, gap)); delete h.tune; }
    else afterRun(h, rank(race.grade) === 1);
    h.lastRun = abs;
    if (place) {
      h.earnings += prize(race.prize1, place, 0).gross;
      if (race.trial && place <= race.trial.top && !h.rights.includes(race.trial.race)) h.rights.push(race.trial.race);
    }
  });
  w.entries.forEach((e, i) => { // 異名は、賞金とケガまで入れてから。このレースで変わった馬は、走る前の異名を残す（本馬場入場で先に見せない）
    const h = world.horses[e.horseId]!, mae = h.title; award(world, h); if (h.title !== mae) (w.maeIna ??= {})[i] = mae ?? "";
  });
}
/** 降着になった馬＝不利を与えた側 */
const demotedHorse = (x: RaceResult) => x.inquiry!.by;

/** 愛馬の走り方。接戦は1・2着の差が小さいとき、楽勝は大きく離して勝ったとき */
function effortOf(race: Race, place: number | null, gap: number): Effort {
  const I = CONFIG.ikusei;
  return { g1: rank(race.grade) === 1, distance: race.distance, close: (place === 1 || place === 2) && gap <= I.close.sec, easy: place === 1 && gap >= I.easy.sec, trip: I.far.includes(race.course) ? 1 : 0 };
}

/** 全馬を、次の週の初めの状態に進める（年と週の数字は変えない）。休止中の愛馬は止めたまま */
export function stepWorld(world: World): void {
  const next = absWeek(world) + 1, r = seeded(world.seed, next, "step");
  for (const h of Object.values(world.horses)) {
    if (h.retired) continue;
    if (h.paused) { wakePause(h, next); continue; }
    const o = h.ownerId ? world.owners.find(x => x.id === h.ownerId) : undefined;
    stepWeek(h, next, r, o && CONFIG.bokujo.facility.walk[o.facilities.ウォーキングマシン]);
    if (h.kind === "player") wake(h, next);
  }
}

/** 倍率なしで1週を終え、次の週へ進める（世界を温めるときと検査に使う） */
export function autoWeek(world: World, races = planWeek(world)): WeekRace[] {
  for (const w of races) finishRace(w, world, runRace(w, world));
  closeKoyomi(world);
  stepWorld(world);
  if (world.week >= 52) newYear(world); else world.week++;
  return races;
}
