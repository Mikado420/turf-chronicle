import { ownerAt } from "../src/game/owner";
import { describe, expect, it } from "vitest";
import { CONFIG } from "../src/config";
import { eligible, racesOfWeek } from "../src/core/calendar";
import { HITO, MEIBA, type Hito } from "../src/game/data";
import { planWeek } from "../src/game/entries";
import { apply, newWorld } from "../src/game/game";
import { changeJockey, changeTrainer, combo, goodsOf, hitoBonus,jockeyName, jockeysOf, recommendTrainers, trainersOf } from "../src/game/hito";
import { makeWorld } from "../src/game/rivals";
import { autoWeek } from "../src/game/run";
import type { Horse } from "../src/core/types";
import type { WeekRace, World } from "../src/game/types";
import { weekView } from "../src/game/view";
import { weekOf as monthWeek } from "../src/game/koyomi";

const weekOf = (name: string) => {
  for (let week = 1; week <= 52; week++) {
    const race = racesOfWeek(week).find(r => r.name === name);
    if (race) return { week, race };
  }
  throw new Error(name);
};

const WIN = { raceId: "win", name: "未勝利", grade: "maiden", year: 1997, week: 1, surface: "turf", distance: 2000, place: 1, status: "ok", margin: 0, corners: [], last3f: 35, last3fRank: 1 } as const;
/** 架空馬を、重賞に出られる（1勝した）愛馬にする */
const adopt = (h: Horse) => { Object.assign(h, { kind: "player", ownerId: "o1", restUntil: 0 }); h.records.push({ ...WIN, corners: [] }); };

/** 架空馬を n 頭、name に向かう愛馬にする */
function owned(world: World, name: string, n: number) {
  const { week, race } = weekOf(name);
  world.week = week;
  const list = Object.values(world.horses).filter(h => h.kind === "fictional" && eligible(h, race, world.year)).slice(0, n);
  for (const h of list) { adopt(h); h.nextRace = race.id; }
  return { race, list };
}

const doubled = (w: WeekRace) => {
  const ids = w.entries.flatMap(e => e.jockey ? [e.jockey] : []);
  return ids.length - new Set(ids).size;
};

describe("騎手と調教師", () => {
  it("1976〜2023年のどの年も、騎手60〜96人・調教師98〜152人", () => {
    const bad: string[] = [];
    for (let year = 1976; year <= 2023; year++) {
      const k = jockeysOf(year).length, t = trainersOf(year).length;
      if (k < 60 || k > 96 || t < 98 || t > 152) bad.push(`${year}: ${k} ${t}`);
    }
    expect(bad).toEqual([]);
  });

  it("得意は、効き目の分かる言葉だけ", () => {
    const common = ["短距離", "マイル", "中距離", "長距離", "ダート", "牝馬", "2歳"];
    const unknown = (list: Hito[], known: string[]) => [...new Set(list.flatMap(goodsOf))].filter(g => !known.includes(g));
    expect(unknown(HITO.kishu, [...common, "逃げ", "先行", "差し", "追込"])).toEqual([]);
    expect(unknown(HITO.chokyoshi, [...common, "古馬", "気の激しい馬", "体の弱い馬"])).toEqual([]);
  });

  it("1999年の有馬記念の名馬には、史実の騎手が乗る", () => {
    const world = makeWorld(1, 1999), { week, race } = weekOf("有馬記念");
    world.week = week;
    const w = planWeek(world).find(x => x.race.id === race.id)!;
    const rider = (name: string) => {
      const id = MEIBA.find(m => m.name === name)!.id;
      return jockeyName(w.entries.find(e => e.horseId === id)?.jockey ?? "").replace(/\s/g, "");
    };
    const want = { グラスワンダー: "的場均", スペシャルウィーク: "武豊", テイエムオペラオー: "和田竜二", ナリタトップロード: "渡辺薫彦", ツルマルツヨシ: "藤田伸二" };
    expect(Object.fromEntries(Object.keys(want).map(n => [n, rider(n)]))).toEqual(want);
    expect(doubled(w)).toBe(0);
  });

  it("同じレースの愛馬は同じ騎手に乗れない。先に決めた人が乗り、ほかには代わりをすすめる", () => {
    const world = makeWorld(3, 1999), { race, list } = owned(world, "有馬記念", 3);
    expect(list.length).toBe(3);
    const taken = new Set(planWeek(structuredClone(world)).find(x => x.race.id === race.id)!.entries.map(e => e.jockey));
    const main = jockeysOf(1999).find(x => !taken.has(x.id))!;
    for (const h of list) h.jockeyId = main.id;
    world.races = planWeek(world);
    const w = world.races.find(x => x.race.id === race.id)!, mine = w.entries.filter(e => list.some(h => h.id === e.horseId));
    expect(mine.length).toBe(3);
    expect(doubled(w)).toBe(0);
    expect(mine.filter(e => e.jockey === main.id).length).toBe(1);
    const others = mine.filter(e => e.jockey !== main.id);
    for (const e of others) {
      expect(e.sub).toContain("代わりに");
      expect(() => changeJockey(world, world.horses[e.horseId]!, main.id)).toThrow();
    }
    const view = weekView(world).find(x => x.race.id === race.id)!;
    expect(view.entries.filter(e => e.jockey).length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(view)).not.toContain("\"base\"");
  });

  it("すすめのままなら、いつものコンビの分を引いた力から始まる。コンビは3・6・10回", () => {
    const world = makeWorld(5, 1999), { race, list } = owned(world, "有馬記念", 1), h = list[0]!;
    world.races = planWeek(world);
    const w = world.races.find(x => x.race.id === race.id)!, i = w.entries.findIndex(e => e.horseId === h.id), id = w.entries[i]!.jockey!;
    expect(h.jockeyId).toBe(id);
    expect(hitoBonus(world, w, i)).toBeCloseTo(-CONFIG.hito.usual);
    const ride = { raceId: "a", name: "a", grade: "G3", year: 1999, week: 1, surface: "turf", distance: 2000, place: 2, status: "ok", margin: 0, corners: [], last3f: 35, last3fRank: 1, jockey: id } as const;
    const bonus = [2, 3, 6, 10].map(n => { h.records = Array.from({ length: n }, () => ({ ...ride, corners: [] })); return combo(h, id); });
    expect(bonus).toEqual([0, 0.1, 0.2, 0.3]);
  });

  it("入厩した馬にはすすめの調教師が付き、走る前だけ替えられる", () => {
    let world = apply(newWorld(7), { type: "newGame", name: "テスト", silk: { pattern: 0, base: 0, accent: 1 } });
    world.week = monthWeek(6, 1); // 2歳がその場で入厩するのは6月から
    world = apply(world, { type: "buy", offer: ownerAt(world).market.findIndex(x => world.year - x.horse.birthYear === 2 && x.price <= 3000), name: "テストホース" });
    const h = Object.values(world.horses).find(x => x.kind === "player")!;
    expect(h.trainerId).toBeTruthy();
    const three = recommendTrainers(world, h);
    expect(three.length).toBe(3);
    world = apply(world, { type: "trainer", horseId: h.id, trainerId: three[1]!.id });
    const moved = world.horses[h.id]!;
    expect(moved.trainerId).toBe(three[1]!.id);
    expect(moved.baseTrainer).toBe(h.trainerId);
    moved.records.push({} as never);
    expect(() => changeTrainer(world, moved, three[2]!.id)).toThrow();
  });

  it("2年進めても、同じレースに同じ騎手はいない。愛馬の成績に騎手が残る", () => {
    const world = makeWorld(9, 1998);
    const list = Object.values(world.horses).filter(h => h.kind === "fictional").slice(0, 40);
    list.forEach(adopt);
    let twice = 0;
    for (let k = 0; k < 40; k++) {
      const races = planWeek(world);
      for (const h of list) {
        const w = races.find(x => eligible(h, x.race, world.year));
        if (w) h.nextRace = w.race.id;
      }
      for (const w of autoWeek(world, planWeek(world))) twice += doubled(w);
    }
    expect(twice).toBe(0);
    const ran = list.flatMap(h => h.records).filter(r => r.status === "ok" && r.raceId !== "win");
    expect(ran.length).toBeGreaterThan(0);
    expect(ran.filter(r => !r.jockey)).toEqual([]);
  }, 20_000); // 単独で約3.4秒。全テストと並ぶと5秒を超えることがある
});
