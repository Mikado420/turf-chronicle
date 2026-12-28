// 血統表。親を id でたどる
import type { Kin, Pedigree } from "../core/types";

/** 父母から n 代さかのぼった先祖の id */
function upTo(id: string | undefined, n: number, lookup: (id: string) => Kin | undefined): string[] {
  if (!id) return [];
  if (!n) return [id];
  const k = lookup(id);
  return k ? [...upTo(k.sireId, n - 1, lookup), ...upTo(k.damId, n - 1, lookup)] : [];
}
/** 奇跡の血量：同じ先祖が、子から見て父の側と母の側の 3代目と4代目に1回ずついる */
export function miracle(sireId: string | undefined, damId: string | undefined, lookup: (id: string) => Kin | undefined): boolean {
  const cross = (a: string | undefined, b: string | undefined) => { const x = new Set(upTo(a, 2, lookup)); return upTo(b, 3, lookup).some(id => x.has(id)); };
  return cross(sireId, damId) || cross(damId, sireId);
}

/** 血統表を作る。depth=さかのぼる代の数。分からない先祖は null */
export function pedigree(id: string, lookup: (id: string) => Kin | undefined, depth = 5): Pedigree | null {
  const k = lookup(id);
  if (!k) return null;
  const up = (p?: string) => (p && depth > 0 ? pedigree(p, lookup, depth - 1) : null);
  return { id: k.id, name: k.name, sire: up(k.sireId), dam: up(k.damId) };
}
