// 毛色と体、血のつながりと縁、積み重ね、組み合わせ、引退したあと
import type { Horse, Kin } from "../../core/types";
import { miracle } from "../blood";
import { HINBA, kinOf } from "../data";
import { coatOf } from "../keiro";
import { at, count, gr, isG1, N, nset, sameYear, unbeaten, won, type C, type Test } from "./kata";
import { COLTS, FILLIES } from "./kanmuri";

const meihin = new Set(HINBA.filter(h => h.meihin).map(h => h.id ?? `d:${h.name}`));
const coat = (names: string[], n: number): Test => c => names.includes(coatOf(c.h)) && c.G.length >= n;
const lookup = (c: C) => (id: string): Kin | undefined => c.w?.horses[id] ?? kinOf(id);
const horse = (c: C, id?: string): Horse | undefined => (id ? c.w?.horses[id] : undefined);
const sire = (c: C) => horse(c, c.h.sireId), dam = (c: C) => horse(c, c.h.damId);
const parents = (c: C) => [sire(c), dam(c)].filter((x): x is Horse => !!x);
const winsOf = (h: Horse) => h.records.filter(r => r.place === 1);
const graded = (h: Horse) => winsOf(h).some(gr);
const g1Names = (h: Horse) => new Set(winsOf(h).filter(isG1).map(r => N(r.name)));
/** 配合で生まれた馬（父と母がいて、セリの値段がない） */
const bred = (c: C) => !!c.h.sireId && !!c.h.damId && c.h.price === undefined;
const others = (c: C) => Object.values(c.w?.horses ?? {}).filter(x => x.id !== c.h.id);
const owned = (c: C) => (c.h.ownerId ? Object.values(c.w?.horses ?? {}).filter(x => x.ownerId === c.h.ownerId) : []);
/** 持ち主の馬で、この馬より先にその勝ちをした馬がいない */
const first = (c: C, mine: C["W"], f: (r: C["W"][number]) => boolean) => !!c.h.ownerId && !!mine[0] && !owned(c).some(x => x.id !== c.h.id && winsOf(x).some(r => f(r) && at(r) < at(mine[0]!)));
/** 三冠（牝馬三冠）の年 */
const tripleYears = (c: C) => [COLTS, FILLIES].flatMap(set => c.W.filter(r => r.name === set[2] && set.every(n => c.W.some(x => x.name === n && x.year === r.year))).map(r => ({ set, r })));
const cheap = (c: C) => c.h.price !== undefined && !!c.h.ownerId && c.h.price <= 500;

export const EN: Record<string, Test> = {
  銀の走者: coat(["芦毛", "白毛"], 1), 黄金色の駿馬: coat(["栗毛", "栃栗毛"], 2), 夜色の駿馬: coat(["青毛", "青鹿毛"], 1), 黒き疾風: coat(["黒鹿毛"], 2), 鹿毛の王道: coat(["鹿毛"], 3),
  雪の化身: c => c.W.length > 0 && coatOf(c.h) === "白毛",
  巨漢の豪傑: c => c.G.some(r => (r.body ?? 0) >= 540), 小さな大物: c => c.G.some(r => !!r.body && r.body <= 430),
  牝馬の誉れ: c => c.h.sex === "female" && c.G.length >= 3,

  夢の続き: c => c.G.length > 0 && parents(c).some(p => p.kind === "player" && !!p.retired),
  牧場が生んだ宝: c => c.g1.length > 0 && bred(c),
  親子二代の栄冠: c => c.g1.some(r => parents(c).some(p => g1Names(p).has(N(r.name)))),
  三代続いた栄冠: c => c.G.length > 0 && parents(c).some(p => graded(p) && [horse(c, p.sireId), horse(c, p.damId)].some(g => !!g && graded(g))),
  父を越えた者: c => { const s = sire(c), n = s ? count(winsOf(s), isG1) : 0; return n >= 1 && c.g1.length > n; },
  母に捧げた栄冠: c => { const d = dam(c); return !!d && c.g1.some(r => d.records.some(x => N(x.name) === N(r.name)) && !won({ ...c, W: winsOf(d) }, r.name)); },
  兄弟そろった栄冠: c => c.g1.length > 0 && !!c.h.damId && others(c).some(x => x.damId === c.h.damId && g1Names(x).size > 0),
  奇跡の血の結晶: c => c.G.length > 0 && bred(c) && miracle(c.h.sireId, c.h.damId, lookup(c)),
  名牝の忘れ形見: c => c.g1.length > 0 && !!c.h.damId && meihin.has(c.h.damId),
  五百枚の奇跡: c => cheap(c) && c.G.length > 0,
  期待を超えた至宝: c => (c.h.price ?? 0) >= 15000 && c.g1.length > 0,
  はじめての相棒: c => !!c.h.ownerId && owned(c)[0]?.id === c.h.id,
  初めての勲章: c => first(c, c.G, gr), 初めての栄冠: c => first(c, c.g1, isG1),
  名手の相棒: c => !!c.h.jockeyId && c.W.length >= 7,
  騎手に贈った初戴冠: c => !!c.h.jockeyId && !!c.g1[0] && !others(c).some(x => x.jockeyId === c.h.jockeyId && winsOf(x).some(r => isG1(r) && at(r) < at(c.g1[0]!))),
  厩舎の看板馬: c => !!c.h.trainerId && c.G.length >= 3 && !others(c).some(x => x.trainerId === c.h.trainerId && count(winsOf(x), gr) >= c.G.length),

  十勝の誉れ: c => c.W.length >= 10, 十五勝の偉業: c => c.W.length >= 15,
  重賞の常連: c => count(c.A, gr) >= 10, 重賞の主役: c => c.G.length >= 4, 重賞の支配者: c => c.G.length >= 8,
  大舞台の顔なじみ: c => count(c.A, isG1) >= 8,
  億万長者: c => c.h.earnings >= 10000, 五億円の看板馬: c => c.h.earnings >= 50000, 十億円の名馬: c => c.h.earnings >= 100000,
  // 地方の JpnI と東京大賞典は、2つで1つと数える
  殿堂の星: c => { const half = count(c.g1, r => r.name === "東京大賞典" || r.grade === "Jpn1"); return c.g1.length - half + Math.floor(half / 2) >= 2; },
  愛馬の中の愛馬: c => { const mine = owned(c); return mine.length >= 10 && c.h.earnings > 0 && mine.every(x => x.earnings <= c.h.earnings); },

  一世一代の逃走劇: c => c.g1.some(r => r.oonige),
  千両役者の直線: c => c.g1.some(r => !!r.field && r.corners[r.corners.length - 1] === r.field),
  四つの冠の覇者: c => tripleYears(c).some(({ set, r }) => c.g1.some(x => x.year === r.year && !set.includes(x.name))),
  無敗の三冠王: c => [COLTS, FILLIES].some(set => nset(c, ...set) >= 3 && set.every(n => unbeaten(c, r => r.name === n))),
  同じ年の盾と世界: c => sameYear(c, "天皇賞（春）", "ジャパンC") || sameYear(c, "天皇賞（秋）", "ジャパンC"),
  最下位からの頂: c => { const i = c.A.findIndex(r => !!r.field && r.place === r.field); return i >= 0 && c.A.slice(i + 1).some(r => r.place === 1 && isG1(r)); },
  未勝利からの王者: c => c.A.findIndex(r => r.place === 1) >= 3 && c.g1.length > 0,
  五百枚の王者: c => cheap(c) && c.g1.length > 0,
  世代を代表した馬: c => c.W.some(r => r.stars && (r.name === "日本ダービー" || r.name === "オークス")),
  名馬に並んだ馬: c => c.g1.length >= 4,
};

/** 引退したあとだけの5個。血統表、種牡馬、繁殖の画面で使う */
const children = (c: C) => (c.h.retired ? others(c).filter(x => x.sireId === c.h.id || x.damId === c.h.id) : []);
/** 子・孫・ひ孫 */
function line(c: C, ids: string[], depth: number): Horse[] {
  if (!depth || !ids.length) return [];
  const next = others(c).filter(x => ids.includes(x.sireId ?? "") || ids.includes(x.damId ?? ""));
  return [...next, ...line(c, next.map(x => x.id), depth - 1)];
}
const great = (sex: "male" | "female"): Test => c => c.h.sex === sex && children(c).some(x => g1Names(x).size > 0);
export const ATO: Record<string, Test> = {
  偉大なる父: great("male"), 偉大なる母: great("female"),
  血を広げた者: c => count(children(c), graded) >= 3,
  一族のはじまり: c => !!c.h.retired && new Set(line(c, [c.h.id], 3).filter(graded).map(x => x.id)).size >= 5,
  夢を託した馬: c => !c.G.length && children(c).some(graded),
};
