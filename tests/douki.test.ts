// 観戦をそろえる計算と、ほかの人が先に進んでも打ち切られないこと
import { expect, test } from "vitest";
import "../tools/files";
import { Heya, reach } from "../tools/heya";
import type { World } from "../src/game/types";
import { iti, keika, michi, saisho, sakiHe, tsugi, type Mite } from "../src/ui/douki";

const w = (phase: string, week = 5) => ({ year: 1980, week, phase }) as unknown as World;

test("流した秒と場面が、行って戻っても同じ。ダイジェストの飛ぶ所も数える", () => {
  const road = michi(-126, [[0, 4], [60, 65], [100, 150]], 160);
  expect(road).toEqual([[-126, 4], [60, 65], [100, 160]]);
  expect([iti(road, 0), iti(road, 130), iti(road, 132), iti(road, 136), iti(road, 999)]).toEqual([-126, 4, 62, 101, 160]);
  for (const t of [-126, -5.2, 3, 61, 120]) expect(iti(road, keika(road, t))).toBeCloseTo(t);
});

test("少し遅れて開いた人は、みんなの所から。大きく遅れた人と1人目は、初めから", () => {
  const road = michi(-126, [[0, 150]], 160), at = 1_000_000;
  expect(saisho(road, undefined, at, -5.2)).toBe(0);
  expect(saisho(road, { n: 1, on: 0, at }, at + 6000, -5.2)).toBe(6);
  expect(saisho(road, { n: 1, on: 0, at }, at + 60_000, -5.2)).toBe(0);
  expect(iti(road, saisho(road, { n: 2, on: 2, at, tobi: at + 5000 }, at + 8000, -5.2))).toBeCloseTo(-2.2); // みんなが飛ばしたあと
});

test("見ている間に、結果や次の週へ進んでも、最後まで見て、結果も見られる", () => {
  let m: Mite | null = tsugi(null, w("race"), false);
  const race = m!.race;
  m = tsugi(m, w("result"), false);
  expect([m!.race === race, m!.end, sakiHe(m!, w("result"))]).toEqual([true, false, true]);
  m = tsugi(m, w("prep", 6), false);
  expect(m!.race).toBe(race);
  m = tsugi({ ...m!, end: true }, w("prep", 6), false); // 見終わった
  expect(m!.kekka!.phase).toBe("result");
  expect(tsugi(null, w("prep", 6), false)).toBeNull(); // 結果を閉じたら、いまの段階
});

test("ふつうに見終わったら、届くのを待ってから今の段階へ移る", () => {
  const m = { ...tsugi(null, w("race"), false)!, end: true };
  expect(tsugi(m, w("race"), false)).toBe(m);
  expect(tsugi(m, w("race"), true)).toBeNull();
  expect(tsugi(m, w("result"), false)).toBeNull();
  expect(tsugi(null, w("race"), true)).toBeNull(); // 見終えた人を、もう一度初めへ戻さない
});

test("サーバーは、発走前の映像と読み込みの分も待つ。見始めた時刻と、全員が飛ばした時刻を配る", async () => {
  const heya = new Heya(), a = await heya.enter("アリス"), b = await heya.enter("ボブ"), all = async (m: () => object) => { for (const t of [a, b]) await t.send(m()); };
  for (let i = 0; i < 12; i++) { // 重賞のある週まで
    await all(() => ({ t: "ready", at: heya.at, on: true }));
    await heya.until(() => !heya.at.endsWith("prep") && !heya.at.endsWith("close"));
    if (heya.at.endsWith("vote")) {
      await all(() => ({ t: "vote", at: heya.at, votes: Object.fromEntries(heya.world.races.map(r => [r.race.id, "full"])) }));
      await all(() => ({ t: "done", at: heya.at }));
      await heya.until(() => /race|result/.test(heya.at));
    }
    if (heya.at.endsWith("race") && heya.world.races.some(r => /^(G|Jpn)1$/.test(r.race.grade))) break;
    if (heya.at.endsWith("race")) { await all(() => ({ t: "done", at: heya.at })); await reach(heya, "result"); }
    await all(() => ({ t: "done", at: heya.at }));
    await reach(heya, "prep");
  }
  const big = heya.world.races.find(r => /^(G|Jpn)1$/.test(r.race.grade));
  if (!heya.at.endsWith("race") || !big) return expect.fail("GⅠの週が来ない");
  const real = heya.world.races.reduce((s, r) => s + r.race.distance / 15.5 + 20 + (r === big ? 126 : 0), 0);
  expect((heya.room.peek().meta.stage.until! - heya.now) / 1000).toBeGreaterThan(real + 20);
  const k = big.race.id, t0 = heya.now;
  await a.send({ t: "tomo", op: "mae", k, on: false }); await b.send({ t: "tomo", op: "mae", k, on: false });
  await a.send({ t: "tomo", op: "mae", k, on: true });
  expect(b.parts.state!.mae![k]).toMatchObject({ n: 2, on: 1 });
  expect(b.parts.state!.mae![k]!.at! - t0).toBeLessThan(1000);
  expect(b.parts.state!.mae![k]!.tobi).toBeUndefined();
  await b.send({ t: "tomo", op: "mae", k, on: true });
  expect(a.parts.state!.mae![k]!.tobi).toBeGreaterThan(t0);
}, 60000);
