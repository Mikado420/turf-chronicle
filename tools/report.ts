// npm run sim -- 5 player：4つの方針で遊んだまとめ
import { CONFIG } from "../src/config";
import { raceById, rank } from "../src/core/calendar";
import { ownerAt } from "../src/game/owner";
import { POLICIES, playWeek, start } from "./player";

export function playerReport(years: number): void {
  console.log("| 方針 | 年 | 手持ち | 賞金（手取り） | 重賞の勝ち | GⅠの勝ち | ケガ | 最低保証の週 |");
  console.log("|" + "---|".repeat(8));
  const base = start(1);
  for (const play of POLICIES) {
    let world = base;
    for (let y = 1; y <= years; y++) {
      let prize = 0, graded = 0, g1 = 0, hurt = 0, floor = 0;
      for (let k = 0; k < 52; k++) {
        if (ownerAt(world).ledger!.topUp > 0) floor++;
        hurt += world.notices!.filter(n => n.kind === "injury").length;
        const year = world.year, week = world.week;
        world = playWeek(world, play);
        // その週の賞金と勝ちは、次の週に残る記録から数える
        for (const h of Object.values(world.horses)) if (h.ownerId) for (const r of h.records) if (r.year === year && r.week === week && r.place) {
          const gross = Math.round(raceById(r.raceId)!.prize1 * (CONFIG.prizeShare[r.place - 1] ?? 0));
          prize += gross - Math.round(gross * CONFIG.medal.cut);
          if (r.place === 1 && !["maiden", "c1", "c2", "c3"].includes(r.grade)) { graded++; if (rank(r.grade) === 1) g1++; }
        }
      }
      console.log(`| ${play} | ${y} | ${ownerAt(world).medals} | ${prize} | ${graded} | ${g1} | ${hurt} | ${Math.round((floor / 52) * 100)}% |`);
    }
  }
}
