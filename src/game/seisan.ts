// 牧場の繁殖牝馬（買う・売る）、施設、種付けと借りる牝馬、仔の誕生
import { CONFIG } from "../config";
import type { Horse } from "../core/types";
import { makeFoal } from "./haigo";
import { drawRents, mares, stallions } from "./hanshoku";
import { count, g1Count, gr } from "./imyo/kata";
import { chichi, maru } from "./ichiba";
import { haneId, lookupOf } from "./kettou";
import { monthAt } from "./koyomi";
import { serial, usedNames } from "./market";
import { newName } from "./namae";
import { free, waiting } from "./owner";
import { makeFictional } from "./rivals";
import { seeded } from "./seed";
import { need } from "./sewa";
import { harau, iruOfMare, modosu } from "./teitetsu";
import type { Facility, Owner, World } from "./types";

const B = CONFIG.bokujo, M = B.mare;

export const mareCount = (o: Owner): number => M.count[o.facilities.繁殖厩舎]!;

type Ichi = NonNullable<Horse["ichi"]>;
/** 現役のときの成績と、そこから決まる値段（ばらつき・年齢を入れる前） */
function seiseki(kind: string, r: () => number): { ichi: Ichi; base: number } {
  const P = M.price, few = 1 + Math.floor(r() * 3), many = 4 + Math.floor(r() * 3), g = 1 + Math.floor(r() * 2), u = r();
  // 種類ごとの出やすさ：[GⅠ, 重賞, 4勝以上, 1〜3勝]、残りは未勝利
  const [a, b, c, d] = kind === "未出走" ? [0, 0, 0, 0] : kind === "海外" ? [0.15, 0.55, 0.8, 1] : kind === "現役" ? [0.06, 0.36, 0.66, 0.95] : [0.03, 0.18, 0.4, 0.75];
  const w = u < a! ? many + 1 : u < b! ? many : u < c! ? many : u < d! ? few : 0, g1 = u < a! ? 1 : 0, gs = g1 ? 1 + g : u < b! ? g : 0;
  const n = kind === "未出走" ? 0 : w + 2 + Math.floor(r() * 10), kids: [number, number] | undefined = kind === "活躍" ? [2 + Math.floor(r() * 4), 1] : undefined;
  const base = (g1 ? P.g1 : gs ? P.graded + P.graded2 * (gs - 1) : w >= CONFIG.haigo.dam.manyWins ? P.many + P.more * (w - CONFIG.haigo.dam.manyWins) : w ? P.few + P.win * w : P.none) * (kind === "海外" ? M.abroad : 1) + (kids ? P.kids : 0);
  return { ichi: { kind, n, w, g: gs, g1, ...(kids && { kids }) }, base };
}

/** 牧場の牝馬を足す。成績が良いほど高く、子も強い */
function addMares(world: World, o: Owner, n: number): void {
  const list = (o.ranchMares ??= []), used = usedNames(world), studs = stallions(world), month = monthAt(world.week);
  for (const h of list) used.add(h.name);
  for (let i = 0; i < n; i++) {
    const id = `r${world.year}-${o.id}-${serial(o)}`, r = seeded(world.seed, "ranchMare", id), kind = M.kinds[list.length % M.kinds.length]!;
    const age = M.ages[0]! + Math.floor(r() * (M.ages[1]! - M.ages[0]! + 1)) + (kind === "活躍" ? 4 : 0), { ichi, base } = seiseki(kind, r), born = world.year - age;
    const sire = chichi(world, studs, base, born, r, kind === "海外" ? { kaigai: true } : {}), bms = chichi(world, studs.filter(s => s.id !== sire?.id), base, born - 5, r), ko = kind === "子" ? chichi(world, studs, base * 1.5, month >= B.breedMonth ? world.year + 1 : world.year, r) : undefined;
    const horse = makeFictional({ age, id, used, year: world.year, sex: "female" }, r);
    const price = maru((base * Math.max(0.5, 1 - M.aged * (age - 4)) + (ko?.fee ?? 0)) * (M.spread[0]! + r() * (M.spread[1]! - M.spread[0]!)));
    list.push({ ...horse, kind: "player", ranchPrice: price, ichi: { ...ichi, ...(ko && { ko: ko.id }) }, ...(sire && { sireId: sire.id }), ...(bms && { damId: haneId(newName(true, used, r), bms.id) }) });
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
  const ko = h!.ichi?.ko, stud = ko ? stallions(world).find(s => s.id === ko) : undefined;
  if (ko) need(waiting(o) < B.colts, "これ以上は待たせられません");
  harau(o, iruOfMare(h!.ranchPrice!));
  o.medals -= h!.ranchPrice!;
  // お腹の子：5月からは翌年の4月に、それより前なら今年の4月に生まれる
  if (ko) (o.plans ??= []).push({ sire: ko, dam: id, name: stud?.name ?? lookupOf(world)(ko)?.name ?? "", fee: 0, rent: 0, year: monthAt(world.week) >= B.breedMonth ? world.year : world.year - 1, drawn: true });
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
  if (rent) harau(o, rent.iru);
  o.medals -= fee + cost;
  const to = fee ? stud!.ownerId : undefined;
  plans.push({ sire, dam, name: stud!.name, fee, rent: cost, year: world.year, ...(own && { drawn: true }), ...(rent && { iru: [...rent.iru] as [number, number] }), ...(to && { to }) });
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
    else { owner.medals += plan.fee + plan.rent; modosu(owner, plan.iru); owner.plans = owner.plans!.filter(p => p !== plan); }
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
