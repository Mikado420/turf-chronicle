import { total } from "../src/core/horse";
import { ranchMareView } from "../src/game/bokujo-view";
import { miruOf, mitame } from "../src/game/mitate";
import { komaDan } from "../src/game/hanshoku";
import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import { weekOf } from "../src/game/koyomi";
import { MEIBA, toHorse } from "../src/game/data";
import { shijitsuView } from "../src/game/bokujo-gamen";
import { join, joinReady, levelOf, refreshMarket, release } from "../src/game/market";
import { newYear } from "../src/game/rivals";
import { chusen, moshikomu } from "../src/game/shijitsu";
import { iruOf } from "../src/game/teitetsu";
import { free } from "../src/game/owner";
import { stepWorld } from "../src/game/run";
import { absWeek } from "../src/game/seed";
import { birth, clinic, mareCount } from "../src/game/seisan";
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
    for (const price of [500, 1000, 3000, 30000]) expect(levelOf(2, price)).toBeCloseTo(levelOf(1, price) - 0.7);
  });
  it("同じ馬は2回売れない。手持ちは0より下にならない", () => {
    let w = june(two());
    const o = w.owners[0]!, at = o.market.findIndex(x => w.year - x.horse.birthYear === 2 && x.price <= 3000), sold = o.market[at]!.horse.id;
    o.medals = o.market[at]!.price;
    w = apply(w, { type: "buy", offer: at, name: "テストウマ" });
    expect(w.owners[0]!.medals).toBe(0);
    expect(w.owners[0]!.market[at]!.horse.id).not.toBe(sold);
    expect(w.owners[1]!.market.some(x => x.horse.id === sold)).toBe(false);
    expect(w.horses[sold]!.ownerId).toBe(w.owners[0]!.id);
    expect(() => apply(w, { type: "buy", offer: at, name: "テストニ" })).toThrow();
    expect(w.owners[0]!.medals).toBe(0);
  });
  it("牧場ごとの値段の幅と得意が決まりどおり。血統があり、9,000枚以上は銅の蹄鉄が要る", () => {
    const w = june(two()), o = w.owners[0]!;
    o.medals = 1e6;
    for (const x of o.market) {
      const [lo, hi] = B.ranch[x.ranch!]!.price;
      expect(x.price).toBeGreaterThanOrEqual(lo * 0.95); expect(x.price).toBeLessThanOrEqual(hi * 1.05);
      expect(x.horse.sireId && x.horse.damId && x.sire && x.rec).toBeTruthy();
      if (B.ranch[x.ranch!]!.dirt) expect(x.horse.aptitude.dirt).toBeGreaterThanOrEqual(x.horse.aptitude.turf);
    }
    const at = o.market.findIndex(x => x.price >= 9000 && w.year - x.horse.birthYear < 2);
    expect(() => apply(w, { type: "buy", offer: at, name: "" })).toThrow("銅の蹄鉄");
    o.tei = [5, 0, 0, 0];
    expect(apply(w, { type: "buy", offer: at, name: "" }).owners[0]!.tei![0]).toBe(5 - iruOf(o.market[at]!.price)![1]);
  });
});

describe("蹄鉄", () => {
  it("下の色を集めて上の色に替える。足りなければ替えられない", () => {
    const w = two();
    w.owners[0]!.tei = [10, 9, 9, 0];
    const a = apply(w, { type: "kaeru", k: 0 }), b = apply(a, { type: "kaeru", k: 1 }), c = apply(b, { type: "kaeru", k: 2 });
    expect(a.owners[0]!.tei).toEqual([0, 10, 9, 0]); expect(b.owners[0]!.tei).toEqual([0, 0, 10, 0]); expect(c.owners[0]!.tei).toEqual([0, 0, 0, 1]);
    expect(() => apply(a, { type: "kaeru", k: 0 })).toThrow();
    expect(() => apply(c, { type: "kaeru", k: 3 })).toThrow();
  });
});

describe("史実の幼駒", () => {
  it("申し込むとお金と蹄鉄を払い、月の終わりに1人だけが手に入れる。外れた人には戻る。ライバルにはもう出てこない", () => {
    let w = june(two());
    for (const o of w.owners) { o.medals = 100000; o.tei = [0, 9, 9, 9]; }
    const x = shijitsuView(w)[0]!;
    for (const owner of [0, 1]) w = apply(w, { type: "moshi", id: x.id, owner });
    expect(w.owners.map(o => o.medals)).toEqual([100000 - x.price, 100000 - x.price]);
    expect(() => apply(w, { type: "moshi", id: shijitsuView(w)[1]!.id })).toThrow();
    expect(apply(w, { type: "moshi", id: "" }).owners[0]).toMatchObject({ medals: 100000, tei: [0, 9, 9, 9] });
    chusen(w);
    const won = w.owners.filter(o => o.colts?.some(c => c.horse.name === x.name)), lost = w.owners.find(o => o !== won[0])!;
    expect(won).toHaveLength(1);
    expect(lost).toMatchObject({ medals: 100000, tei: [0, 9, 9, 9] });
    expect(shijitsuView(w).some(y => y.id === x.id)).toBe(false);
    expect(() => apply(w, { type: "moshi", id: shijitsuView(w)[0]!.id, owner: w.owners.indexOf(won[0]!) })).toThrow("1年に1頭");
    const colt = won[0]!.colts!.find(c => c.horse.name === x.name)!, born = colt.horse.birthYear;
    while (w.year < born + 2) newYear(w);
    expect(w.horses[x.id]).toBeUndefined();
    w.week = weekOf(6, 1); joinReady(w, won[0]!);
    expect(w.horses[colt.horse.id]).toMatchObject({ name: x.name, ownerId: won[0]!.id, kind: "player", peak: toHorse(MEIBA.find(m => m.id === x.id)!).peak });
  });
  it("手放すと、ふつうの名馬として出てくる", () => {
    const w = june(two()), o = w.owners[0]!;
    o.medals = 100000; o.tei = [0, 9, 9, 9];
    const x = shijitsuView(w)[0]!;
    moshikomu(w, o, x.id); chusen(w);
    release(w, o, o.colts!.find(c => c.horse.name === x.name)!.horse.id);
    expect(shijitsuView(w).some(y => y.id === x.id)).toBe(true);
  });
});

describe("牧場の牝馬", () => {
  it("お腹に子のいる牝馬を買うと、4月に子が生まれる", () => {
    const w = two(), o = w.owners[0]!;
    o.medals = 1e6; o.tei = [9, 0, 0, 0];
    const m = o.ranchMares!.find(h => h.ichi!.ko)!;
    const a = apply(w, { type: "buyMare", id: m.id }), me = a.owners[0]!;
    expect(me.plans).toHaveLength(1);
    a.week = weekOf(4, 1); birth(a, me);
    expect(me.colts!.find(c => c.horse.damId === m.id)?.horse.sireId).toBe(m.ichi!.ko);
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
    expect(Math.max(...w.seri!.lots.map(l => l.price))).toBeLessThanOrEqual(76000);
  });
  it("同じ馬は1人にしか売れない。上限の合計は手持ちを超えず、手持ちは0より下にならない", () => {
    const w = open(), [a, b] = [w.owners[0]!, w.owners[1]!];
    for (const lot of w.seri!.lots) { lot.cpu = 0; lot.start = 500; }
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

describe("セリと牧場の役割", () => {
  it("牧場は15,000枚まで。セリには45,000枚以上の馬が毎年1頭は出る", () => {
    const w = two();
    expect(Math.max(...B.ranch.map(r => r.price[1]))).toBe(15000);
    for (let i = 0; i < 40; i++) { w.year = 1980 + i; const s = makeSeri(w); expect(s.lots).toHaveLength(8); expect(Math.max(...s.lots.map(l => l.start / B.seri.start))).toBeGreaterThanOrEqual(45000); }
  });
  it("馬体の見立ては、セリのほうが当たりやすい", () => {
    const w = june(two()), list = Array.from({ length: 12 }, () => { refreshMarket(w, w.owners[0]!); return w.owners[0]!.market.map(x => x.horse); }).flat();
    const off = (sd?: number) => list.reduce((a, h) => a + Math.abs(mitame(w, h, sd) - total(h.peak)), 0) / list.length;
    expect(off(B.seri.gradeSd)).toBeLessThan(off() / 2);
  });
  it("史実の幼駒は7段。銀1から虹1まで。名牝は銅1から銀1まで", () => {
    const w = june(two()), S = CONFIG.satei;
    expect(S.iru).toEqual([[1, 1], [1, 3], [1, 5], [2, 1], [2, 3], [2, 5], [3, 1]]);
    expect([S.price.length, S.koma.length + 1]).toEqual([7, 7]);
    expect([66, 72.4, 72.5, 74, 75, 76, 77, 78, 81].map(komaDan)).toEqual([0, 0, 1, 2, 3, 4, 5, 6, 6]);
    for (const x of shijitsuView(w)) { const m = MEIBA.find(a => a.id === x.id)!; expect([x.price, x.iru]).toEqual([S.price[komaDan(m.level)], S.iru[komaDan(m.level)]]); }
    expect(S.rentIru).toEqual([[0, 1], [0, 3], [0, 5], [1, 1]]);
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

describe("売り物の見立て", () => {
  it("馬体の評価は、良い馬ほど高く出やすいが、当てにしきれない。同じ馬なら変わらない", () => {
    const w = june(two()), all = w.owners.flatMap(o => o.market).map(x => x.horse), more = Array.from({ length: 12 }, () => { refreshMarket(w, w.owners[0]!); return w.owners[0]!.market.map(x => x.horse); }).flat(), list = [...all, ...more];
    const at = (g: string) => list.filter(h => miruOf(w, h, undefined, 0.2).grade === g).map(h => total(h.peak)), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
    expect(mean(at("A"))).toBeGreaterThan(mean(at("C")) + 1);
    expect(Math.min(...at("A"))).toBeLessThan(mean(at("C"))); // Aでも外れがいる
    expect(miruOf(w, list[0]!, undefined, 0.2)).toEqual(miruOf(w, list[0]!, undefined, 0.2));
  });
  it("牝馬の★は成績と子の活躍だけで決まり、子出しでは変わらない", () => {
    const w = two(), before = ranchMareView(w).map(m => m.hoshi);
    for (const h of w.owners[0]!.ranchMares!) h.kodashi = 5;
    expect(ranchMareView(w).map(m => m.hoshi)).toEqual(before);
    expect(ranchMareView(w).filter(m => /GⅠ/.test(m.rec)).every(m => m.hoshi === 5)).toBe(true);
  });
});
