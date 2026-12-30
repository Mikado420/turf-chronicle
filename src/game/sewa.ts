// 愛馬の世話：休養の相談と返事、休止、引退後の道。数字は config.ts の rest・retire
import { CONFIG } from "../config";
import { rank } from "../core/calendar";
import { healthNow, healthStep, tsukareStep } from "../core/ikusei";
import type { Horse, Road } from "../core/types";
import { computeOdds } from "./entries";
import { award } from "./imyo";
import { monthAt } from "./koyomi";
import { say, SODAN } from "./kotoba";
import { absWeek } from "./seed";
import type { Sodan, World } from "./types";
import { isCondition, kesu, nextAbs } from "./yotei";

const R = CONFIG.rest;
export const need = (ok: unknown, message: string): void => { if (!ok) throw new Error(message); };

/** 今週の重賞に、出走馬として入っているか。まだ知らせていない熱発や除外が分からないように、休養の返事で取り消した馬だけを外す */
export const entered = (world: World, h: Horse): boolean => !h.resting && world.races.some(w => w.entries.some(e => e.horseId === h.id));

/** 春と秋の大きなレースを、先週走り終えたか */
function afterBig(h: Horse, abs: number): boolean {
  const last = h.records[h.records.length - 1], [a, b, c, d] = R.big as [number, number, number, number];
  return !!last && last.status === "ok" && absWeek(last) === abs - 1 && /^(G|Jpn)/.test(last.grade) && rank(last.grade) === 1 && ((last.week >= a && last.week <= b) || (last.week >= c && last.week <= d));
}

/** 調教師からの休養の相談。なければ null */
export function sodanOf(world: World, h: Horse): Sodan | null {
  const abs = absWeek(world), asked = h.asked ?? -99;
  if (h.kind !== "player" || h.retired || h.paused || h.restUntil > abs) return null;
  const ask = (kind: Sodan["kind"], weeks: number[]): Sodan => ({ kind, weeks, text: say(SODAN[kind], h.id, abs, kind) });
  if (h.leg && asked <= h.leg.from) return ask("leg", [CONFIG.kega.leg, 0]);
  if (abs - asked < R.again) return null;
  if (afterBig(h, abs)) return ask("big", R.bigWeeks);
  const step = tsukareStep(h.fatigue);
  if (step >= 2) return ask("tired", [R.tired[step - 2]!, 0]);
  const summer = world.week >= R.summer[0]! && world.week <= R.summer[1]!;
  if (summer && (h.traits.includes("夏場が苦手") || healthStep(healthNow(h, abs)) >= 3)) return ask("summer", R.summerWeeks);
  return null;
}

/** 今週の出走を取り消す。倍率の表は、取り消した後の分だけ作り直す */
function withdraw(world: World, h: Horse): void {
  for (const w of world.races) {
    const i = w.entries.findIndex(e => e.horseId === h.id);
    if (i < 0 || w.scratched.includes(i) || w.excluded.includes(i)) continue;
    w.scratched.push(i);
    if (w.odds) w.oddsAfterScratch = computeOdds(w, world).oddsAfterScratch;
  }
}

/** 休養の返事。相談がなくても、馬主から休ませられる。0は休ませない */
export function rest(world: World, h: Horse, weeks: number): void {
  const abs = absWeek(world);
  need(!h.paused, "休止中です");
  need(Number.isInteger(weeks) && weeks >= 0 && weeks <= R.max, `休養は${R.max}週までです`);
  need(weeks > 0 || sodanOf(world, h), "相談はありません");
  need(!h.leg || weeks === 0 || weeks >= CONFIG.kega.leg, `脚元のために、${CONFIG.kega.leg}週は休ませてください`);
  h.asked = abs;
  if (!weeks) return;
  withdraw(world, h);
  const at = nextAbs(world, h), until = Math.max(h.restUntil, abs + weeks);
  delete h.leg;
  const kesareta = (h.yotei ?? []).filter(y => y.abs < until).map(y => y.id), next = h.nextRace;
  if (at === null || isCondition(next!) || at < until) { delete h.nextRace; if (next && !isCondition(next)) kesareta.unshift(next); } // 休みが明けてから走るレースは、予定のまま
  if (h.yotei) h.yotei = h.yotei.filter(y => y.abs >= until);
  if (!h.nextRace && h.yotei?.length) h.nextRace = h.yotei.shift()!.id;
  if (!h.yotei?.length) delete h.yotei;
  if (kesareta.length) h.kuzure = kesareta.map(id => ({ id, why: "kyuyo" as const })); else delete h.kuzure;
  h.resting = true;
  h.restUntil = Math.max(h.restUntil, abs + weeks);
  if (!world.answered.includes(h.id)) world.answered.push(h.id);
}

/** 休止。愛馬の時間を止める */
export function pause(world: World, h: Horse, weeks: number = R.pauseMax): void {
  const abs = absWeek(world);
  need(!h.paused, "もう休止しています");
  need(!entered(world, h), "今週は出走します");
  need(Number.isInteger(weeks) && weeks > 0 && weeks <= R.pauseMax, `休止は${R.pauseMax}週までです`);
  stopClock(h, abs, weeks);
}
/** 確かめずに止める。留守の馬主の愛馬は、週の終わりにこれで止める */
export function stopClock(h: Horse, abs: number, weeks: number = R.pauseMax): void {
  delete h.nextRace; kesu(h);
  h.paused = { from: abs, to: abs + weeks };
}
/** 休止中の馬を、いま戻したときの年齢。wait=年をとらずに戻せるまでの週（0ならいま） */
export function comeback(h: Horse, abs: number): { age: number; wait: number } {
  const from = h.paused!.from, week = (x: number) => ((x - 1) % 52) + 1;
  return { age: Math.floor((abs - 1) / 52) - h.birthYear - Math.floor((abs - from) / 52), wait: Math.max(0, week(from) - week(abs)) };
}

/** 休止を終える。止まっていた週の分だけ、休みや間隔の週をずらす。年は、止めていた52週ごとに1つ戻す */
export function resume(h: Horse, abs: number): void {
  const from = h.paused!.from, n = abs - from;
  h.lastRun += n;
  if (h.restUntil > from) h.restUntil += n;
  if (h.asked !== undefined) h.asked += n;
  if (h.leg) h.leg.from += n;
  h.birthYear += Math.floor(n / 52);
  delete h.paused;
}
export const wakePause = (h: Horse, abs: number): void => { if (h.paused!.to <= abs) resume(h, abs); };

/** その馬にとっての年と週。休止中は、止めたときのまま */
export const clockOf = (world: World, h: Horse): [number, number] => h.paused ? [Math.floor((h.paused.from - 1) / 52), ((h.paused.from - 1) % 52) + 1] : [world.year, world.week];
/** 今の年齢 */
export const ageNow = (world: World, h: Horse): number => h.fixedAge ?? clockOf(world, h)[0] - h.birthYear;

const gradedWin = (h: Horse) => h.records.some(r => r.place === 1 && /^(G|Jpn)/.test(r.grade));

/** 引退したら選べる道。先頭がおすすめ */
export function roadsOf(world: World, h: Horse): Road[] {
  const mares = world.owners.find(o => o.id === h.ownerId)?.mares.length ?? 0;
  if (h.sex === "male" && gradedWin(h)) return ["stud", "merit"];
  if (h.sex === "female" && mares < CONFIG.stable.mares) return ["mare", "merit"];
  return ["merit"];
}

/** 引退した馬に道を付ける。繁殖は4歳の5月から。4月末までの引退なら、その年から */
export function giveRoad(world: World, h: Horse, road: Road = roadsOf(world, h)[0]!): void {
  h.road = road;
  delete h.nextRace; kesu(h); delete h.resting; delete h.paused;
  if (road === "merit") return;
  const C = CONFIG.retire, year = monthAt(world.week) <= C.breedMonth ? world.year : world.year + 1;
  h.breed = { from: Math.max(year, h.birthYear + C.breedAge), to: null };
  if (road === "mare") world.owners.find(o => o.id === h.ownerId)!.mares.push(h.id);
}

/** 馬主が決める引退 */
export function retire(world: World, h: Horse, road?: Road): void {
  need(!entered(world, h), "今週は出走します");
  need(!road || roadsOf(world, h).includes(road), "その道には進めません");
  if (h.paused) resume(h, absWeek(world));
  h.retired = true;
  giveRoad(world, h, road);
  award(world, h);
}
