// 運営の手直し。id ごとに1回だけ、読み込みのときに当てる（ユーザーの指示があったものだけを足す）
import type { Saved } from "./store";

const HOSEI: { id: string; names: string[]; medals: number }[] = [
  { id: "20261230-medal", names: ["みかど", "sakachan"], medals: 20000 }, // 2026-12-30 0時22分、ユーザーの指示
  { id: "20261230-sakachan", names: ["sakachan"], medals: 60000 }, // 2026-12-30 17時3分、ユーザーの指示
  { id: "20261230-yonezu", names: ["米津検死"], medals: 60000 }, // 2026-12-30 17時18分、ユーザーの指示
];

/** 当てたら true */
export function hosei({ world, meta }: Saved): boolean {
  const left = HOSEI.filter(h => !meta.hosei?.includes(h.id));
  for (const h of left) { for (const o of world.owners) if (h.names.includes(o.name)) o.medals = h.medals; (meta.hosei ??= []).push(h.id); }
  return left.length > 0;
}
