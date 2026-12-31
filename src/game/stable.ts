// 愛馬・牧場の画面に渡す形。疲れなどの隠す値は、警告の有無と言葉にして返す
import { CONFIG } from "../config";
import lines from "../data/lines.json";
import { raceById } from "../core/calendar";
import { stepWeek } from "../core/horse";
import { tsukareStep } from "../core/ikusei";
import { wake } from "../core/kega";
import type { Horse, Race } from "../core/types";
import { isFirstWeek } from "./game";
import { monthAt } from "./koyomi";
import { seichoText } from "./kotoba";
import { choices, type Reason } from "./next";
import { ME, mine } from "./owner";
import { absWeek, mix } from "./seed";
import { clockOf, sodanOf } from "./sewa";
import type { World } from "./types";
import { recommend } from "./view";
import { auOf, isCondition, nextAbs, type Au } from "./yotei";

const SHORT: Record<Reason, string> = { fit: "条件が合います", short: "距離が少し短め", far: "距離が少し長め", near: "間隔が手頃です", surface: "馬場が不安です", strong: "相手が強いです", easy: "勝ちを狙えます", trial: "前哨戦に向きます", rest: "休ませたいです" };
const weekAt = (world: World, ahead: number) => ((world.week - 1 + ahead) % 52) + 1;

/** 返事が要るか。休養の相談がある馬、次走が決まっていない馬、月の最初の週 */
export function needsAnswer(world: World, horseId: string): boolean {
  const h = world.horses[horseId]!;
  if (world.answered.includes(h.id)) return false;
  if (h.kuzure || sodanOf(world, h)) return true;
  if (!choices(world, h).length) return false;
  return !h.nextRace || (isFirstWeek(world) && !isCondition(h.nextRace) && !h.yotei); // 先まで組んである馬は、月の初めに聞かない
}

export const waiting = (world: World, no = ME): number => {
  const o = world.owners[no];
  return o ? mine(world, o).filter(h => needsAnswer(world, h.id)).length : 0;
};

/** そのレースのころに疲れが残りそうか */
function tiredAt(world: World, h: Horse, ahead: number): boolean {
  const c = { ...h }, abs = absWeek(world);
  for (let i = 1; i <= ahead; i++) { stepWeek(c, abs + i, () => 0.5); wake(c, abs + i); }
  return tsukareStep(c.fatigue) >= 2;
}

export interface Plan { race: Race; week: number; reason: string; warn: boolean }

/** 決まっている次走。条件戦は、返事をした週の次の週に走る */
export function planned(world: World, horseId: string): Plan | null {
  const h = world.horses[horseId]!, race = h.nextRace ? raceById(h.nextRace) : undefined;
  if (!race) return null;
  const ahead = nextAbs(world, h)! - absWeek(world);
  return { race, week: weekAt(world, ahead), reason: "予定どおりです", warn: tiredAt(world, h, ahead) };
}

/** 愛馬の画面の次走（3つまで）。決まっていればそれを先頭にする */
export function nextRows(world: World, horseId: string): Plan[] {
  const h = world.horses[horseId]!;
  const rows = choices(world, h).slice(0, 3).map(c => ({ race: c.race, week: weekAt(world, c.ahead), reason: SHORT[c.reason], warn: tiredAt(world, h, c.ahead) }));
  const now = planned(world, horseId);
  return now ? [now, ...rows.filter(r => r.race.id !== now.race.id)].slice(0, 3) : rows;
}

export interface Pick { race: Race; ahead: number; week: number; recommended: boolean; gap: number | null; hasRight: boolean; trial: { name: string; top: number } | null; text: string; warn: boolean; /** この馬に合うか */ au: Au; joken: boolean }

/** 次走選びの一覧（早い順） */
export function picks(world: World, horseId: string): Pick[] {
  const h = world.horses[horseId]!, ran = h.records.some(r => r.status !== "scratch" && r.status !== "exclude");
  const top = recommend(world, horseId), all = choices(world, h);
  return all.map(c => {
    const target = c.race.trial && raceById(c.race.trial.race);
    const text = top.find(t => t.race.id === c.race.id && t.ahead === c.ahead)?.text;
    const said = lines.next[c.reason] as string | string[];
    const word = Array.isArray(said) ? said[(mix(horseId, c.race.id) >>> 0) % said.length]! : said;
    return {
      race: c.race, ahead: c.ahead, week: weekAt(world, c.ahead), recommended: !!text,
      gap: ran ? Math.max(0, absWeek(world) + c.ahead - h.lastRun - 1) : null, hasRight: h.rights.includes(c.race.id),
      trial: target ? { name: target.name, top: c.race.trial!.top } : null,
      text: text ?? word.replace("{g}", target ? target.name : c.race.name), warn: tiredAt(world, h, c.ahead), au: auOf(h, c.race), joken: isCondition(c.race.id),
    };
  }).sort((a, b) => a.ahead - b.ahead);
}

/** 調教師の見立て（距離と、今の成長） */
export function outlook(world: World, horseId: string): string {
  const h = world.horses[horseId]!, a = h.aptitude, [year, week] = clockOf(world, h);
  const surface = a.turf > a.dirt ? "芝向きです。" : a.dirt > a.turf ? "ダート向きです。" : "芝もダートもこなせます。";
  return `距離は${a.minDistance}〜${a.maxDistance}mが合いそうです。${surface}${seichoText(h, year, week)}`;
}

/** 牧場の馬が次に入れ替わるまでの週 */
export const marketWeeks = (world: World): number => { let w = world.week + 1; while (w <= 52 && monthAt(w) === monthAt(world.week)) w++; return w - world.week; };
