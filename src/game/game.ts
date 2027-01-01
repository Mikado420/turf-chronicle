// 1手ごとの進行。apply は渡された world を変えず、新しい world を返す
import { utsusu } from "./utsushi";
import { CONFIG } from "../config";
import { conditionRaces } from "../core/calendar";
import { BET_TYPES, betLimit } from "../core/money";
import type { Bet, Horse } from "../core/types";
import { cmKey } from "./cm";
import { changeJockey, changeTrainer } from "./hito";
import { buy, nameColt, refreshMarket, release } from "./market";
import { choices } from "./next";
import { ME, newOwner } from "./owner";
import { makeWorld } from "./rivals";
import { absWeek } from "./seed";
import { breed, build, buyMare, refreshMares, sellMare } from "./seisan";
import { bid, consign, setLimit } from "./seri";
import { moshikomu } from "./shijitsu";
import { kaeru } from "./teitetsu";
import { need, pause, rest, resume, retire } from "./sewa";
import { useSkill } from "./skill";
import type { Action, Owner, World } from "./types";
import { kumu, nextAbs, nokosu } from "./yotei";
import { closeWeek, endWeek, monthAt, payOut, startWeek } from "./week";

export const newWorld = (seed: number): World => makeWorld(seed);

/** 月の最初の週か */
export const isFirstWeek = (world: World): boolean => world.week === 1 || monthAt(world.week) !== monthAt(world.week - 1);

/** 月の最後の週か */
export const isLastWeek = (world: World): boolean => world.week >= 52 || monthAt(world.week + 1) !== monthAt(world.week);

function newGame(world: World, name: string, silk: Owner["silk"], no: number): void {
  need(no === world.owners.length, "もう始まっています");
  const owner = newOwner(`o${Math.max(0, ...world.owners.map(o => +o.id.slice(1) || 0)) + 1}`, name, silk); // 途中の人が消えていても、番号が重ならない
  if (no > 0) { // 2人目からは、進んでいる競馬界に加わる
    need(world.phase === "prep", "今はできません");
    world.owners.push(owner);
    refreshMarket(world, owner);
    refreshMares(world, owner);
    return;
  }
  world.owners = [owner];
  refreshMares(world, owner);
  startWeek(world, false); // 1週目なので、若い馬はここでそろう
}

function bet(world: World, o: Owner, raceId: string, bets: Bet[]): void {
  const w = world.races.find(x => x.race.id === raceId);
  need(w, "そのレースはありません");
  for (const b of bets) {
    need(b.amount >= CONFIG.medal.minBet && b.amount % 10 === 0, "賭けは10枚刻みです");
    need(Object.hasOwn(BET_TYPES, b.type) && b.horses.length === BET_TYPES[b.type].size && new Set(b.horses).size === b.horses.length, "買い目が正しくありません");
    need(b.horses.every(i => Number.isInteger(i) && i >= 0 && i < w!.entries.length), "その馬は買えません");
  }
  const others = Object.entries(o.bets).filter(([id]) => id !== raceId).flatMap(([, v]) => v);
  need([...others, ...bets].reduce((a, b) => a + b.amount, 0) <= betLimit(o.medals), "上限を超えています");
  if (bets.length) o.bets[raceId] = bets;
  else delete o.bets[raceId];
}

export function apply(world: World, action: Action): World {
  const next = utsusu(world), no = action.owner ?? ME, me = next.owners[no]!;
  need(action.type === "newGame" || me, "その馬主はいません");
  const phase = (p: World["phase"]) => need(next.owners.length && next.phase === p && !next.closing, "今はできません");
  const own = (id: string): Horse => { phase("prep"); const h = next.horses[id]; need(h && h.ownerId === me.id && !h.retired, "その馬はいません"); return h!; };
  if (action.sec && next.owners.length) (next.sec ??= {})[next.phase] = (next.sec[next.phase] ?? 0) + action.sec;
  switch (action.type) {
    case "newGame": newGame(next, action.name, action.silk, no); break;
    case "buy": phase("prep"); buy(next, me, action.offer, action.name); break;
    case "name": phase("prep"); nameColt(next, me, action.id, action.name); break;
    case "release": phase("prep"); release(next, me, action.id); break;
    case "buyMare": phase("prep"); buyMare(next, me, action.id); break;
    case "sellMare": phase("prep"); sellMare(next, me, action.id); break;
    case "build": phase("prep"); build(me, action.facility, next); break;
    case "breed": phase("prep"); breed(next, me, action.sire, action.dam); break;
    case "moshi": phase("prep"); moshikomu(next, me, action.id); break;
    case "kaeru": phase("prep"); kaeru(me, action.k); break;
    case "limit": phase("prep"); setLimit(next, me, action.lot, action.max); break;
    case "consign": phase("prep"); consign(next, me, action.id); break;
    case "bid": phase("prep"); bid(next, me, action.up, action.drop); break;
    case "mark": {
      phase("prep");
      const marks = (me.marks[action.raceId] ??= {});
      if (action.mark) marks[action.n] = action.mark;
      else delete marks[action.n];
      break;
    }
    case "bet": phase("prep"); bet(next, me, action.raceId, action.bets); break;
    case "answer": {
      const h = own(action.horseId);
      if (action.policy && action.policy !== h.policy) {
        // 方針は月の最初だけ方針を変えられる。買ったばかりの馬も決められる
        need(isFirstWeek(next) || !h.records.length, "方針は月の最初の週だけ変えられます");
        h.policy = action.policy;
      }
      const before = h.nextRace;
      if (action.next === null) delete h.nextRace;
      else if (action.next !== before) {
        // 今週走る次走は候補に出ないので、変えないときは確かめない
        need(choices(next, h).some(c => c.race.id === action.next), "そのレースには出られません");
        h.nextRace = action.next;
      }
      // 条件戦は、同じ返事の繰り返しを数えない（先へ延びないように）
      if ((action.next === null || action.next !== before || !conditionRaces().some(r => r.id === before)) && !next.answered.includes(h.id)) next.answered.push(h.id);
      if (action.yotei) kumu(next, h, action.yotei, action.rest, action.mato);
      else { // 予定に触らない返事。次走より前になった予定は外す
        const at = nextAbs(next, h);
        if (h.yotei) h.yotei = at === null ? [] : h.yotei.filter(y => y.abs > at);
        kumu(next, h, h.yotei ?? [], action.rest, action.mato);
      }
      break;
    }
    case "jockey": changeJockey(next, own(action.horseId), action.jockeyId); break;
    case "trainer": changeTrainer(next, own(action.horseId), action.trainerId); break;
    case "rest":rest(next, own(action.horseId), action.weeks); break;
    case "pause": pause(next, own(action.horseId), action.weeks); break;
    case "resume": {
      const h = own(action.horseId);
      need(h.paused, "休止していません");
      resume(h, absWeek(next));
      break;
    }
    case "gear": {
      const h = own(action.horseId);
      if (action.gear) h.gear = action.gear; else delete h.gear;
      break;
    }
    case "skill": {
      const h = own(action.horseId), text = useSkill(next, me, h, action.skill);
      (next.notices ??= []).push({ horseId: h.id, kind: "skill", name: action.skill, text });
      break;
    }
    case "rosen":
      if (action.drop !== undefined) me.rosen = (me.rosen ?? []).filter((_, i) => i !== action.drop);
      else nokosu(me, action.name ?? "", action.ids ?? []);
      break;
    case "retire": retire(next, own(action.horseId), action.road); break;
    case "close":
      phase("prep");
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
      for (const o of next.owners) {
        const bets = Object.values(o.bets).flat(), settled = o.ledger!.bets.flatMap(b => b.settled);
        next.log.push({ owner: o.id, year: next.year, week: next.week, sec: (o === me && next.sec) || {}, pay: settled.reduce((a, s) => a + s.pay, 0), hits: settled.filter(s => s.pay > 0 && !s.refund).length, refunds: settled.filter(s => s.refund).length, g1: next.races.some(w => w.race.grade === "G1" || w.race.grade === "Jpn1"), ...(o === me && action.mood && { mood: action.mood }), bet: bets.reduce((a, b) => a + b.amount, 0), points: bets.length, prize: o.ledger!.prize.reduce((a, p) => a + p.net, 0), races: Object.values(o.bets).filter(b => b.length).length, top: o.ledger!.bets.flatMap(b => b.settled.filter(s => s.pay > 0 && !s.refund).map(s => ({ odds: s.odds, race: next.races.find(w => w.race.id === b.raceId)?.race.name ?? "", type: s.bet.type }))).sort((a, b) => b.odds - a.odds).slice(0, 3), watch: Object.fromEntries(next.races.map(w => [w.race.id, w.watch ?? "skip"])), answered: next.answered.some(id => next.horses[id]?.ownerId === o.id) });
      }
      delete next.sec;
      endWeek(next);
      break;
    }
    case "title": { // 結果の画面で異名を付ける
      const h = next.horses[action.horseId];
      need(h && h.ownerId === me.id && (!action.name || h.titles.includes(action.name)), "その異名は付けられません");
      if (action.name) h!.title = action.name; else delete h!.title; // 空の名前は「付けない」
      break;
    }
    case "cmSeen": me.cm = [...(me.cm ?? []).filter(x => x.startsWith(cmKey(next, ""))), cmKey(next, action.raceId)]; break; // 今週の分だけ残す
    case "recordSeen": next.seenRecord = next.log[next.log.length - 1]?.year; break;
  }
  return next;
}
