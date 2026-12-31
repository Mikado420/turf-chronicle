// 隠す値（素質、子出し、成長の型、疲れ、波、再現の回かどうか）が、画面に渡す所に1つもないことを、型と中身の両方で確かめる
import { expect, test } from "vitest";
import { years } from "../tools/files";
import { playWeek, start } from "../tools/player";
import { riders, searchRiders, titlesOf } from "../src/game/aiba-view";
import { offerView, retiredView, shijitsuView, trainerCards, trainerChoice, waitingView } from "../src/game/bokujo-gamen";
import { coltView, mareView, ranchMareView, seriView } from "../src/game/bokujo-view";
import { MEIJIKKYO, needsOf } from "../src/game/bond";
import { captions } from "../src/game/captions";
import { tvRace } from "../src/game/chukei";
import { cmOf } from "../src/game/cm";
import { computeOdds, planWeek } from "../src/game/entries";
import { apply } from "../src/game/game";
import { haigoView } from "../src/game/haigo";
import { kettoView, koView } from "../src/game/kettohyo";
import { mares, stallions } from "../src/game/hanshoku";
import { shutsuba } from "../src/game/shutsuba";
import { award, dendoList, dendoView, seiha, yosoSeiseki } from "../src/game/kiroku";
import { scenesOf } from "../src/game/meijikkyo";
import { ownerAt } from "../src/game/owner";
import { yearRecord } from "../src/game/record";
import { replay } from "../src/game/replay";
import { makeWorld } from "../src/game/rivals";
import { runRace } from "../src/game/run";
import { isRelive } from "../src/game/saigen";
import { nextRows, outlook, picks, planned } from "../src/game/stable";
import { horseView, marketView, recommend, schedule, stableView, weekView } from "../src/game/view";
import type { NewsIssue, World } from "../src/game/types";
import { raceById } from "../src/core/calendar";

const SECRET = ["peak", "growth", "trained", "health", "healthYoung", "temper", "traits", "fatigue", "wave", "kodashi", "drill", "tendon", "boost", "tune", "asked", "taught", "hurt", "fate", "input", "asHistory", "runners", "risk", "cpu"] as const;
type Secret = (typeof SECRET)[number];

/** T の中（配列や入れ子も）にある、隠す項目の名前。何でも入る記録（string の鍵）は、中身の型だけを見る */
type Leak<T, D extends 0[] = []> = D["length"] extends 7 ? never
  : T extends (...a: never[]) => unknown ? never
  : T extends readonly (infer U)[] ? Leak<U, [...D, 0]>
  : T extends object ? { [K in keyof T]-?: string extends K ? Leak<T[K], [...D, 0]> : (K & Secret) | Leak<NonNullable<T[K]>, [...D, 0]> }[keyof T]
  : never;
type Out<F extends (...a: never[]) => unknown> = NonNullable<ReturnType<F>>;
type Views = [
  Out<typeof horseView>, Out<typeof weekView>, Out<typeof marketView>, Out<typeof stableView>, Out<typeof recommend>, Out<typeof schedule>,
  Out<typeof coltView>, Out<typeof mareView>, Out<typeof ranchMareView>, Out<typeof seriView>, Out<typeof offerView>, Out<typeof shijitsuView>, Out<typeof waitingView>,
  Out<typeof trainerChoice>, Out<typeof trainerCards>, Out<typeof retiredView>, Out<typeof riders>, Out<typeof searchRiders>, Out<typeof titlesOf>,
  Out<typeof haigoView>, Out<typeof kettoView>, Out<typeof koView>, Out<typeof stallions>, Out<typeof mares>, Out<typeof nextRows>, Out<typeof picks>, Out<typeof planned>,
  Out<typeof seiha>, Out<typeof dendoView>, Out<typeof award>, Out<typeof yosoSeiseki>, Out<typeof yearRecord>, Out<typeof cmOf>, Out<typeof tvRace>, Out<typeof captions>, NewsIssue,
];
type None<T> = [T] extends [never] ? true : { 隠す値がある: T };
const noLeak: None<Leak<Views[number]>> = true; // 隠す値が入ると、ここが型の誤りになる
const canSee: None<Leak<{ a?: { peak: number }[] }>> = { 隠す値がある: "peak" }; // 型の検査が、奥の項目まで見えていること

/** 中身に出てくる、すべての項目の名前 */
function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) for (const x of v) keysOf(x, out);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add(k); keysOf(x, out); }
  return out;
}
const leaks = (v: unknown): string[] => [...keysOf(v)].filter(k => (SECRET as readonly string[]).includes(k));

/** 画面が使う形を、全部作る */
function views(world: World): Record<string, unknown> {
  const o = ownerAt(world), mine = stableView(world).map(h => h.id), each = <T>(f: (id: string) => T) => mine.map(f), hall = dendoList(world, o.id);
  const studs = stallions(world), dams = mares(world);
  return {
    week: weekView(world), market: marketView(world), stable: stableView(world), others: Object.values(world.horses).slice(0, 200).map(h => horseView(world, h)),
    recommend: each(id => recommend(world, id)), schedule: each(id => schedule(world, id)), next: each(id => [nextRows(world, id), picks(world, id), planned(world, id), outlook(world, id)]),
    aite: each(id => { const n = world.horses[id]!.nextRace, r = n ? raceById(n) : undefined; return r ? shutsuba(world, r.id, (r.week - world.week + 52) % 52, 0) : null; }),
    riders: each(id => [riders(world, id, world.horses[id]!.nextRace), titlesOf(world, id), trainerCards(world, id)]),
    farm: [coltView(world), mareView(world), ranchMareView(world), seriView(world), offerView(world), shijitsuView(world), waitingView(world), trainerChoice(world), retiredView(world)],
    breed: [studs, dams, studs.slice(0, 6).map(s => haigoView(world, s.id, dams[0]!.id)), studs.slice(0, 6).map(s => [kettoView(world, s.id), koView(world, s.id)]), each(id => kettoView(world, id))],
    record: [seiha(world, o.id, 1), hall.map(h => dendoView(world, h, [])), award(world), yosoSeiseki(world, o.id, world.year), yearRecord(world, world.year)],
    news: world.news, notices: world.notices,
  };
}

test("1年遊んだどの段階でも、画面に渡す中身に隠す値がない", () => {
  expect(noLeak).toBe(true);
  expect(canSee).toBeTruthy();
  let world = start(5), horses = 0;
  for (let w = 1; w <= 52; w++) {
    if (w % 13 === 0) {
      let now = world;
      for (const type of ["close", "run", "shown"] as const) {
        for (const [name, v] of Object.entries(views(now))) expect(leaks(v), `${w}週 ${now.phase} ${name}`).toEqual([]);
        now = apply(now, { type });
      }
      horses += stableView(now).length;
    }
    world = playWeek(world, "上手");
  }
  for (const [name, v] of Object.entries(views(world))) expect(leaks(v), name).toEqual([]);
  expect(horses).toBeGreaterThan(0);
  expect(world.news!.length).toBeGreaterThan(10);
  expect(JSON.stringify([world.news, world.notices])).not.toMatch(/亡|死|事故|故障|安楽|予後不良|急逝|追悼/); // 作る言葉にも、亡くなったことや事故を書かない
  expect(leaks(world.horses).length).toBeGreaterThan(5); // 元の馬には入っている（探し方が正しいこと）
}, 200000);

test("再現の回でも、出走表・CM・中継に渡す項目は、ふつうの回と同じ", async () => {
  const id = (await years.saigen(1999)).find(x => x.name === "有馬記念")!.race;
  const shape = (relive: boolean): string[] => {
    const world = makeWorld(1, 1999);
    world.asHistory = Object.values(MEIJIKKYO).flat().flatMap(needsOf);
    world.week = raceById(id)!.week; world.seed = 11;
    const w = planWeek(world).find(x => x.race.id === id)!;
    while (isRelive(w, world) !== relive && world.seed < 200) world.seed++;
    expect(isRelive(w, world)).toBe(relive);
    Object.assign(w, computeOdds(w, world));
    world.races = [w];
    const before = weekView(world), cm = cmOf(world, w);
    w.result = runRace(w, world);
    if (relive) expect(w.input?.fate).toBeTruthy();
    world.phase = "result";
    const r = replay(w)!, after = weekView(world);
    const cues = captions(r, w.seed, { name: i => after[0]!.entries[i]!.horse.name, race: w.race.name, g1: true, scenes: scenesOf(w, world) }, {});
    const all = [before, cm, after, tvRace(world, after[0]!, r), cues];
    expect(leaks(all)).toEqual([]);
    return [...keysOf([before, cm])].filter(k => Number.isNaN(Number(k.split("-")[0]))).sort(); // 走る前に見える物
  };
  expect(shape(true)).toEqual(shape(false));
}, 60000);

test("画面の部品は、隠す値を直接読まない", () => {
  const files = Object.entries(import.meta.glob<string>("../src/ui/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true })).filter(([f]) => !/ui\/(scenes|auto)/.test(f)); // scenes と auto は開発中だけ
  expect(files.length).toBeGreaterThan(30);
  const re = new RegExp(`(\\.|\\b(?:const|let) \\{[^}]*\\b)(${SECRET.filter(k => k !== "input").join("|")})\\b`);
  const bad = files.flatMap(([f, text]) => text.split("\n").flatMap((x, i) => (re.test(x) ? [`${f}:${i + 1} ${x.trim().slice(0, 120)}`] : [])));
  expect(bad).toEqual([]);
});
