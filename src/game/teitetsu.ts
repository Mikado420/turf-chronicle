// 蹄鉄：重賞を勝つともらえ、良い馬を買う・借りるときに使う（銅・銀・金・虹）
import { CONFIG } from "../config";
import { need } from "./sewa";
import type { Iru, Owner, World } from "./types";

const T = CONFIG.tei;
export const IRO = ["銅", "銀", "金", "虹"] as const;
export const teiOf = (o: Owner): number[] => o.tei ?? [0, 0, 0, 0];
export const tariru = (o: Owner, iru?: Iru): boolean => !iru || teiOf(o)[iru[0]]! >= iru[1];
const tasu = (o: Owner, k: number, n: number): void => { const t = [...teiOf(o)]; t[k] = t[k]! + n; o.tei = t; };
export function harau(o: Owner, iru?: Iru): void {
  if (!iru) return;
  need(tariru(o, iru), `${IRO[iru[0]]}の蹄鉄が足りません`);
  tasu(o, iru[0], -iru[1]);
}
export const modosu = (o: Owner, iru?: Iru): void => { if (iru) tasu(o, iru[0], iru[1]); };

/** 架空の幼駒に要る蹄鉄 */
export function iruOf(price: number): Iru | undefined { const n = T.nedan.find(x => price >= x[0])?.[1]; return n ? [0, n] : undefined; }
export const iruOfMare = (price: number): Iru | undefined => (price >= T.mare[0]! ? [0, T.mare[1]!] : undefined);

/** 下の色を、1つ上の色に替える */
export function kaeru(o: Owner, k: number): void {
  const n = T.kaeru[k];
  need(n, "その蹄鉄は替えられません");
  harau(o, [k, n!]);
  tasu(o, k + 1, 1);
}

/** 今週の重賞を勝った分を渡す（払い戻しのとき） */
export function morau(world: World): void {
  for (const w of world.races) w.entries.forEach((e, i) => {
    const o = w.result?.place[i] === 1 && w.result.status[i] === "ok" ? world.owners.find(x => x.id === world.horses[e.horseId]?.ownerId) : undefined;
    if (!o || !/^(G|Jpn)/.test(w.race.grade)) return;
    const g1 = w.race.grade.endsWith("1");
    tasu(o, g1 ? T.g1 : T.graded, 1);
    (o.ledger!.tei ??= []).push({ race: w.race.name, g1 });
  });
}
