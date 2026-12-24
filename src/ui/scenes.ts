// 開発中の確認用。仮の進み具合を作る（保存はしない）
import { RACES } from "../core/calendar";
import { apply, isFirstWeek, newWorld } from "../game/game";
import { absWeek } from "../game/seed";
import { monthAt, withOdds } from "../game/week";
import type { World } from "../game/types";
import { planWeek } from "../game/entries";
import type { ForecastStart } from "./Forecast";
import type { RaceStart } from "./RaceView";
import type { ResultStart } from "./Result";

interface Scene { screen: "title" | "owner" | "game"; world: World | null; start?: ForecastStart; race?: RaceStart; result?: ResultStart }

/** 重賞が多く、18頭立てのGⅠがある週で、愛馬が出ている状態 */
function raceWeek(): { world: World; own: number } {
  const world = apply(apply(newWorld(1), { type: "newGame", name: "みかど", silk: SILK }), { type: "buy", offer: 0, name: "アサギリロード" });
  const count = (week: number) => RACES.filter(r => r.week === week).length;
  const big = RACES.filter(r => r.grade === "G1" && r.max === 18).sort((a, b) => count(b.week) - count(a.week) || a.week - b.week)[0]!;
  world.week = big.week;
  planWeek(world);
  world.races.forEach(w => withOdds(world, w));
  const main = world.races[world.races.length - 1]!, own = 6;
  const horse = Object.values(world.horses).find(h => h.ownerId === world.owners[0]!.id)!;
  horse.records = world.horses[main.entries[own]!.horseId]!.records;
  main.entries[own] = { horseId: horse.id, weight: main.entries[own]!.weight };
  return { world, own };
}

const SILK = { pattern: 2, base: 3, accent: 4 };

/** 6月の最初の週に、何度か走った愛馬がいる状態 */
function stableWeek(): { world: World; horseId: string } {
  const world = apply(apply(newWorld(1), { type: "newGame", name: "みかど", silk: SILK }), { type: "buy", offer: 0, name: "アサギリロード" });
  while (monthAt(world.week) !== 6 || !isFirstWeek(world)) world.week++;
  const own = Object.values(world.horses).find(h => h.ownerId === world.owners[0]!.id)!;
  const runs = (h: typeof own) => h.records.filter(r => r.status === "ok").length;
  const model = Object.values(world.horses).find(h => h.kind === "fictional" && !h.retired && world.year - h.birthYear === 3 && runs(h) >= 4 && h.records.some(r => r.place === 1))!;
  Object.assign(own, { birthYear: model.birthYear, sex: model.sex, aptitude: model.aptitude, peak: model.peak, records: model.records, earnings: model.earnings, traitsKnown: ["gate"], fatigue: 20, lastRun: absWeek(world) - 3 });
  planWeek(world);
  world.races.forEach(w => withOdds(world, w));
  return { world, horseId: own.id };
}

const STABLE: Record<string, "home" | "pick" | "detail"> = { "愛馬": "home", "愛馬-次走選び": "pick", "愛馬-詳細": "detail" };

export function openScene(name: string): Scene | null {
  if (name === "最初") return { screen: "title", world: null };
  if (name === "馬主になる") return { screen: "owner", world: null };
  const view = STABLE[name];
  if (view) {
    const { world, horseId } = stableWeek();
    return { screen: "game", world, start: { left: 130, page: { view, horseId } } };
  }
  if (name === "牧場") {
    const world = apply(newWorld(1), { type: "newGame", name: "みかど", silk: SILK });
    planWeek(world);
    world.races.forEach(w => withOdds(world, w));
    return { screen: "game", world };
  }
  if (!["予想", "予想-買い目", "予想-取消", "観戦の選択", "レース", "結果", "結果-レース"].includes(name)) return null;
  const { world, own } = raceWeek();
  const main = world.races[world.races.length - 1]!, id = main.race.id;
  main.scratched = []; main.excluded = [];
  world.marks[id] = { [own]: "○", 2: "◎", 10: "▲", 0: "△" };
  if (name === "予想") return { screen: "game", world, start: { detail: 4 } };
  const bet = (type: "win" | "quinella", horses: number[]) => ({ type, horses, amount: 100 });
  world.bets[id] = [bet("win", [2]), bet("quinella", [2, own]), bet("quinella", [2, 10])];
  if (name === "予想-買い目") return { screen: "game", world };
  if (name !== "予想-取消") return afterClose(name, world);
  world.bets[id] = [bet("win", [2]), bet("quinella", [2, own]), bet("quinella", [2, 3])];
  main.scratched = [3];
  main.scratchAt = 140;
  delete main.oddsAfterScratch;
  main.odds = undefined;
  withOdds(world, main);
  return { screen: "game", world, start: { left: 140 } };
}

/** 締め切りより後の画面。レースは ?at=秒 で止める位置を変えられる */
function afterClose(name: string, world: World): Scene {
  let w = apply(world, { type: "close" });
  if (name === "観戦の選択") return { screen: "game", world: w };
  // レースの確認は、愛馬の出るGⅠから
  if (name === "レース") for (const x of w.races.slice(0, -1)) w = apply(w, { type: "watch", raceId: x.race.id, watch: "skip" });
  w = apply(w, { type: "run" });
  if (name === "レース") {
    const at = new URLSearchParams(location.search).get("at");
    return { screen: "game", world: w, race: at === null ? {} : { at: Number(at) } };
  }
  w = apply(w, { type: "shown" });
  return { screen: "game", world: w, result: name === "結果-レース" ? { race: w.races.length - 1 } : {} };
}
