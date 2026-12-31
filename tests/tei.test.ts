// 蹄鉄・素質の見立てと、買った史実馬のいる競馬界が何年も進むこと
import { expect, test } from "vitest";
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
  expect(won).toEqual([mine.filter(r => /^(G|Jpn)[23]$/.test(r.grade)).length, mine.filter(r => /^(G|Jpn)1$/.test(r.grade)).length]);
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
