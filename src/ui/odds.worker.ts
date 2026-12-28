// 倍率の計算。next=true なら、次の週に進めてから計算する。combos があれば3連単のその組だけ計算する
import { trifectaOdds } from "../game/entries";
import { apply } from "../game/game";
import type { OddsTable, World } from "../game/types";
import { withOdds } from "../game/week";
import { yearsFrom } from "./years";

export interface OddsRequest { world: World; next: boolean; base: string; raceId?: string; combos?: number[][] }
export interface OddsReply { key: string; tables: { raceId: string; odds: OddsTable; oddsAfterScratch?: OddsTable }[]; trifecta?: { raceId: string; odds: Record<string, number>; afterScratch?: Record<string, number> } }

let years: ((year: number) => Promise<void>) | undefined;

const keyOf = (w: World) => `${w.seed}-${w.year}-${w.week}`;

self.onmessage = async (e: MessageEvent<OddsRequest>) => {
  const { raceId, combos } = e.data;
  if (raceId && combos) {
    try { await (years ??= yearsFrom(e.data.base))(e.data.world.year); } catch { return; }
    const w = e.data.world.races.find(x => x.race.id === raceId);
    if (!w) return;
    const trifecta = { raceId, odds: trifectaOdds(w, e.data.world, combos), afterScratch: w.oddsAfterScratch && trifectaOdds(w, e.data.world, combos, true) };
    self.postMessage({ key: keyOf(e.data.world), tables: [], trifecta } satisfies OddsReply);
    return;
  }
  if (e.data.next) try { await (years ??= yearsFrom(e.data.base))(e.data.world.year); } catch { return; } // 読めなければ何も返さない。次の週に進んだあとの注文で計算する
  const world = e.data.next ? apply(e.data.world, { type: "next" }) : e.data.world;
  const tables = world.races.map(w => {
    const { race, odds, oddsAfterScratch } = withOdds(world, w);
    return { raceId: race.id, odds: odds!, oddsAfterScratch };
  });
  const reply: OddsReply = { key: keyOf(world), tables };
  self.postMessage(reply);
};
