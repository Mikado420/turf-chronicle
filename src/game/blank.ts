// 架空馬と名馬の、どちらも同じ初めの値
import { CONFIG } from "../config";
import { normal } from "../core/sim";
import type { Sex } from "../core/types";

export const bodyOf = (sex: Sex, r: () => number) => Math.round((sex === "female" ? CONFIG.body.female : CONFIG.body.male) + normal(r) * CONFIG.body.sd);
export const blank = () => ({ trained: 0, long: false, temper: "ふつう" as const, kodashi: 3, titles: [], traitsKnown: [], bodyDiff: 0, fatigue: 0, lastRun: 0, restUntil: 0, bleedCount: 0, earnings: 0, rights: [], records: [] });
