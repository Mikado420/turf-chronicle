// 次走の候補と点数（調教師の考え）。能力を使うが、返すのはレースと理由の種類だけ
import { CONFIG } from "../config";
import { ageOf, classOf, conditionRaces, eligible, monthOf, racesOfWeek, wins } from "../core/calendar";
import { statsNow } from "../core/horse";
import type { Horse, Race } from "../core/types";
import { absWeek } from "./seed";
import type { World } from "./types";

export type Reason = "fit" | "short" | "far" | "near" | "surface" | "strong" | "easy" | "trial" | "rest";
export interface Choice { race: Race; ahead: number; score: number; reason: Reason }

const DEBUT_MONTH = 6; // 2歳は6月から

/** 次の週から1年先までの、出られるレース。点が小さいほどおすすめ */
export function choices(world: World, h: Horse): Choice[] {
  if (h.retired || h.paused) return [];
  const abs = absWeek(world), stats = Object.values(statsNow(h, world.year, world.week)), level = stats.reduce((a, b) => a + b, 0) / stats.length;
  const { minDistance, maxDistance } = h.aptitude, center = (minDistance + maxDistance) / 2, out: Choice[] = [];
  const conditions = wins(h) > 3 ? [] : conditionRaces().filter(r => r.grade === classOf(h)); // 4勝したら重賞だけ
  for (let ahead = 1; ahead <= 52; ahead++) {
    const week = ((world.week - 1 + ahead) % 52) + 1, year = world.year + (world.week + ahead > 52 ? 1 : 0);
    if (abs + ahead < h.restUntil) continue;
    const graded = racesOfWeek(week);
    // 条件戦は次の週の分だけ（次走にはレースの番号しか残らないため）
    for (const race of ahead === 1 ? [...graded, ...conditions.map(c => ({ ...c, week, label: graded[0]?.label ?? c.label }))] : graded) {
      if (!eligible(h, race, year) || (ageOf(h, year) === 2 && graded[0] && monthOf(graded[0]) < DEBUT_MONTH)) continue;
      const since = abs + ahead - h.lastRun, rest = 5 + Math.max(0, h.fatigue - CONFIG.ikusei.steps[0]!) / 6;
      const gap = CONFIG.classLevel[race.grade]! - level, off = 1 - h.aptitude[race.surface], far = race.distance - center;
      const inRange = race.distance >= minDistance && race.distance <= maxDistance;
      const score = Math.abs(far) / 200 + (inRange ? 0 : 6) + off * 40 + Math.max(0, rest - since) * 1.5 + ahead * 0.25 + (gap > 0 ? gap * 0.8 : -gap * 0.2);
      const reason: Reason = off > 0.05 ? "surface" : !inRange ? (far > 0 ? "far" : "short") : gap > 4 ? "strong" : race.trial ? "trial" : gap < -6 ? "easy" : ahead <= 2 ? "near" : "fit";
      out.push({ race, ahead, score, reason });
    }
  }
  return out.sort((a, b) => a.score - b.score || a.ahead - b.ahead || a.race.id.localeCompare(b.race.id));
}
