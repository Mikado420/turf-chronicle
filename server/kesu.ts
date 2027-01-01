// 馬主を1人、完全に消す。id ごとに1回だけ（ユーザーの指示があったものだけを足す）
// 並びの番号で人を指している所（友達・通報・準備OK・投票・表彰）は、消した分だけ詰める
import { mix } from "../src/game/seed";
import type { Saved } from "./store";

/** name=名前のしるし（mix(0, 名前)）。消した人の名前は、ここにも残さない */
export const KESU: { id: string; name: number; owner: string }[] = [
  { id: "20270101-kesu-o5", name: 390722981, owner: "o5" }, // 2027-01-01 13時6分、ユーザーの指示
];

/** 消したら、その人の番号。準備の間だけ。馬を持った・賞金を得た人は、名前が合っていても消さない（ほかの記録に馬が残るため） */
export function kesu({ world, meta }: Saved): number | undefined {
  const k = KESU.find(x => !meta.hosei?.includes(x.id));
  if (!k || world.phase !== "prep" || world.closing) return undefined;
  const at = world.owners.findIndex(o => o.id === k.owner && mix(0, o.name) === k.name), o = world.owners[at];
  (meta.hosei ??= []).push(k.id);
  if (!o || o.earned || o.colts?.length || o.mares.length || o.plans?.length || o.moshi || Object.values(world.horses).some(h => h.ownerId === o.id)) return undefined;
  const fix = (n: number): number => (n > at ? n - 1 : n), trim = (list: number[]): number[] => list.filter(n => n !== at).map(fix);
  world.owners.splice(at, 1);
  meta.members.splice(at, 1);
  world.log = world.log.filter(l => l.owner !== o.id);
  for (const w of world.news ?? []) for (const a of w.articles) if (a.rows) a.rows = a.rows.filter(r => r[3] !== o.name);
  for (const a of world.awards ?? []) { if (a.nushi) a.nushi.no = fix(a.nushi.no); for (const b of a.bumon ?? []) if ("id" in b && b.nushi) b.nushi.no = fix(b.nushi.no); }
  for (const m of meta.members) if (m.tomo) m.tomo = trim(m.tomo);
  if (meta.tsuho) meta.tsuho = meta.tsuho.filter(t => t.from !== at && t.no !== at).map(t => ({ ...t, from: fix(t.from), no: fix(t.no) }));
  delete meta.mae?.[o.id];
  meta.stage.done = trim(meta.stage.done);
  for (const v of Object.values(meta.stage.votes)) { const old = Object.entries(v); for (const [n] of old) delete v[+n]; for (const [n, x] of old) if (+n !== at) v[fix(+n)] = x; }
  return at;
}
