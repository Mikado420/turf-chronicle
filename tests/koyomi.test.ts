import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { ageOf, raceById } from "../src/core/calendar";
import { apply, newWorld } from "../src/game/game";
import { MEIBA } from "../src/game/data";
import { planWeek } from "../src/game/entries";
import { calendarOf, planOf } from "../src/game/koyomi";
import { makeWorld } from "../src/game/rivals";
import { autoWeek } from "../src/game/run";
import type { World } from "../src/game/types";
import { years } from "../tools/files";

const byName = (name: string) => MEIBA.find(m => m.name === name)!.id;

/** 1年進めて、saigen と違う出走の数と、決まりを破った数を数える */
async function playYear(world: World) {
  const { year } = world, saigen = await years.saigen(calendarOf(year).year), bad = { missing: 0, extra: 0, twice: 0, age: 0, max: 0, few: 0, record: 0 };
  const want = new Set(saigen.flatMap(s => s.H.filter(h => h.id).map(h => `${s.race}|${h.id}`)));
  let ran = 0;
  for (let k = 0; k < 52; k++) {
    const races = planWeek(world), seen = new Set<string>();
    for (const w of races) {
      if (w.entries.length > w.race.max) bad.max++;
      if (w.entries.length < CONFIG.rivals.minField) bad.few++;
      for (const { horseId } of w.entries) {
        const h = world.horses[horseId]!, age = ageOf(h, year);
        if (seen.has(horseId)) bad.twice++;
        seen.add(horseId);
        if (h.kind !== "legend") continue;
        ran++;
        if (age < 2 || age > 9) bad.age++; // 今と年齢の条件が違ったレース（1999年のマリーンCなど）は、史実どおり走らせる
        if (!want.delete(`${w.race.id}|${horseId}`) && !planOf(year).races.get(w.race.id)?.ids.includes(horseId)) bad.extra++;
      }
    }
    const horses = { ...world.horses }, week = world.week;
    for (const w of autoWeek(world, races)) for (const e of w.entries) if (horses[e.horseId]?.records.filter(r => r.year === year && r.week === week).length !== 1) bad.record++;
  }
  bad.missing = want.size;
  return { bad, ran };
}
const CLEAN = { missing: 0, extra: 0, twice: 0, age: 0, max: 0, few: 0, record: 0 };

describe("名馬の暦", () => {
  it("1976〜1978年：saigen どおりに出走し、テンポイントが1978年に引退する", async () => {
    const world = makeWorld(3), id = byName("テンポイント");
    expect([world.year, world.week]).toEqual([1976, 1]);
    for (let y = 1976; y <= 1978; y++) {
      if (y === 1978) expect(world.horses[id]!.retired).toBeFalsy();
      const at = performance.now(), { bad, ran } = await playYear(world);
      expect(bad).toEqual(CLEAN); expect(ran).toBeGreaterThan(50);
      expect((performance.now() - at) / 1000).toBeLessThan(20);
    }
    expect(world.year).toBe(1979); expect(world.horses[id]).toBeUndefined();
  }, 120000);
  it("1998〜1999年も saigen どおり。始まる前の戦績と海外のレースが入り、招待馬は走る週だけいる", async () => {
    const world = makeWorld(4, 1998), el = byName("エルコンドルパサー"), guests = new Set(MEIBA.filter(m => m.guest).map(m => m.id));
    expect(world.horses[byName("サイレンススズカ")]!.records.filter(r => r.year === 1997).length).toBeGreaterThan(5);
    expect(Object.keys(world.horses).filter(i => guests.has(i))).toEqual([]);
    expect((await playYear(world)).bad).toEqual(CLEAN);
    const horse = world.horses[el]!;
    expect((await playYear(world)).bad).toEqual(CLEAN);
    expect(horse.records.some(r => r.year === 1999 && r.name.includes("凱旋門") && r.place === 2 && !r.raceId)).toBe(true);
    expect(horse.retired).toBe(true);
  }, 120000);
  it("海外の週は「海外遠征中」になり、海外GⅠの勝ちは次の週の知らせに出る", () => {
    const world = makeWorld(5, 1999), el = byName("エルコンドルパサー"), row = [...planOf(1999).past].find(([, l]) => l.some(p => p.id === el && p.record.place === 1))!;
    world.week = row[0]; planWeek(world);
    expect(world.horses[el]!.abroad?.place).toBeTruthy();
    world.owners = apply(newWorld(1), { type: "newGame", name: "みかど", silk: { pattern: 1, base: 1, accent: 2 } }).owners;
    autoWeek(world);
    expect(world.pending).toContainEqual({ horseId: el, kind: "abroad", name: "エルコンドルパサー", race: expect.stringContaining("サンクルー") });
  }, 30000);
  it("48年分の日程：max 超え・同じ週の2走・海外の数", () => {
    let over = 0, twice = 0, loose = 0, runs = 0, clash = 0, wins = 0; const abroad: string[] = [];
    for (let y = 1976; y <= 2026; y++) {
      const plan = planOf(y), seen = new Set<string>();
      loose += plan.loose;
      for (const [race, { ids }] of plan.races) { const r = raceById(race)!; if (ids.length > r.max) over++; for (const id of ids) { runs++; const k = `${r.week}|${id}`; if (seen.has(k)) twice++; seen.add(k); } }
      for (const [w, list] of plan.past) for (const p of list) { const k = `${w}|${p.id}`; if (seen.has(k)) clash++; seen.add(k); if (p.abroad && y < 2024) { abroad.push(p.id); if (p.record.place === 1 && p.record.grade === "G1") wins++; } }
    }
    expect({ over, twice, clash }).toEqual({ over: 0, twice: 0, clash: 0 });
    expect(runs).toBeGreaterThan(17000); expect(loose).toBeLessThan(5); // loose=史実の戦績に同じ日の行がない出走
    // 企画書の数え方：約260頭・約540走・GⅠの勝ち約55回
    expect(Math.abs(new Set(abroad).size - 260)).toBeLessThan(15); expect(Math.abs(abroad.length - 540)).toBeLessThan(25); expect(Math.abs(wins - 55)).toBeLessThan(5);
  });
  it("2023年の次は2周目の1976年。愛馬とお金は続き、名馬がまた2歳から走る", async () => {
    let world = makeWorld(6, 2023);
    world.week = 52;
    expect(calendarOf(2023)).toEqual({ lap: 1, year: 2023 });
    autoWeek(world, []);
    expect(calendarOf(world.year)).toEqual({ lap: 2, year: 1976 });
    const tt = world.horses[byName("テンポイント")]!;
    expect(ageOf(tt, world.year)).toBe(3);
    expect((await playYear(world)).bad).toEqual(CLEAN);
  }, 60000);
});

it("出られる馬が足りない年でも、桜花賞は史実の頭数で走る", () => {
  const w = makeWorld(1); while (w.year < 1981) {
    for (const r of autoWeek(w)) if (r.race.name === "桜花賞") expect(r.entries.length, `${w.year}`).toBe(Math.min(r.race.max, Math.max(CONFIG.rivals.minField, planOf(w.year).races.get(r.race.id)!.n!)));
  }
});
