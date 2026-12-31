// 先のレースの出走予定馬。名馬は史実の日程（CONFIG.yotei.meiba 週先まで）、馬主の愛馬は組んである予定。架空の馬は、その週の始めに決まるので先には出さない
import { CONFIG } from "../config";
import { raceById } from "../core/calendar";
import { styleOf } from "../core/horse";
import type { Horse } from "../core/types";
import { hasYear, planOf } from "./koyomi";
import { ageNow } from "./sewa";
import { giOf, type Gi } from "./mon";
import { absWeek } from "./seed";
import type { World } from "./types";
import { isCondition, yoteiKun } from "./yotei";

/** kind=名馬・馬主の馬・自分の馬・ほかの馬（今週だけ）、no=馬主の番号、recent=近3走の着順（null は中止など）、ato=このあとのレース */
export interface ShutsubaUma { id: string; name: string; kind: "meiba" | "hito" | "jibun" | "hoka"; no?: number; owner?: string; sex: string; age: number; starts: number; wins: number; style: string; recent: (number | null)[]; ato?: string; gi?: Gi }
/** kimari=今週の出走馬（もう決まっている）、tooi=名馬の予定がまだ出ない先のレース */
export interface Shutsuba { rows: ShutsubaUma[]; kimari: boolean; tooi: boolean }

const SEX: Record<Horse["sex"], string> = { male: "牡", female: "牝", gelding: "セ" };
const JUN = { meiba: 0, hito: 1, jibun: 2, hoka: 3 } as const;

export function shutsuba(world: World, raceId: string, ahead: number, no: number): Shutsuba {
  const race = raceById(raceId), abs = absWeek(world), at = abs + ahead, far = abs + CONFIG.yotei.meiba;
  if (!race || isCondition(raceId)) return { rows: [], kimari: false, tooi: false };
  /** その週に、日程のある名馬 */
  const meiba = (w: number): { race: string; ids: string[] }[] => {
    const year = Math.floor((w - 1) / 52), week = ((w - 1) % 52) + 1;
    return hasYear(year) ? [...planOf(year).races].filter(([id]) => raceById(id)?.week === week).map(([id, x]) => ({ race: id, ids: x.ids })) : [];
  };
  const sakiMeiba = new Map<string, string>(); // 名馬の、このレースのあとの予定
  for (let w = at + 1; w <= far; w++) for (const x of meiba(w)) for (const id of x.ids) if (!sakiMeiba.has(id)) sakiMeiba.set(id, x.race);
  const row = (h: Horse, kind: ShutsubaUma["kind"], ato?: string, owner?: number): ShutsubaUma => {
    const gi = giOf(h), ran = h.records.filter(r => r.status !== "scratch" && r.status !== "exclude"), next = ato && raceById(ato)?.name;
    return { id: h.id, name: h.name, kind, ...(owner !== undefined && { no: owner, owner: world.owners[owner]!.name }), sex: SEX[h.sex], age: ageNow(world, h), starts: ran.length, wins: ran.filter(r => r.place === 1).length, style: styleOf(h), recent: ran.slice(-3).map(r => r.place ?? null), ...(next && { ato: next }), ...(gi && { gi }) };
  };
  const nushi = (h: Horse): number => world.owners.findIndex(o => o.id === h.ownerId);
  const aiba = (h: Horse, i: number): ShutsubaUma => row(h, i === no ? "jibun" : "hito", yoteiKun(world, h).find(y => y.ahead > ahead)?.id, i);
  const now = ahead === 0 ? world.races.find(w => w.race.id === raceId) : undefined;
  const rows = now
    ? now.entries.map(e => { const h = world.horses[e.horseId]!; return h.kind === "player" ? aiba(h, nushi(h)) : row(h, h.kind === "legend" ? "meiba" : "hoka", sakiMeiba.get(h.id)); })
    : [
      ...(at <= far ? meiba(at).find(x => x.race === raceId)?.ids ?? [] : []).flatMap(id => { const h = world.horses[id]; return h && !h.retired ? [row(h, "meiba", sakiMeiba.get(id))] : []; }),
      ...Object.values(world.horses).filter(h => h.kind === "player" && !h.retired && !h.paused && nushi(h) >= 0 && yoteiKun(world, h).some(y => y.id === raceId && y.ahead === ahead)).map(h => aiba(h, nushi(h))),
    ];
  return { rows: rows.sort((a, b) => JUN[a.kind] - JUN[b.kind]), kimari: !!now, tooi: at > far };
}
