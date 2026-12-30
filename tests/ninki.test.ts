// 史実の人気とオッズ：名馬は、強さがどうであっても、実際のレースに近い人気と倍率になる
import { expect, it } from "vitest";
import { computeOdds, planWeek } from "../src/game/entries";
import { planOf } from "../src/game/koyomi";
import { ninkiOf, wariai } from "../src/game/ninki";
import { makeWorld } from "../src/game/rivals";
import { autoWeek } from "../src/game/run";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
it("分かっている倍率は動かさず、間は順位の順に埋める", () => {
  const v = wariai(16, [{ p: 1, od: 1.1 }, { p: 5, od: 30 }]);
  expect(sum(v)).toBeCloseTo(1, 4); expect(0.8 / v[0]!).toBeCloseTo(1.1, 1); expect(0.8 / v[4]!).toBeCloseTo(30, 0);
  for (let i = 1; i < 16; i++) expect(v[i]!).toBeLessThan(v[i - 1]!);
  expect(sum(wariai(3, [{ p: 1, od: 1.2 }, { p: 2, od: 1.5 }, { p: 3, od: 3 }]))).toBeCloseTo(1, 4); // 合計が多すぎる記録でも、こわれない
});
it("名馬の出るレースは、おおよそ史実に近い。弱くしても変わらず、強い愛馬は割り込める", () => {
  const world = makeWorld(3, 1999); let diff = 0, far = 0, n = 0, od = 0, tried = false;
  for (let k = 0; k < 6; k++) {
    const races = planWeek(world);
    for (const w of races) {
      const H = planOf(world.year).races.get(w.race.id)?.past?.H ?? [], o = computeOdds(w, world);
      w.entries.forEach((e, i) => { const h = H.find(x => x.id === e.horseId); if (!h?.p) return; n++; diff += Math.abs(h.p - o.odds.pop[i]!); if (h.od) { od++; far += +(Math.abs(Math.log(o.odds.win[i]! / h.od)) > Math.log(1.5)); } });
      expect(sum(o.odds.win.map(x => (x > 0 ? 1 / x : 0)))).toBeGreaterThan(1); // 払い戻し率は変わらない（倍率が高くなりすぎない）
      const at = w.entries.findIndex(e => world.horses[e.horseId]!.kind === "fictional");
      if (tried || at < 0 || !ninkiOf(w, world)) continue;
      tried = true;
      const horse = world.horses[w.entries[at]!.horseId]!, was = horse.kind, base = w.entries.map((_, i) => (i === at ? 0.6 : 0.4 / (w.entries.length - 1)));
      horse.kind = "player"; const v = ninkiOf(w, world)!(base); horse.kind = was;
      expect(v[at]).toBeCloseTo(0.6, 6); expect(sum(v)).toBeCloseTo(1, 6);
    }
    autoWeek(world, races);
  }
  expect(tried).toBe(true); expect(n).toBeGreaterThan(20); expect(diff / n).toBeLessThan(1.6); expect(far / od).toBeLessThan(0.45); // 直近5走を混ぜる分だけ、史実から離れる
}, 120000);
