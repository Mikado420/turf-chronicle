import { describe, expect, it } from "vitest";
import type { Horse, RunRecord } from "../src/core/types";
import { blank } from "../src/game/blank";
import { IMYO, MEIBA } from "../src/game/data";
import { ATO, award, CONDITIONS, earned, nameFor } from "../src/game/imyo";
import { careerOf } from "../src/game/koyomi";
import type { World } from "../src/game/types";

const all = { ...CONDITIONS, ...ATO };
const win = (name: string, o: Partial<RunRecord> = {}): RunRecord => ({ raceId: "", name, grade: "G1", year: 2000, week: 20, surface: "turf", distance: 2400, place: 1, status: "ok", margin: 0, corners: [], last3f: 35, last3fRank: 0, ...o });
const horse = (o: Partial<Horse> = {}): Horse => ({ ...blank(), id: "t", name: "テスト", kind: "player", sex: "male", birthYear: 1997, ...o }) as Horse;

describe("異名", () => {
  it("256個すべてに条件の関数がある", () => {
    expect(IMYO.length).toBe(256);
    expect(IMYO.filter(x => !all[x.name]).map(x => x.id)).toEqual([]);
    expect(Object.keys(all).length).toBe(256);
    expect(Object.keys(ATO).length).toBe(5);
  });

  it("名馬の戦績で、180個以上がだれかに当てはまる", () => {
    const horses = Object.fromEntries(MEIBA.map(m => [m.id, careerOf(m)]));
    const world = { horses } as unknown as World, got = new Set<string>();
    for (const h of Object.values(horses)) for (const table of [CONDITIONS, ATO]) {
      const names = new Set(earned(world, h, table));
      for (const x of IMYO) if (names.has(nameFor(x, h.sex) ?? "")) got.add(x.name);
    }
    console.log(`名馬の戦績で当てはまる異名 ${got.size}/256`);
    expect(got.size).toBeGreaterThanOrEqual(180);
  }, 300_000);

  it("獲得したら消えず、引退のあとの5個は自動では付かない", () => {
    const h = horse({ records: [win("日本ダービー")] });
    award(undefined, h);
    const before = [...h.titles];
    expect(before.length).toBeGreaterThan(0);
    h.records = [win("有馬記念", { place: 12, year: 2001 })];
    award(undefined, h);
    expect(before.every(t => h.titles.includes(t))).toBe(true);
    expect(h.title).toBeUndefined(); // 愛馬の付ける異名は持ち主が選ぶ
    expect(h.titles.some(t => ATO[t])).toBe(false);
  });

  it("架空馬は、いちばんめずらしいものを付ける", () => {
    const h = horse({ kind: "fictional", records: [win("皐月賞", { week: 14 }), win("日本ダービー"), win("菊花賞", { week: 40 })] });
    award(undefined, h);
    const rare = (n: string) => IMYO.find(x => x.name === n || x.female === n)!.rare;
    expect(rare(h.title!)).toBe(Math.max(...h.titles.map(rare)));
  });

  it("二つ名の名馬には付けない", () => {
    const m = MEIBA.find(x => x.futatsuna && !x.guest)!, h = careerOf(m);
    award(undefined, h);
    expect(h.titles).toEqual([m.futatsuna]);
  });
});
