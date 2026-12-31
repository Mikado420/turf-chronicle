// 牧場の若い馬・牝馬・セリを、画面に渡す形にする。素質や CPU の上限は入れない
import { CONFIG } from "../config";
import type { Horse } from "../core/types";
import { coatOf } from "./keiro";
import { crossesOf, lookupOf } from "./kettou";
import { monthAt } from "./koyomi";
import { mitateText } from "./kotoba";
import { ME } from "./owner";
import { mareValue } from "./seisan";
import { mix } from "./seed";
import { miruOf } from "./mitate";
import { tsutawaru } from "./hanshoku";
import { iruOfLot, stepOf } from "./seri";
import { iruOfMare } from "./teitetsu";
import type { Iru, Lot, Miru, Owner, World } from "./types";

const B = CONFIG.bokujo, S = B.seri;
/** 高い馬を競る、CPU の大馬主（架空） */
const OONUSHI = ["大馬主の黒峰氏", "大馬主の鳳会", "大馬主の白金屋", "大馬主の北見氏"];

/** 入厩を待つ馬。名前が空なら、入厩のときに付ける */
export interface ColtView { id: string; name: string; sire: string; sex: string; age: number; price: number; year: number; ready: boolean }
/** 繁殖牝馬。sell=いま手放すと受け取る枚数 */
export interface MareView { id: string; name: string; age: number; price: number; sell: number }
/** セリの1頭。grade=馬体の評価、leader=いまの買い手の名前、limit=自分の上限額、own=自分の出した馬 */
export interface LotView { label: string; sex: string; sire: string; bms: string; cross: string[]; miru: Miru; opinion: string; start: number; price: number; leader?: string; limit: number; own: boolean; done: boolean; /** 母の成績、要る蹄鉄、いまの刻み */ rec: string; iru?: Iru; step: number; coat: string; id?: string /* 自分が出した馬だけ */; /** 母の名前、父と母の父の番号 */ haha: string; oya: (string | undefined)[] }

const sexText = (h: Horse) => (h.sex === "female" ? "牝" : "牡");

export const coltView = (world: World, no = ME): ColtView[] => (world.owners[no]?.colts ?? []).map(c => ({ id: c.horse.id, name: c.horse.name, sire: c.sire, sex: sexText(c.horse), age: world.year - c.horse.birthYear, price: c.price, year: c.year, ready: world.year > c.year || (world.year === c.year && monthAt(world.week) >= 6) }));

export const mareView = (world: World, no = ME): MareView[] => (world.owners[no]?.mares ?? []).map(id => world.horses[id]).filter(h => !!h)
  .map(h => ({ id: h!.id, name: h!.name, age: world.year - h!.birthYear, price: h!.ranchPrice ?? 0, sell: mareValue(world, h!) }));

/** 牧場が売っている牝馬 */
export const ranchMareView = (world: World, no = ME) => (world.owners[no]?.ranchMares ?? []).map(h => ({ id: h.id, name: h.name, age: world.year - h.birthYear, price: h.ranchPrice!, sire: nameOf(world, h.sireId), haha: nameOf(world, h.damId), sell: mareValue(world, h), oya: oyaOf(world, h), ...ichiView(world, h) }));

/** 牧場で買う牝馬の、種類・成績・母の父・お腹の子の父・要る蹄鉄 */
function ichiView(world: World, h: Horse): { kind: string; rec: string; bms: string; ko: string; coat: string; /** 母の実績（1〜5。成績と子の活躍だけから。子出しは入れない） */ hoshi: number; up: string[]; iru?: Iru } {
  const x = h.ichi, iru = iruOfMare(h.ranchPrice!), bms = nameOf(world, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined);
  const rec = !x ? "" : x.kids ? `子${x.kids[0]}頭${x.g1 ? "・自分もGⅠ勝ち" : x.g ? "・自分も重賞勝ち" : ""}　重賞馬${x.kids[1]}頭` : !x.n ? "未出走" : `${x.kind === "海外" ? "海外で" : `${x.n}戦`}${x.w}勝${x.g1 ? "　GⅠ1勝" : x.g ? `　重賞${x.g}勝` : ""}`;
  const hoshi = !x ? 3 : x.g1 ? 5 : x.g || x.kids?.[1] ? 4 : x.w >= CONFIG.haigo.dam.manyWins ? 3 : x.w ? 2 : 1;
  return { hoshi, up: h.sireId ? tsutawaru(world, h.sireId) : [], coat: coatOf(h), kind: x?.kind ?? "未出走", rec, bms, ko: nameOf(world, x?.ko), ...(iru && { iru }) };
}

const nameOf = (world: World, id?: string): string => (id ? lookupOf(world)(id)?.name ?? "" : "");

const oyaOf = (world: World, h: Horse): (string | undefined)[] => [h.sireId, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined];

function lotView(world: World, o: Owner, lot: Lot, i: number): LotView {
  const h = lot.horse, iru = iruOfLot(lot);
  const cross = h.sireId && h.damId ? crossesOf(h.sireId, h.damId, lookupOf(world)).map(c => c.name) : [];
  const leader = lot.sold ?? lot.leader;
  return {
    label: `${nameOf(world, h.damId) || lot.sire}の1歳`, sex: sexText(h), sire: lot.sire, bms: lot.bms || nameOf(world, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined), cross,
    miru: miruOf(world, h, lot.ko, B.facility.miss[o.facilities.育成厩舎]!, S.gradeSd), haha: nameOf(world, h.damId), oya: oyaOf(world, h), opinion: mitateText(h, B.facility.miss[o.facilities.育成厩舎]!),
    start: lot.start, price: lot.price, ...(leader && { leader: world.owners.find(x => x.id === leader)?.name ?? (lot.start >= S.big * S.start ? OONUSHI[mix(h.id, "oonushi") % OONUSHI.length]! : "ほかの馬主") }),
    limit: lot.limits[o.id] ?? 0, own: lot.consignor === o.id, ...(lot.consignor === o.id && { id: h.id }), done: i < world.seri!.at, rec: lot.rec ?? "", ...(iru && { iru }), step: stepOf(lot.price || lot.start), coat: coatOf(h),
  };
}

/** セリがない週は undefined */
export function seriView(world: World, no = ME): { at: number; lots: LotView[] } | undefined {
  const o = world.owners[no], seri = world.seri;
  return o && seri && { at: seri.at, lots: seri.lots.map((l, i) => lotView(world, o, l, i)) };
}
