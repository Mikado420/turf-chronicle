// 牧場の画面が使う見せる形。素質などの隠す値は入れない
import { CONFIG } from "../config";
import { calendarOf } from "./koyomi";
import { nisshiOf, type Page } from "./nisshi";
import type { Horse } from "../core/types";
import { komaDan, foalBook, stallions, tsutawaru } from "./hanshoku";
import { miruOf } from "./mitate";
import { coatOf as coatName } from "./keiro";
import { soraKeiro, toHorse } from "./data";
import { KAI, shijitsuUma } from "./shijitsu";
import { iruOf } from "./teitetsu";
import { goodsOf, recommendTrainers, trainerGood, trainersOf } from "./hito";
import { lookupOf, yomi } from "./kettou";
import { mitateText } from "./kotoba";
import { ME } from "./owner";
import type { Iru, Miru, World } from "./types";
import type { Hito } from "./data";
import type { HorseView } from "./types";
import { horseView } from "./view";

export const nameOfHorse = (world: World, id?: string): string => (id ? lookupOf(world)(id)?.name ?? "" : "");

/** 名前がまだ無い馬の呼び名（母の名、無ければ父の名から） */
const labelOf = (world: World, h: Horse, sire: string): string => {
  const age = world.year - h.birthYear, parent = nameOfHorse(world, h.damId) || sire;
  return h.name || `${parent}の${age <= 0 ? "当歳" : `${age}歳`}`;
};

/** 売っている馬・待っている馬の1頭。index は買うときの番号 */
export interface YoungView { index: number; id: string; label: string; sire: string; bms: string; sex: string; age: number; coat: 1 | 2 | 3; coatName: string; price: number; opinion: string; name: string; /** 牧場の番号、母の名前と成績、向く馬場、要る蹄鉄 */ ranch?: number; dam?: string; rec?: string; miru?: Miru; iru?: Iru; /** 父と母の父の番号（子の活躍を調べる） */ oya?: (string | undefined)[] }

const young = (world: World, h: Horse, sire: string, price: number, opinion: string, index: number, no: number): YoungView => {
  const v = horseView(world, h, true, no);
  return { index, id: h.id, label: labelOf(world, h, sire), sire, bms: nameOfHorse(world, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined),
    sex: h.sex === "female" ? "牝" : "牡", age: world.year - h.birthYear, coat: v.coat, coatName: v.coatName, price, opinion, name: h.name };
};

const oyaOf = (world: World, h: Horse): (string | undefined)[] => [h.sireId, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined];
const missOf = (world: World, no: number): number => CONFIG.bokujo.facility.miss[world.owners[no]?.facilities.育成厩舎 ?? 0]!;
export const offerView = (world: World, no = ME): YoungView[] =>
  (world.owners[no]?.market ?? []).map((x, i) => {
    const iru = iruOf(x.price);
    return { ...young(world, x.horse, x.sire, x.price, x.comment, i, no), ranch: x.ranch ?? CONFIG.bokujo.ranch.length - 1, dam: nameOfHorse(world, x.horse.damId), ...(x.rec && { rec: x.rec }), miru: miruOf(world, x.horse, x.ko, missOf(world, no)), oya: oyaOf(world, x.horse), ...(iru && { iru }) };
  });

/** 買える史実の幼駒。dan=査定の段（0〜6。色は iru[0]）、moshi=自分が申し込んでいる */
export interface ShijitsuView { id: string; name: string; sex: string; age: number; sire: string; dam: string; coatName: string; dan: number; price: number; iru: Iru; moshi: boolean; miru: Miru; /** 母の父 */ bms: string; oya: (string | undefined)[] }
export function shijitsuView(world: World, no = ME): ShijitsuView[] {
  const S = CONFIG.satei, o = world.owners[no];
  return shijitsuUma(world).map(({ m, born }) => {
    const h = toHorse(m), dan = komaDan(m.level);
    return { id: m.id, name: m.name, sex: h.sex === "female" ? "牝" : "牡", age: world.year - born, sire: yomi(nameOfHorse(world, h.sireId)), dam: yomi(nameOfHorse(world, h.damId)), coatName: coatName(h), dan, price: S.price[dan]!, iru: S.iru[dan]!, moshi: o?.moshi?.id === m.id, oya: oyaOf(world, h), bms: yomi(nameOfHorse(world, h.damId ? lookupOf(world)(h.damId)?.sireId : undefined)),
      miru: miruOf(world, { ...h, id: `${KAI}${born}-${m.id}` }, { min: m.min, max: m.max, up: h.sireId ? tsutawaru(world, h.sireId) : [] }, missOf(world, no)) };
  }).sort((a, b) => b.dan - a.dan || b.age - a.age);
}

/** 入厩を待つ馬。ready=6月以降で入厩できる */
export const waitingView = (world: World, no = ME): (YoungView & { name: string; year: number; /** 牧場日誌。古い順 */ nisshi: Page[] })[] =>
  (world.owners[no]?.colts ?? []).map((c, i) => ({ ...young(world, c.horse, c.sire, c.price, mitateText(c.horse, CONFIG.bokujo.facility.miss[world.owners[no]!.facilities.育成厩舎]!), i, no), name: c.horse.name, year: c.year, nisshi: nisshiOf(world, c) }));

/** 調教師を選べる厩舎の馬（まだ走っていない、または調教師が引退した） */
export const trainerChoice = (world: World, no = ME): HorseView[] => Object.values(world.horses)
  .filter(h => h.ownerId && h.ownerId === world.owners[no]?.id && !h.retired && (!h.records.length || h.newTrainer))
  .map(h => horseView(world, h, true, no));

export interface TrainerView { id: string; name: string; good: string[]; rank: string; fit: boolean }

export function trainerCards(world: World, horseId: string): { current: string; rec: TrainerView[]; all: TrainerView[] } {
  const h = world.horses[horseId] ?? world.owners.flatMap(o => o.colts ?? []).find(c => c.horse.id === horseId)?.horse;
  if (!h) return { current: "", rec: [], all: [] };
  const card = (x: Hito): TrainerView => ({ id: x.id, name: x.name, good: goodsOf(x), rank: x.rank[0]!, fit: trainerGood(x, h, world.year) });
  return { current: h.trainerId ?? "", rec: recommendTrainers(world, h).map(card), all: trainersOf(calendarOf(world.year).year).map(card) };
}

export interface RetiredView { id: string; name: string; sex: string; age: number; coat: 1 | 2 | 3; starts: number; wins: number; g1: number; role: "種牡馬" | "繁殖牝馬" | "功労馬"; years: number; fee?: number; covered: number; foals: number; stakes: number }

/** 引退した愛馬と、その子の成績 */
export function retiredView(world: World, no = ME): RetiredView[] {
  const me = world.owners[no]?.id;
  const mine = Object.values(world.horses).filter(h => h.ownerId && h.ownerId === me && h.retired && h.road && (h.road !== "mare" || h.records.length));
  if (!mine.length) return [];
  const book = foalBook(world), studs = stallions(world, book);
  return mine.map(h => {
    const v = horseView(world, h, true, no), kids = book.of(h.id), fee = h.road === "stud" ? studs.find(s => s.id === h.id)?.fee : undefined;
    return { id: h.id, name: h.name, sex: v.sex, age: world.year - h.birthYear, coat: v.coat, starts: v.starts, wins: v.wins, g1: book.self(h.id)?.g1 ?? 0,
      role: h.road === "stud" ? "種牡馬" : h.road === "mare" ? "繁殖牝馬" : "功労馬", years: h.breed ? world.year - h.breed.from + 1 : 0, ...(fee !== undefined && { fee }),
      covered: kids.filter(n => n.born === world.year).length, foals: kids.length, stakes: kids.filter(n => n.g > 0).length };
  });
}

/** 写真に使う毛色。競馬界にいない馬は、史実の毛色を見る */
export const coatOf = (world: World, id: string, no = ME): string => (world.horses[id] ? horseView(world, world.horses[id]!, true, no).coatName : soraKeiro(id));
