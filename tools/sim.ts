declare const process: { argv: string[] };
import "./files";
import { rank } from "../src/core/calendar";
import { statsNow, total } from "../src/core/horse";
import { computeOdds, planWeek } from "../src/game/entries";
import { planOf } from "../src/game/koyomi";
import { makeWorld } from "../src/game/rivals";
import { playerReport } from "./report";
import { autoWeek } from "../src/game/run";
const years = Number(process.argv.slice(2).find(a => /^\d+$/.test(a)) ?? 3), world = makeWorld(1), pct = (a: number, b: number) => b ? `${Math.round((a / b) * 100)}%` : "-";
if (process.argv.includes("player")) playerReport(years);
else rivalsReport();

function rivalsReport(): void {
  let oddsLeft = 100;
  console.log("| 年 | 頭数 最小〜最大 | 8頭未満 | 名馬率 GⅠ/GⅡ/GⅢ | GⅠ勝ち馬の名馬率 | 年間出走 架空/名馬 | 史実どおりに出走した名馬 | 中止 | 取消・除外 | 補充 | 平均総合力 GⅠ/GⅡ/GⅢ | 1番人気の勝率 | 秒 |");
  console.log("|" + "---|".repeat(13));
  for (let y = world.year, end = y + years; y < end; y++) {
    const sizes: number[] = [], leg = [0, 0, 0, 0], all = [0, 0, 0, 0], lv = [0, 0, 0, 0], runs = { legend: 0, fictional: 0, player: 0 };
    let g1 = 0, g1Legend = 0, stop = 0, out = 0, fav = 0, favN = 0, sec = 0, fill = 0, kept = 0;
    const planned = [...planOf(world.year).races.values()].reduce((n, r) => n + r.ids.length, 0), plan = planOf(world.year), legends = Object.values(world.horses).filter(h => h.kind === "legend").length;
    const heads = Object.values(world.horses).filter(h => h.kind === "fictional").length;
    for (let k = 0; k < 52; k++) {
      const { year, week } = world, favs = new Map<string, number>();
      if (oddsLeft > 0) for (const w of planWeek(structuredClone(world))) if (oddsLeft-- > 0) {
        const t = structuredClone(world); planWeek(t); const o = computeOdds(w, t); favs.set(w.race.id, (o.oddsAfterScratch ?? o.odds).pop.indexOf(1));
      }
      const at = performance.now(), before = new Map(Object.values(world.horses).map(h => [h.id, h])), done = autoWeek(world);
      sec += (performance.now() - at) / 1000;
      for (const w of done) {
        const g = rank(w.race.grade), res = w.result!, win = w.entries[res.order[0]!]!.horseId;
        sizes.push(w.entries.length); stop += res.status.filter(s => s !== "ok").length; out += w.scratched.length + w.excluded.length;
        w.entries.forEach((e, i) => {
          const h = before.get(e.horseId) ?? world.horses[e.horseId]!; if (!before.has(e.horseId)) fill++;
          all[g]!++; lv[g]! += total(statsNow(h, year, week)); if (h.kind === "legend") { leg[g]!++; if (plan.races.get(w.race.id)?.ids.includes(h.id)) kept++; }
          if (!w.scratched.includes(i) && !w.excluded.includes(i)) runs[h.kind]++;
        });
        if (g === 1) { g1++; if (before.get(win)?.kind === "legend") g1Legend++; }
        const f = favs.get(w.race.id); if (f !== undefined) { favN++; if (res.place[f] === 1) fav++; }
      }
    }
    const t = (f: (g: number) => string | number) => [1, 2, 3].map(f).join("/");
    console.log(`| ${y} | ${Math.min(...sizes)}〜${Math.max(...sizes)} | ${sizes.filter(n => n < 8).length} | ${t(g => pct(leg[g]!, all[g]!))} | ${pct(g1Legend, g1)} | ${(runs.fictional / heads).toFixed(1)}/${(runs.legend / legends).toFixed(1)} | ${pct(kept, planned)}（${kept}/${planned}） | ${stop} | ${out} | ${fill} | ${t(g => (lv[g]! / all[g]!).toFixed(1))} | ${pct(fav, favN)}${favN ? `（${favN}）` : ""} | ${sec.toFixed(1)} |`);
  }
}
