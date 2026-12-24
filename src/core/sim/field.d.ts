import type { Runner, SimRace } from "./index"; /** 検査用の出走馬 */
export function field(r: () => number, n: number, race: SimRace, mean?: number, sd?: number): Runner[];
