// 「上手」と「毎回出す」で10年進め、愛馬の異名の数の分布と、だれも獲得しない異名を出す
// 使い方：npx vite-node tools/imyo.ts [年数] [種の数]
import "./files";
import { IMYO } from "../src/game/data";
import { afterTitles, nameFor } from "../src/game/imyo";
import { playWeek, start } from "./player";

declare const process: { argv: string[] };
const [years = 10, seeds = 2] = process.argv.slice(2).map(Number).filter(n => n > 0);
const mine = new Map<string, number>(), anyone = new Set<string>();

for (let seed = 1; seed <= seeds; seed++) for (const play of ["上手", "毎回出す"] as const) {
  let world = start(seed);
  for (let i = 0; i < years * 48; i++) {
    world = playWeek(world, play);
    for (const h of Object.values(world.horses)) {
      for (const t of h.titles) anyone.add(t);
      if (h.kind === "player" && h.records.length) mine.set(`${seed}|${play}|${h.id}`, h.titles.length);
    }
  }
  for (const h of Object.values(world.horses)) for (const t of afterTitles(world, h)) anyone.add(t);
  console.log(`種${seed} ${play} おわり`);
}

const counts = [...mine.values()].sort((a, b) => a - b), at = (q: number) => counts[Math.floor((counts.length - 1) * q)] ?? 0;
console.log(`愛馬 ${counts.length}頭。異名の数：中央 ${at(0.5)}、上位1割 ${at(0.9)}、最多 ${at(1)}`);
for (const [lo, hi] of [[0, 0], [1, 2], [3, 5], [6, 10], [11, 20], [21, 999]] as const) console.log(`  ${lo}〜${hi === 999 ? "" : hi}個: ${counts.filter(n => n >= lo && n <= hi).length}頭`);
const none = IMYO.filter(x => !anyone.has(x.name) && !anyone.has(nameFor(x, "female") ?? x.name));
console.log(`だれも獲得しない異名 ${none.length}/${IMYO.length}: ${none.map(x => x.name).join("、")}`);
