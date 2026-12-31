// 売り物の幼駒の見立て：馬体・向き・成長・丈夫さ。本当の値は出さず、ずれを足した段だけを渡す
import { CONFIG } from "../config";
import { total } from "../core/horse";
import { normal } from "../core/sim";
import type { Horse } from "../core/types";
import { mikomiOf } from "./haigo";
import { mitateKata } from "./kotoba";
import { seeded } from "./seed";
import type { Ko, Miru, World } from "./types";

const S = CONFIG.bokujo.seri;
/** 馬体の見た目。本当の素質に、馬ごとに決まったずれを足す。セリは検査つきで当たりやすく、牧場は外れやすい */
export const mitame = (world: World, h: Horse, sd: number = S.gradeSdBokujo): number => total(h.peak) + normal(seeded(world.seed, "grade", h.id)) * sd;

/** ko=血統から見た見込み。無ければ血統から出す（セリに出した自分の馬） */
export function miruOf(world: World, h: Horse, ko: Ko | undefined, miss: number, sd?: number): Miru {
  const seen = mitame(world, h, sd), body = h.health + normal(seeded(world.seed, "karada", h.id)) * 4, a = h.aptitude;
  const k = ko ?? (h.sireId && h.damId ? mikomiOf(world, h.sireId, h.damId) : { min: 1400, max: 2200, up: [] });
  return {
    grade: seen >= S.grade[1]! ? "A" : seen >= S.grade[0]! ? "B" : "C", muki: a.dirt > a.turf ? "ダ" : "芝", min: Math.max(1000, k.min), max: k.max, up: k.up.slice(0, 2),
    seicho: { early: "早い", normal: "ふつう", late: "遅い" }[mitateKata(h, miss)], karada: body >= 76 ? "丈夫" : body >= 67 ? "ふつう" : "弱い",
  };
}
