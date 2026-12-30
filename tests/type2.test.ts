import { expect, test } from "vitest";
import { styleOf } from "../src/core/horse";
import { BAD_TRAITS, GOOD_TRAITS, type Kin, type Pedigree } from "../src/core/types";
import { pedigree } from "../src/game/blood";
import { HINBA, kinOf, MEIBA, toHorse } from "../src/game/data";
import { apply } from "../src/game/game";
import { slotNext, slotsOf } from "../src/game/owner";
import { pack, sound, unpack } from "../src/ui/backup";
import { years } from "../tools/files";
import { start } from "../tools/player";

const GRADES = ["早熟", "早め", "普通", "遅め", "晩成"], TEMPERS = ["素直", "ふつう", "前向き", "激しい", "気分屋"];
const isTrait = (t: string) => ([...GOOD_TRAITS, ...BAD_TRAITS] as string[]).includes(t) || /.+巧者$/.test(t);

test("1,228頭が馬の型になり、能力・脚質・特性・気性がデータと合う", () => {
  const horses = MEIBA.map(toHorse);
  expect(horses.length).toBe(1228);
  expect(new Set(horses.map(h => h.id)).size).toBe(1228);
  horses.forEach((h, i) => {
    const m = MEIBA[i]!, p = h.peak;
    expect([p.speed, p.stamina, p.burst, p.guts, p.power]).toEqual(m.stats);
    expect([h.name, h.birthYear, h.sex, h.style, h.traits, h.temper, h.growth, h.health, h.healthYoung]).toEqual([m.name, m.born, m.sex, m.style, m.traits, m.temper, m.grow, m.health, m.healthYoung]);
    expect(h.aptitude).toEqual({ turf: m.turf, dirt: m.dirt, minDistance: m.min, maxDistance: m.max });
    expect(styleOf(h)).toBe(m.style);
    expect(h.traits.every(isTrait)).toBe(true);
    expect(GRADES).toContain(h.growth);
    expect(TEMPERS).toContain(h.temper);
    expect(["male", "female", "gelding"]).toContain(h.sex);
    for (const x of [...Object.values(p), h.health, h.healthYoung, h.body, h.wave, h.kodashi]) expect(Number.isFinite(x)).toBe(true);
    expect(h.title).toBe(m.futatsuna ?? undefined);
  });
  expect(toHorse(MEIBA[0]!)).toEqual(horses[0]);
});

const depthOf = (p: Pedigree | null): number => (p ? 1 + Math.max(depthOf(p.sire), depthOf(p.dam)) : 0);

test("5代の血統が引ける。分からない先祖は空", () => {
  // 1番の馬の父は2番、母は3番…とつなぐ
  const book = (id: string): Kin | undefined => (+id < 1000 ? { id, name: `馬${id}`, sireId: `${+id * 2}`, damId: `${+id * 2 + 1}` } : undefined);
  const p = pedigree("1", book)!;
  expect(depthOf(p)).toBe(6); // 本人と5代
  let count = 0;
  const walk = (x: Pedigree | null, gen: number) => { if (!x) return; if (gen === 5) count++; walk(x.sire, gen + 1); walk(x.dam, gen + 1); };
  walk(p, 0);
  expect(count).toBe(32);
  expect(p.sire!.sire!.sire!.sire!.sire!.name).toBe("馬32");
  expect(p.dam!.dam!.dam!.dam!.dam!.name).toBe("馬63");
  expect(pedigree("9999", book)).toBeNull();
});

test("名馬の血統は、データの父・母・母の父と合う", () => {
  for (const m of MEIBA) {
    const p = pedigree(m.id, kinOf)!;
    expect(p.name).toBe(m.name);
    expect(depthOf(p)).toBeLessThanOrEqual(6);
  }
  for (const h of HINBA) {
    const p = pedigree(h.id ?? `d:${h.name}`, kinOf)!;
    expect(p.name).toBe(h.name);
    if (h.sire) expect(p.sire!.name).toBe(h.sire);
    if (h.sire && h.bms && !h.id) expect(p.dam!.sire!.name).toBe(h.bms);
  }
  expect(MEIBA.some(m => pedigree(m.id, kinOf)!.dam?.sire)).toBe(true); // 母と母の父まで分かる馬がいる
});

test("年ごとのファイルは、同じ年を1度だけ読む", async () => {
  const a = years.saigen(2005);
  expect(years.saigen(2005)).toBe(a);
  expect((await a).every(r => r.H.length > 0)).toBe(true);
  expect(Object.keys(await years.senreki(2002)).length).toBeGreaterThan(0);
});

test("前の版の記録は読み込まない。落ちもしない", async () => {
  const world = start(5), old = { ...world, version: 1 };
  expect(sound(world)).toBe(true);
  for (const x of [old, undefined, null, {}, { version: 1 }, "x"]) expect(sound(x)).toBe(false);
  await expect(unpack((await pack(world)).replace("-2:", "-1:"))).rejects.toThrow("新しい競馬界を始める");
  await expect(unpack(await pack(old as never))).rejects.toThrow("足りない");
}, 60000);

test("馬主は何人でも。印、賭け、メダルは人ごとに分かれる", () => {
  let w = start(5);
  const before = structuredClone(w.owners[0]!);
  w = apply(w, { type: "newGame", owner: 1, name: "二人目", silk: before.silk });
  const race = w.races.find(x => x.odds)?.race.id ?? w.races[0]!.race.id;
  w = apply(w, { type: "mark", owner: 1, raceId: race, n: 0, mark: "◎" });
  expect(w.owners[1]!.marks[race]).toEqual({ 0: "◎" });
  expect(w.owners[0]).toEqual(before);
  expect(w.owners[1]!.market.length).toBeGreaterThan(0);
  expect(() => apply(w, { type: "close", owner: 5 })).toThrow("馬主");
  expect(slotsOf({ ...before, earned: 0 })).toBe(3);
  expect(slotsOf({ ...before, earned: 14999 })).toBe(3);
  expect(slotsOf({ ...before, earned: 15000 })).toBe(4);
  expect(slotNext({ ...before, earned: 1137 })).toBe(13863);
  expect(slotNext({ ...before, earned: 70000 })).toBeUndefined();
  expect(slotsOf({ ...before, earned: 70000 })).toBe(6);
}, 60000);
