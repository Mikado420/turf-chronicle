import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import { weekOf } from "../src/game/koyomi";
import { join, levelOf, refreshMarket } from "../src/game/market";
import { free } from "../src/game/owner";
import { stepWorld } from "../src/game/run";
import { absWeek } from "../src/game/seed";
import { clinic, mareCount } from "../src/game/seisan";
import { finishSeri, makeSeri, setLimit } from "../src/game/seri";
import type { Facility, World } from "../src/game/types";
import { planWeek } from "../src/game/entries";
import { start } from "../tools/player";

const B = CONFIG.bokujo;
const base = start(7);
const two = (): World => apply(base, { type: "newGame", owner: 1, name: "二人目", silk: base.owners[0]!.silk });
const june = (world: World): World => { const w = structuredClone(world); w.week = weekOf(6, 1); planWeek(w); return w; };

describe("牧場の若い馬", () => {
  it("2歳の素質は、同じ値段の1歳より0.7低い", () => {
    for (const price of B.prices) expect(levelOf(2, price)).toBeCloseTo(levelOf(1, price) - 0.7);
  });
  it("同じ馬は2回売れない。手持ちは0より下にならない", () => {
    let w = june(two());
    const sold = w.owners[0]!.market[2]!.horse.id;
    w = apply(w, { type: "buy", offer: 2, name: "テストウマ" });
    expect(w.owners[0]!.medals).toBe(0);
    expect(w.owners[0]!.market[2]!.horse.id).not.toBe(sold);
    expect(w.owners[1]!.market.some(x => x.horse.id === sold)).toBe(false);
    expect(w.horses[sold]!.ownerId).toBe(w.owners[0]!.id);
    expect(() => apply(w, { type: "buy", offer: 0, name: "テストニ" })).toThrow();
    expect(w.owners[0]!.medals).toBe(0);
  });
});

describe("セリ", () => {
  const open = (): World => { const w = two(); w.seri = makeSeri(w); return w; };

  it("だれも操作しなくても最後まで進む", () => {
    const w = open();
    finishSeri(w);
    expect(w.seri!.at).toBe(w.seri!.lots.length);
    expect(w.seri!.lots.every(l => l.sold !== undefined)).toBe(true);
    expect(w.owners.map(o => o.medals)).toEqual([3000, 3000]);
  });
  it("同じ馬は1人にしか売れない。上限の合計は手持ちを超えず、手持ちは0より下にならない", () => {
    const w = open(), [a, b] = [w.owners[0]!, w.owners[1]!];
    for (const lot of w.seri!.lots) lot.cpu = 0;
    w.seri!.lots[0]!.start = w.seri!.lots[1]!.start = 500;
    for (const o of [a, b]) { setLimit(w, o, 0, 2000); setLimit(w, o, 1, 1000); expect(() => setLimit(w, o, 2, 500)).toThrow(); }
    finishSeri(w);
    for (const lot of w.seri!.lots.slice(0, 2)) {
      const owners = w.owners.filter(o => o.colts?.some(c => c.horse.id === lot.horse.id));
      expect(owners.map(o => o.id)).toEqual(lot.sold ? [lot.sold] : []);
    }
    expect(w.seri!.lots[0]!.sold).toBeTruthy();
    for (const o of w.owners) expect(free(o)).toBeGreaterThanOrEqual(0);
  });
});

describe("施設", () => {
  /** 施設の段で変わりうる所を、1つずつ取り出す */
  function probe(facility?: Facility) {
    const w = june(base), o = w.owners[0]!, abs = absWeek(w);
    if (facility) o.facilities[facility] = 2;
    refreshMarket(w, o);
    const horses = o.market.map(x => x.horse), comments = Array.from({ length: 20 }, () => { refreshMarket(w, o); return o.market.map(x => x.comment); });
    const weak = Array.from({ length: 60 }, (_, i) => ({ ...structuredClone(horses[0]!), id: `weak${i}`, health: 1, healthYoung: 1 }));
    for (const h of weak) join(w, o, { horse: h, price: 500, sire: "", year: w.year });
    const hurt = { ...structuredClone(horses[1]!), hurt: { type: "骨折", weeks: 20 }, restUntil: abs + 20 };
    clinic(o, hurt, abs);
    const tired = w.horses.weak0!;
    tired.fatigue = 80; tired.resting = true;
    stepWorld(w);
    return { horses: horses.map(h => h.id && { ...h, id: "" }), comments, pasture: weak.map(h => w.horses[h.id]!.health), clinic: hurt.restUntil, mares: mareCount(o), walk: tired.fatigue };
  }
  const none = probe();
  const places: [Facility, keyof ReturnType<typeof probe>][] = [["ウォーキングマシン", "walk"], ["診療所", "clinic"], ["放牧地", "pasture"], ["育成厩舎", "comments"], ["繁殖厩舎", "mares"]];
  for (const [facility, key] of places) it(`${facility}は${key}だけに効く`, () => {
    const got = probe(facility);
    expect((Object.keys(none) as (keyof typeof none)[]).filter(k => JSON.stringify(got[k]) !== JSON.stringify(none[k]))).toEqual([key]);
  });
});
