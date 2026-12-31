// 出走馬のしるし：だれの馬か、「名馬」「史実」の札、画面に出す異名。見える成績だけで決め、先のことが分かる物は出さない
import type { Horse, RunRecord } from "../core/types";
import { MEIBA } from "./data";
import { rareOf } from "./imyo";
import type { World } from "./types";

/** [異名, めずらしさ]。0ふつう 1めずらしい 2とてもめずらしい 3伝説 4名馬の二つ名 */
export type Ina = [string, number];
export type Gi = "名馬" | "史実";
const BY = new Map(MEIBA.map(m => [m.id, m]));
type Hits = Pick<RunRecord, "place" | "grade">[];

const g1 = (rs: Hits): boolean => rs.some(r => r.place === 1 && /^(G|Jpn)1$/.test(r.grade));
const jusho = (rs: Hits): boolean => rs.some(r => r.place === 1 && /^(G|Jpn)[123]$/.test(r.grade));

/** 史実馬の札。GⅠを勝つまでは「史実」、勝ったら「名馬」 */
export const giOf = (h: Pick<Horse, "kind" | "records">): Gi | undefined => (h.kind !== "legend" ? undefined : g1(h.records) ? "名馬" : "史実");

/** 画面に出す異名。「ふつう」は愛馬だけ。二つ名は、GⅠ（勝たずに終わる馬は重賞）を勝ってから */
export function inaOf(h: Horse, title = h.title, records: Hits = h.records): Ina | undefined {
  if (!title) return undefined;
  const m = BY.get(h.id);
  if (m?.futatsuna === title) return g1(records) || (!m.g1eq && jusho(records)) ? [title, 4] : undefined;
  const r = rareOf(title); return r || h.kind === "player" ? [title, r] : undefined;
}

/** 馬主の番号と名前 */
export function nushiOf(world: World, h: Pick<Horse, "ownerId">): { no: number; name: string } | undefined {
  const no = h.ownerId ? world.owners.findIndex(o => o.id === h.ownerId) : -1;
  return no < 0 ? undefined : { no, name: world.owners[no]!.name };
}
