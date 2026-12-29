// レースのCM：題字がはみ出さない、41.4秒の時間割、注目馬5頭と字幕、1つのレースにつき1回
import { expect, test } from "vitest";
import { CONFIG } from "../src/config";
import { RACES } from "../src/core/calendar";
import { MEIJIKKYO } from "../src/game/bond";
import { cmLeft, cmOf, cutsOf, hasCm, kotoOf, starsOf } from "../src/game/cm";
import { HITOKOTO } from "../src/game/data";
import { planWeek } from "../src/game/entries";
import { apply } from "../src/game/game";
import { makeWorld } from "../src/game/rivals";
import type { World } from "../src/game/types";
import { EN, titleOf } from "../src/ui/cmTitle";

const G1 = RACES.filter(hasCm);

function at(name: string, history: string[] = []): World {
  const world = makeWorld(3, 1999); world.week = RACES.find(r => r.name === name)!.week; world.phase = "prep"; world.asHistory = history;
  world.races = planWeek(world); return world;
}

test("37レースの題字が、枠と画面からはみ出さない", () => {
  expect(G1.length).toBe(37);
  for (const r of G1) {
    const t = titleOf(r.name, r.grade);
    for (const g of t.glyphs) {
      const left = g.anchor === "middle" ? g.x - g.w / 2 : g.anchor === "end" ? g.x - g.w : g.x;
      expect(left, r.name).toBeGreaterThanOrEqual(20); expect(left + g.w, r.name).toBeLessThanOrEqual(400);
      expect(g.y, r.name).toBeLessThan(t.line);
    }
    expect(t.top, r.name).toBeGreaterThan(130);
    expect(t.en.text, r.name).toBe(EN[r.name]); expect(t.en.text.length).toBeGreaterThan(5);
    expect(t.en.size, r.name).toBeGreaterThan(9);
    expect(t.en.x + t.en.w, r.name).toBeLessThan(t.grade.x - 10);
    expect(t.grade.x + t.grade.w, r.name).toBeLessThanOrEqual(400);
  }
});

test("時間割は41.4秒。一言は全部出るまでくり返さない", () => {
  const cuts = cutsOf(5);
  expect(cuts.at(-1)!.b).toBeCloseTo(41.4, 6);
  cuts.slice(1).forEach((c, i) => expect(c.a).toBe(cuts[i]!.b));
  CONFIG.cm.cuts.forEach((q, i) => expect(q.reduce((a, b) => a + b, 0)).toBe(CONFIG.cm.star[i]));
  for (const r of G1) {
    const n = HITOKOTO[r.name]!.length, first = CONFIG.koyomi.first, got = Array.from({ length: n }, (_, i) => kotoOf({ seed: 5, year: first + i }, r.name));
    expect(new Set(got).size, r.name).toBe(n);
    got.forEach(x => expect(x.length, x).toBeLessThanOrEqual(26));
  }
});

test("注目馬は5頭。字幕は1.5秒以上で、終わったレースの言葉だけ", () => {
  const all = Object.keys(MEIJIKKYO).map(k => k.replace("|", ""));
  const world = at("有馬記念", all), w = world.races.find(x => x.race.name === "有馬記念")!, cm = cmOf(world, w);
  expect(cm.stars.length).toBe(5);
  for (const s of cm.stars) {
    const own = cm.cuts.filter(c => c.kind === "uma" && cm.stars[c.h] === s);
    expect(s.cues[0]!.t).toBe(own[0]!.a);
    s.cues.forEach((c, i) => expect((s.cues[i + 1]?.t ?? own.at(-1)!.b) - c.t).toBeGreaterThanOrEqual(CONFIG.cm.hold - 1e-9));
  }
  const quoted = cm.stars.flatMap(s => s.cues.filter(c => c.hot));
  expect(quoted.length).toBeGreaterThan(0);
  const now = MEIJIKKYO["1999|有馬記念"]!.flatMap(x => x.s.split(/\{[hb]\}/)).filter(x => x.length >= 6);
  for (const c of cm.stars.flatMap(s => s.cues)) { expect(now.some(x => c.text.includes(x))).toBe(false); expect(c.text).not.toMatch(/[{}]/); }
  const none = at("有馬記念"); // 1つも史実どおりに終わっていなければ、事実の文だけ
  expect(cmOf(none, none.races.find(x => x.race.name === "有馬記念")!).stars.flatMap(s => s.cues).filter(c => c.hot)).toEqual([]);
});

test("名馬がいれば愛馬や架空馬より先。同じ年は、いつ聞いても同じ", () => {
  const world = at("宝塚記念"), w = world.races.find(x => x.race.name === "宝塚記念")!, kinds = starsOf(world, w).map(i => world.horses[w.entries[i]!.horseId]!.kind);
  const legends = w.entries.filter(e => world.horses[e.horseId]!.kind === "legend").length;
  expect(kinds.filter(k => k === "legend").length).toBe(Math.min(5, legends));
  expect(cmOf(world, w)).toEqual(cmOf(world, w));
});

test("1つのレースにつき1回だけ流れる", () => {
  const world = at("有馬記念");
  const own = apply({ ...at("有馬記念"), owners: [] }, { type: "newGame", name: "わたし", silk: { pattern: 0, base: 0, accent: 1 } });
  own.week = world.week; own.phase = "prep"; own.races = world.races; Object.assign(own.horses, world.horses);
  const left = cmLeft(own); expect(left.length).toBeGreaterThan(0);
  let next = own; for (const w of left) next = apply(next, { type: "cmSeen", raceId: w.race.id });
  expect(cmLeft(next)).toEqual([]);
  expect(cmLeft({ ...next, year: 2000 }).length).toBe(left.length); // 翌年はまた流れる
});
