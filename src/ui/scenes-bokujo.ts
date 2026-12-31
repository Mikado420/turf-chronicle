// 撮影と確認に使う、牧場の12画面
import { ranchMareView } from "../game/bokujo-view";
import { coatOf } from "../game/bokujo-gamen";
import { apply, newWorld } from "../game/game";
import { makeFoal } from "../game/haigo";
import { weekOf } from "../game/koyomi";
import { ownerAt } from "../game/owner";
import { planWeek } from "../game/entries";
import { autoWeek } from "../game/run";
import { makeSeri } from "../game/seri";
import type { World } from "../game/types";
import type { BokuView } from "./gamen/bokujo/parts";

export const BOKUJO: Record<string, BokuView> = { "牧場": "top", "牧場-買う": "kau", "牧場-若駒": "waka", "牧場-入厩": "nyukyu", "牧場-繁殖牝馬": "hinba", "牧場-牝馬を買う": "ranch", "牧場-名牝": "meihin",
  "牧場-配合": "haigo", "牧場-下見": "shitami", "牧場-セリ": "seri", "牧場-施設": "shisetsu", "牧場-引退": "intai" };

/** 牝馬・若駒・施設・引退した愛馬がそろった牧場 */
export function bokujoWorld(view: BokuView, silk: { pattern: number; base: number; accent: number }, ippai = false): World {
  const first = newWorld(1);
  for (let i = 0; i < 52; i++) autoWeek(first);
  let world = apply(first, { type: "newGame", name: "みかど", silk });
  world.week = view === "seri" || view === "shitami" ? weekOf(7, 2) : view === "haigo" || view === "top" ? weekOf(5, 1) : weekOf(6, 1);
  planWeek(world);
  ownerAt(world).medals = 60000;
  ownerAt(world).tei = [12, 3, 1, 0];
  for (let i = 0; i < 3; i++) { const m = ranchMareView(world)[0]; if (m) world = apply(world, { type: "buyMare", id: m.id }); }
  const me = ownerAt(world);
  me.facilities.診療所 = 1;
  me.facilities.放牧地 = 2;
  me.colts = [...me.market.filter(x => world.year - x.horse.birthYear === 2).slice(0, 2), ...me.market.filter(x => world.year - x.horse.birthYear === 1).slice(0, 1)].map((x, i) => ({ horse: { ...x.horse, name: i ? ["アサギリノハナ", "ミナトカゼ"][i - 1]! : "" }, price: x.price, sire: x.sire, year: world.year }));
  // 母のいる当歳と1歳、決まった配合
  const foal = (dam: string, sire: string, age: number) => { const horse = makeFoal(world, `s:${sire}`, dam, { id: `foal-${dam}-${age}`, born: world.year - age }); return { horse, price: 0, sire, year: horse.birthYear + 2 }; };
  if (me.mares[2]) {
    me.colts.push(foal(me.mares[0]!, "ダンディルート", 0), foal(me.mares[1]!, "テスコボーイ", 1), foal(me.mares[1]!, "リマンド", 0));
    if (view !== "haigo") me.plans = [{ sire: "s:テスコボーイ", dam: me.mares[2]!, name: "テスコボーイ", fee: 3000, rent: 0, year: world.year, drawn: true }];
  }
  // 走り終えた馬を3頭、自分の引退馬にする
  const old = Object.values(world.horses).filter(h => !h.ownerId && h.records.length > 5).sort((a, b) => b.records.filter(r => r.place === 1).length - a.records.filter(r => r.place === 1).length);
  old.filter(h => h.sex !== "female").slice(0, 2).forEach((h, i) => Object.assign(h, { ownerId: me.id, kind: "player", retired: true, road: i ? "merit" : "stud", ...(!i && { breed: { from: world.year, to: null } }) }));
  const dam = old.find(h => h.sex === "female");
  if (dam) Object.assign(dam, { ownerId: me.id, kind: "player", retired: true, road: "mare" });
  if (view === "seri" || view === "shitami") {
    world.seri = makeSeri(world);
    for (const lot of [0, 2]) world = apply(world, { type: "limit", lot, max: world.seri!.lots[lot]!.start + 2000 });
  }
  if (ippai) { // 厩舎がいっぱいで、入厩できない2歳がいる
    world.week = weekOf(6, 1);
    me.earned = 1137;
    me.colts = me.colts.filter(c => !c.horse.name);
    const seen = new Set<string>(), go = Object.values(world.horses).filter(h => h.kind === "fictional" && !h.retired && !h.ownerId && h.records.length > 5 && h.records.length < 16 && !seen.has(coatOf(world, h.id)) && seen.add(coatOf(world, h.id))).slice(0, 3);
    for (const h of go) h.ownerId = me.id;
  }
  return world;
}
