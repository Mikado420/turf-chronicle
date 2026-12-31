// 名実況（名場面の言葉）。再現の回だけ、その馬の出るレースに渡す。再現の回かどうかは、ここから外に出さない
import { MEIJIKKYO } from "./bond";
import type { Scene } from "./captions";
import { planOf } from "./koyomi";
import { isRelive } from "./saigen";
import { tashikame } from "./tashikame";
import type { WeekRace, World } from "./types";

/** このレースで流せる名場面。h・b は出走表の中の番号。この世界の戦績と合わない言葉は言い換えるか除き、いない馬の言葉も除く */
export function scenesOf(w: WeekRace, world: World): Scene[] {
  if (!isRelive(w, world)) return [];
  const key = planOf(world.year).races.get(w.race.id)!.past!.key;
  const at = (id: string) => w.entries.findIndex((e, i) => e.horseId === id && !w.scratched.includes(i) && !w.excluded.includes(i));
  return (MEIJIKKYO[`${key.slice(0, 4)}|${key.slice(4)}`] ?? []).flatMap((x): Scene[] => {
    const h = at(x.h), b = x.b === undefined ? undefined : at(x.b);
    if (h < 0 || (b !== undefined && b < 0)) return [];
    const text = tashikame(world, x, { year: world.year, week: w.race.week, w });
    if (!text) return [];
    return [{ when: x.w, h, text, ...(b !== undefined && { b }), ...(x.pos !== undefined && { pos: x.pos }), ...(x.f === 1 && { top: true }), ...(x.f === 2 && { won: true }) }];
  });
}
