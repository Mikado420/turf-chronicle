// 名実況（名場面の言葉）。再現の回だけ、その馬の出るレースに渡す。再現の回かどうかは、ここから外に出さない
import { MEIJIKKYO, needsOf } from "./bond";
import type { Scene } from "./captions";
import { planOf } from "./koyomi";
import { happened, isRelive } from "./saigen";
import type { WeekRace, World } from "./types";

/** このレースで流せる名場面。h・b は出走表の中の番号。前提が崩れた言葉と、いない馬の言葉は除く */
export function scenesOf(w: WeekRace, world: World): Scene[] {
  if (!isRelive(w, world)) return [];
  const key = planOf(world.year).races.get(w.race.id)!.past!.key;
  const at = (id: string) => w.entries.findIndex((e, i) => e.horseId === id && !w.scratched.includes(i) && !w.excluded.includes(i));
  return (MEIJIKKYO[`${key.slice(0, 4)}|${key.slice(4)}`] ?? []).flatMap((x): Scene[] => {
    const h = at(x.h), b = x.b === undefined ? undefined : at(x.b);
    if (h < 0 || (b !== undefined && b < 0) || !needsOf(x).every(n => happened(world, n))) return [];
    return [{ when: x.w, h, text: x.s, ...(b !== undefined && { b }), ...(x.pos !== undefined && { pos: x.pos }), ...(x.f === 1 && { top: true }), ...(x.f === 2 && { won: true }) }];
  });
}
