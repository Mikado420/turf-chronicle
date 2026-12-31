// セリ（7月の2週目）。上限額を決めておくと、1頭ずつ自動で競る。CPU の馬主も買う
import { CONFIG } from "../config";
import names from "../data/names.json";
import { total } from "../core/horse";
import { normal } from "../core/sim";
import { free, waiting } from "./owner";
import { usedNames } from "./market";
import { makeFictional } from "./rivals";
import { seeded } from "./seed";
import { need } from "./sewa";
import type { Lot, Owner, Seri, World } from "./types";

const B = CONFIG.bokujo, S = B.seri;
const CPU = "cpu";
const round = (x: number): number => Math.max(S.step, Math.round(x / S.step) * S.step);

/** 素質の平均から見た値段（牧場とセリの表を線でつなぐ） */
function worth(level: number): number {
  const t = [[B.level[0]!, B.prices[0]!], [B.level[1]!, B.prices[1]!], ...S.level.map((l, i) => [l, S.price[i]!])] as [number, number][];
  if (level <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) if (level <= t[i]![0]) return t[i - 1]![1] + ((t[i]![1] - t[i - 1]![1]) * (level - t[i - 1]![0])) / (t[i]![0] - t[i - 1]![0]);
  return t[t.length - 1]![1];
}

const cpuMax = (world: World, id: string, value: number): number => round(value * (S.cpu[0]! + seeded(world.seed, "seriCpu", id)() * (S.cpu[1]! - S.cpu[0]!)));

/** 下見の8頭をそろえる */
export function makeSeri(world: World): Seri {
  const used = usedNames(world);
  const lots: Lot[] = Array.from({ length: S.lots }, (_, i) => {
    const id = `s${world.year}-${i}`, r = seeded(world.seed, "seri", id);
    let u = r(), tier = 0;
    while (tier < S.share.length - 1 && u >= S.share[tier]!) u -= S.share[tier++]!;
    const horse = makeFictional({ age: 1, id, used, year: world.year, sex: r() < 0.5 ? "female" : "male", level: S.level[tier]! + normal(r) * S.sd }, r);
    horse.kind = "player";
    const pick = () => names.sire[Math.floor(r() * names.sire.length)]!;
    return { horse, sire: pick(), bms: pick(), start: round(S.price[tier]! * S.start), cpu: cpuMax(world, id, S.price[tier]!), price: 0, limits: {} };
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
  if (max) lot!.limits[o.id] = max;
  else delete lot!.limits[o.id];
}

/** 自分の1歳馬を出す。1年に1頭まで。始まる前だけ */
export function consign(world: World, o: Owner, id: string): void {
  const seri = world.seri;
  need(seri && seri.at === 0 && !seri.lots[0]!.price, "出せるのはセリが始まる前だけです");
  need(!seri!.lots.some(l => l.consignor === o.id), "出せるのは1年に1頭です");
  const colt = (o.colts ?? []).find(c => c.horse.id === id && c.horse.birthYear === world.year - 1);
  need(colt, "出せるのは1歳馬だけです");
  const h = colt!.horse, value = worth(total(h.peak));
  seri!.lots.push({ horse: h, sire: colt!.sire, bms: "", start: round(value * S.start), cpu: cpuMax(world, `${id}-${world.year}`, value), price: 0, consignor: o.id, limits: {} });
}

function hammer(world: World, seri: Seri, lot: Lot): void {
  lot.sold = lot.leader ?? "";
  seri.at++;
  if (!lot.leader) return; // 売れ残り。出した馬は手元に残る
  const buyer = world.owners.find(o => o.id === lot.leader);
  if (buyer && free(buyer) < lot.price) { lot.sold = ""; return; } // 競っている間に使ってしまった
  if (buyer) {
    buyer.medals -= lot.price;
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
  const next = lot.price ? lot.price + S.step : lot.start;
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
    need((S.raise as number[]).includes(up), "上乗せは500枚か1,000枚です");
    setLimit(world, o, world.seri!.at, Math.max(lot!.limits[o.id] ?? 0, lot!.price || lot!.start) + up);
  }
  if (drop) delete lot!.limits[o.id];
  seriStep(world);
}

/** だれも操作しなくても、最後まで進める */
export function finishSeri(world: World): void {
  while (world.seri && world.seri.at < world.seri.lots.length) seriStep(world);
}
