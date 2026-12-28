// 今の倍率の表（大きな賭けが集まった組だけ下げたもの）と、3連単の倍率の足し込み
import { withFriends } from "../core/money";
import { trifectaOdds } from "./entries";
import type { OddsTable, WeekRace, World } from "./types";

/** 買った3連単の組と extra の組の倍率が表になければ、ここで計算して入れる */
export function fillTrifecta(world: World, w: WeekRace, extra: number[][] = []): void {
  const combos = [...world.owners.flatMap(o => o.bets[w.race.id] ?? []).filter(b => b.type === "trifecta").map(b => b.horses), ...extra];
  for (const [od, scratched] of [[w.odds, false], [w.oddsAfterScratch, true]] as const) {
    const missing = od ? combos.filter(h => od.trifecta?.[h.join("-")] === undefined) : [];
    if (missing.length) od!.trifecta = { ...od!.trifecta, ...trifectaOdds(w, world, missing, scratched) };
  }
}

/** scratched=取消を抜いた後の表を使う。なければ元の表 */
export function oddsNow(world: World, w: WeekRace, scratched = true): OddsTable | undefined {
  const od = (scratched && w.oddsAfterScratch) || w.odds;
  return od && withFriends(od, world.owners.flatMap(o => o.bets[w.race.id] ?? []));
}
