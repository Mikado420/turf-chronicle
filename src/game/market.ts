// 牧場の若い馬（2歳3頭と1歳3頭）と、入厩・名付け・手放す
import { CONFIG } from "../config";
import names from "../data/names.json";
import { normal } from "../core/sim";
import type { Horse } from "../core/types";
import { keepTrainers } from "./hito";
import { mitateText } from "./kotoba";
import { monthAt } from "./koyomi";
import { free, mine, slotsOf, waiting } from "./owner";
import { isLegendName, makeFictional } from "./rivals";
import { absWeek, seeded } from "./seed";
import { need } from "./sewa";
import type { Colt, Offer, Owner, World } from "./types";
import { kesu } from "./yotei";

const B = CONFIG.bokujo;
export const RANCH_AGES = [2, 2, 2, 1, 1, 1] as const;
/** 素質の平均。2歳は1歳の同じ値段より少し低い */
export const levelOf = (age: number, price: number): number => B.level[B.prices.indexOf(price)]! + (age === 2 ? B.young2 : 0);
/** 世界にいる馬と、入厩を待つ馬の名前 */
export const usedNames = (world: World): Set<string> => new Set([...Object.values(world.horses), ...world.owners.flatMap(o => (o.colts ?? []).map(c => c.horse))].map(h => h.name));
/** 牧場の馬の番号。同じ番号は2度使わない */
export const serial = (owner: Owner): number => (owner.serial = (owner.serial ?? 0) + 1);

/** 牧場の slot 番目（0〜2が2歳、3〜5が1歳。それぞれ安い順）の馬を作る */
function offer(world: World, owner: Owner, slot: number, used: Set<string>): Offer {
  const id = `p${absWeek(world)}-${owner.id}-${serial(owner)}`, r = seeded(world.seed, "market", id), age = RANCH_AGES[slot]!, price = B.prices[slot % 3]!;
  const sex = r() < 0.5 ? "female" as const : "male" as const;
  const horse = makeFictional({ age, id, used, year: world.year, sex, level: levelOf(age, price) + normal(r) * CONFIG.market.sd }, r);
  horse.kind = "player";
  return { horse, price, sire: names.sire[Math.floor(r() * names.sire.length)]!, comment: mitateText(horse, B.facility.miss[owner.facilities.育成厩舎]) };
}

/** 6頭を入れ替える（毎月の1週） */
export function refreshMarket(world: World, owner: Owner): void {
  const used = usedNames(world);
  owner.market = RANCH_AGES.map((_, slot) => offer(world, owner, slot, used));
}

const nameOk = (world: World, name: string): void => {
  need(/^[ァ-ヴー]{2,9}$/.test(name), "馬名はカタカナ2〜9文字です");
  need(!usedNames(world).has(name) && !isLegendName(name), "同じ名前の馬がいます");
};
const ripe = (world: World, c: Colt): boolean => world.year > c.year || (world.year === c.year && monthAt(world.week) >= 6);
/** 走らせる枠を使っている数。名前の付いた2歳（5月までに買った馬）は枠を押さえる */
const taken = (world: World, o: Owner): number => mine(world, o).length + (o.colts ?? []).filter(c => c.horse.name).length;

/** 入厩。放牧地があると、体質の弱い若い馬が丈夫になりやすい */
export function join(world: World, o: Owner, c: Colt): void {
  const h: Horse = { ...c.horse, ownerId: o.id, price: c.price, policy: "auto", lastRun: absWeek(world) - CONFIG.ikusei.afterWeeks - 1 };
  const I = CONFIG.ikusei.build, r = seeded(world.seed, h.id, "build"), [lo, hi] = I.gain as [number, number];
  if (h.healthYoung < I.weak && r() < I.rate * B.facility.pasture[o.facilities.放牧地]!) h.health = Math.min(100, Math.round(h.healthYoung + lo + r() * (hi - lo)));
  world.horses[h.id] = h;
  o.keep[h.id] = 0;
  if (c.sire) (o.sires ??= {})[h.id] = c.sire;
  keepTrainers(world); // 牧場長のすすめの人を付ける。走る前なら替えられる
}

/** 名前の付いた馬で、入厩の時期が来たものを、空いている枠に入れる（週の始め） */
export function joinReady(world: World, o: Owner): void {
  for (const c of [...(o.colts ?? [])]) {
    if (!c.horse.name || !ripe(world, c) || mine(world, o).length >= slotsOf(o)) continue;
    o.colts = o.colts!.filter(x => x !== c);
    join(world, o, c);
  }
}

/** 牧場の若い馬を買う。2歳はここで名付ける。1歳は入厩のとき */
export function buy(world: World, o: Owner, index: number, name: string): void {
  const x = o.market[index];
  need(x, "その馬はいません");
  need(free(o) >= x!.price, "メダルが足りません");
  const two = world.year - x!.horse.birthYear === 2;
  if (two) { need(taken(world, o) < slotsOf(o), "厩舎に空きがありません"); nameOk(world, name); }
  else need(waiting(o) < B.colts, "これ以上は待たせられません");
  o.medals -= x!.price;
  const colt: Colt = { horse: { ...x!.horse, name: two ? name : "" }, price: x!.price, sire: x!.sire, year: two ? world.year : world.year + 1 };
  o.market[index] = offer(world, o, index, usedNames(world).add(x!.horse.name).add(name)); // 売れたら、すぐ次の馬が来る
  if (two && ripe(world, colt)) join(world, o, colt);
  else (o.colts ??= []).push(colt);
}

/** 名前の無い馬に名前を付けて、入厩させる */
export function nameColt(world: World, o: Owner, id: string, name: string): void {
  const c = (o.colts ?? []).find(x => x.horse.id === id);
  need(c && !c.horse.name, "その馬はいません");
  need(ripe(world, c!), "入厩は6月からです");
  need(taken(world, o) < slotsOf(o), "厩舎に空きがありません");
  nameOk(world, name);
  o.colts = o.colts!.filter(x => x !== c);
  join(world, o, { ...c!, horse: { ...c!.horse, name } });
}

/** 走らせない子を手放す。いつでも、ただ */
export function release(world: World, o: Owner, id: string): void {
  need(!world.seri?.lots.some(l => l.horse.id === id && l.sold === undefined), "セリに出している馬は手放せません");
  if ((o.colts ?? []).some(c => c.horse.id === id)) { o.colts = o.colts!.filter(c => c.horse.id !== id); return; }
  const h = world.horses[id];
  need(h && h.ownerId === o.id && !h.retired && !h.records.length, "その馬は手放せません");
  delete h!.ownerId; // 手を離れるだけ。今週の出走表と賭けはそのまま
  delete h!.nextRace; kesu(h!);
  h!.retired = true;
  delete o.keep[id];
}
