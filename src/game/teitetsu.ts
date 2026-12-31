// 蹄鉄：重賞を勝つともらえ、良い馬を買う・借りるときに使う（銅・銀・金・虹）
import { CONFIG } from "../config";
import { need } from "./sewa";
import type { Horse, RunRecord } from "../core/types";
import { RACES } from "../core/calendar";
import { g1Count, isG1, N } from "./imyo/kata";
import { SANKAN } from "./seiseki";
import type { Award, Iru, Owner, World } from "./types";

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
    if (g1) for (const [race, iru] of wazaOf(world, o, world.horses[e.horseId]!, w.race.name)) if (!o.ledger!.tei.some(x => x.race === race)) { modosu(o, iru); o.ledger!.tei.push({ race, g1, iru }); }
  });
}

/** いまのGⅠ勝ちで、新しくかなった偉業。[文, もらう蹄鉄] */
function wazaOf(world: World, o: Owner, h: Horse, name: string): [string, Iru][] {
  const W = T.waza, out: [string, Iru][] = [], y = world.year, same = (r: RunRecord, n: string) => N(r.name) === N(n);
  const won = h.records.filter(r => r.place === 1 && isG1(r)), at = won.findIndex(r => r.year === y && r.week === world.week && same(r, name));
  if (at < 0) return out;
  const all = Object.values(world.horses).filter(x => x.ownerId === o.id).flatMap(x => (x === h ? won : x.records.filter(r => r.place === 1 && isG1(r)))), mae = all.filter(r => r.year !== y || r.week !== world.week); // 同じ週に2つ勝っても、数え漏れや二重にならない
  const koeta = (a: RunRecord[], b: RunRecord[], n: number) => Math.floor(g1Count(a) / n) > Math.floor(g1Count(b) / n);
  if (koeta(all, mae, 10)) out.push([`GⅠを通算${g1Count(all)}勝`, W.juu]);
  if (won.some(r => r.year === y - 1 && same(r, name))) out.push([`${h.name}が${name}を連覇`, W.renpa]);
  const aite = ["宝塚記念", "有馬記念"].find(n => n !== name);
  if (/^(宝塚|有馬)記念$/.test(name) && mae.some(r => r.year === y && same(r, aite!))) out.push(["宝塚記念と有馬記念を同じ年に制覇", W.grandprix]);
  const kotoshi = won.filter(r => r.year === y);
  if (g1Count(kotoshi) >= 3 && g1Count(kotoshi.filter(r => r !== won[at])) < 3) out.push([`${h.name}が1年でGⅠを3勝`, W.san]);
  const kan = SANKAN.findIndex(s => s.includes(name) && s.every(n => kotoshi.some(r => same(r, n))));
  if (kan >= 0) {
    out.push([`${h.name}が${kan ? "牝馬三冠" : "三冠"}を達成`, W.sankan]);
    if (h.records.every(r => r.place === 1 || r.status === "scratch" || r.status === "exclude")) out.push([`${h.name}が無敗で${kan ? "牝馬三冠" : "三冠"}`, W.muhai]);
  }
  const mada = (rs: RunRecord[]) => { const s = new Set(rs.map(r => N(r.name))); return RACES.some(r => r.grade.endsWith("1") && !s.has(N(r.name))); };
  if (mada(mae) && !mada(all)) out.push(["国内のGⅠをすべて制覇", W.zen]);
  return out;
}

/** 年の終わりの表彰でもらう蹄鉄。[賞の名前, 馬の名前, もらう蹄鉄（生産馬の上乗せも入れて）] */
export function shoOf(a: Award, no: number): [string, string, Iru][] {
  const S = T.sho, sum = (x: Iru, y: Iru, s?: true): Iru => [x[0], x[1] + (s ? y[1] : 0)], out: [string, string, Iru][] = [];
  if (a.horse && a.nushi?.no === no) out.push(["年度代表馬", a.horse.name, sum(S.nendo, S.nendoS, a.seisan)]);
  for (const b of a.bumon ?? []) if ("id" in b && b.nushi?.no === no) out.push([`最優秀${b.sho}`, b.name, sum(S.bumon, S.bumonS, b.seisan)]);
  return out;
}
export function shoTei(world: World, a: Award): void { world.owners.forEach((o, no) => { for (const [, , iru] of shoOf(a, no)) modosu(o, iru); }); }
