// 留守と、途中で入った人の観戦。週を進める所（susumu.ts）と見せる所（mado.ts）から使う
import { utsusu } from "../src/game/utsushi";
import { CONFIG } from "../src/config";
import { leaveOut, rusuView, stayOut } from "../src/game/rusu";
import type { Rusu, World } from "../src/game/types";
import type { Meta, Saved } from "./store";

const weekKey = (w: World): string => `${w.year}-${w.week}`;
/** 途中で入って、次の週を待っている人 */
export const waits = (world: World, meta: Meta, no: number): boolean => meta.members[no]?.wait === weekKey(world);
export const waitNow = (world: World): string => weekKey(world);

/** 次の週の始めにいない人。つながっていれば、さわっていなくても留守にしない。切れて2分以内なら待つ */
export const absent = (meta: Meta, here: ReadonlyMap<number, number>, now: number): number[] =>
  meta.members.map((_, no) => no).filter(no => !here.has(no) && now >= (meta.members[no]!.gone ?? 0) + CONFIG.server.stay * 1000);

/** 次の週へ進める。いない人の愛馬を先に止める。返すのは新しい競馬界で、留守の記録は meta に入れる */
export function nextWeek({ world, meta }: Saved, out: number[], go: (world: World) => World): World {
  const before = utsusu(world), gone = out.filter(no => before.owners[no]);
  before.owners.forEach(o => { delete o.away; });
  const away = new Map(gone.map(no => [no, leaveOut(before, no, meta.members[no]!.away)]));
  const next = go(before);
  for (const [no, a] of away) meta.members[no]!.away = stayOut(next, no, a); // 進められたときだけ残す
  return next;
}

/** 戻った人の「留守中のできごと」。見終わるまで残す */
export function rusuOf(world: World, meta: Meta, no: number): Rusu | null {
  const m = meta.members[no];
  return m?.away && m.gone === undefined ? rusuView(world, no, m.away) : null;
}
