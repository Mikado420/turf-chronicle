// 自動で遊ぶ4つの方針。テストと npm run sim で使う
import { CONFIG } from "../src/config";
import { betLimit } from "../src/core/money";
import { apply, isFirstWeek, newWorld } from "../src/game/game";
import { choices } from "../src/game/next";
import type { World } from "../src/game/types";
import { free, mine, ownerAt, slotsOf } from "../src/game/owner";
import { withOdds } from "../src/game/week";

export const POLICIES = ["何もしない", "1番人気に50%", "毎回出す", "上手"] as const;
export type Play = (typeof POLICIES)[number];

export const start = (seed: number): World => apply(newWorld(seed), { type: "newGame", name: "テスト", silk: { pattern: 0, base: 0, accent: 1 } });

/** 空きがあれば2歳を買う。上手は3,000枚に近い馬、ほかは一番安い馬 */
function shop(world: World, play: Play): World {
  const o = ownerAt(world);
  if (mine(world, o).length + (o.colts?.length ?? 0) >= slotsOf(o)) return world;
  const can = o.market.slice(0, 3).map((x, i) => ({ i, price: x.price })).filter(x => x.price <= free(o)).sort((a, b) => (play === "上手" ? b.price - a.price : a.price - b.price))[0];
  return can ? apply(world, { type: "buy", offer: can.i, name: `テスト${"アイウエオカキクケコ"[Math.floor(world.week / 10)]}${"サシスセソタチツテト"[world.week % 10]}${"ナニヌネノ"[world.year % 5]}` }) : world;
}

function prepare(world: World, play: Play): World {
  world = shop(world, play);
  if (play === "毎回出す" || play === "上手") for (const h of mine(world, ownerAt(world))) {
    const list = choices(world, h);
    // 毎回出すは、一番早く出られるレースを選ぶ
    const top = play === "毎回出す" ? [...list].sort((a, b) => a.ahead - b.ahead || a.score - b.score)[0] : list[0];
    const go = play === "毎回出す" || h.fatigue <= CONFIG.fatigue.start;
    if (play === "毎回出す" && h.nextRace) continue;
    world = apply(world, { type: "answer", horseId: h.id, next: go ? (h.nextRace ?? top?.race.id ?? null) : null, ...(play === "上手" && isFirstWeek(world) && { policy: "aim" as const }) }); // 上手は月の始めに「次走に合わせる」を選ぶ
  }
  if (play === "1番人気に50%" && world.races.length) {
    const w = withOdds(world, world.races[world.races.length - 1]!), fav = w.odds!.pop.indexOf(1);
    const amount = betLimit(ownerAt(world).medals);
    if (fav >= 0 && !w.excluded.includes(fav)) world = apply(world, { type: "bet", raceId: w.race.id, bets: [{ type: "win", horses: [fav], amount }] });
  }
  return world;
}

/** 1週遊ぶ */
export function playWeek(world: World, play: Play): World {
  world = prepare(world, play);
  for (const type of ["close", "run", "shown", "next"] as const) world = apply(world, { type });
  return world;
}
