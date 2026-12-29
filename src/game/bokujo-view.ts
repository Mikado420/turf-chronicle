// 牧場の若い馬・牝馬・セリを、画面に渡す形にする。素質や CPU の上限は入れない
import { CONFIG } from "../config";
import { total } from "../core/horse";
import { normal } from "../core/sim";
import type { Horse } from "../core/types";
import { crossesOf, lookupOf } from "./kettou";
import { monthAt } from "./koyomi";
import { mitateText } from "./kotoba";
import { ME } from "./owner";
import { mareValue } from "./seisan";
import { seeded } from "./seed";
import type { Lot, Owner, World } from "./types";

const B = CONFIG.bokujo, S = B.seri;

/** 入厩を待つ馬。名前が空なら、入厩のときに付ける */
export interface ColtView { id: string; name: string; sire: string; sex: string; age: number; price: number; year: number; ready: boolean }
/** 繁殖牝馬。sell=いま手放すと受け取る枚数 */
export interface MareView { id: string; name: string; age: number; price: number; sell: number }
/** セリの1頭。grade=馬体の評価、leader=いまの買い手の名前、limit=自分の上限額、own=自分の出した馬 */
export interface LotView { label: string; sex: string; sire: string; bms: string; cross: string[]; grade: "A" | "B" | "C"; opinion: string; start: number; price: number; leader?: string; limit: number; own: boolean; done: boolean; id?: string /* 自分が出した馬だけ */ }

const sexText = (h: Horse) => (h.sex === "female" ? "牝" : "牡");

export const coltView = (world: World, no = ME): ColtView[] => (world.owners[no]?.colts ?? []).map(c => ({ id: c.horse.id, name: c.horse.name, sire: c.sire, sex: sexText(c.horse), age: world.year - c.horse.birthYear, price: c.price, year: c.year, ready: world.year > c.year || (world.year === c.year && monthAt(world.week) >= 6) }));

export const mareView = (world: World, no = ME): MareView[] => (world.owners[no]?.mares ?? []).map(id => world.horses[id]).filter(h => !!h)
  .map(h => ({ id: h!.id, name: h!.name, age: world.year - h!.birthYear, price: h!.ranchPrice ?? 0, sell: mareValue(world, h!) }));

/** 牧場が売っている牝馬 */
export const ranchMareView = (world: World, no = ME) => (world.owners[no]?.ranchMares ?? []).map(h => ({ id: h.id, name: h.name, age: world.year - h.birthYear, price: h.ranchPrice!, sire: nameOf(world, h.sireId) }));

const nameOf = (world: World, id?: string): string => (id ? lookupOf(world)(id)?.name ?? "" : "");

function lotView(world: World, o: Owner, lot: Lot, i: number): LotView {
  const h = lot.horse, seen = total(h.peak) + normal(seeded(world.seed, "grade", h.id)) * S.gradeSd;
  const cross = h.sireId && h.damId ? crossesOf(h.sireId, h.damId, lookupOf(world)).map(c => c.name) : [];
  const leader = lot.sold ?? lot.leader;
  return {
    label: `${nameOf(world, h.damId) || lot.sire}の1歳`, sex: sexText(h), sire: lot.sire, bms: lot.bms || nameOf(world, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined), cross,
    grade: seen >= S.grade[1]! ? "A" : seen >= S.grade[0]! ? "B" : "C", opinion: mitateText(h, B.facility.miss[o.facilities.育成厩舎]!),
    start: lot.start, price: lot.price, ...(leader && { leader: world.owners.find(x => x.id === leader)?.name ?? "ほかの馬主" }),
    limit: lot.limits[o.id] ?? 0, own: lot.consignor === o.id, ...(lot.consignor === o.id && { id: h.id }), done: i < world.seri!.at,
  };
}

/** セリがない週は undefined */
export function seriView(world: World, no = ME): { at: number; lots: LotView[] } | undefined {
  const o = world.owners[no], seri = world.seri;
  return o && seri && { at: seri.at, lots: seri.lots.map((l, i) => lotView(world, o, l, i)) };
}
