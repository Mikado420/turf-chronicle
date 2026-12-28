// 牧場の3頭
import { CONFIG } from "../config";
import names from "../data/names.json";
import { monthOf, racesOfWeek } from "../core/calendar";
import { levelForPrice } from "../core/horse";
import { normal } from "../core/sim";
import { mitateText } from "./kotoba";
import { makeFictional } from "./rivals";
import { absWeek, seeded } from "./seed";
import type { Offer, Owner, World } from "./types";

/** 3頭を入れ替える。3頭目は1勝していて、伸びしろが小さい */
export function refreshMarket(world: World, owner: Owner, first = false): void {
  const M = CONFIG.market, r = seeded(world.seed, absWeek(world), "market", owner.id);
  const used = new Set(Object.values(world.horses).map(h => h.name));
  const graded = racesOfWeek(world.week)[0], young = !graded || monthOf(graded) >= 6 ? 2 : 3;
  const max = first ? M.firstMax : M.price[M.price.length - 1]![0]!, min = M.price[0]![0]!;
  const empty = !Object.values(world.horses).some(h => h.ownerId === owner.id && !h.retired);
  owner.market = [0, 1, 2].map((i): Offer => {
    const won = i === 2, age = won ? 3 : young;
    let base = Math.round((min + r() * (max - min)) / 10) * 10;
    if (i === 0 && empty) base = min; // 馬がいないときは、最低保証で買える1頭を必ず出す
    const sex = r() < 0.5 ? "female" as const : "male" as const;
    const horse = makeFictional({ age, id: `p${absWeek(world)}-${owner.id}-${i}`, used, year: world.year, sex, level: levelForPrice(base) + normal(r) * M.sd }, r);
    const noisy = base * (1 + (r() * 2 - 1) * M.noise) * (sex === "female" ? M.femaleOff : 1);
    const price = Math.round(Math.min(i === 0 && empty ? min : max, noisy) / 10) * 10;
    horse.kind = "player";
    if (won) {
      horse.growth = "早熟";
      horse.records = [{ raceId: "maiden-t1600", name: "未勝利", grade: "maiden", year: world.year, week: Math.max(1, world.week - 1), surface: horse.aptitude.turf === 1 ? "turf" : "dirt", distance: horse.aptitude.minDistance + CONFIG.rivals.reach, place: 1, status: "ok", margin: 0, corners: [], last3f: 0, last3fRank: 1 }];
    }
    // 体の弱い若駒の一部は、大人になると丈夫になる
    const B = CONFIG.ikusei.build, build = seeded(world.seed, horse.id, "build"), [lo, hi] = B.gain as [number, number];
    if (horse.healthYoung < B.weak && build() < B.rate) horse.health = Math.min(100, Math.round(horse.healthYoung + lo + build() * (hi - lo)));
    return { horse, price, sire: names.sire[Math.floor(r() * names.sire.length)]!, comment: mitateText(horse) };
  });
}
