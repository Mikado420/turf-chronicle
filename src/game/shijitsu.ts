// 史実の幼駒：能力の査定で値段が決まる。月の間に申し込み、月の終わりに抽選。買えるのは1人1年に1頭
import { CONFIG } from "../config";
import { MEIBA, toHorse, type Meiba } from "./data";
import { calendarOf, monthAt } from "./koyomi";
import { komaDan } from "./hanshoku";
import { lookupOf, MEIBA_BY_ID, yomi } from "./kettou";
import { free, waiting } from "./owner";
import { absWeek, seeded } from "./seed";
import { need } from "./sewa";
import { harau, modosu } from "./teitetsu";
import type { Iru, Owner, World } from "./types";

const S = CONFIG.satei, B = CONFIG.bokujo;
export const kaiKey = (id: string, born: number): string => `${id}|${born}`;
/** 馬主が買った史実馬の id の頭 */
export const KAI = "kai";

/** 今年の当歳（生まれる月から）と1歳。もう買われた馬は出さない */
export function shijitsuUma(world: World): { m: Meiba; born: number }[] {
  const shift = world.year - calendarOf(world.year).year, young = monthAt(world.week) >= B.birthMonth ? 0 : 1;
  return MEIBA.flatMap(m => {
    const born = m.born + shift, age = world.year - born;
    return m.guest || age < young || age > 1 || world.kai?.[kaiKey(m.id, born)] ? [] : [{ m, born }];
  });
}

export function moshikomu(world: World, o: Owner, id: string): void {
  if (!id) { // 取りやめ
    need(o.moshi, "申し込みはありません");
    o.medals += o.moshi!.price; modosu(o, o.moshi!.iru);
    delete o.moshi;
    return;
  }
  const x = shijitsuUma(world).find(a => a.m.id === id);
  need(x, "その馬は買えません");
  need(!o.moshi, "申し込めるのは1頭です");
  need(o.kaiYear !== world.year, "史実馬を買えるのは1年に1頭です");
  need(waiting(o) < B.colts, "これ以上は待たせられません");
  const dan = komaDan(x!.m.level), price = S.price[dan]!, iru: Iru = [...S.iru[dan]!];
  need(free(o) >= price, "メダルが足りません");
  harau(o, iru);
  o.medals -= price;
  o.moshi = { id, born: x!.born, name: x!.m.name, price, iru };
}

/** 月の終わりの抽選。外れた人には、お金も蹄鉄も返す */
export function chusen(world: World): void {
  const by = new Map<string, Owner[]>();
  for (const o of world.owners) if (o.moshi) by.set(o.moshi.id, [...(by.get(o.moshi.id) ?? []), o]);
  for (const [id, list] of by) {
    const win = list[Math.floor(seeded(world.seed, world.year, world.week, "kai", id)() * list.length)]!;
    for (const o of list) {
      const x = o.moshi!, m = MEIBA_BY_ID.get(id)!;
      delete o.moshi;
      if (o !== win) { o.medals += x.price; modosu(o, x.iru); }
      else {
        const { breed: _b, titles: _t, title: _n, ...h } = toHorse(m), sire = h.sireId ? yomi(lookupOf(world)(h.sireId)?.name ?? "") : "";
        o.kaiYear = world.year;
        (world.kai ??= {})[kaiKey(id, x.born)] = o.id;
        (o.colts ??= []).push({ horse: { ...h, id: `${KAI}${x.born}-${id}`, kind: "player", birthYear: x.born, titles: [] }, price: x.price, sire, year: x.born + 2, got: absWeek(world) });
      }
      (world.pending ??= []).push({ owner: o.id, kind: "kai", name: x.name, text: o === win ? `${x.name}を手に入れました。入厩は${x.born + 2}年の6月です` : `${x.name}は抽選で外れました。お金と蹄鉄は戻りました` });
    }
  }
}

/** 手放した史実の幼駒は、ふつうの名馬として競馬界に戻る */
export function hanasu(world: World, horseId: string): void {
  const [born, id] = horseId.startsWith(KAI) ? horseId.slice(KAI.length).split("-") : [];
  if (id && world.kai) delete world.kai[kaiKey(id, Number(born))];
}
