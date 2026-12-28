// 倍率の計算。next=true なら、次の週に進めてから計算する
import { apply } from "../game/game";
import type { OddsTable, World } from "../game/types";
import { withOdds } from "../game/week";
import { yearsFrom } from "./years";

export interface OddsRequest { world: World; next: boolean; base: string }
export interface OddsReply { key: string; tables: { raceId: string; odds: OddsTable; oddsAfterScratch?: OddsTable }[] }

let years: ((year: number) => Promise<void>) | undefined;

self.onmessage = async (e: MessageEvent<OddsRequest>) => {
  if (e.data.next) try { await (years ??= yearsFrom(e.data.base))(e.data.world.year); } catch { return; } // 読めなければ何も返さない。次の週に進んだあとの注文で計算する
  const world = e.data.next ? apply(e.data.world, { type: "next" }) : e.data.world;
  const tables = world.races.map(w => {
    const { race, odds, oddsAfterScratch } = withOdds(world, w);
    return { raceId: race.id, odds: odds!, oddsAfterScratch };
  });
  const reply: OddsReply = { key: `${world.seed}-${world.year}-${world.week}`, tables };
  self.postMessage(reply);
};
