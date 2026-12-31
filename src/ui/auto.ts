// 開発中の確認用。決まった方針（上手＋毎週1番人気に100枚）で weeks 週を自動で進める
import { playWeek, start } from "../../tools/player";
import { betLimit } from "../core/money";
import { ownerAt } from "../game/owner";
import { apply } from "../game/game";
import type { World } from "../game/types";
import { withOdds } from "../game/week";

export function autoYear(seed: number, weeks = 52): World {
  let world = start(seed);
  for (let i = 0; i < weeks; i++) {
    const last = world.races[world.races.length - 1], amount = Math.min(100, betLimit(ownerAt(world).medals));
    if (last && amount >= 100) {
      const w = withOdds(world, last), fav = w.odds!.pop.indexOf(1);
      if (fav >= 0 && !w.excluded.includes(fav)) world = apply(world, { type: "bet", raceId: w.race.id, bets: [{ type: "win", horses: [fav], amount }] });
    }
    world = playWeek(world, "上手");
  }
  return world;
}
