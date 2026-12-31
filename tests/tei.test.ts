// 蹄鉄・素質の見立てと、買った史実馬のいる競馬界が何年も進むこと
import { expect, test } from "vitest";
import { RACES } from "../src/core/calendar";
import type { RunRecord } from "../src/core/types";
import { award } from "../src/game/kiroku";
import { morau, shoOf, shoTei } from "../src/game/teitetsu";
import { apply } from "../src/game/game";
import { shijitsuView } from "../src/game/bokujo-gamen";
import { chusen } from "../src/game/shijitsu";
import { soshitsuJi } from "../src/game/soshitsu";
import { horseView, stableView } from "../src/game/view";
import type { World } from "../src/game/types";
import { playWeek, start } from "../tools/player";

test("史実の幼駒を買った世界を3年進めても止まらない。重賞を勝った分だけ蹄鉄をもらう。買った馬は自分の馬として走る", () => {
  let w: World = start(5), won = [0, 0];
  for (const o of w.owners) { o.medals = 200000; o.tei = [0, 9, 9, 9]; }
  const x = shijitsuView(w)[0]!;
  w = apply(w, { type: "moshi", id: x.id }); chusen(w);
  const id = w.owners[0]!.colts!.find(c => c.horse.name === x.name)!.horse.id;
  for (let i = 0; i < 156; i++) {
    const before = [...(w.owners[0]!.tei ?? [0, 0, 0, 0])];
    w = playWeek(w, "何もしない");
    const got = w.owners[0]!.tei!;
    won = [won[0]! + got[0]! - before[0]!, won[1]! + got[1]! - before[1]!];
  }
  const h = w.horses[id]!, wins = h.records.filter(r => r.place === 1);
  expect(h).toMatchObject({ name: x.name, kind: "player", ownerId: w.owners[0]!.id });
  expect(h.records.length).toBeGreaterThan(5);
  expect(Object.values(w.horses).filter(y => y.name === x.name)).toHaveLength(1); // 同じ名馬がライバルにもいる、とならない
  const mine = Object.values(w.horses).filter(y => y.ownerId === w.owners[0]!.id).flatMap(y => y.records.filter(r => r.place === 1));
  // 偉業と表彰でもらう分があるので、勝った数より少なくはならない
  expect(won[0]).toBe(mine.filter(r => /^(G|Jpn)[23]$/.test(r.grade)).length);
  expect(won[1]).toBeGreaterThanOrEqual(mine.filter(r => /^(G|Jpn)1$/.test(r.grade)).length);
  expect(wins.length).toBeGreaterThan(0);
}, 400000);

test("素質は自分の馬だけに出て、6走からは本当の段になる。走る前もほとんど1段までしかずれない", () => {
  const w = start(5), all = Object.values(w.horses).slice(0, 400), dan = "FEDCBAS";
  expect(all.every(h => !horseView(w, h).soshitsu)).toBe(true);
  expect(stableView(w).every(h => h.soshitsu)).toBe(true);
  const off = all.map(h => Math.abs(dan.indexOf(soshitsuJi(w, h, 0)) - dan.indexOf(soshitsuJi(w, h, 6))));
  expect(off.filter(x => !x).length / off.length).toBeGreaterThan(0.6);
  expect(off.filter(x => x > 1).length / off.length).toBeLessThan(0.02);
});

/** 1頭に、今週のGⅠまでの勝ちを持たせて、払い戻しのときの蹄鉄を見る */
function katsu(names: string[], mae: [string, number][] = [], lose = false) {
  const w = start(5), o = w.owners[0]!, h = Object.values(w.horses).find(x => x.kind === "fictional" && x.sex === "male")!, last = RACES.find(r => r.name === names.at(-1))!;
  const rec = (name: string, year: number, place = 1) => { const r = RACES.find(x => x.name === name)!; return { raceId: r.id, name, grade: r.grade, year, week: r.week, surface: r.surface, distance: r.distance, place, status: "ok", margin: 0, corners: [], last3f: 34, last3fRank: 1 } as RunRecord; };
  o.tei = [0, 0, 0, 0]; w.week = last.week; h.ownerId = o.id; h.kind = "player"; h.birthYear = w.year - 3;
  h.records = [...mae.map(([n, y]) => rec(n, w.year - y)), ...(lose ? [rec("弥生賞", w.year, 2)] : []), ...names.map(n => rec(n, w.year))];
  w.races = [{ race: last, entries: [{ horseId: h.id, weight: 57 }], scratched: [], excluded: [], result: { place: [1], status: ["ok"], order: [0] } }] as never;
  morau(w);
  return { w, o, h, tei: o.tei, iru: (o.ledger!.tei ?? []).filter(x => x.iru).map(x => x.race) };
}
test("偉業の蹄鉄：三冠、無敗、連覇、グランプリ、1年3勝、通算10勝、全制覇", () => {
  const san = ["皐月賞", "日本ダービー", "菊花賞"];
  expect(katsu(["皐月賞"])).toMatchObject({ tei: [0, 1, 0, 0], iru: [] });
  expect(katsu(san).tei).toEqual([0, 6, 5, 1]); // GⅠ1＋1年3勝5、三冠5、無敗1
  expect(katsu(san, [], true).tei).toEqual([0, 6, 5, 0]);
  expect(katsu(["天皇賞（春）"], [["天皇賞（春）", 1]]).tei).toEqual([0, 6, 0, 0]);
  expect(katsu(["天皇賞（春）"], [["天皇賞（春）", 2]]).tei).toEqual([0, 1, 0, 0]);
  expect(katsu(["宝塚記念", "有馬記念"]).tei).toEqual([0, 6, 0, 0]);
  expect(katsu(["有馬記念"], Array.from({ length: 9 }, (_, i) => ["皐月賞", 3 + i * 2])).tei).toEqual([0, 1, 1, 0]);
  expect(katsu(["有馬記念"], RACES.filter(r => r.grade.endsWith("1") && r.name !== "有馬記念").map((r, i) => [r.name, 40 + i])).tei[3]).toBe(1);
});
test("年の終わりの表彰：部門ごとに1頭。友達の馬なら蹄鉄をもらい、生産馬は上乗せ。重賞を勝った馬がいない部門は該当なし", () => {
  const { w, o, h } = katsu(["日本ダービー"]);
  for (const x of Object.values(w.horses)) if (x !== h) x.records = [];
  o.tei = [0, 0, 0, 0];
  const a = award(w), uketa = a.bumon!.filter(b => "id" in b).map(b => b.sho);
  expect(a.bumon).toHaveLength(9);
  expect(uketa).toEqual(["3歳牡馬"]);
  shoTei(w, a);
  expect(o.tei).toEqual([0, 3, 1, 0]);
  a.seisan = true; (a.bumon!.find(b => "id" in b) as { seisan?: true }).seisan = true;
  expect(shoOf(a, 0).map(x => x[2])).toEqual([[2, 2], [1, 5]]);
  expect(shoOf(a, 1)).toEqual([]);
});
