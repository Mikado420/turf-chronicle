// 牧場の若い馬（5つの牧場）と、入厩・名付け・手放す
import { CONFIG } from "../config";
import type { Horse } from "../core/types";
import { foalBook, stallions, type FoalBook, type Stallion } from "./hanshoku";
import { keepTrainers } from "./hito";
import { levelOf, maru, urimono } from "./ichiba";
import { mitateText } from "./kotoba";
import { monthAt } from "./koyomi";
import { free, mine, slotsOf, waiting } from "./owner";
import { isLegendName } from "./rivals";
import { absWeek, seeded } from "./seed";
import { need } from "./sewa";
import { hanasu } from "./shijitsu";
import { harau, iruOf } from "./teitetsu";
import type { Colt, Offer, Owner, World } from "./types";
import { kesu } from "./yotei";

export { levelOf };
const B = CONFIG.bokujo;
/** 並ぶ馬の、牧場と、牧場の中の順番 */
export const TANA = B.ranch.flatMap((x, ranch) => Array.from({ length: x.n }, (_, i) => ({ ranch, i })));
/** 世界にいる馬と、入厩を待つ馬の名前 */
export const usedNames = (world: World): Set<string> => new Set([...Object.values(world.horses), ...world.owners.flatMap(o => (o.colts ?? []).map(c => c.horse))].map(h => h.name));
/** 牧場の馬の番号。同じ番号は2度使わない */
export const serial = (owner: Owner): number => (owner.serial = (owner.serial ?? 0) + 1);

/** 牧場の slot 番目の馬を作る。値段は、牧場の幅の中に散らす */
function offer(world: World, owner: Owner, slot: number, used: Set<string>, book: FoalBook, studs: Stallion[]): Offer {
  const { ranch, i } = TANA[slot]!, X = B.ranch[ranch]!, id = `p${absWeek(world)}-${owner.id}-${serial(owner)}`, r = seeded(world.seed, "market", id);
  const want = B.ages[(i + ranch) % B.ages.length]!, age = want || monthAt(world.week) >= B.birthMonth ? want : 1; // 当歳は、生まれる月から
  const [lo, hi] = X.price, price = maru(lo * (hi / lo) ** ((X.n - 1 - i + r()) / X.n));
  const u = urimono(world, { id, age, price, used, like: { ...(X.dirt && { dirt: true }), ...(X.kaigai && { kaigai: true }) }, ...(X.sd && { sd: X.sd }), ...(X.low && { low: X.low }), ...(X.health && { health: X.health }) }, book, studs, r);
  return { horse: u.horse, price, sire: u.sire, comment: mitateText(u.horse, B.facility.miss[owner.facilities.育成厩舎]), ranch, rec: u.rec, ko: u.ko };
}

/** 全部の牧場の馬を入れ替える（毎月の1週） */
export function refreshMarket(world: World, owner: Owner, book = foalBook(world), studs = stallions(world, book)): void {
  const used = usedNames(world);
  owner.market = TANA.map((_, slot) => offer(world, owner, slot, used, book, studs));
}

const nameOk = (world: World, name: string): void => {
  need(/^[ァ-ヴー]{2,9}$/.test(name), "馬名はカタカナ2〜9文字です");
  need(!usedNames(world).has(name) && !isLegendName(name), "同じ名前の馬がいます");
};
const ripe = (world: World, c: Colt): boolean => world.year > c.year || (world.year === c.year && monthAt(world.week) >= 6);
/** 走らせる枠を使っている数。名前の付いた2歳（5月までに買った馬）は枠を押さえる。もっと若い史実馬は、まだ押さえない */
const taken = (world: World, o: Owner): number => mine(world, o).length + (o.colts ?? []).filter(c => c.horse.name && c.year <= world.year).length;

/** 入厩。放牧地があると、体質の弱い若い馬が丈夫になりやすい */
export function join(world: World, o: Owner, c: Colt): void {
  const h: Horse = { ...c.horse, ownerId: o.id, price: c.price, ...(c.got && { got: c.got }), policy: "auto", lastRun: absWeek(world) - CONFIG.ikusei.afterWeeks - 1 };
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

/** 牧場の若い馬を買う。2歳はここで名付ける。若い馬は入厩のとき */
export function buy(world: World, o: Owner, index: number, name: string): void {
  const x = o.market[index];
  need(x, "その馬はいません");
  need(free(o) >= x!.price, "メダルが足りません");
  const age = world.year - x!.horse.birthYear, two = world.year - x!.horse.birthYear === 2;
  if (two) { need(taken(world, o) < slotsOf(o), "厩舎に空きがありません"); nameOk(world, name); }
  else need(waiting(o) < B.colts, "これ以上は待たせられません");
  harau(o, iruOf(x!.price));
  o.medals -= x!.price;
  const colt: Colt = { horse: { ...x!.horse, name: two ? name : "" }, price: x!.price, sire: x!.sire, year: world.year + 2 - age, got: absWeek(world) };
  const book = foalBook(world);
  o.market[index] = offer(world, o, index, usedNames(world).add(name), book, stallions(world, book)); // 売れたら、すぐ次の馬が来る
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
  if ((o.colts ?? []).some(c => c.horse.id === id)) { o.colts = o.colts!.filter(c => c.horse.id !== id); hanasu(world, id); return; }
  const h = world.horses[id];
  need(h && h.ownerId === o.id && !h.retired && !h.records.length, "その馬は手放せません");
  delete h!.ownerId; // 手を離れるだけ。今週の出走表と賭けはそのまま
  delete h!.nextRace; kesu(h!);
  h!.retired = true;
  delete o.keep[id];
}
