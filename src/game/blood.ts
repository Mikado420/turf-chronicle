// 血統表。親を id でたどる
import type { Kin, Pedigree } from "../core/types";

/** 血統表を作る。depth=さかのぼる代の数。分からない先祖は null */
export function pedigree(id: string, lookup: (id: string) => Kin | undefined, depth = 5): Pedigree | null {
  const k = lookup(id);
  if (!k) return null;
  const up = (p?: string) => (p && depth > 0 ? pedigree(p, lookup, depth - 1) : null);
  return { id: k.id, name: k.name, sire: up(k.sireId), dam: up(k.damId) };
}
