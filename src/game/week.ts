// 週の始め、締め切り（全レースの計算と精算）、週の終わり
import { CONFIG } from "../config";
import { ageOf, carried, conditionRaces, eligible, monthOf, racesOfWeek } from "../core/calendar";
import { traitValues } from "../core/horse";
import { drillMonth, tsukareStep } from "../core/ikusei";
import { prize, settle, weekStart, winningKeys } from "../core/money";
import type { Horse, Race, TraitKey } from "../core/types";
import { fillTrifecta, oddsNow } from "./baken";
import { MEIBA } from "./data";
import { computeOdds, planWeek } from "./entries";
import { keepTrainers, playerRiders, teach } from "./hito";
import { awayFrom, placesOf } from "./noriyaku";
import { award } from "./imyo";
import { closeKoyomi, monthAt } from "./koyomi";
export { monthAt };
import { joinReady, refreshMarket } from "./market";
import { birth, clinic, drawPlans, refreshMares } from "./seisan";
import { finishSeri, makeSeri } from "./seri";
import { makeNews } from "./news";
import { choices } from "./next";
import { mine } from "./owner";
export { mine };
import { makeFictional, newYear } from "./rivals";
import { chusen } from "./shijitsu";
import { morau } from "./teitetsu";
import { foalBook, stallions } from "./hanshoku";
import { finishRace, runRace, stepWorld } from "./run";
import { absWeek, seeded } from "./seed";
import { ageNow, giveRoad } from "./sewa";
import { winSkills } from "./skill";
import { learnTokusei } from "./tokusei";
import type { WeekRace, World } from "./types";
import { morenaoshi, susumeYotei } from "./yotei";

export const players = (world: World): Horse[] => world.owners.flatMap(o => mine(world, o));

/** 倍率を入れる。すでにあれば何もしない */
export function withOdds(world: World, w: WeekRace): WeekRace {
  if (!w.odds?.trio) Object.assign(w, computeOdds(w, world)); // trio が無いのは、馬券が3種だったころの記録
  return w;
}

/** 今週の番組と出走馬、預託料、牧場、手当、報告をそろえる */
export function startWeek(world: World, allowance = true): void {
  const abs = absWeek(world), month = monthAt(world.week);
  const inMonth = Array.from({ length: 52 }, (_, i) => i + 1).filter(w => monthAt(w) === month);
  const k = inMonth.indexOf(world.week), n = inMonth.length, fee = CONFIG.medal.keepPerMonth;
  const due = Math.floor((fee * (k + 1)) / n) - Math.floor((fee * k) / n);
  const book = foalBook(world), studs = stallions(world, book);
  for (const o of world.owners) {
    let given = 0, topUp = 0;
    if (allowance && !o.away) {
      const after = weekStart(o.medals);
      given = CONFIG.medal.weekly; topUp = after - o.medals - given; o.medals = after;
    }
    for (const h of mine(world, o)) if (!h.paused) o.keep[h.id] = (o.keep[h.id] ?? 0) + due;
    o.marks = {}; o.bets = {};
    if (k === 0 || o.market.some(x => x.ranch === undefined)) refreshMarket(world, o, book, studs); // 前の作り方の馬が残っていたら、すぐ入れ替える
    if ((world.week === 1 && allowance) || o.ranchMares?.some(h => !h.ichi)) refreshMares(world, o);
    birth(world, o);
    joinReady(world, o);
    o.ledger = { prize: [], bets: [], allowance: given, topUp, before: o.medals, after: o.medals };
  }
  drawPlans(world);
  if (month === CONFIG.bokujo.seri.month && k === CONFIG.bokujo.seri.weekNo - 1) world.seri = makeSeri(world);
  else delete world.seri;
  world.phase = "prep";
  world.answered = []; world.condition = [];
  keepTrainers(world); // 引退の知らせを、この週の報告に入れる
  world.notices = world.pending ?? []; world.pending = [];
  for (const h of players(world)) susumeYotei(world, h);
  planWeek(world);
  for (const h of players(world)) morenaoshi(world, h);
  const own = new Set(players(world).map(h => h.id));
  for (const w of world.races) w.watch = w.race.grade === "G1" || w.race.grade === "Jpn1" ? "full" : w.race.trial || w.entries.some(e => own.has(e.horseId)) ? "digest" : "skip";
}

/** 愛馬の引退（ケガと8歳）。道を付けて報告する。why=ケガの名前 */
function leave(world: World, h: Horse, why?: string): void {
  h.retired = true;
  giveRoad(world, h);
  award(world, h);
  (world.pending ??= []).push({ horseId: h.id, kind: "retire", ...(why && { name: why }) });
}

/** 愛馬の1走の後始末：賞金、ケガの報告 */
function afterRun(world: World, h: Horse, race: Race, place: number | null): void {
  const o = world.owners.find(x => x.id === h.ownerId)!;
  if (place) {
    const p = prize(race.prize1, place, o.keep[h.id] ?? 0);
    if (p.gross > 0) { o.keep[h.id] = 0; o.ledger!.prize.push({ horseId: h.id, race: race.name, place, ...p }); }
  }
  if (h.road) return; // 今週、馬主が引退を決めた馬
  if (h.retired) return leave(world, h, h.hurt?.type);
  const last = h.records[h.records.length - 1]!, weeks = h.restUntil - absWeek(world), ran = last.status !== "scratch" && last.status !== "exclude";
  if (h.hurt || (ran && weeks > CONFIG.scratchRest)) world.pending!.push({ horseId: h.id, kind: "injury", weeks, ...(h.hurt && { name: h.hurt.type }) });
}

/** 個性が効く条件で3走し、値が±1を超えるものは分かる（最大2つ） */
function learnTraits(world: World, h: Horse, w: WeekRace): void {
  const hits: Record<TraitKey, boolean> = { gate: true, temper: w.race.distance >= 2000, nimble: ["中山", "福島", "小倉", "函館", "札幌"].includes(w.race.course), hand: w.race.direction.includes("左"), wet: w.going > 0, pack: w.entries.length >= 12 };
  const force = traitValues(h), seen = ((world.traitRuns ??= {})[h.id] ??= {});
  for (const key of Object.keys(hits) as TraitKey[]) {
    if (hits[key]) seen[key] = (seen[key] ?? 0) + 1;
    if ((seen[key] ?? 0) >= 3 && Math.abs(force[key] ?? 0) > 1 && h.traitsKnown.length < 2 && !h.traitsKnown.includes(key)) h.traitsKnown.push(key);
  }
}

function runAndFinish(world: World, w: WeekRace): void {
  if (w.entries.some(e => world.horses[e.horseId]!.kind === "player")) withOdds(world, w); // 愛馬の人気を成績に残す
  const result = w.result ?? runRace(w, world);
  const before = w.entries.map(e => world.horses[e.horseId]!.titles);
  finishRace(w, world, result);
  w.entries.forEach((e, i) => {
    const h = world.horses[e.horseId]!;
    if (h.kind !== "player" || !h.ownerId) return;
    if (!w.scratched.includes(i) && !w.excluded.includes(i)) {
      learnTraits(world, h, w);
      const learned: string[] = learnTokusei(world, h), titles = h.titles.filter(n => !before[i]!.includes(n));
      const ledger = world.owners.find(o => o.id === h.ownerId)!.ledger!;
      if (learned.length || titles.length) (ledger.got ??= []).push({ horseId: h.id, titles, learned });
    }
    clinic(world.owners.find(o => o.id === h.ownerId)!, h, absWeek(world));
    afterRun(world, h, w.race, result.place[i] ?? null);
  });
}

/** 条件戦。相手はこの1走だけの馬 */
function runCondition(world: World, h: Horse, base: Race): void {
  const abs = absWeek(world), r = seeded(world.seed, abs, "condition", h.id);
  const race: Race = { ...base, week: world.week, label: racesOfWeek(world.week)[0]?.label ?? base.label };
  const used = new Set([...Object.values(world.horses), ...MEIBA].map(x => x.name));
  const others = Array.from({ length: CONFIG.rivals.minField - 1 }, (_, i) => makeFictional({ age: ageOf(h, world.year), id: `c${abs}-${h.id}-${i}`, used, year: world.year, surface: race.surface, distance: race.distance, level: CONFIG.classLevel[race.grade]! }, r));
  for (const x of others) world.horses[x.id] = x;
  const field = [...others];
  field.splice(Math.floor(r() * (field.length + 1)), 0, h);
  const w: WeekRace = { race, going: 0, seed: Math.floor(r() * 2 ** 31), entries: field.map(x => ({ horseId: x.id, weight: carried(x, race, world.year) })), scratched: [], scratchAt: 0, excluded: [] };
  playerRiders(world, w, [h.id], awayFrom(placesOf(world), race.course));
  runAndFinish(world, w);
  const i = w.entries.findIndex(e => e.horseId === h.id), rec = h.records[h.records.length - 1]!;
  world.condition.push({ horseId: h.id, race, place: w.result!.place[i] ?? 0, margin: rec.margin });
  for (const x of others) delete world.horses[x.id];
}

/** 締め切り。賭け金を引き、結果と精算を作る。払い戻しと賞金は payOut で手持ちに入る */
export function closeWeek(world: World): void {
  closeStep(world);
  while (world.closing) closeStep(world);
}

/** 締め切りの計算を1つだけ進める（準備、レース、条件戦、まとめの順）。サーバーは、1つごとに保存しながら進める */
export function closeStep(world: World): void {
  const c = world.closing, abs = absWeek(world);
  if (!c) {
    const conditions = conditionRaces();
    // この週に返事をした条件戦は、次の週に走る
    const due = players(world).filter(h => conditions.some(x => x.id === h.nextRace) && !world.answered.includes(h.id)).map(h => ({ horseId: h.id, raceId: h.nextRace! }));
    for (const h of players(world)) if (!h.nextRace && !world.answered.includes(h.id)) {
      const top = choices(world, h)[0];
      if (top) h.nextRace = top.race.id;
    }
    finishSeri(world);
    for (const o of world.owners) o.ledger!.before = o.medals;
    world.closing = { at: 0, due };
    return;
  }
  const w = world.races[c.at], d = c.due[c.at - world.races.length];
  c.at++;
  if (w) return closeRace(world, w);
  if (d) {
    const h = world.horses[d.horseId]!, race = conditionRaces().find(x => x.id === d.raceId)!;
    delete h.nextRace;
    if (!h.retired && h.restUntil <= abs && eligible(h, race, world.year)) runCondition(world, h, race);
    return;
  }
  // 今週の重賞に出られなかった馬は、次走を決め直す
  for (const h of players(world)) if (world.races.some(w => w.race.id === h.nextRace)) delete h.nextRace;
  for (const o of world.owners) {
    const l = o.ledger!;
    l.after = o.medals + l.bets.flatMap(b => b.settled).reduce((a, s) => a + s.pay, 0) + l.prize.reduce((a, p) => a + p.net, 0);
  }
  delete world.closing;
  world.phase = "vote";
}

/** 重賞1つを走らせて、馬券を精算する */
function closeRace(world: World, w: WeekRace): void {
  const buyers = world.owners.filter(o => o.bets[w.race.id]?.length);
  if (buyers.length) { // 走る前の値で倍率を出す。当たった3連単の組も、払い戻しの表に出すので足しておく
    withOdds(world, w);
    w.result ??= runRace(w, world);
    fillTrifecta(world, w, winningKeys("trifecta", w.result.place).map(k => k.split("-").map(Number)));
  }
  runAndFinish(world, w);
  for (const o of buyers) {
    const bets = o.bets[w.race.id]!, settled = settle(bets, w.result!.place, oddsNow(world, w)!, [...w.scratched, ...w.excluded]);
    o.ledger!.bets.push({ raceId: w.race.id, settled });
    o.medals -= bets.reduce((a, b) => a + b.amount, 0);
  }
}

export function payOut(world: World): void {
  morau(world);
  for (const o of world.owners) {
    o.medals = o.ledger!.after;
    o.earned += o.ledger!.prize.reduce((a, p) => a + p.net, 0); // 枠の数はこれで決まる
    for (const name of winSkills(world, o)) { o.skills.push(name); (o.ledger!.skills ??= []).push(name); (world.pending ??= []).push({ owner: o.id, kind: "skill", name }); }
  }
  world.phase = "result";
}

/** 次の週へ。月末の調教、8歳の引退、年替わり */
export function endWeek(world: World): void {
  const month = monthAt(world.week);
  const running = Object.values(world.horses).filter(h => h.kind === "legend" && !h.retired);
  const last = { year: world.year, week: world.week, races: world.races, odds: world.races.map(w => oddsNow(world, w)), ledgers: world.owners.map(o => ({ owner: o.id, ledger: o.ledger! })) };
  if (world.week >= 52 || monthAt(world.week + 1) !== month) chusen(world);
  closeKoyomi(world);
  stepWorld(world);
  const retired = running.filter(h => h.retired).map(h => h.id);
  if (world.week >= 52 || monthAt(world.week + 1) !== month) for (const h of players(world)) if (!h.paused && h.restUntil <= absWeek(world) + 1) { // 次の週も休む馬は調教しない
    if (!h.resting && tsukareStep(h.fatigue) < 3) teach(world, h);
    drillMonth(h);
  }
  if (world.week >= 52) {
    for (const h of players(world)) if (!h.paused && ageNow(world, h) >= CONFIG.retire.age) leave(world, h);
    newYear(world);
  } else world.week++;
  startWeek(world);
  makeNews(world, { ...last, retired });
}

