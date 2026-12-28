// 勝ち方、季節と天気、人気と番狂わせ、惜しさと苦労、長く走った・帰ってきた
import type { RunRecord } from "../../core/types";
import { age, at, count, gap, gr, isG1, month, noted, nth, run, type C, type Test } from "./kata";

const last = (r: RunRecord) => r.corners[r.corners.length - 1] ?? 0;
const led = (r: RunRecord) => r.corners.length > 0 && r.corners.every(p => p === 1);
const good = (r: RunRecord) => last(r) >= 2 && last(r) <= 4;
const middle = (r: RunRecord) => last(r) >= 5 && last(r) <= Math.floor(((r.field ?? 0) * 2) / 3);
const rear = (r: RunRecord) => !!r.field && last(r) === r.field;
const back3 = (r: RunRecord) => !!r.field && last(r) >= r.field - 2;
const surge = (r: RunRecord) => r.corners.length >= 3 && r.corners[r.corners.length - 3]! - last(r) >= 5;
const nose = (r: RunRecord) => !r.tie && gap(r) < 0.02;
const big = (r: RunRecord, sec: number) => r.beat !== undefined && r.beat >= sec;
const season = (ms: number[], n: number): Test => c => count(c.W, r => ms.includes(month(r))) >= n;
const wet = (r: RunRecord) => (r.going ?? 0) >= 2;
/** 条件に合う勝ちが n 回 */
const wins = (f: (r: RunRecord) => unknown, n = 1): Test => c => count(c.W, f) >= n;
const places = (f: (r: RunRecord) => boolean, n: number): Test => c => count(c.A, f) >= n;
/** 前の走りと次の走りの並び */
const pairs = (a: RunRecord[], f: (x: RunRecord, y: RunRecord) => boolean) => count(a.slice(1).map((y, i) => [a[i]!, y] as const), ([x, y]) => f(x, y));
const worst = (r: RunRecord) => !!r.field && r.place === r.field;
/** 1番人気で走ったときの、勝ち負けの続き */
const favs = (win: boolean): Test => c => run(c.A.filter(r => r.pop === 1), r => (r.place === 1) === win) >= 5;
const back = (weeks: number): Test => c => c.A.some((r, i) => i > 0 && r.place === 1 && at(r) - at(c.A[i - 1]!) >= weeks);
const hurtWins = (c: C, n: number, graded = false) => (c.h.serious?.length ?? 0) >= n && c.W.some(r => at(r) > c.h.serious![n - 1]! && (!graded || gr(r)));

export const HASHIRI: Record<string, Test> = {
  先頭を愛した者: wins(led, 3), 逃げの名手: wins(r => gr(r) && led(r)), 一人旅の達人: wins(r => r.oonige && big(r, 0.8)),
  逃げて散った花火: c => c.A.some(r => r.oonige && worst(r)),
  好位の優等生: wins(good, 4), 差し脚の職人: wins(middle, 4), 最後方からの使者: wins(rear), 直線一気の鬼: wins(r => gr(r) && back3(r)), まくりの名手: wins(surge),
  七変化の脚: c => [led, good, middle, (r: RunRecord) => back3(r)].every(f => c.W.some(f)),
  末脚の切れ者: wins(r => r.last3fRank === 1, 3), 上がり最速の常連: places(r => r.last3fRank === 1, 10),
  三十二秒台の衝撃: wins(r => r.surface === "turf" && r.last3f > 0 && r.last3f < 33),
  圧勝の使い手: wins(r => big(r, 0.8), 2), 大差の支配者: wins(r => big(r, 1.7)), 独壇場の主役: wins(r => isG1(r) && big(r, 0.8)),
  鼻差の勝負師: wins(r => r.beat !== undefined && nose(r), 2), 写真判定の英雄: wins(r => isG1(r) && r.beat !== undefined && nose(r)),
  鼻差に泣いた馬: places(r => r.place === 2 && r.field !== undefined && r.raceId !== "" && nose(r), 3),
  分け合った栄冠: wins(r => r.tie && gr(r)), 時計を塗り替えた者: wins(r => r.record), 時計の開拓者: wins(r => r.record, 3), 歴史に刻んだ時計: wins(r => r.record && isG1(r)),
  並んで負けなかった馬: wins(r => r.beat !== undefined && r.beat <= 0.1, 3),
  馬群を抜けた闘士: wins(r => noted(r, "boxed")), 遅れてきた主役: wins(r => noted(r, "late") && gr(r)), 裸足の韋駄天: wins(r => noted(r, "shoe")), ぶつかり合いの強者: wins(r => noted(r, "bump")),

  正月の福男: wins(r => month(r) === 1 && nth(r) < 2), 桜の季節の主役: season([3, 4], 2), 真夏の太陽: season([6, 7, 8], 3),
  夏の上がり馬: c => run(c.A, r => r.place === 1 && [6, 7, 8].includes(month(r))) >= 3,
  秋の実り: season([9, 10, 11], 3), 冬将軍: season([12, 1, 2], 3), 聖夜の贈り物: wins(r => month(r) === 12 && nth(r) >= 3),
  四季を彩った馬: c => new Set(c.G.map(r => Math.floor((month(r) % 12) / 3))).size === 4,
  雨を味方にした馬: wins(wet, 3), 泥んこの王者: wins(r => gr(r) && r.going === 3), 晴れ舞台の申し子: wins(r => r.going === 0, 8),

  大穴の使者: wins(r => (r.pop ?? 0) >= 10), 誰も知らなかった主役: wins(r => r.pop && r.pop === r.field), 重賞の穴男: wins(r => (r.pop ?? 0) >= 8 && gr(r)), 世紀の大番狂わせ: wins(r => (r.pop ?? 0) >= 10 && isG1(r)),
  期待に応えた優等生: wins(r => r.pop === 1, 4), 鉄板の本命馬: favs(true), 罪な人気者: favs(false),
  百倍の夢: wins(r => (r.odds ?? 0) >= 100), 王者を沈めた馬: wins(r => r.fav), 名馬を破った馬: wins(r => r.stars && gr(r)), 名馬狩り: wins(r => r.stars && gr(r), 3), 三冠馬を破った馬: wins(r => r.triple),
  宿命の好敵手: c => { const n = new Map<string, number>(); for (const r of c.A) if (r.place! <= 3) for (const id of r.top ?? []) n.set(id, (n.get(id) ?? 0) + 1); return [...n.values()].some(x => x >= 5); },
  雪辱を果たした馬: c => { const lost = new Map<string, number>(); for (const r of c.A) { if (r.place === 1) { if (gr(r) && r.over?.some(id => (lost.get(id) ?? 0) >= 3)) return true; } else if (r.winner) lost.set(r.winner, (lost.get(r.winner) ?? 0) + 1); } return false; },
  票を集めた人気者: c => c.A.length >= 15 && count(c.A, r => r.pop && r.pop <= 3) >= c.A.length / 2,

  シルバーコレクター: places(r => gr(r) && r.place === 2, 4), ブロンズコレクター: places(r => gr(r) && r.place === 3, 4), 掲示板の常連: places(r => gr(r) && (r.place === 4 || r.place === 5), 5),
  善戦の人気者: c => !c.g1.length && count(c.A, r => isG1(r) && r.place! >= 2 && r.place! <= 5) >= 4,
  無冠の実力者: c => !c.g1.length && c.G.length >= 4,
  悲願の初戴冠: c => c.A.filter(isG1).findIndex(r => r.place === 1) >= 5,
  待ちわびた初勝利: c => c.A.findIndex(r => r.place === 1) >= 5,
  たたき上げの重賞馬: c => c.A.findIndex(r => r.place === 1 && gr(r)) >= 14,
  雑草の意地: c => c.A.findIndex(r => r.place === 1) >= 3 && c.G.length > 0,
  七転び八起き: c => pairs(c.A, (x, y) => x.place! >= 10 && y.place === 1) >= 2,
  どん底からの生還: c => pairs(c.A, (x, y) => worst(x) && y.place === 1) >= 1,
  逆襲の王者: c => pairs(c.A.filter(isG1), (x, y) => x.place! >= 10 && y.place === 1) >= 1,
  忘れた頃の一撃: c => c.A.some((r, i) => i >= 10 && r.place === 1 && c.A.slice(i - 10, i).every(x => x.place! > 1)),
  二年越しの美酒: c => c.W.some((r, i) => i > 0 && at(r) - at(c.W[i - 1]!) >= 104),
  愛された挑戦者: c => c.A.length >= 20 && c.W.length <= 2,
  夢を追った馬: c => c.A.length >= 10 && c.A.slice(0, 10).every(r => r.place! > 1),

  走り続けた鉄馬: c => c.A.length >= 30, 五十戦の旅人: c => c.A.length >= 50,
  働き者の星: c => c.A.some(r => count(c.A, x => x.year === r.year) >= 10),
  休まず走った皆勤馬: c => { const m = new Set(c.A.map(r => r.year * 12 + month(r))); return [...m].some(x => Array.from({ length: 7 }, (_, i) => m.has(x + i)).every(Boolean)); },
  古豪の意地: c => c.W.some(r => age(c, r) >= 7), 衰えを知らなかった馬: c => c.G.some(r => age(c, r) >= 8),
  遅咲きの大輪: c => !!c.G[0] && age(c, c.G[0]) >= 6, 遅れてきた王者: c => !!c.g1[0] && age(c, c.g1[0]) >= 6,
  五年続いた輝き: c => c.W.some(r => Array.from({ length: 5 }, (_, i) => c.W.some(x => x.year === r.year + i)).every(Boolean)),
  半年ぶりの帰還: back(26), 帰ってきた英雄: back(52),
  よみがえった馬: c => hurtWins(c, 1), 奇跡の復活: c => hurtWins(c, 1, true), 二度よみがえった馬: c => hurtWins(c, 2),
  有終の美: c => !!c.h.retired && c.A[c.A.length - 1]?.place === 1,
  花道を飾った王者: c => { const r = c.A[c.A.length - 1]; return !!c.h.retired && !!r && r.place === 1 && isG1(r); },
};
