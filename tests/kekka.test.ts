// 終わったレースの結果：残した分は全馬そろい、戦績と食い違わない。残していない分は、残っている馬だけで組み立てる
import { expect, test } from "vitest";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import { frame } from "../src/core/calendar";
import { kekkaOf, saveKekka } from "../src/game/kekka";
import type { World } from "../src/game/types";
import { ask } from "../server/ask";

test("走ったレースの結果が、条件戦も含めて全馬そろい、成績表と同じになる", () => {
  let world = start(5);
  for (let i = 0; i < 30; i++) world = playWeek(world, "上手");
  let n = 0, jouken = 0, pays = 0;
  for (const h of Object.values(world.horses)) for (const r of h.records) {
    if (!r.raceId || r.year !== 1976 || !world.kekka![`${r.year}-${r.week}`]) continue;
    const k = kekkaOf(world, h.id, r)!, me = k.rows.find(x => x.name === h.name)!;
    if (!k.all) continue; // 史実だけの行（ここでは走らせていないレース）
    n++; if (h.kind === "player" && !/^(G|Jpn)/.test(r.grade)) jouken++; pays += +(k.pay.length > 5);
    expect([me.place, me.status, me.corners]).toEqual([r.place, r.status, r.corners.slice(-4)]);
    if (r.place) expect(me.margin).toBeCloseTo(r.margin, 0);
    if (r.field) expect(k.size).toBe(r.field);
    for (const x of k.rows) { expect(x.waku).toBe(frame(x.n!, k.rows.length)); expect(x.waku).toBeGreaterThan(0); }
    expect(k.rows.filter(x => x.place === 1).length).toBeGreaterThan(0);
  }
  expect(n).toBeGreaterThan(500); expect(jouken).toBeGreaterThan(0); expect(pays).toBeGreaterThan(0);

  // 残していないレースは、戦績から集める。着順の重なりがなく、途中までなら all にしない
  const old: World = { ...world, kekka: undefined };
  const h = Object.values(world.horses).find(x => x.records.some(r => r.raceId && r.grade === "G1" && r.week < world.week))!, r = h.records.find(x => x.raceId && x.grade === "G1")!;
  const a = kekkaOf(old, h.id, r)!, b = kekkaOf(world, h.id, r)!;
  expect(a.rows.length).toBeGreaterThan(5); expect(a.rows.length).toBeLessThanOrEqual(b.rows.length);
  for (const x of a.rows) expect(b.rows.find(y => y.name === x.name)?.place).toBe(x.place);
  expect(kekkaOf(world, h.id, { ...r, name: "ないレース" })).toBeNull();

  // サーバーに聞いても同じ。知らない馬は断る
  const who = { world, no: 0, tapes: undefined as never };
  expect(ask(who, "kekka", [h.id, r.year, r.week, r.name])).toEqual(b);
  expect(() => ask(who, "kekka", ["ない馬", r.year, r.week, r.name])).toThrow();

  // 架空馬の条件戦は、相手を作ってそろえる。自分の分は成績表のまま、着順・人気・通過順・馬番に重なりがない
  let made = 0;
  for (const h of Object.values(world.horses)) for (const r of h.records) {
    if (h.kind !== "fictional" || r.raceId || /^(G|Jpn)/.test(r.grade) || !r.place || !r.field) continue;
    const k = kekkaOf(world, h.id, r)!, me = k.rows.find(x => x.name === h.name)!, seq = Array.from({ length: r.field }, (_, i) => i + 1), sorted = (f: (x: (typeof k.rows)[number]) => number) => k.rows.map(f).sort((a, b) => a - b);
    if (++made > 400) break;
    expect(k.rows.length).toBe(r.field); expect(new Set(k.rows.map(x => x.name)).size).toBe(r.field);
    expect([me.place, me.pop, me.last3f, me.corners]).toEqual([r.place, r.pop, r.last3f, r.corners.slice(-4)]); expect(me.margin).toBeCloseTo(r.margin, 5);
    expect(k.rows.map(x => x.place)).toEqual(seq); expect(sorted(x => x.n!)).toEqual(seq); expect(sorted(x => x.pop!)).toEqual(seq);
    for (let c = 0; c < r.corners.length; c++) expect(sorted(x => x.corners[c]!)).toEqual(seq);
    expect(k.rows.map(x => x.margin!)).toEqual(sorted(x => x.margin!));
    if (r.place === 1 && r.beat !== undefined) expect(k.rows[1]!.margin).toBeCloseTo(r.beat, 5);
    if (made < 20) expect(kekkaOf(world, h.id, r)).toEqual(k);
  }
  expect(made).toBeGreaterThan(400);

  // 古い年の分は消える
  const w = world.races[0]!, last = structuredClone(world); last.year += CONFIG.kekka.years + 1;
  if (w?.entries.length) { saveKekka(last, { ...w, scratched: [], excluded: [] }, { ...w.entries.reduce((o, _, i) => { o.order.push(i); o.place.push(i + 1); o.time.push(100 + i); o.margin.push(""); o.last3f.push(35); o.last3fRank.push(1); o.corners.push([1]); o.status.push("ok"); return o; }, { order: [], place: [], time: [], margin: [], last3f: [], last3fRank: [], corners: [], status: [], events: [], inquiry: null, ties: [] } as unknown as NonNullable<typeof w.result>) }); expect(Object.keys(last.kekka!)).toEqual([`${last.year}-${last.week}`]); }
}, 200000);
