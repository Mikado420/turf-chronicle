import { normal } from "./race-sim.js";
/** 検査用の出走馬。total=総合力の平均、距離に合った馬が集まるとする */
export function field(r, n, race, mean = 68, sd = 5) {
  const k = Math.min(1, Math.max(0, (race.distance - 1000) / 2000));
  return Array.from({ length: n }, () => { const b = mean + sd * normal(r), lean = (0.5 - k) * 8 + 2.5 * normal(r), j = () => 3 * normal(r), x = r();
    return { stats: { speed: b + lean + j() * .5, stamina: b - lean + j() * .5, burst: b + j(), guts: b + j(), power: b + j() }, aptitude: { turf: 1 - Math.max(0, .1 * normal(r)), dirt: 1 - Math.max(0, .1 * normal(r)) }, fatigue: Math.max(0, 20 + 12 * normal(r)),
      pref: x < .08 ? 3 : x < .40 ? 1.7 + .7 * r() : x < .75 ? .8 + .8 * r() : .7 * r(), bodyWeight: 475 + 25 * normal(r), weightDiff: 0, wave: normal(r),
      traits: { gate: normal(r), temper: normal(r), nimble: normal(r), hand: normal(r), wet: normal(r), pack: normal(r) } }; });
}
