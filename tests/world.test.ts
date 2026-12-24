import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { eligible, rank } from "../src/core/calendar";
import { computeOdds, fits, planWeek } from "../src/game/entries";
import { makeRivals, makeWorld } from "../src/game/rivals";
import { autoWeek, finishRace, marginText, runRace } from "../src/game/run";
import { absWeek } from "../src/game/seed";
import type { World } from "../src/game/types";

/** weeks 週を進めながら、出走の決まりを破った件数を数える */
function play(world: World, weeks: number) {
  const bad = { eligible: 0, fit: 0, gap: 0, rest: 0, tired: 0, few: 0, max: 0, twice: 0, share: 0, legendRuns: 0, legendStop: 0, hint: 0, result: 0 };
  for (let k = 0; k < weeks; k++) {
    const abs = absWeek(world), races = planWeek(world), seen = new Set<string>();
    for (const w of races) {
      const horses = w.entries.map(e => world.horses[e.horseId]!), n = horses.length;
      if (n < CONFIG.rivals.minField) bad.few++;
      if (n > w.race.max) bad.max++;
      if (horses.filter(h => h.kind === "legend").length > n * CONFIG.rivals.legendShare[rank(w.race.grade)]! + 1e-9 && n > CONFIG.rivals.minField) bad.share++;
      const hints = w.entries.flatMap(e => e.hint?.text ?? []);
      if (hints.length < 4 || hints.length > 6 || new Set(hints).size !== hints.length) bad.hint++;
      for (const h of horses) {
        if (!eligible(h, w.race, world.year)) bad.eligible++;
        if (!fits(h, w.race)) bad.fit++;
        if (abs - h.lastRun < CONFIG.rivals.minGap) bad.gap++;
        if (h.restUntil > abs || h.retired) bad.rest++;
        if (h.fatigue > CONFIG.rivals.maxFatigue) bad.tired++;
        if (seen.has(h.id)) bad.twice++;
        seen.add(h.id);
      }
    }
    const { year } = world;
    for (const w of autoWeek(world, races)) {
      const r = w.result!, out = [...w.scratched, ...w.excluded];
      if (r.order.length + out.length !== w.entries.length || out.some(i => r.place[i] !== null || r.order.includes(i))) bad.result++;
      w.entries.forEach((e, i) => { if (world.horses[e.horseId]?.kind === "legend" && r.status[i] !== "ok") bad.legendStop++; });
    }
    for (const h of Object.values(world.horses)) if (h.kind === "legend" && h.records.filter(x => x.year === year).length > CONFIG.rivals.legendRunsPerYear) bad.legendRuns++;
  }
  return bad;
}

describe("競馬界", () => {
  it("架空馬600頭と名馬60頭", () => {
    const all = makeRivals(3), f = all.filter(h => h.kind === "fictional"), female = f.filter(h => h.sex === "female").length;
    expect([f.length, all.length - f.length, new Set(all.map(h => h.name)).size, new Set(all.map(h => h.id)).size]).toEqual([600, 60, 660, 660]);
    expect(female).toBeGreaterThan(250); expect(female).toBeLessThan(350);
  });
  it("2年分で決まりの違反がなく、同じ種なら同じ結果", () => {
    const a = makeWorld(11), b = makeWorld(11), at = performance.now(), bad = play(a, 104), sec = (performance.now() - at) / 1000;
    expect(Object.entries(bad).filter(x => x[1])).toEqual([]);
    expect(sec).toBeLessThan(30); // 1年あたり15秒
    expect(a.year).toBe(3);
    expect(Object.values(a.horses).filter(h => h.kind === "fictional").length).toBe(600);
    for (let k = 0; k < 104; k++) autoWeek(b);
    expect(JSON.stringify(b) === JSON.stringify(a)).toBe(true);
  }, 90000);
  it("着差の文字", () => {
    expect([0.01, 0.02, 0.06, 0.1, 0.15, 0.2, 0.22, 0.4, 1.7, 9].map(marginText)).toEqual(["ハナ", "アタマ", "クビ", "1/2", "3/4", "1", "2", "3", "10", "大差"]);
  });
  it("取消のある倍率と結果は、元の馬番のまま。使った優先出走権は消える", () => {
    const world = makeWorld(5), w = planWeek(world)[0]!;
    w.scratched = [2]; w.excluded = [4];
    const id = w.entries[0]!.horseId; world.horses[id]!.rights = [w.race.id, "other"];
    const { odds, oddsAfterScratch: after } = computeOdds(w, world), r = runRace(w, world);
    expect(odds.win[2]).toBeGreaterThan(0); expect(after!.win[2]).toBe(0); expect(after!.win[4]).toBeGreaterThan(0);
    expect(Object.keys(after!.quinella).some(k => k.split("-").includes("2"))).toBe(false);
    expect(computeOdds(w, world)).toEqual({ odds, oddsAfterScratch: after });
    finishRace(w, world, r);
    const rec = (i: number) => world.horses[w.entries[i]!.horseId]!;
    expect([rec(2).records[0]!.status, rec(4).records[0]!.status, rec(2).fatigue]).toEqual(["scratch", "exclude", 0]);
    expect(world.horses[id]!.rights).not.toContain(w.race.id); expect(world.horses[id]!.rights).toContain("other");
    const first = rec(r.order[0]!); expect(first.earnings).toBe(w.race.prize1); expect(first.fatigue).toBeGreaterThanOrEqual(35);
  }, 30000);
});
