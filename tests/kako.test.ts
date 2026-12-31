import { describe, expect, it } from "vitest";
import "../tools/files";
import { playWeek, start } from "../tools/player";
import { fillPast } from "../src/game/kako";
import { makeWorld } from "../src/game/rivals";
import { absWeek } from "../src/game/seed";
import { statsNow, total } from "../src/core/horse";
import type { World } from "../src/game/types";

const fictional = (w: World) => w.races.flatMap(r => r.entries.map(e => w.horses[e.horseId]!)).filter(h => h.kind === "fictional");

describe("架空馬の過去の戦績", () => {
  it("重賞に出る架空馬は、みな戦績を持つ。日付は順番どおりで、今週より前。強い馬ほど着順が良い", () => {
    let w = start(5); const rows: [number, number][] = [];
    for (let i = 0; i < 40; i++) {
      for (const h of fictional(w)) {
        const at = h.records.map(absWeek), past = h.records.filter(r => !r.raceId);
        expect(h.records.length, h.name).toBeGreaterThan(0);
        expect(at.every((x, k) => x < absWeek(w) && (!k || x > at[k - 1]!)), h.name).toBe(true);
        expect(h.lastRun, h.name).toBe(h.records.filter(r => r.status !== "scratch" && r.status !== "exclude").map(absWeek).at(-1)); // 取消の週は、走ったことにならない
        if (h.records.at(-1)!.status === "ok") expect(absWeek(w) - at.at(-1)!, h.name).toBeGreaterThanOrEqual(3);
        expect(past.every(r => w.year - h.birthYear >= 2 && r.year - h.birthYear >= 2 && r.place! >= 1 && r.place! <= r.field! && (r.place === 1) === (r.margin === 0)), h.name).toBe(true);
        expect(past.every(r => !/^(G|Jpn)/.test(r.grade) || r.year < 1976), h.name).toBe(true); // 始まったあとの重賞は、作らない
        const five = h.records.slice(-5).filter(r => r.place);
        if (five.length >= 3) rows.push([total(statsNow(h, w.year, w.week)), five.reduce((a, r) => a + r.place! / r.field!, 0) / five.length]);
      }
      w = playWeek(w, "何もしない");
    }
    const sorted = rows.sort((a, b) => a[0] - b[0]), third = Math.floor(rows.length / 3), mean = (x: typeof rows) => x.reduce((a, b) => a + b[1], 0) / x.length;
    expect(mean(sorted.slice(-third))).toBeLessThan(mean(sorted.slice(0, third)) - 0.15);
    const graded = Object.values(w.horses).flatMap(h => h.records.filter(r => !r.raceId && h.kind === "fictional" && /^(G|Jpn)/.test(r.grade)).map(r => `${r.year}|${r.week}|${r.name}|${r.place}`)).filter(k => !k.endsWith("|17"));
    expect(graded.length - new Set(graded).size).toBeLessThan(3); // 同じレースの同じ着順は、ほぼ1頭だけ
  });
  it("元の記録にデビューのころが無い名馬にも、最初の記録より前の走りを足す。ある記録は変えない", () => {
    const w = makeWorld(5, 1980), h = Object.values(w.horses).find(x => x.name === "スイートネイティブ")!; // 元の記録は、4番人気だった秋華賞から
    w.week = 42; fillPast(w, [h]);
    const at = h.records.map(absWeek), won = h.records.filter(r => r.place === 1).length;
    expect(at.length).toBe(5); expect(at.every((x, k) => x < absWeek(w) && (!k || x > at[k - 1]!))).toBe(true); expect(won).toBeGreaterThanOrEqual(2); expect(won).toBeLessThanOrEqual(3);
    const was = structuredClone(h.records); fillPast(w, [h]); expect(h.records).toEqual(was);
    const late = Object.values(w.horses).find(x => x.name === "ハギノトップレディ")!, had = structuredClone(late.records); fillPast(w, [late]); expect(late.records).toEqual(had); // デビューからある馬はそのまま
  });
  it("同じ種なら、同じ戦績になる", () => {
    const f = () => JSON.stringify(fictional(start(9)).map(h => h.records));
    expect(f()).toBe(f());
  });
});
