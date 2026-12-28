// 数値はすべてここ。根拠は docs/spec/05・06・10 と docs/資料-*.md。変えたら NOTES.md に前後の結果を書く
export const CONFIG = {
  medal: { start: 3000, weekly: 50, floor: 500, minBet: 10, betRate: 0.5, keepPerMonth: 70, cut: 0.2 },
  prizeShare: [1, 0.4, 0.25, 0.15, 0.1], // 1〜5着
  popup: { keepResultSec: 60, prepSec: 150, voteSec: 10 },
  stable: { slots: 1, second: "重賞の初勝利", third: "GⅠ・JpnⅠの初勝利", max: 3 },
  odds: { samples: 300 },
  legendAccidents: false,
  classLevel: { maiden: 52, c1: 57, c2: 61, c3: 64, G3: 68, Jpn3: 68, G2: 70, Jpn2: 70, G1: 73, Jpn1: 73 } as Record<string, number>, // 出走馬の総合力の平均
  fieldSd: 5, statSd: 3,
  youngAdjust: [[3, -11], [3.42, -6], [3.8, -3]] as [number, number][], // [年齢未満, 平均の補正]
  letters: [[78, "A"], [73, "B"], [68, "C"], [62, "D"], [56, "E"], [50, "F"], [-99, "G"]] as [number, string][],
  ratingSteps: [[6, 1], [3, 2], [0, 3]] as [number, number][], // [出走数以上, 評価の幅（段階）]
  growth: { types: { early: [0.3, 3.8], normal: [0.55, 4.8], late: [0.15, 5.8] } as Record<string, [number, number]>, debut: 2.45, drop: 13, pow: 1.4, decline: 1.5, trainMax: 4, trainFit: 0.2, trainMiss: 0.05, trainTired: 60 },
  wave: { keep: 0.6, aim: 0.4 }, // 調子の波（標準偏差1）。aim=次走に合わせる
  fatigue: { run: 35, runG1: 40, rest: -8, restAfter: -4, afterWeeks: 2, policy: { speed: 2, stamina: 2, slow: -1, aim: 1 } as Record<string, number>, idle: -3, idleGap: 5, start: 30, warn: 50 },
  injury: { light: [0.01, 0.001], lightRest: [3, 6], heavy: [0.0015, 0.00015], heavyRest: 13, after: { fall: [.6, .25, .12, .03], stop: [0, .35, .45, .2] }, longRest: [13, 40], retireFrom: 50, retire: 0.0004, bleedRest: [4, 9, 13], fibRest: 4, stopRisk: 0.1 }, // heavy はレース後に分かる分。レース中の中止は計算の中で起きる
  body: { male: 480, female: 455, sd: 14 },
  market: { price: [[500, 65], [1000, 67], [2000, 69.5], [3000, 71.5], [8000, 74]] as [number, number][], sd: 3.5, noise: 0.15, femaleOff: 0.9, refresh: 4, firstMax: 3000 },
  rivals: { total: 600, byAge: { 2: 100, 3: 170, 4: 330 }, minGap: 3, legendRunsPerYear: 6, legendShare: { 1: 0.8, 2: 0.5, 3: 0.2 } as Record<number, number>, fillLevel: 72,
    levels: [["G3", 0.6], ["G2", 0.28], ["G1", 0.12]] as [string, number][], levelSd: 3, legendSd: 3, dirt: 0.35, lastAge: 8,
    centers: [1200, 1600, 2000, 2400, 3000], centerTurf: [0.2, 0.27, 0.3, 0.15, 0.08], centerDirt: [0.3, 0.4, 0.3, 0, 0], reach: 400,
    pref: [0.25, 0.35, 0.32, 0.08], prefJitter: 0.3, offSurface: [0.7, 0.92], femaleTail: 0.4, // pref=追込・差し・先行・逃げ
    fit: 0.95, maxFatigue: 45, minField: 8, fieldFill: 0.8, legendTry: { 1: 1, 2: 0.2, 3: 0.08 } as Record<number, number>, legendReserve: { until: 47, runs: 2 } }, // legendTry=名馬がその格に出ようとする割合。legendReserve=年末のGⅠのために、その週までは残しておく出走数
  hint: { count: [4, 6], tired: 50, wave: 1 }, scratchNotice: [20, 120], scratchRest: 3, biasSd: 1.3,
  margins: [[0.02, "ハナ"], [0.05, "アタマ"], [0.08, "クビ"], [0.13, "1/2"], [0.18, "3/4"], [0.22, "1"]] as [number, string][], marginStep: 0.17, marginMax: 10,
  goingRate: { base: [0.70, 0.18, 0.08, 0.04], wet: [0.55, 0.27, 0.12, 0.06], wetMonths: [6, 7, 9] },
  conditionRaces: [["中山", "turf", "outer", 1200], ["東京", "turf", "single", 1600], ["中山", "turf", "inner", 2000], ["東京", "turf", "single", 2400], ["中山", "dirt", "single", 1200], ["東京", "dirt", "single", 1400], ["中山", "dirt", "single", 1800]] as [string, "turf" | "dirt", string, number][],
  conditionPrize: { maiden: 600, c1: 800, c2: 1200, c3: 1800 } as Record<string, number>,
  handicap: { perPoint: 1 / 3, max: 4 }, allowanceG1: { per: 1, max: 3 },
};
export type Config = typeof CONFIG;
