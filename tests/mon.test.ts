// 出走馬のしるし：札と異名は、画面に見える成績だけで決まり、先のことを見せない
import { expect, test } from "vitest";
import { playWeek, start } from "../tools/player";
import { apply } from "../src/game/game";
import { MEIBA, toHorse } from "../src/game/data";
import { giOf, inaOf } from "../src/game/mon";
import { shutsuba } from "../src/game/shutsuba";
import { weekView } from "../src/game/view";
import { nushiTachi } from "../src/ui/Mon";
import type { RunRecord } from "../src/core/types";

const win = (grade: string) => ({ year: 1976, week: 1, name: "x", grade, place: 1 }) as RunRecord;

test("史実馬の札はGⅠを勝ってから「名馬」。二つ名も同じ", () => {
  const h = toHorse(MEIBA.find(m => m.name === "トウショウボーイ")!);
  expect([giOf(h), inaOf(h)]).toEqual(["史実", undefined]);
  h.records = [win("G2")]; expect([giOf(h), inaOf(h)]).toEqual(["史実", undefined]);
  h.records = [win("G1")]; expect([giOf(h), inaOf(h)]).toEqual(["名馬", ["天馬", 4]]);
  expect(giOf({ ...h, kind: "fictional" })).toBeUndefined();
  const g0 = MEIBA.find(m => m.futatsuna && !m.g1eq); // GⅠを勝たずに終わる馬は、重賞を勝ってから
  if (g0) { const x = toHorse(g0); expect(inaOf(x)).toBeUndefined(); x.records = [win("G3")]; expect(inaOf(x)?.[1]).toBe(4); }
});

test("「ふつう」の異名は愛馬だけに出す", () => {
  const h = toHorse(MEIBA.find(m => !m.futatsuna)!), t = "千八の仕事人";
  expect(inaOf({ ...h, kind: "fictional", title: t })).toBeUndefined();
  expect(inaOf({ ...h, kind: "player", title: t })).toEqual([t, 0]);
  expect(inaOf({ ...h, kind: "fictional", title: "春の電撃王" })).toEqual(["春の電撃王", 1]);
});

test("そのレースで手に入れた異名は、走る前の異名（mae）に出さない", async () => {
  let world = start(3), seen = 0;
  for (let n = 0; n < 30; n++) {
    const before = Object.fromEntries(Object.values(world.horses).map(h => [h.id, h.title]));
    let w = apply(apply(world, { type: "close" }), { type: "run" });
    w.races.forEach((r, i) => weekView(w)[i]!.entries.forEach((e, k) => {
      const moto = before[e.horse.id]; if (e.mae) expect(e.mae[0]).toBe(moto); if (r.maeIna?.[k] !== undefined) { seen++; expect(r.maeIna[k]).toBe(moto ?? ""); }
    }));
    world = playWeek(world, "何もしない");
  }
  expect(seen).toBeGreaterThan(10);
  const w = world.races[0]; if (w) for (const x of shutsuba(world, w.race.id, 0, 0).rows) expect(!!x.gi).toBe(x.kind === "meiba");
}, 120_000);

test("馬主のマークは1人1つ、自分が先", () => {
  const e = (no: number | undefined, mine = false) => ({ horse: { mine, ...(no !== undefined && { nushi: { no, name: `${no}` } }) } });
  expect(nushiTachi([e(3), e(undefined), e(1), e(3), e(2, true)]).map(x => x.horse.nushi!.no)).toEqual([2, 1, 3]);
});
