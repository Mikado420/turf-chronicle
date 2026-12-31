// 名実況が、この世界の戦績と合っているときだけ流れるか
import { expect, test } from "vitest";
import { years } from "../tools/files";
import { raceById } from "../src/core/calendar";
import { MEIJIKKYO, needsOf } from "../src/game/bond";
import { MEIBA } from "../src/game/data";
import { careerOf } from "../src/game/koyomi";
import { makeWorld } from "../src/game/rivals";
import { oboeru, tashikame } from "../src/game/tashikame";
import type { World } from "../src/game/types";

const NEEDS = Object.values(MEIJIKKYO).flat().flatMap(needsOf);
const cache = new Map<number, World>();
const worldOf = (year: number): World => { const w = cache.get(year) ?? makeWorld(1, year); cache.set(year, w); w.asHistory = NEEDS; return w; };
/** その言葉を、史実どおりの戦績の世界で言う */
const line = async (key: string, part: string) => { const [y, name] = key.split("|") as [string, string], year = Number(y), x = MEIJIKKYO[key]!.find(q => q.s.includes(part))!, race = (await years.saigen(year)).find(r => r.name === name)!.race; return { x, year, week: raceById(race)!.week }; };
/** 年の初めの世界には、その年の戦績がまだないので、走ったことにする */
function put(world: World, id: string, year: number, runs: [week: number, name: string, place: number, grade?: string][]): void {
  const h = world.horses[id]!, base = h.records[0]!;
  h.records = [...h.records.filter(r => r.year < year), ...runs.map(([week, name, place, grade]) => ({ ...base, raceId: name, name, grade: grade ?? "G1", year, week, place, status: "ok" as const, record: undefined }))];
}

test("シンボリルドルフ：弥生賞で負けていれば「無敗」と「8戦8勝」を言わず、実際の数字で言う", async () => {
  const world = structuredClone(worldOf(1984)), at = async (race: string, part: string) => { const { x, year, week } = await line(race, part); return tashikame(world, x, { year, week }); };
  const run = (yayoi: number) => put(world, "m46", 1984, [[10, "弥生賞", yayoi, "G2"], [16, "皐月賞", 1], [22, "日本ダービー", 1], [37, "セントライト記念", 1, "G2"]]);
  run(1);
  expect(await at("1984|皐月賞", "無敗")).toBe("無敗の皐月賞馬が誕生しました！");
  expect(await at("1984|菊花賞", "3冠馬")).toBe("3冠馬8戦8勝！");
  run(2);
  expect(await at("1984|皐月賞", "無敗")).toBe("皐月賞馬が誕生しました！");
  expect(await at("1984|日本ダービー", "苦しい")).toBe("苦しい競馬を致しました！");
  expect(await at("1984|菊花賞", "3冠馬")).toBe("3冠馬8戦7勝！");
  world.horses.m46!.records.find(r => r.name === "皐月賞")!.place = 3;
  expect(await at("1984|菊花賞", "3冠馬")).toBe("8戦6勝！");
});

test("史上◯頭目は、この世界の三冠馬を数える。引退して消えた馬も忘れない", async () => {
  const world = structuredClone(worldOf(1994)), { x, year, week } = await line("1994|菊花賞", "頭目");
  put(world, "m211", 1994, [[16, "皐月賞", 1], [22, "日本ダービー", 1]]);
  const say = () => tashikame(world, x, { year, week });
  expect(say()).toBe("史上3頭目の三冠馬！");
  world.oboe = ["三冠|m26|1983", "三冠|m46|1984"]; expect(say()).toBe("史上5頭目の三冠馬！");
  world.horses.m211!.records.find(r => r.name === "日本ダービー")!.place = 2; expect(say()).toBeUndefined();
  const old = structuredClone(worldOf(1984)); put(old, "m26", 1983, [[16, "皐月賞", 1], [22, "日本ダービー", 1], [43, "菊花賞", 1]]); oboeru(old);
  expect(old.oboe).toContain("三冠|m26|1983");
});

test("史実どおりの戦績なら、条件のある言葉がすべてそのまま流れる", async () => {
  const world: World = { ...makeWorld(1, 1976), asHistory: NEEDS, horses: Object.fromEntries(MEIBA.map(m => [m.id, careerOf(m)])) }, off: string[] = [];
  let n = 0;
  for (const [key, all] of Object.entries(MEIJIKKYO)) for (const x of all.filter(x => x.jo || x.need || x.s.includes("<"))) {
    const [y, name] = key.split("|") as [string, string], race = (await years.saigen(Number(y))).find(r => r.name === name)!, h = world.horses[x.h]!;
    // このレースより前の戦績だけにする（史実の日付の週は、ゲームの週と少しずれる）
    const at = h.records.findIndex(r => r.year === Number(y) && r.name.replace("(", "（").replace(")", "）") === name);
    n++; const s = tashikame({ ...world, horses: { ...world.horses, [x.h]: { ...h, records: h.records.slice(0, at < 0 ? undefined : at) } } }, x, { year: Number(y), week: Math.max(raceById(race.race)!.week, h.records[at]?.week ?? 0) });
    if (s !== x.s.replace("<頭>", y === "1983" ? "3" : "5").replace("<戦>", y === "1984" ? "8" : "7").replace("<勝>", y === "1984" ? "8" : "7")) off.push(`${key} ${x.s} → ${s ?? "－"}`);
  }
  expect(n).toBeGreaterThan(120);
  expect(off).toEqual(["2005|安田記念 前走京王杯レコードから一気にG1初制覇！ → 前走京王杯から一気にG1初制覇！"]); // 史実の戦績には、レコードの印がない
}, 300_000);
