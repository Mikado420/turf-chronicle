// 名実況：再現の回だけ流れる。前提が崩れた言葉は流さない。全部の8割以上が流れる
import { expect, test } from "vitest";
import { years } from "../tools/files";
import { raceById } from "../src/core/calendar";
import { CONFIG } from "../src/config";
import { MEIJIKKYO, needsOf } from "../src/game/bond";
import { captions } from "../src/game/captions";
import { computeOdds, planWeek } from "../src/game/entries";
import { scenesOf } from "../src/game/meijikkyo";
import { tashikame } from "../src/game/tashikame";
import { replay } from "../src/game/replay";
import { makeWorld } from "../src/game/rivals";
import { runRace } from "../src/game/run";
import { happened, isRelive } from "../src/game/saigen";
import type { WeekRace, World } from "../src/game/types";

const NEEDS = Object.values(MEIJIKKYO).flat().flatMap(needsOf); // 前提がすべて史実どおりだった世界
const raceOf = async (year: number, name: string) => (await years.saigen(year)).find(x => x.name === name)?.race;

/** その週の出走表を作る。relive で再現する回かどうかを選ぶ */
function card(world: World, id: string, relive: boolean): WeekRace | undefined {
  world.week = raceById(id)!.week; world.seed = 11;
  const w = planWeek(world).find(x => x.race.id === id);
  if (!w) return undefined;
  while (isRelive(w, world) !== relive && world.seed < 200) world.seed++;
  Object.assign(w, computeOdds(w, world));
  return w;
}

/** 走らせて、画面（RaceView.tsx）と同じ渡し方で実況を作る */
function call(world: World, w: WeekRace) {
  w.result = runRace(w, world);
  const name = (i: number) => world.horses[w.entries[i]!.horseId]!.name, scenes = scenesOf(w, world);
  const g1 = w.race.grade === "G1" || w.race.grade === "Jpn1";
  const said = captions(replay(w)!, 5, { name, race: w.race.name, pop: w.entries.map((_, i) => w.odds?.pop[i] ?? 99), g1, scenes }, {}).map(c => c.text).join("／");
  return { name, scenes, said };
}

test("1999年有馬記念：再現の回で名実況が流れ、再現しない回では1つも流れない", async () => {
  const id = (await raceOf(1999, "有馬記念"))!, world = makeWorld(1, 1999);
  world.asHistory = NEEDS;
  const yes = call(world, card(world, id, true)!);
  const flowed = yes.scenes.filter(s => yes.said.includes(s.text.replaceAll("{h}", yes.name(s.h)).replaceAll("{b}", s.b === undefined ? "" : yes.name(s.b))));
  expect(flowed.length).toBeGreaterThan(0);
  const no = call(world, card(world, id, false)!);
  expect(no.scenes).toEqual([]);
  const lines = MEIJIKKYO["1999|有馬記念"]!.flatMap(x => x.s.split(/\{[hb]\}/)).filter(x => x.length >= 6);
  expect(lines.filter(x => no.said.includes(x)).length).toBe(0);
});

test("名実況は8割以上が流れ、前提が崩れた言葉は除かれる", async () => {
  const worlds = new Map<number, World>();
  let lines = 0, said = 0, wrong = 0, dropped = 0;
  for (const [key, list] of Object.entries(MEIJIKKYO)) {
    lines += list.length;
    const [y, name] = key.split("|") as [string, string], year = Number(y);
    const id = year >= CONFIG.koyomi.first ? await raceOf(year, name) : undefined;
    if (!id) continue;
    const world = worlds.get(year) ?? makeWorld(1, year); worlds.set(year, world);
    world.asHistory = NEEDS;
    const w = card(world, id, true);
    if (!w || !isRelive(w, world)) continue;
    const c = call(world, w), full = scenesOf(w, world); // 相手に先着したかは、走ったあとで決まる
    said += list.filter(x => {
      const s = c.scenes.find(q => [x.s, ...(x.kae ?? []).map(k => k.s)].some(t => new RegExp(`^${t.replace(/[()[\]?*+.^$|]/g, "\\$&").replace(/<.>/g, "\\d+").replace(/\{/g, "\\{")}$`).test(q.text)) && q.when === x.w);
      return !!s && c.said.includes(s.text.replaceAll("{h}", c.name(s.h)).replaceAll("{b}", s.b === undefined ? "" : c.name(s.b)));
    }).length;
    // 前提がどれも史実どおりでない世界では、前提のある言葉だけが消える
    const broken: World = { ...world, asHistory: [] };
    const at = { year, week: w.race.week, w }, keep = list.filter(x => x.w && full.some(s => s.when === x.w && s.text === tashikame(world, x, at)) && tashikame(broken, x, at));
    const left = scenesOf(w, broken);
    wrong += Math.abs(left.length - keep.length); dropped += full.length - left.length;
  }
  console.log(`名実況 ${lines}行のうち ${said}行が流れる（${((said / lines) * 100).toFixed(1)}%）　前提が崩れると ${dropped}行が消える`);
  expect(wrong).toBe(0);
  expect(dropped).toBeGreaterThan(0);
  expect(said / lines).toBeGreaterThanOrEqual(0.8);
}, 600000);
