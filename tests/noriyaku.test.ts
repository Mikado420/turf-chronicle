// 架空馬の名前と騎手：名前が似すぎない、実在の馬と重ならない。騎手は1レース1頭、同じ週に別の競馬場では乗らない
import { expect, it } from "vitest";
import ketto from "../src/data/ketto.json";
import { changeJockey, jockeyName, playerRiders } from "../src/game/hito";
import { planWeek } from "../src/game/entries";
import { renameAll } from "../src/game/namae";
import { makeRivals, makeWorld } from "../src/game/rivals";
import type { World } from "../src/game/types";

it("600頭の名前が多様で、前の3文字が同じ馬は少ない。実在の馬と重ならない", () => {
  for (const seed of [1, 2]) {
    const names = makeRivals(seed, 1990).filter(h => h.kind === "fictional").map(h => h.name), head = new Map<string, number>(), real = new Set([...Object.keys(ketto), ...Object.values(ketto as unknown as Record<string, string[]>).flat()]);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter(n => !/^[ァ-ヴー]{2,9}$/.test(n) || real.has(n))).toEqual([]);
    for (const n of names) head.set(n.slice(0, 3), (head.get(n.slice(0, 3)) ?? 0) + 1);
    expect(Math.max(...head.values())).toBeLessThan(16); // 前は40通りの頭だけで、1つにつき約15頭
    expect(head.size).toBeGreaterThan(260);
  }
});
it("前の名前だけを、ニュースや戦績ごと付け替える。人が付けた名前は残す", () => {
  const w = makeWorld(5) as World, [a, b, c] = Object.values(w.horses).filter(h => h.kind === "fictional") as [World["horses"][string], World["horses"][string], World["horses"][string]];
  delete w.namae; a.name = "アオバキング"; b.name = "ヨゾラワルツ"; c.kind = "player"; c.name = "ツキノロード";
  w.notices = [{ kind: "retire", text: "アオバキングが引退。ツキノロードは次走へ" }];
  renameAll(w);
  expect(a.name).not.toBe("アオバキング"); expect(b.name).not.toBe("ヨゾラワルツ"); expect(c.name).toBe("ツキノロード");
  expect(w.notices[0]!.text).toBe(`${a.name}が引退。ツキノロードは次走へ`);
  const was = a.name; renameAll(w); expect(a.name).toBe(was);
});
it("どの年のどの週も、全馬に騎手がいて、辻褄が合う", () => {
  let rides = 0, kept = 0;
  for (const year of [1976, 1984, 1999, 2012, 2025]) {
    const world = makeWorld(year, year), last = new Map<string, string>();
    for (; world.week <= 52; world.week++) {
      planWeek(world);
      const at = new Map<string, Set<string>>(), old = new Set<string>(); // old=史実の騎手が、元から2つの場にいる分
      for (const w of world.races) for (const e of w.entries) if (world.horses[e.horseId]!.kind === "legend" && e.jockey) at.set(e.jockey, (at.get(e.jockey) ?? new Set()).add(w.race.course));
      for (const [id, c] of at) if (c.size > 1) old.add(id);
      for (const w of world.races) {
        const ids = w.entries.map(e => e.jockey);
        expect(ids.filter((id, i) => !id && world.horses[w.entries[i]!.horseId]!.kind === "fictional")).toEqual([]);
        expect(new Set(ids.filter(Boolean)).size).toBe(ids.filter(Boolean).length);
        for (const e of w.entries) if (world.horses[e.horseId]!.kind === "fictional") {
          expect(old.has(e.jockey!)).toBe(false);
          at.set(e.jockey!, (at.get(e.jockey!) ?? new Set()).add(w.race.course));
          if (last.has(e.horseId)) { rides++; kept += +(last.get(e.horseId) === e.jockey); }
          last.set(e.horseId, e.jockey!);
        }
      }
      expect([...at].filter(([id, c]) => c.size > 1 && !old.has(id)).map(([id, c]) => `${year}-${world.week} ${jockeyName(id)} ${[...c]}`)).toEqual([]);
    }
  }
  expect(kept / rides).toBeGreaterThan(0.4); // 前と同じ人が続けて乗ることも多い
}, 240000);
it("愛馬は、架空馬に乗る騎手にも頼める。架空馬のほうが替わる", () => {
  const world = makeWorld(3, 1999); world.week = 20; planWeek(world);
  const w = world.races.at(-1)!, i = w.entries.findIndex(e => world.horses[e.horseId]!.kind === "fictional"), h = world.horses[w.entries[i]!.horseId]!;
  h.kind = "player"; h.ownerId = "x"; delete w.entries[i]!.jockey; playerRiders(world, w, [h.id]);
  const other = w.entries.find((e, k) => k !== i && world.horses[e.horseId]!.kind === "fictional" && /^k/.test(e.jockey ?? ""))!, want = other.jockey!;
  changeJockey(world, h, want);
  expect(w.entries[i]!.jockey).toBe(want); expect(other.jockey).toBeTruthy(); expect(other.jockey).not.toBe(want);
  expect(world.races.flatMap(x => x.entries).filter(e => e.jockey === want && e !== w.entries[i]).every(e => world.races.find(x => x.entries.includes(e))!.race.course === w.race.course && !w.entries.includes(e))).toBe(true);
});
