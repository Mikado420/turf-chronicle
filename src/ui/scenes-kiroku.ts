// 記録の画面の確認用。自分の馬に重賞の勝ちを足し、表彰と予想の成績を入れる
import { RACES } from "../core/calendar";
import { coatOf } from "../game/keiro";
import type { Sex } from "../core/types";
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
  const T = (sho: string, name: string, sex: Sex, age: number, wins: string[], no?: number, seisan?: true) => ({ sho, id: name, name, sex, age, coat: "鹿毛", wins, ...(no !== undefined && { nushi: { no, name: world.owners[no]?.name ?? "友達" } }), ...(seisan && { seisan }) });
  world.awards = [{ year: world.year, horse: { id: best.id, name: "カツラギエース", sex: "male", coat: coatOf(best), g1: ["大阪杯", "宝塚記念", "天皇賞（秋）"] }, age: 4, owner: { name: me.name, medals: 48200 }, tipster: { name: me.name, rate: 118 } }];
  if (!new URLSearchParams(location.search).has("mae")) Object.assign(world.awards[0]!, { // ?mae=部門の無い前の年
    ...(new URLSearchParams(location.search).has("nendo") && { horse: { id: best.id, name: best.name, sex: "male", coat: coatOf(best), g1: ["大阪杯", "宝塚記念", "天皇賞（秋）"] }, nushi: { no: 0, name: me.name }, seisan: true }),
    bumon: [T("2歳牡馬", "ダイゴトツゲキ", "male", 2, ["ホープフルS", "京都2歳S"]), T("2歳牝馬", "レディプラージュ", "female", 2, ["阪神ジュベナイルF"]), T("3歳牡馬", "スズパレード", "male", 3, ["日本ダービー", "皐月賞", "ラジオNIKKEI賞"]),
      T("3歳牝馬", "ダイアナソロン", "female", 3, ["ジャパンC", "桜花賞", "サファイヤS"]), T("4歳以上牡馬", "カツラギエース", "male", 4, ["大阪杯", "宝塚記念", "天皇賞（秋）", "京阪杯"]), T("4歳以上牝馬", best.name, "female", 5, ["ヴィクトリアマイル", "阪神牝馬S"], 0, true),
      { sho: "スプリンター" }, T("マイラー", "ハッピープログレス", "male", 6, ["安田記念"], 1), T("ダートホース", horses[1]!.name, "male", 4, ["チャンピオンズC", "平安S"], 0)] });
  world.log.forEach((l, i) => {
    l.owner = me.id;
    l.races = 2; l.points = 4; l.hits = i % 3 ? 1 : 0; l.bet = 400; l.pay = i % 3 ? 460 : 0;
    if (i % 17 === 3) l.top = [{ odds: 12.4 + i, race: by("1")[i % 10]!.name, type: "quinella" }];
  });
  world.seenRecord = world.year; // 年の終わりの表彰で隠れないように
  return world;
}
