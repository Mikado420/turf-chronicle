// 1年の記録のまとめ
import type { Mood, Phase, PlayLog, World } from "./types";
import { ME, ownerAt } from "./owner";
import { horseView } from "./view";
import { monthAt } from "./week";

const PHASES: Phase[] = ["prep", "vote", "race", "result"];
const sum = <T>(list: T[], f: (x: T) => number): number => list.reduce((a, x) => a + f(x), 0);
const seconds = (l: PlayLog): number => sum(PHASES, p => l.sec[p] ?? 0);

export function yearRecord(world: World, year: number, no = ME) {
  const owner = ownerAt(world, no), log = world.log.filter(l => l.year === year && l.owner === owner.id);
  const group = (g1: boolean) => {
    const list = log.filter(l => !!l.g1 === g1), per = (v: number) => (list.length ? v / list.length : 0);
    return { weeks: list.length, sec: per(sum(list, seconds)), bet: per(sum(list, l => l.bet)) };
  };
  const bet = sum(log, l => l.bet), points = sum(log, l => l.points - (l.refunds ?? 0));
  return {
    total: sum(log, seconds),
    phases: PHASES.map(phase => ({ phase, sec: sum(log, l => l.sec[phase] ?? 0) })),
    g1: group(true), other: group(false),
    moods: log.filter(l => l.mood).map(l => ({ month: monthAt(l.week), mood: l.mood as Mood })),
    hitRate: points > 0 ? sum(log, l => l.hits ?? 0) / points : null,
    returnRate: bet > 0 ? sum(log, l => l.pay ?? 0) / bet : null,
    horses: Object.values(world.horses).filter(h => h.ownerId === owner.id).map(h => {
      const view = horseView(world, h, false, no), runs = view.records.filter(r => r.year === year && r.status !== "scratch" && r.status !== "exclude");
      return { id: h.id, name: view.name, retired: !!h.retired, runs: runs.length, wins: runs.filter(r => r.place === 1).length, totalRuns: view.starts, totalWins: view.wins, earnings: view.earnings };
    }),
  };
}
