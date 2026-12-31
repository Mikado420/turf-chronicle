// 再現の回を走らせ、名馬全頭が史実どおりに終わる割合を数える。使い方: npx vite-node tools/saigen.ts 20 [ずらし]（20レースに1つ）
declare const process: { argv: string[] };
import { years } from "./files";
import { CONFIG } from "../src/config";
import { raceById } from "../src/core/calendar";
import { planWeek } from "../src/game/entries";
import { makeWorld } from "../src/game/rivals";
import { runRace } from "../src/game/run";
import { isRelive, matches } from "../src/game/saigen";

const [step = 20, from = 0] = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), K = CONFIG.koyomi;
let at = 0, races = 0, ok = 0, legends = 0, off = 0, fail = 0;
const bad: string[] = [], start = performance.now();
for (let y = K.first; y < K.first + K.lap; y++) {
  const mine = (await years.saigen(y)).filter(() => at++ % step === from), world = mine.length ? makeWorld(1, y) : null;
  for (const s of mine) {
    races++;
    try {
      world!.week = raceById(s.race)!.week;
      world!.seed = 1;
      const w = planWeek(world!).find(x => x.race.id === s.race)!;
      while (!isRelive(w, world!) && world!.seed < 200) world!.seed++; // 再現の回になる種にする
      if (!isRelive(w, world!)) throw new Error("再現の回にならない");
      w.result = runRace(w, world!);
      const got = (id?: string) => w.entries.findIndex(e => e.horseId === id), wrong = s.H.filter(h => h.id && h.o > 0 && w.result!.place[got(h.id)] !== h.o);
      legends += s.H.filter(h => h.id && h.o > 0).length; off += wrong.length;
      if (matches(w, y)) ok++; else bad.push(`${y}${s.name}(${wrong.map(h => `${h.o}着→${w.result!.place[got(h.id)] ?? w.result!.status[got(h.id)] ?? "いない"}`).join("・")}、${w.entries.length}頭立て、途中でやめた馬${w.result!.status.filter(x => x !== "ok").length})`);
    } catch (e) { fail++; bad.push(`${y}${s.name}!${String(e).slice(0, 80)}`); }
  }
}
console.log(`レース ${races} 名馬全頭が史実どおり ${ok}（${((ok / races) * 100).toFixed(1)}%） 名馬 ${legends} ずれ ${off} 失敗 ${fail} ${((performance.now() - start) / 1000).toFixed(0)}秒\n合わないレース ${bad.slice(0, 20).join(" ")}`);
