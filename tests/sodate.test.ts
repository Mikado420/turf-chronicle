// 愛馬の世話の操作：休養、休止、馬具、スキル、引退。隠す値が画面に渡らないか
import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import type { Horse } from "../src/core/types";
import { apply } from "../src/game/game";
import { choices } from "../src/game/next";
import { absWeek } from "../src/game/seed";
import { ageNow, sodanOf } from "../src/game/sewa";
import { needsAnswer, nextRows, outlook, picks } from "../src/game/stable";
import type { Action, World } from "../src/game/types";
import { horseView, marketView, stableView, weekView } from "../src/game/view";
import { planWeek } from "../src/game/entries";
import { playWeek, start } from "../tools/player";

const joined = (() => { let w = playWeek(start(7), "何もしない"); while (!Object.values(w.horses).some(h => h.ownerId)) w = playWeek(w, "何もしない"); return w; })(); // 2歳の入厩は6月
const base = joined, ID = Object.values(base.horses).find(h => h.ownerId)!.id;
/** 愛馬の中身を変えた世界を作る */
const edit = (change: Partial<Horse>, skills: string[] = [], world = base): World => {
  const w = structuredClone(world);
  Object.assign(w.horses[ID]!, { nextRace: undefined, ...change });
  w.owners[0]!.skills = skills;
  return w;
};
const pass = (world: World, weeks: number): World => {
  for (let i = 0; i < weeks; i++) for (const type of ["close", "run", "shown", "next"] as const) world = apply(world, { type });
  return world;
};
const act = (world: World, a: Record<string, unknown>): World => apply(world, { horseId: ID, ...a } as unknown as Action);
const horse = (w: World) => w.horses[ID]!;
const win: Horse["records"][number] = { raceId: "x", name: "x", grade: "G3", year: 1976, week: 1, surface: "turf", distance: 1600, place: 1, status: "ok", margin: 0, corners: [], last3f: 0, last3fRank: 1 };
/** 今週の重賞に愛馬を出した世界 */
const entry = (): World => {
  let w = edit({ birthYear: base.year - 4, earnings: 20000, records: Array.from({ length: 4 }, () => win) }); // 4勝した4歳馬
  for (let i = 0; i < 30; i++) {
    const c = choices(w, horse(w)).find(x => x.ahead === 1);
    if (c) {
      w = pass(act(w, { type: "answer", next: c.race.id }), 1);
      if (w.races.some(r => r.entries.some(e => e.horseId === ID))) return w;
    } else w = pass(act(w, { type: "answer", next: null }), 1);
  }
  throw new Error("出られる重賞がない");
};

describe("休養と休止", () => {
  it("疲れると休養の相談があり、休むと早く戻る", () => {
    const w = edit({ fatigue: 60 });
    expect(sodanOf(w, horse(w))?.kind).toBe("tired");
    expect(needsAnswer(w, ID)).toBe(true);
    const r = act(w, { type: "rest", weeks: 3 });
    expect(needsAnswer(r, ID)).toBe(false);
    expect(stableView(r)[0]!.resting).toBe(true);
    expect(choices(r, horse(r)).every(c => c.ahead >= 3)).toBe(true);
    expect(horse(pass(r, 2)).fatigue).toBeLessThan(horse(pass(act(w, { type: "answer", next: null }), 2)).fatigue);
    expect(horse(pass(r, 3)).resting).toBeUndefined();
  });
  it("断ると、しばらく聞かれない", () => {
    const w = act(edit({ fatigue: 90 }), { type: "rest", weeks: 0 });
    expect(sodanOf(w, horse(w))).toBeNull();
    expect(() => act(w, { type: "rest", weeks: -1 })).toThrow();
  });
  it("脚部不安は、すぐに聞かれ、休むと消える", () => {
    const w = edit({ leg: { type: "屈腱炎", from: absWeek(base) }, asked: absWeek(base) - 1 });
    expect(stableView(w)[0]!.ask?.kind).toBe("leg");
    expect(() => act(w, { type: "rest", weeks: 1 })).toThrow();
    expect(horse(act(w, { type: "rest", weeks: CONFIG.kega.leg })).leg).toBeUndefined();
  });
  it("出走する週に休ませると取り消しになり、熱発とは数えない", () => {
    const w = act(entry(), { type: "rest", weeks: 3 }), end = apply(w, { type: "close" }), last = horse(end).records.at(-1)!;
    expect(last.status).toBe("scratch");
    expect(horse(end).hurt).toBeUndefined();
    expect(end.pending!.some(n => n.kind === "injury" && n.horseId === ID)).toBe(false);
  });
  it("休止中は、年も疲れも預託料も進まず、再開すると続きから", () => {
    const before = edit({ fatigue: 40 }), w = act(before, { type: "pause", weeks: 60 }), later = pass(w, 55);
    expect(ageNow(later, horse(later))).toBe(ageNow(before, horse(before)));
    expect(horse(later).fatigue).toBe(40);
    expect(later.owners[0]!.keep[ID]).toBe(before.owners[0]!.keep[ID]);
    expect(choices(later, horse(later))).toHaveLength(0);
    expect(stableView(later)[0]!.paused).toBe(true);
    const back = act(later, { type: "resume" });
    expect(absWeek(back) - horse(back).lastRun).toBe(absWeek(before) - horse(before).lastRun);
    expect(horse(pass(later, 5)).paused).toBeUndefined(); // 決めた週で自動で戻る
  }, 60000);
});

describe("馬具・スキル・引退", () => {
  it("馬具を付けて外せる", () => {
    const w = act(base, { type: "gear", gear: "メンコ" });
    expect(stableView(w)[0]!.gear).toBe("メンコ");
    expect(horse(act(w, { type: "gear", gear: null })).gear).toBeUndefined();
  });
  it("スキルは持っている分だけ、1頭に週1つ", () => {
    const w = act(edit({ fatigue: 50 }, ["馬の温泉", "芝 一杯"]), { type: "skill", skill: "馬の温泉" });
    expect(horse(w).fatigue).toBeCloseTo(10);
    expect(w.owners[0]!.skills).toEqual(["芝 一杯"]);
    expect(w.notices!.at(-1)).toMatchObject({ kind: "skill", horseId: ID });
    expect(() => act(w, { type: "skill", skill: "芝 一杯" })).toThrow();
    expect(horse(act(edit({ drill: {}, trained: 0 }, ["芝 一杯"]), { type: "skill", skill: "芝 一杯" })).drill!.speed).toBeCloseTo(CONFIG.skill.train[2]!);
  });
  it("熱発は、1週に1走あたり1.2%ほど。愛馬はほかの理由で取り消されない", () => {
    const w = entry(), race = w.races.find(r => r.entries.some(e => e.horseId === ID))!.race.id;
    const nowhere = Array.from({ length: 1500 }, (_, i) => i + 1);
    let runs = 0, fever = 0;
    for (const seed of nowhere) {
      const x = { ...w, seed, horses: { ...w.horses, [ID]: { ...horse(w), nextRace: race } }, races: [] } as World;
      for (const r of planWeek(x)) { const i = r.entries.findIndex(e => e.horseId === ID); if (i >= 0) { runs++; fever += +r.scratched.includes(i); } }
    }
    expect(runs).toBeGreaterThan(1000);
    expect(fever / runs).toBeGreaterThan(0.005);
    expect(fever / runs).toBeLessThan(0.02);
  }, 120000);
  it("引退すると道が付き、厩舎から抜ける", () => {
    const stud = act(edit({ sex: "male", records: [win] }), { type: "retire" });
    expect(horse(stud).road).toBe("stud");
    expect(horse(stud).breed!.from - horse(stud).birthYear).toBeGreaterThanOrEqual(4);
    expect(stableView(stud).some(h => h.id === ID)).toBe(false);
    expect(() => act(edit({ sex: "male", records: [] }), { type: "retire", road: "stud" })).toThrow();
    const mare = act(edit({ sex: "female", records: [] }), { type: "retire" });
    expect(horse(mare).road).toBe("mare");
    expect(mare.owners[0]!.mares).toEqual([ID]);
  });
  it("8歳の年末に引退する", () => {
    let w = edit({ birthYear: base.year - 8 });
    while (w.year === base.year) w = playWeek(w, "何もしない");
    expect(horse(w).retired).toBe(true);
    expect(horse(w).road).toBeDefined();
  }, 60000);
});

it("ケガや調教の途中でも、隠す値が画面に渡らない", () => {
  const abs = absWeek(base), full: Partial<Horse> = { drill: { speed: 1 }, hurt: { type: "骨折", weeks: 12 }, leg: { type: "屈腱炎", from: abs }, tendon: true, boost: 2, tune: 1, skillWeek: abs, asked: abs };
  const HIDDEN = /"(peak|traits|wave|fatigue|growth|trained|long|drill|hurt|leg|tendon|boost|tune|skillWeek|asked|health|healthYoung|kodashi|temper|pref|flex|scratched|excluded|relive)":/;
  for (const world of [edit(full), edit({ ...full, restUntil: abs + 9 }), edit({ ...full, hurt: undefined, resting: true, restUntil: abs + 9 }), edit({ ...full, paused: { from: abs, to: abs + 9 } })]) {
    const views = [stableView(world), marketView(world), weekView(world), horseView(world, horse(world)), nextRows(world, ID), picks(world, ID), outlook(world, ID), world.notices];
    expect(JSON.stringify(views)).not.toMatch(HIDDEN);
  }
});
