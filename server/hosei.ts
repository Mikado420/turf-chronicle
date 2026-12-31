// 運営の手直し。id ごとに1回だけ、読み込みのときに当てる（ユーザーの指示があったものだけを足す）
import { betLimit } from "../src/core/money";
import type { Saved } from "./store";

const HOSEI: { id: string; names: string[]; medals: number }[] = [
  { id: "20261230-medal", names: ["みかど", "sakachan"], medals: 20000 }, // 2026-12-30 0時22分、ユーザーの指示
  { id: "20261230-sakachan", names: ["sakachan"], medals: 60000 }, // 2026-12-30 17時3分、ユーザーの指示
  { id: "20261230-yonezu", names: ["米津検死"], medals: 60000 }, // 2026-12-30 17時18分、ユーザーの指示
];

// 全員の手持ちのうち、from 枚を超えた分だけを rate 倍にする。馬券の精算と重ならないよう、準備の間にだけ当てる
const HERASU = { id: "20261231-herasu", from: 30000, rate: 0.1 }; // 2026-12-31 14時17分、ユーザーの指示

/** 当てたら true。減らす前の手持ちは meta.mae に残す */
export function hosei({ world, meta }: Saved): boolean {
  const left = HOSEI.filter(h => !meta.hosei?.includes(h.id));
  for (const h of left) { for (const o of world.owners) if (h.names.includes(o.name)) o.medals = h.medals; (meta.hosei ??= []).push(h.id); }
  const herasu = !meta.hosei?.includes(HERASU.id) && world.phase === "prep" && !world.closing;
  if (herasu) {
    meta.mae = Object.fromEntries(world.owners.map(o => [o.id, o.medals]));
    for (const o of world.owners) if (o.medals > HERASU.from) {
      o.medals = HERASU.from + Math.round((o.medals - HERASU.from) * HERASU.rate);
      if (Object.values(o.bets).flat().reduce((a, b) => a + b.amount, 0) > betLimit(o.medals)) o.bets = {}; // 賭けた枚数はまだ引いていないので、上限を超える買い目は取り消すだけでよい
    }
    (meta.hosei ??= []).push(HERASU.id);
  }
  return left.length > 0 || herasu;
}
