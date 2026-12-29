// 公になっている血統と所属だけの見せる形。牧場と中継の画面が、父・母父・毛色・調教師を書くのに使う。素質や体質は入れない
import { lookupOf } from "../src/game/kettou";
import { coatOf } from "../src/game/keiro";
import { foalBook } from "../src/game/hanshoku";
import type { Horse, Sex } from "../src/core/types";
import type { FoalNote, World } from "../src/game/types";

/** owner=馬主の番号（owners の位置） */
export interface KinView { id: string; name: string; sex: Sex; birthYear: number; coat: string; sireId?: string; damId?: string; trainerId?: string; owner?: number }

function one(world: World, h: Horse): KinView {
  const at = world.owners.findIndex(o => o.id === h.ownerId), bought = world.owners[at]?.sires?.[h.id];
  const sireId = h.sireId && lookupOf(world)(h.sireId) ? h.sireId : bought ? `s:${bought}` : h.sireId;
  return { id: h.id, name: h.name, sex: h.sex, birthYear: h.birthYear, coat: coatOf(h), ...(sireId && { sireId }), ...(h.damId && { damId: h.damId }), ...(h.trainerId && { trainerId: h.trainerId }), ...(at >= 0 && { owner: at }) };
}

/** 馬と、その親を up 代前まで（史実の馬の親は端末にもある） */
export function kin(world: World, horses: Horse[], up = 2): Record<string, KinView> {
  const out: Record<string, KinView> = {};
  let now = horses;
  for (let i = 0; i <= up && now.length; i++) {
    const next: Horse[] = [];
    for (const h of now) {
      if (out[h.id]) continue;
      out[h.id] = one(world, h);
      for (const id of [h.sireId, h.damId]) if (id && Object.hasOwn(world.horses, id)) next.push(world.horses[id]!);
    }
    now = next;
  }
  return out;
}

/** 自分の牧場の馬の血統と、繁殖牝馬の子の記録 */
export function ranchKin(world: World, no: number): { kin: Record<string, KinView>; foals: Record<string, FoalNote[]> } {
  const o = world.owners[no]!, book = foalBook(world);
  const own = Object.values(world.horses).filter(h => h.ownerId === o.id || o.mares.includes(h.id));
  return {
    kin: kin(world, [...own, ...(o.ranchMares ?? []), ...(o.colts ?? []).map(c => c.horse), ...o.market.map(m => m.horse)]),
    foals: Object.fromEntries(o.mares.map(id => [id, book.of(id).map(({ id: foal, born, sireId, damId, g, g1 }) => ({ id: foal, born, ...(sireId && { sireId }), ...(damId && { damId }), g, g1 }))])),
  };
}
