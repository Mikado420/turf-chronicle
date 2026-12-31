// 再現の回：70%の抽選、つながりの組、名馬全頭の着順、史実どおりに終わった記録
import { beforeAll, expect, test } from "vitest";
import { years } from "../tools/files";
import { raceById } from "../src/core/calendar";
import links from "../src/data/links.json";
import { relive } from "../src/game/bond";
import { computeOdds, planWeek } from "../src/game/entries";
import { replay } from "../src/game/replay";
import { makeWorld } from "../src/game/rivals";
import { finishRace, runRace } from "../src/game/run";
import { forget, holdsIn, isRelive, matches } from "../src/game/saigen";
import type { WeekRace, World } from "../src/game/types";

const RACES: [number, string][] = [[1999, "有馬記念"], [1977, "有馬記念"], [1984, "ジャパンC"], [1990, "有馬記念"], [1993, "日本ダービー"], [1998, "菊花賞"], [2001, "ジャパンC"], [2005, "日本ダービー"], [2006, "有馬記念"], [2012, "ジャパンC"], [2020, "ジャパンC"]];
const groups = links.groups as string[][];
const table: { world: World; w: WeekRace; name: string; H: { id?: string; o: number; mg?: number; t6?: number }[]; tm?: number; before: string; out: number }[] = [];

beforeAll(async () => {
  for (const [y, name] of RACES) {
    const s = (await years.saigen(y)).find(x => x.name === name);
    if (!s) throw new Error(`${y}${name} の材料がない`);
    const world = makeWorld(1, y);
    world.week = raceById(s.race)!.week;
    const w = planWeek(world).find(x => x.race.id === s.race)!;
    while (!isRelive(w, world) && world.seed < 200) world.seed++;
    Object.assign(w, computeOdds(w, world));
    const before = JSON.stringify(computeOdds(w, world));
    w.result = runRace(w, world);
    table.push({ world, w, name: y + name, H: s.H, tm: s.tm, before, out: s.H.filter(h => h.id && h.o > 0).length });
  }
}, 120000);

test("1999年の有馬記念ほか10レースで、名馬全頭の着順が史実と合う", () => {
  for (const { w, world, name, H, out } of table) {
    expect(out, name).toBeGreaterThan(0);
    for (const h of H) if (h.id && h.o > 0) expect(w.result!.place[w.entries.findIndex(e => e.horseId === h.id)], name + h.id).toBe(h.o);
    expect(matches(w, world.year), name).toBe(true);
  }
});

test("着差・勝ち時計・残り600mの通過が、史実に近い", () => {
  let gap = 0, n = 0, six = 0, m = 0, timed = 0;
  for (const { w, name, H, tm } of table) {
    const res = w.result!, at = (id?: string) => w.entries.findIndex(e => e.horseId === id), win = res.time[res.order[0]!]!;
    if (tm) { timed++; expect(Math.abs(win - tm), name).toBeLessThan(0.1); }
    for (const h of H) {
      if (!h.id || !(h.o > 0)) continue;
      const i = at(h.id), t = res.time[i]!;
      if (h.o > 1 && h.mg != null) { gap += Math.abs(t - win - h.mg); n++; }
      if (tm && h.t6 != null) { six += Math.abs(t - res.last3f[i]! - h.t6); m++; }
    }
  }
  expect(timed).toBeGreaterThan(5); expect(gap / n).toBeLessThan(0.1); expect(six / m).toBeLessThan(0.3);
});
test("観戦の走りは、結果の着順と時計に合う", () => {
  for (const { w, name } of table) {
    const r = replay(w)!, ok = r.order.filter(i => r.status[i] === "ok").map(i => r.alive[i]!);
    expect(ok, name).toEqual(w.result!.order.filter(i => w.result!.status[i] === "ok"));
    r.alive.forEach((i, k) => { if (r.status[k] === "ok") expect(Math.abs(r.time[k]! - w.result!.time[i]!), name).toBeLessThan(0.01); });
  }
});

test("倍率は寄せる前の力で決まり、再現の回かどうかで変わらない", () => {
  for (const { w, world, name, before } of table) {
    let seed = 1;
    while (isRelive(w, { ...world, seed })) seed++; // 再現の回にならない種
    expect(JSON.stringify(computeOdds(w, { ...world, seed })), name).toBe(before);
  }
}, 60000);

test("1,000回の種で、再現の回は70%±3%。同じ組なら必ず同じ結果", () => {
  let hit = 0, all = 0;
  for (const { world, w, name } of table) for (let seed = 1; seed <= 1000; seed++) {
    const v = isRelive(w, { ...world, seed });
    expect(v).toBe(relive(seed, name));
    if (name === "1999有馬記念") { all++; hit += +v; }
  }
  expect(Math.abs(hit / all - 0.7)).toBeLessThanOrEqual(0.03);
  expect(groups.length).toBeGreaterThan(0);
  for (const g of groups) for (let seed = 1; seed <= 100; seed++) expect(new Set(g.map(k => relive(seed, k))).size, g[0]).toBe(1);
});

test("つながりの鍵は、レースの材料の鍵と同じ形で、材料にある", async () => {
  const keys = new Set<string>();
  for (let y = 1976; y <= 2023; y++) for (const s of await years.saigen(y)) keys.add(y + s.name);
  const need = [...new Set([...groups.flat(), ...Object.keys(links.links), ...Object.values(links.links as Record<string, string[]>).flat()])].filter(k => +k.slice(0, 4) >= 1976 && +k.slice(0, 4) <= 2023);
  expect(need.filter(k => !keys.has(k))).toEqual([]);
}, 60000);

test("史実どおりに終わったことを World に残し、古い分はつながりに要るレースだけ残す", () => {
  const { world, w } = table[0]!;
  world.asHistory = [];
  finishRace(w, world, w.result!);
  expect(world.asHistory).toContain("1999有馬記念");
  const [race, need] = Object.entries(links.links as Record<string, string[]>).find(([, v]) => v.length && v.every(k => +k.slice(0, 4) >= 1976))!;
  const later = { ...world, year: +race.slice(0, 4) + 3, asHistory: [...need, "1976ないレース"] } as World;
  expect(holdsIn({ ...later, asHistory: [] }, race)).toBe(false);
  forget(later);
  expect(later.asHistory).toEqual(need);
  expect(holdsIn(later, race)).toBe(true);
});
