// 記録の画面の確認用。自分の馬に重賞の勝ちを足し、表彰と予想の成績を入れる
import { RACES } from "../core/calendar";
import { coatOf } from "../game/keiro";
import { ownerAt } from "../game/owner";
import type { World } from "../game/types";

export function kirokuWorld(world: World, log: World["log"]): World {
  world.log = log.map(l => ({ ...l, year: world.year }));
  const me = ownerAt(world), by = (end: string) => RACES.filter(r => r.grade.endsWith(end) && r.grade.startsWith("G"));
  const horses = Object.values(world.horses).filter(h => h.kind === "fictional" && !h.retired && h.records.length > 2).slice(0, 3);
  const wins = [[...by("1").slice(0, 5), ...by("2").slice(0, 3)], [...by("1").slice(5, 8), ...by("3").slice(0, 4)], by("1").slice(8, 10)];
  horses.forEach((h, i) => {
    h.ownerId = me.id;
    const model = h.records[0]!;
    h.records = [...h.records, ...wins[i]!.map((r, k) => ({ ...model, raceId: r.id, name: r.name, grade: r.grade, week: r.week, year: world.year - 1 + (k % 2), place: 1, status: "ok" as const }))];
  });
  const best = horses[0]!;
  best.title = "浪速の春王";
  world.awards = [{ year: world.year, horse: { id: best.id, name: best.name, sex: best.sex, coat: coatOf(best), g1: by("1").slice(0, 3).map(r => r.name) }, owner: { name: me.name, medals: 48200 }, tipster: { name: me.name, rate: 118 } }];
  world.log.forEach((l, i) => {
    l.owner = me.id;
    l.races = 2; l.points = 4; l.hits = i % 3 ? 1 : 0; l.bet = 400; l.pay = i % 3 ? 460 : 0;
    if (i % 17 === 3) l.top = [{ odds: 12.4 + i, race: by("1")[i % 10]!.name, type: "quinella" }];
  });
  world.seenRecord = world.year; // 年の終わりの表彰で隠れないように
  return world;
}
