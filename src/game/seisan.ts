// 牧場の繁殖牝馬（買う・売る）、施設、種付けと借りる牝馬、仔の誕生
import { CONFIG } from "../config";
import { normal } from "../core/sim";
import type { Horse } from "../core/types";
import { makeFoal } from "./haigo";
import { drawRents, mares, stallions } from "./hanshoku";
import { count, g1Count, gr } from "./imyo/kata";
import { monthAt } from "./koyomi";
import { serial, usedNames } from "./market";
import { free, waiting } from "./owner";
import { makeFictional } from "./rivals";
import { seeded } from "./seed";
import { need } from "./sewa";
import type { Facility, Owner, World } from "./types";

const B = CONFIG.bokujo, M = B.mare;

export const mareCount = (o: Owner): number => M.count[o.facilities.繁殖厩舎]!;

/** 牧場の牝馬を足す。父（子から見た母父）は重ならないように選ぶ */
function addMares(world: World, o: Owner, n: number): void {
  const list = (o.ranchMares ??= []), used = usedNames(world);
  for (const h of list) used.add(h.name);
  const taken = new Set(list.map(h => h.sireId)), studs = stallions(world).filter(s => !s.ownerId);
  for (let i = 0; i < n; i++) {
    const id = `r${world.year}-${o.id}-${serial(o)}`, r = seeded(world.seed, "ranchMare", id);
    const age = M.ages[0]! + Math.floor(r() * (M.ages[1]! - M.ages[0]! + 1));
    const free = studs.filter(s => !taken.has(s.id)), sire = free[Math.floor(r() * free.length)];
    const horse = makeFictional({ age, id, used, year: world.year, sex: "female", level: M.level + normal(r) * CONFIG.market.sd }, r);
    const price = Math.round((M.price[0]! + r() * (M.price[1]! - M.price[0]!)) / 100) * 100;
    if (sire) taken.add(sire.id);
    list.push({ ...horse, kind: "player", ranchPrice: price, ...(sire && { sireId: sire.id }) });
  }
}

/** 1月の入れ替え */
export function refreshMares(world: World, o: Owner): void {
  o.ranchMares = [];
  addMares(world, o, mareCount(o));
}

/** 繁殖は4歳の5月から */
const breedFrom = (world: World, h: Horse): number => Math.max(monthAt(world.week) > B.breedMonth ? world.year + 1 : world.year, h.birthYear + CONFIG.retire.breedAge);

export function buyMare(world: World, o: Owner, id: string): void {
  const h = (o.ranchMares ?? []).find(x => x.id === id);
  need(h, "その馬はいません");
  need(o.mares.length < CONFIG.stable.mares, "繁殖牝馬はいっぱいです");
  need(free(o) >= h!.ranchPrice!, "メダルが足りません");
  o.medals -= h!.ranchPrice!;
  o.ranchMares = o.ranchMares!.filter(x => x !== h);
  world.horses[id] = { ...h!, ownerId: o.id, retired: true, road: "mare", breed: { from: breedFrom(world, h!), to: null } };
  o.mares.push(id);
}

/** 繁殖牝馬の売値。牧場で買った牝馬は買値の半分。10歳からはさらに半額 */
export function mareValue(world: World, h: Horse): number {
  const S = M.sell, wins = h.records.filter(r => r.place === 1);
  const base = h.ranchPrice !== undefined ? h.ranchPrice * M.boughtRate : g1Count(wins) ? S.g1 : count(wins, gr) ? S.graded : wins.length ? S.win : S.none;
  return Math.floor(base * (world.year - h.birthYear >= M.oldAge ? M.oldRate : 1));
}

export function sellMare(world: World, o: Owner, id: string): void {
  const h = world.horses[id];
  need(h && o.mares.includes(id), "その馬は売れません");
  need(!(o.plans ?? []).some(p => p.dam === id && p.year === world.year), "今年は配合の予定があります");
  o.medals += mareValue(world, h!);
  o.mares = o.mares.filter(x => x !== id);
  delete h!.ownerId; // 手を離れた馬。血統には残る
  delete h!.breed;
}

/** 施設を1段建てる */
export function build(o: Owner, facility: Facility, world: World): void {
  const level = o.facilities[facility], cost = B.facility.cost[level];
  need(cost !== undefined, "これ以上は広げられません");
  need(free(o) >= cost!, "メダルが足りません");
  o.medals -= cost!;
  o.facilities[facility] = level + 1;
  if (facility === "繁殖厩舎") addMares(world, o, mareCount(o) - M.count[level]!);
}

/** 診療所：新しいケガの休みを短くする。スキルと合わせて、休みの半分まで */
export function clinic(o: Owner, h: Horse, abs: number): void {
  const hurt = h.hurt, weeks = B.facility.clinic[o.facilities.診療所]!;
  if (!hurt || hurt.clinic || !weeks) return;
  const cut = Math.min(weeks, Math.floor(hurt.weeks * CONFIG.skill.healMax), h.restUntil - abs);
  hurt.clinic = true;
  if (cut > 0) { hurt.healed = cut; h.restUntil -= cut; }
}

/** 5月の種付け。dam=自分の繁殖牝馬か、1年借りる牝馬。料金はここで払う */
export function breed(world: World, o: Owner, sire: string, dam: string): void {
  need(monthAt(world.week) === B.breedMonth, "配合は5月です");
  const stud = stallions(world).find(s => s.id === sire);
  need(stud, "その種牡馬は使えません");
  const own = o.mares.includes(dam), rent = own ? undefined : mares(world).find(m => m.id === dam);
  if (own) need((world.horses[dam]?.breed?.from ?? Infinity) <= world.year, "まだ繁殖できません");
  else need(rent, "その牝馬はいません");
  const plans = (o.plans ??= []);
  need(!plans.some(p => p.dam === dam && p.year === world.year), "その牝馬はもう決まっています");
  need(waiting(o) < B.colts, "これ以上は待たせられません");
  const fee = stud!.ownerId === o.id ? 0 : stud!.fee, cost = rent?.rent ?? 0;
  need(free(o) >= fee + cost, "メダルが足りません");
  o.medals -= fee + cost;
  const to = fee ? stud!.ownerId : undefined;
  plans.push({ sire, dam, name: stud!.name, fee, rent: cost, year: world.year, ...(own && { drawn: true }), ...(to && { to }) });
  if (own) payStud(world, to, fee);
}

/** 友達の愛馬の種付け料は持ち主へ。借りる牝馬は、抽選に当たってから */
function payStud(world: World, to: string | undefined, fee: number): void {
  const owner = world.owners.find(o => o.id === to);
  if (owner) owner.medals += fee;
}

/** 借りる牝馬の抽選（5月が終わったら）。外れた人には返す */
export function drawPlans(world: World): void {
  if (monthAt(world.week) <= B.breedMonth) return;
  const open = world.owners.flatMap(o => (o.plans ?? []).filter(p => !p.drawn && p.year === world.year).map(p => ({ owner: o, plan: p })));
  if (!open.length) return;
  const won = drawRents(world, open.map(x => ({ owner: x.owner.id, dam: x.plan.dam })));
  for (const { owner, plan } of open) {
    if (won[plan.dam] === owner.id) { plan.drawn = true; payStud(world, plan.to, plan.fee); }
    else { owner.medals += plan.fee + plan.rent; owner.plans = owner.plans!.filter(p => p !== plan); }
  }
}

/** 翌年の4月に生まれる。入厩は、生まれた年の2年後（2歳）の6月 */
export function birth(world: World, o: Owner): void {
  if (monthAt(world.week) < B.birthMonth) return;
  for (const p of (o.plans ?? []).filter(x => x.drawn && x.year < world.year)) {
    const foal = makeFoal(world, p.sire, p.dam, { id: `f${world.year}-${o.id}-${serial(o)}`, born: p.year + 1 });
    (o.colts ??= []).push({ horse: foal, price: 0, sire: p.name, year: p.year + 3 });
    o.plans = o.plans!.filter(x => x !== p);
  }
}
