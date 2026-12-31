// 自動で遊ぶ4つの方針。テストと npm run sim で使う。「上手」は、牧場・スキル・休養まで、画面でできることを一通り使う
import { iruOf, iruOfMare, tariru } from "../src/game/teitetsu";
import { CONFIG } from "../src/config";
import { betLimit } from "../src/core/money";
import { riders } from "../src/game/aiba-view";
import { seriView } from "../src/game/bokujo-view";
import { apply, isFirstWeek, newWorld } from "../src/game/game";
import { haigoView } from "../src/game/haigo";
import { mares, stallions } from "../src/game/hanshoku";
import { choices } from "../src/game/next";
import { FACILITIES, type Action, type World } from "../src/game/types";
import { free, mine, ownerAt, slotsOf, waiting } from "../src/game/owner";
import { ageNow, entered, roadsOf, sodanOf } from "../src/game/sewa";
import { monthAt, withOdds } from "../src/game/week";

export const POLICIES = ["何もしない", "1番人気に50%", "毎回出す", "上手"] as const;
export type Play = (typeof POLICIES)[number];

export const start = (seed: number): World => apply(newWorld(seed), { type: "newGame", name: "テスト", silk: { pattern: 0, base: 0, accent: 1 } });

/** できないときは、そのままの world を返す。決まりの断り（need）だけを受け、ほかの誤りは止める */
export function attempt(world: World, action: Action): World {
  try { return apply(world, action); } catch (e) {
    if (e instanceof Error && e.constructor === Error) return world;
    throw e;
  }
}

/** その週の k 頭目に付ける名前 */
const nameFor = (world: World, k = 0): string => `テスト${"アイウエオカキクケコ"[Math.floor(world.week / 10)]}${"サシスセソタチツテト"[world.week % 10]}${"ナニヌネノ"[world.year % 5]}${"ハヒフヘホマミムメモ"[k - 1] ?? ""}`;

/** 空きがあれば2歳を買う。上手は3,000枚に近い馬、ほかは一番安い馬 */
function shop(world: World, play: Play): World {
  const o = ownerAt(world);
  if (mine(world, o).length + (o.colts?.filter(c => c.horse.name).length ?? 0) >= slotsOf(o)) return world;
  const can = o.market.map((x, i) => ({ i, price: x.price, two: world.year - x.horse.birthYear === 2, ok: tariru(o, iruOf(x.price)) })).filter(x => x.two && x.ok && x.price <= Math.min(3500, free(o))).sort((a, b) => (play === "上手" ? b.price - a.price : a.price - b.price))[0];
  return can ? apply(world, { type: "buy", offer: can.i, name: nameFor(world) }) : world;
}

/** 5月の配合。自分の牝馬を先に、いなければ1頭借りる。使うのは手持ちの4分の1まで */
function breeding(world: World): World {
  const o = ownerAt(world), plans = (o.plans ?? []).filter(p => p.year === world.year);
  const dams = o.mares.filter(id => (world.horses[id]?.breed?.from ?? Infinity) <= world.year && !plans.some(p => p.dam === id)).map(id => ({ id, rent: 0 }));
  if (!o.mares.length && !plans.length) dams.push(...mares(world).filter(m => m.rent <= free(o) / 8 && tariru(o, m.iru)).slice(0, 1).map(m => ({ id: m.id, rent: m.rent })));
  for (const dam of dams) {
    const studs = stallions(world).filter(s => s.fee + dam.rent <= free(ownerAt(world)) / 4).sort((a, b) => b.fee - a.fee).slice(0, 5);
    const mark = (id: string) => haigoView(world, id, dam.id).mark, best = studs.find(s => "★◎".includes(mark(s.id))) ?? studs[0];
    if (best) world = attempt(world, { type: "breed", sire: best.id, dam: dam.id });
  }
  return world;
}

/** 牧場：名付けと入厩、1歳、繁殖牝馬、施設、配合、セリ。手持ちに余りがあるときだけ */
function ranch(world: World): World {
  const me = () => ownerAt(world), rich = (price: number) => free(me()) >= price * 3;
  (me().colts ?? []).filter(c => !c.horse.name).forEach((c, k) => { world = attempt(world, { type: "name", id: c.horse.id, name: nameFor(world, k + 1) }); });
  world = shop(world, "上手");
  if (isFirstWeek(world)) {
    const colt = me().market.findIndex(x => world.year - x.horse.birthYear === 1 && x.price >= 900 && x.price <= 1600);
    if (colt >= 0 && waiting(me()) < 4 && rich(me().market[colt]!.price)) world = attempt(world, { type: "buy", offer: colt, name: "" });
    const mare = me().ranchMares?.find(m => m.ranchPrice! >= 2000 && !iruOfMare(m.ranchPrice!));
    if (mare && me().mares.length < 2 && rich(mare.ranchPrice!)) world = attempt(world, { type: "buyMare", id: mare.id });
    const next = [...FACILITIES].sort((a, b) => me().facilities[a] - me().facilities[b])[0]!, cost = CONFIG.bokujo.facility.cost[me().facilities[next]];
    if (cost !== undefined && rich(cost)) world = attempt(world, { type: "build", facility: next });
  }
  if (isFirstWeek(world) && monthAt(world.week) === CONFIG.bokujo.breedMonth) world = breeding(world);
  const lot = seriView(world)?.lots.findIndex(l => l.miru.grade === "A" && !l.own) ?? -1;
  if (lot >= 0 && waiting(me()) < 4) world = attempt(world, { type: "limit", lot, max: Math.floor(free(me()) / 400) * 100 });
  return world;
}

/** 愛馬の世話：休養の返事、スキル、馬具、騎手、引退 */
function care(world: World, id: string): World {
  const h = () => world.horses[id]!, ask = sodanOf(world, h());
  if (ask) world = attempt(world, { type: "rest", horseId: id, weeks: ask.weeks[0]! });
  for (const skill of ownerAt(world).skills) {
    const next = attempt(world, { type: "skill", horseId: id, skill });
    if (next !== world) { world = next; break; } // 1頭に週1つ
  }
  if (!h().gear && h().records.length > 2) world = attempt(world, { type: "gear", horseId: id, gear: "シャドーロール" });
  if (isFirstWeek(world)) {
    const rider = riders(world, id, h().nextRace)?.rows[0];
    if (rider && !rider.main) world = attempt(world, { type: "jockey", horseId: id, jockeyId: rider.id });
  }
  if (world.week >= 51 && ageNow(world, h()) >= 6 && !entered(world, h())) world = attempt(world, { type: "retire", horseId: id, road: roadsOf(world, h())[0]! });
  return world;
}

/** 締め切りまでにすること */
export function prepare(world: World, play: Play): World {
  world = play === "上手" ? ranch(world) : shop(world, play);
  if (play === "毎回出す" || play === "上手") for (const { id } of mine(world, ownerAt(world))) {
    if (play === "上手") world = care(world, id);
    else if (sodanOf(world, world.horses[id]!)) world = apply(world, { type: "rest", horseId: id, weeks: 0 }); // 休ませずに使い続ける
    const h = world.horses[id]!;
    if (h.retired || h.resting) continue;
    const list = choices(world, h);
    // 毎回出すは、一番早く出られるレースを選ぶ
    const top = play === "毎回出す" ? [...list].sort((a, b) => a.ahead - b.ahead || a.score - b.score)[0] : list[0];
    const go = play === "毎回出す" || h.fatigue <= CONFIG.fatigue.start;
    if (play === "毎回出す" && h.nextRace) continue;
    world = apply(world, { type: "answer", horseId: h.id, next: go ? (h.nextRace ?? top?.race.id ?? null) : null, ...(play === "上手" && isFirstWeek(world) && { policy: "aim" as const }) }); // 上手は月の始めに「次走に合わせる」を選ぶ
  }
  const last = world.races[world.races.length - 1];
  if (play === "上手" && last) world = apply(world, { type: "mark", raceId: last.race.id, n: 0, mark: "◎" });
  if (play === "1番人気に50%" && last) {
    const w = withOdds(world, last), fav = w.odds!.pop.indexOf(1);
    const amount = betLimit(ownerAt(world).medals);
    if (fav >= 0 && amount >= CONFIG.medal.minBet && !w.excluded.includes(fav)) world = apply(world, { type: "bet", raceId: w.race.id, bets: [{ type: "win", horses: [fav], amount }] });
  }
  return world;
}

/** 1週遊ぶ */
export function playWeek(world: World, play: Play): World {
  world = prepare(world, play);
  for (const type of ["close", "run", "shown"] as const) world = apply(world, { type });
  if (play === "上手") for (const g of ownerAt(world).ledger?.got ?? []) if (g.titles.length) world = apply(world, { type: "title", horseId: g.horseId, name: g.titles[g.titles.length - 1]! });
  world = apply(world, { type: "next" });
  return world.week === 1 && play === "上手" ? apply(world, { type: "recordSeen" }) : world;
}
