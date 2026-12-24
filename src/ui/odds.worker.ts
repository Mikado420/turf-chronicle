// 倍率の計算。next=true なら、次の週に進めてから計算する
import { apply } from "../game/game";
import type { OddsTable, World } from "../game/types";
import { withOdds } from "../game/week";

export interface OddsRequest { world: World; next: boolean }
export interface OddsReply { key: string; tables: { raceId: string; odds: OddsTable; oddsAfterScratch?: OddsTable }[] }

self.onmessage = (e: MessageEvent<OddsRequest>) => {
  const world = e.data.next ? apply(e.data.world, { type: "next" }) : e.data.world;
  const tables = world.races.map(w => {
    const { race, odds, oddsAfterScratch } = withOdds(world, w);
    return { raceId: race.id, odds: odds!, oddsAfterScratch };
  });
  const reply: OddsReply = { key: `${world.seed}-${world.year}-${world.week}`, tables };
  self.postMessage(reply);
};
