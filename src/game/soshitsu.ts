// 素質の見立て：調教師が、将来どのレースまで狙えるかを1文字と言葉で言う。走るほど正しくなる（自分の馬だけ）
import { CONFIG } from "../config";
import { total } from "../core/horse";
import { exactAge } from "../core/ikusei";
import type { GrowthType, Horse } from "../core/types";
import { stageOf } from "./kotoba";
import { mix, seeded } from "./seed";
import { normal } from "../core/sim";
import { clockOf } from "./sewa";
import type { World } from "./types";

const S = CONFIG.soshitsu;
const KOTOBA: Record<string, string> = { S: "時代を作れる素質", A: "GⅠを狙える素質", B: "重賞を狙える素質", C: "オープンまで行けそう", D: "条件戦で勝てそう", E: "まずは1勝が目標", F: "勝つまで時間がかかる" };
const KATA: GrowthType[] = ["早熟", "早め", "普通", "遅め", "晩成"], TOKI = ["3歳の春", "3歳の秋", "4歳の春", "5歳の春", "6歳の春"];

/** 見立ての文字。ずれは馬ごとに決まっていて、走るほど小さくなる */
export function soshitsuJi(world: World, h: Horse, starts: number): string {
  const sd = S.sd.find(x => starts >= x[0])![1], v = total(h.peak) + sd * normal(seeded(world.seed, "soshitsu", h.id));
  return S.dan.find(x => v >= x[0])![1];
}
/** 強くなる時期。走りが少ないうちは、5回に1回ほど1つずれる */
function tokiOf(h: Horse, starts: number, year: number, week: number): string {
  const stage = stageOf(h, year, week), at = KATA.indexOf(h.growth);
  if (stage === "fade") return "盛りを過ぎた";
  if (stage === "peak" || stage === "long") return "いまが盛り";
  const u = (mix(h.id, "toki") % 10007) / 10007, off = starts < 6 && u < CONFIG.ikusei.misread ? (mix(h.id, "tokiSide") % 2 ? 1 : -1) : 0, said = Math.min(4, Math.max(0, at + off));
  return `強くなるのは${TOKI[exactAge(h, year, week) < CONFIG.growth.types[KATA[said]!]!.peak ? said : at]}から`;
}
export function soshitsuView(world: World, h: Horse, starts: number): { j: string; t: string; toki: string } {
  const j = soshitsuJi(world, h, starts);
  return { j, t: KOTOBA[j]!, toki: tokiOf(h, starts, ...clockOf(world, h)) };
}
