// 1手ごとの進行。apply は渡された world を変えず、新しい world を返す
import { CONFIG } from "../config";
import { conditionRaces } from "../core/calendar";
import { betLimit } from "../core/money";
import type { Bet } from "../core/types";
import { planWeek } from "./entries";
import { refreshMarket } from "./market";
import { choices } from "./next";
import { makeWorld } from "./rivals";
import { autoWeek } from "./run";
import { absWeek } from "./seed";
import type { Action, Owner, World } from "./types";
import { closeWeek, endWeek, mine, monthAt, payOut, startWeek } from "./week";

export const newWorld = (seed: number): World => makeWorld(seed);

/** 月の最初の週か */
export const isFirstWeek = (world: World): boolean => world.week === 1 || monthAt(world.week) !== monthAt(world.week - 1);

/** 月の最後の週か */
export const isLastWeek = (world: World): boolean => world.week >= 52 || monthAt(world.week + 1) !== monthAt(world.week);

const need = (ok: unknown, message: string): void => { if (!ok) throw new Error(message); };

function newGame(world: World, name: string, silk: Owner["silk"]): void {
  need(!world.owners.length, "もう始まっています");
  for (let i = 0; i < 52; i++) autoWeek(world, planWeek(world)); // ライバルだけの1年。画面の「1年目」は year 2
  const owner: Owner = { id: "o1", name, silk, medals: CONFIG.medal.start, keep: {}, slots: CONFIG.stable.slots, market: [] };
  world.owners = [owner];
  refreshMarket(world, owner, true);
  startWeek(world, false);
}

function buy(world: World, offer: number, name: string): void {
  const o = world.owners[0]!, x = o.market[offer];
  need(x, "その馬はいません");
  need(mine(world, o).length < o.slots, "厩舎に空きがありません");
  need(o.medals >= x!.price, "メダルが足りません");
  need(/^[ァ-ヴー]{2,9}$/.test(name), "馬名はカタカナ2〜9文字です");
  need(!Object.values(world.horses).some(h => h.name === name), "同じ名前の馬がいます");
  o.medals -= x!.price;
  o.market.splice(offer, 1);
  world.horses[x!.horse.id] = { ...x!.horse, name, ownerId: o.id, price: x!.price, policy: "slow", lastRun: absWeek(world) - CONFIG.fatigue.idleGap };
  o.keep[x!.horse.id] = 0;
  (o.sires ??= {})[x!.horse.id] = x!.sire;
}

function bet(world: World, raceId: string, bets: Bet[]): void {
  const w = world.races.find(x => x.race.id === raceId);
  need(w, "そのレースはありません");
  for (const b of bets) {
    need(b.amount >= CONFIG.medal.minBet && b.amount % 10 === 0, "賭けは10枚刻みです");
    need(b.horses.length === (b.type === "quinella" ? 2 : 1) && new Set(b.horses).size === b.horses.length, "買い目が正しくありません");
    need(b.horses.every(i => Number.isInteger(i) && i >= 0 && i < w!.entries.length), "その馬は買えません");
  }
  const others = Object.entries(world.bets).filter(([id]) => id !== raceId).flatMap(([, v]) => v);
  need([...others, ...bets].reduce((a, b) => a + b.amount, 0) <= betLimit(world.owners[0]!.medals), "上限を超えています");
  if (bets.length) world.bets[raceId] = bets;
  else delete world.bets[raceId];
}

export function apply(world: World, action: Action): World {
  const next = structuredClone(world);
  const phase = (p: World["phase"]) => need(next.owners.length && next.phase === p, "今はできません");
  if (action.sec && next.owners.length) (next.sec ??= {})[next.phase] = (next.sec[next.phase] ?? 0) + action.sec;
  switch (action.type) {
    case "newGame": newGame(next, action.name, action.silk); break;
    case "buy": phase("prep"); buy(next, action.offer, action.name); break;
    case "mark": {
      phase("prep");
      const marks = (next.marks[action.raceId] ??= {});
      if (action.mark) marks[action.n] = action.mark;
      else delete marks[action.n];
      break;
    }
    case "bet": phase("prep"); bet(next, action.raceId, action.bets); break;
    case "answer": {
      phase("prep");
      const h = next.horses[action.horseId];
      need(h && h.ownerId === next.owners[0]!.id && !h.retired, "その馬はいません");
      if (action.policy && action.policy !== h!.policy) {
        // 方針は月の最初だけ方針を変えられる。買ったばかりの馬も決められる
        need(isFirstWeek(next) || !h!.records.length, "方針は月の最初の週だけ変えられます");
        h!.policy = action.policy;
      }
      const before = h!.nextRace;
      if (action.next === null) delete h!.nextRace;
      else if (action.next !== before) {
        // 今週走る次走は候補に出ないので、変えないときは確かめない
        need(choices(next, h!).some(c => c.race.id === action.next), "そのレースには出られません");
        h!.nextRace = action.next;
      }
      // 条件戦は、同じ返事の繰り返しを数えない（先へ延びないように）
      if ((action.next === null || action.next !== before || !conditionRaces().some(r => r.id === before)) && !next.answered.includes(h!.id)) next.answered.push(h!.id);
      break;
    }
    case "close":
      phase("prep");
      need(Object.values(next.horses).some(h => h.ownerId === next.owners[0]!.id), "最初の1頭を買ってください");
      closeWeek(next);
      break;
    case "watch": {
      need(next.phase !== "prep" || next.owners.length, "今はできません");
      const w = next.races.find(x => x.race.id === action.raceId);
      need(w, "そのレースはありません");
      w!.watch = action.watch;
      break;
    }
    case "run": phase("vote"); next.phase = "race"; break;
    case "shown": phase("race"); payOut(next); break;
    case "next": {
      phase("result");
      const bets = Object.values(next.bets).flat();
      const settled = next.ledger!.bets.flatMap(b => b.settled);
      next.log.push({ year: next.year, week: next.week, sec: next.sec ?? {}, pay: settled.reduce((a, s) => a + s.pay, 0), hits: settled.filter(s => s.pay > 0 && !s.refund).length, refunds: settled.filter(s => s.refund).length, g1: next.races.some(w => w.race.grade === "G1" || w.race.grade === "Jpn1"), ...(action.mood && { mood: action.mood }), bet: bets.reduce((a, b) => a + b.amount, 0), points: bets.length, watch: Object.fromEntries(next.races.map(w => [w.race.id, w.watch ?? "skip"])), answered: next.answered.length > 0 });
      delete next.sec;
      endWeek(next);
      break;
    }
    case "recordSeen": next.seenRecord = next.log[next.log.length - 1]?.year; break;
  }
  return next;
}
