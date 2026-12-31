// CMの縦書きの言葉。戦績や人気に合う「種」を馬ごとに選び、1本の中では同じ種を使わない。言葉（src/data/cmkotoba.json）は、ユーザーが1つずつ選んだ物。だれでも知っていることだけから作る（隠す値は使わない）
import kotoba from "../data/cmkotoba.json";
import { RACES } from "../core/calendar";
import type { Horse, Race, RunRecord } from "../core/types";
import { nameOfHorse } from "./bokujo-gamen";
import { coatOf } from "./keiro";
import { absWeek, seeded, shuffle } from "./seed";
import { ageNow } from "./sewa";
import type { World } from "./types";

type Tane = keyof typeof kotoba;
const TANE = kotoba as Record<Tane, string[][]>;
const TRI = [["皐月賞", "日本ダービー", "菊花賞"], ["桜花賞", "オークス", "秋華賞"], ["羽田盃", "東京ダービー", "ジャパンダートクラシック"]];
const isG1 = (r: RunRecord) => /^(G|Jpn)1$/.test(r.grade), graded = (r: RunRecord) => /^(G|Jpn)\d$/.test(r.grade), won = (r: RunRecord) => r.place === 1;
/** 百より小さい数は漢字で書く */
export const kanji = (n: number): string => { const k = "〇一二三四五六七八九"; return n >= 100 ? String(n) : n < 10 ? k[n]! : `${n >= 20 ? k[Math.floor(n / 10)] : ""}十${n % 10 ? k[n % 10] : ""}`; };

export interface Shiru { /** 人気 */ pop?: number; jockey?: string; rival?: Horse; /** 今日の馬場 */ going?: number }
/** その馬に言えることと、強さ（大きいほど選ばれやすい）、文に入れる言葉 */
export function taneOf(world: World, h: Horse, race: Race, { pop, jockey, rival, going = 0 }: Shiru = {}): { list: [Tane, number][]; word: Record<string, string> } {
  const A = h.records.filter(r => r.status !== "scratch" && r.status !== "exclude"), W = A.filter(won), big = W.filter(isG1), top = W.filter(graded), last = A.at(-1), y = world.year, age = ageNow(world, h);
  let n = 0; while (n < A.length && won(A[A.length - 1 - n]!)) n++;
  let st = 0; while (W.some(r => r.name === race.name && r.year === y - 1 - st)) st++;
  const now = new Set(big.filter(r => r.year === y).map(r => r.name)), rest = last ? absWeek(world) - absWeek(last) : 0, coat = coatOf(h), all = A.length >= 2 && W.length === A.length;
  const crowns = TRI.map(([a, b, c]) => (race.name === c && now.has(a!) && now.has(b!) ? 2 : race.name === b && now.has(a!) ? 1 : 0)).reduce<number>((a, b) => Math.max(a, b), 0);
  const last2 = A.filter(r => r.name === race.name && r.year === y - 1).at(-1), sire = h.sireId ? world.horses[h.sireId] : undefined, owner = h.kind === "player" ? world.owners.find(o => o.id === h.ownerId) : undefined;
  const far = top.some(r => (r.beat ?? 0) >= .8), here = W.filter(r => r.course === race.course);
  const list: [Tane, number][] = [["ippan", 10]], add = (ok: unknown, t: Tane, w: number) => { if (ok) list.push([t, w]); };
  add(crowns === 2, "sankan", 110); add(crowns === 1, "nikan", 90); add(st >= 2, "renpa3", 100); add(st === 1, "renpa", 92);
  add(all && big.length, "muhai1", 95); add(all && !big.length, "muhai0", 66);
  add(rest >= 26 && big.length && age >= 4, "fukkatsu", 86); add(rest >= 18 && !(big.length && rest >= 26), "kyuyo", 36);
  add(!big.length && A.filter(r => isG1(r) && r.place === 2).length >= 2, "mukan", 80); add(last2?.place === 2, "setsujoku", 76);
  add(sire?.records.some(r => won(r) && r.name === race.name), "oyako", 72); add(!all && n >= 5, "rensho", 80); add(!all && n >= 3 && n < 5, "rensho", 50);
  add(h.id.startsWith("g"), "kaigai", 74); add(h.sex === "female" && top.length && race.sex !== "female" && race.age !== "3", "hinba", 56);
  add(age === 3 && race.age !== "3" && race.age !== "2" && !A.some(r => ["3+", "4+"].includes(RACES.find(x => x.id === r.raceId)?.age ?? "")), "wakaba", 44);
  add(rival, "rival", 66); add(big.length >= 3, "oja", 62); add(big.length && big.length < 3, "g1", 48);
  add(!big.length && top.length >= 2, "jusho2", 50); add(!big.length && top.length === 1, "jusho1", 38); add(A.length && !A.some(isG1), "hatsu", 28);
  add(pop !== undefined && pop >= 9, "fukuhei", 48); add(pop === 1, "ninki", 54); add(top.length && last && (last.place ?? 99) >= 8, "makikaeshi", 40);
  add(h.style === "逃げ", "nige", 42); add(h.style === "先行", "senko", 24); add(h.style === "差し", "sashi", 28); add(h.style === "追込", "oikomi", 40);
  add(far, "attou", 46); add(age >= 7 || (age >= 6 && A.length >= 25), "furu", 34); add(A.length && A.length <= 4, "shinsei", 36); add(last?.last3fRank === 1, "agari", 34);
  add(here.length >= 2 || here.some(graded), "basho", 28); add(jockey, "kishu", 20); add(coat === "芦毛", "ashige", 30); add(/黒|青/.test(coat), "kuro", 16); add(/栗/.test(coat), "kuri", 16);
  add(owner && h.damId && !h.price, "seisan", 40); add(owner && h.price && h.price <= 1000, "yasune", 38); add(owner, "aiba", 32);
  add(A.length && race.distance >= 2000 && Math.max(...A.map(r => r.distance)) < race.distance, "kyori", 30); add(W.some(r => graded(r) && r.record), "kiroku", 36); add(going >= 2 && W.some(r => (r.going ?? 0) >= 2), "michiaku", 60);
  return { list, word: { c: race.course, n: kanji(n), t: kanji(A.length), g: kanji(big.length), z: kanji(top.length), s: nameOfHorse(world, h.sireId), o: owner?.name ?? "" } };
}

/** 1本の中で、使っていない種から1つ選んだ言葉（1〜2行）。k=何頭目か。言葉は種ごとに順に回すので、続けて同じ文は出ない */
export function kotobaOf(world: World, h: Horse, race: Race, k: number, used: Set<string>, shiru: Shiru): string[] {
  const { list, word } = taneOf(world, h, race, shiru), rnd = seeded(world.seed, world.year, world.week, race.id, h.id, "cmkotoba"), at = absWeek(world) + k + Number(race.id.replace(/\D/g, ""));
  const pick = list.map(([t, w]) => ({ t, p: w * (.55 + .9 * rnd()) })).filter(x => !used.has(x.t)).sort((a, b) => b.p - a.p)[0]?.t ?? "ippan";
  used.add(pick);
  const all = shuffle([...TANE[pick]], seeded(world.seed, pick, "cmkotoba"));
  return all[at % all.length]!.map(x => x.replace(/\{(\w)\}/g, (_, q: string) => (word as Record<string, string>)[q] ?? ""));
}
