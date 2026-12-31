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

/** 締め切りのあとの倍率と人気。全員が賭けた分だけ下がっている。取消があれば、抜いた後の表 */
export function oddsNow(world: World, w: WeekRace): OddsTable | undefined {
  const od = w.oddsAfterScratch ?? w.odds, now = od && withFriends(od, world.owners.flatMap(o => o.bets[w.race.id] ?? []), w.race.grade);
  if (!od || !now || now.win === od.win) return now;
  // 単勝の倍率が動いたら、人気も付け直す。同じ倍率なら元の順。抜けた馬は 0 のまま
  const { win } = now, order = win.map((_, i) => i).filter(i => win[i]).sort((a, b) => win[a]! - win[b]! || od.pop[a]! - od.pop[b]!);
  return { ...now, pop: win.map((o, i) => (o ? order.indexOf(i) + 1 : 0)) };
}
