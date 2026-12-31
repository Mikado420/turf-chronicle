// セリ（7月の2週目）。上限額を決めておくと、1頭ずつ自動で競る。CPU の馬主も買う
import { CONFIG } from "../config";
import { total } from "../core/horse";
import { normal } from "../core/sim";
import type { Horse } from "../core/types";
import { free, waiting } from "./owner";
import { usedNames } from "./market";
import { foalBook, stallions } from "./hanshoku";
import { urimono, worth } from "./ichiba";
import { seeded } from "./seed";
import { need } from "./sewa";
import { KAI } from "./shijitsu";
import { harau, iruOf, tariru, teiOf } from "./teitetsu";
import type { Lot, Owner, Seri, World } from "./types";

const B = CONFIG.bokujo, S = B.seri;
const CPU = "cpu";
const round = (x: number, step = 500): number => Math.max(step, Math.round(x / step) * step);
/** 競りの刻み。高いほど大きい */
export const stepOf = (price: number): number => S.step.find(x => price >= x[0])![1];
/** その馬に要る蹄鉄。始まりの値段で決まる */
export const iruOfLot = (lot: Pick<Lot, "start">) => iruOf(lot.start / S.start);

const cpuMax = (world: World, id: string, value: number): number => round(value * (S.cpu[0]! + seeded(world.seed, "seriCpu", id)() * (S.cpu[1]! - S.cpu[0]!)));

/** 下見の8頭をそろえる */
export function makeSeri(world: World): Seri {
  const used = usedNames(world), book = foalBook(world), studs = stallions(world, book);
  const lots: Lot[] = Array.from({ length: S.lots }, (_, i) => {
    const id = `s${world.year}-${i}`, r = seeded(world.seed, "seri", id);
    let u = r(), tier = 0;
    while (tier < S.share.length - 1 && u >= S.share[tier]!) u -= S.share[tier++]!;
    const price = round(S.price[tier]! * (S.jitter[0]! + r() * (S.jitter[1]! - S.jitter[0]!)));
    const x = urimono(world, { id, age: 1, price, used }, book, studs, r);
    return { horse: x.horse, sire: x.sire, bms: x.bms, rec: x.rec, start: round(price * S.start), cpu: cpuMax(world, id, price), price: 0, limits: {} };
  });
  return { year: world.year, at: 0, lots };
}

/** 上限額を決める。合計が手持ちを超えないように */
export function setLimit(world: World, o: Owner, index: number, max: number): void {
  const seri = world.seri, lot = seri?.lots[index];
  need(lot && lot.sold === undefined, "そのセリはありません");
  need(lot!.consignor !== o.id, "自分の馬は買えません");
  need(Number.isInteger(max) && max >= 0, "上限額が正しくありません");
  const others = seri!.lots.reduce((a, l, i) => a + (i !== index && l.sold === undefined ? l.limits[o.id] ?? 0 : 0), 0);
  need(others + max <= free(o), "上限の合計が手持ちを超えます");
  if (max) { // 蹄鉄も、上限を決めた馬の合計が持っている数を超えないように
    const n = seri!.lots.reduce((a, l, i) => a + (i === index || (l.sold === undefined && l.limits[o.id]) ? iruOfLot(l)?.[1] ?? 0 : 0), 0);
    need(n <= teiOf(o)[0]!, "銅の蹄鉄が足りません");
    lot!.limits[o.id] = max;
  }
  else delete lot!.limits[o.id];
}

/** 馬体の見た目。本当の素質に、馬ごとに決まったずれを足す */
export const mitame = (world: World, h: Horse): number => total(h.peak) + normal(seeded(world.seed, "grade", h.id)) * S.gradeSd;

/** 自分の1歳馬を出す。1年に1頭まで。始まる前だけ */
export function consign(world: World, o: Owner, id: string): void {
  const seri = world.seri;
  need(seri && seri.at === 0 && !seri.lots[0]!.price, "出せるのはセリが始まる前だけです");
  need(!seri!.lots.some(l => l.consignor === o.id), "出せるのは1年に1頭です");
  need(!id.startsWith(KAI), "史実馬は出せません");
  const colt = (o.colts ?? []).find(c => c.horse.id === id && c.horse.birthYear === world.year - 1);
  need(colt, "出せるのは1歳馬だけです");
  // 本当の強さは出さない。見た目（ずれのある評価）から、控えめに値を付ける
  const h = colt!.horse, [mid, keep, rate] = S.consign as [number, number, number], value = round(worth(mid + keep * (mitame(world, h) - mid)) * rate);
  seri!.lots.push({ horse: h, sire: colt!.sire, bms: "", start: round(value * S.start), cpu: cpuMax(world, `${id}-${world.year}`, value), price: 0, consignor: o.id, limits: {} });
}

function hammer(world: World, seri: Seri, lot: Lot): void {
  lot.sold = lot.leader ?? "";
  seri.at++;
  if (!lot.leader) return; // 売れ残り。出した馬は手元に残る
  const buyer = world.owners.find(o => o.id === lot.leader);
  if (buyer && (free(buyer) < lot.price || !tariru(buyer, iruOfLot(lot)))) { lot.sold = ""; return; } // 競っている間に使ってしまった
  if (buyer) {
    buyer.medals -= lot.price;
    harau(buyer, iruOfLot(lot));
    (buyer.colts ??= []).push({ horse: { ...lot.horse, name: "" }, price: lot.price, sire: lot.sire, year: world.year + 1 });
  }
  const seller = world.owners.find(o => o.id === lot.consignor);
  if (seller) {
    seller.colts = seller.colts!.filter(c => c.horse.id !== lot.horse.id);
    seller.medals += Math.floor(lot.price * S.sellRate);
  }
}

/** 競りを1回進める。上がれる人がいなければ、そこで決まる */
export function seriStep(world: World): void {
  const seri = world.seri, lot = seri?.lots[seri.at];
  if (!lot) return;
  const next = lot.price ? lot.price + stepOf(lot.price) : lot.start;
  const able = world.owners.filter(o => o.id !== lot.leader && o.id !== lot.consignor && waiting(o) < B.colts && Math.min(lot.limits[o.id] ?? 0, free(o)) >= next).map(o => o.id);
  if (lot.leader !== CPU && lot.cpu >= next) able.push(CPU);
  if (!able.length) return hammer(world, seri!, lot);
  lot.leader = able[Math.floor(seeded(world.seed, seri!.year, "bid", seri!.at, next)() * able.length)]!;
  lot.price = next;
}

/** 見ている人の上乗せ（up）や降りる（drop）を受けて、1回進める */
export function bid(world: World, o: Owner, up?: number, drop?: boolean): void {
  const lot = world.seri?.lots[world.seri.at];
  need(lot, "セリは終わりました");
  if (up) {
    const now = lot!.price || lot!.start;
    need(up === stepOf(now) || up === stepOf(now) * 2, "値段が動きました。もう一度押してください");
    setLimit(world, o, world.seri!.at, Math.max(lot!.limits[o.id] ?? 0, now) + up);
  }
  if (drop) delete lot!.limits[o.id];
  seriStep(world);
}

/** だれも操作しなくても、最後まで進める */
export function finishSeri(world: World): void {
  while (world.seri && world.seri.at < world.seri.lots.length) seriStep(world);
}
