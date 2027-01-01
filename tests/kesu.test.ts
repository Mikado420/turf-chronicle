// 馬主を1人、完全に消す（server/kesu.ts）
import { expect, test } from "vitest";
import "../tools/files";
import { Heya, savedOf, silk } from "../tools/heya";
import { start } from "../tools/player";
import { apply } from "../src/game/game";
import { mix } from "../src/game/seed";
import { KESU } from "../server/kesu";
import type { Saved } from "../server/store";

KESU.splice(0, KESU.length, { id: "test", name: mix(0, "ごばんめ"), owner: "o5" });
const NAMES = ["みかど", "sakachan", "米津検死", "レジあいす", "ごばんめ", "ろくばん"], T = Date.UTC(2026, 11, 1);
async function roku(): Promise<Saved> {
  let w = start(5); w.owners[0]!.name = NAMES[0]!;
  for (let i = 1; i < 6; i++) w = apply(w, { type: "newGame", name: NAMES[i]!, silk: silk(i + 2), owner: i });
  const s = await savedOf(w, NAMES, T), tomo = [[1, 3, 2, 4], [0, 2, 3], [0, 1, 3, 5], [0, 1, 2], [], [2, 0, 1, 3, 4]];
  s.meta.hosei = ["20261230-medal", "20261230-sakachan", "20261230-yonezu", "20261231-herasu"]; s.meta.members.forEach((m, i) => { m.tomo = tomo[i]!; });
  s.meta.tsuho = [{ from: 5, no: 3, at: 1, text: "" }, { from: 3, no: 5, at: 1, text: "" }, { from: 2, no: 4, at: 1, text: "" }];
  s.world.log = NAMES.map((_, i) => ({ owner: `o${i + 1}`, year: 1976, week: 1, sec: {}, bet: 0, points: 0, watch: {}, answered: true }));
  s.world.news = [{ year: 1976, week: 1, stars: [], articles: [{ cat: "馬主", title: "順位", body: "", rows: NAMES.map((n, i) => [String(i + 1), 0, 0, n, "", "", "", ""]) }] }];
  return s;
}
test("消した人は、保存のどこにも残らない。ほかの5人は、友達も番号もずれない", async () => {
  const s = await roku(), was = JSON.parse(JSON.stringify(s)) as Saved, heya = new Heya({}, s), last = await heya.enter("ろくばん"), first = await heya.enter("みかど");
  const all = [...heya.rows.values()].join("");
  expect(all).not.toContain("ごばんめ"); expect(all).not.toContain('"o5"');
  const { world, meta } = heya.room.peek();
  expect(world.owners.map(o => o.name)).toEqual(NAMES.filter(n => n !== "ごばんめ")); expect(meta.members).toHaveLength(5);
  world.owners.forEach(o => { const b = was.world.owners.find(x => x.id === o.id)!; expect([o.medals, o.silk, o.market.length]).toEqual([b.medals, b.silk, b.market.length]); });
  expect(meta.members.map(m => m.tomo)).toEqual([[1, 3, 2], [0, 2, 3], [0, 1, 3, 4], [0, 1, 2], [2, 0, 1, 3]]);
  expect(meta.tsuho!.map(t => [t.from, t.no])).toEqual([[4, 3], [3, 4]]);
  expect([last.no, first.no]).toEqual([4, 0]); expect(heya.errors).toEqual([]);
  const neu = await heya.enter("しんじん", 9); expect(neu.no).toBe(5); // 新しい人が入っても、番号が重ならない
  expect(new Set(world.owners.map(o => o.id)).size).toBe(world.owners.length); expect(heya.world.owners[5]!.id).toBe("o7");
});
test("つないだまま消えたときは、後ろの人だけ切って、つなぎ直すと自分の席に戻る", async () => {
  const s = await roku(); s.world.phase = "vote"; const heya = new Heya({}, s), last = await heya.enter("ろくばん"), first = await heya.enter("みかど");
  expect(heya.world.owners).toHaveLength(6); // 準備の間でなければ、まだ消さない
  heya.world.phase = "prep"; await heya.room.tick(heya.now += 100);
  expect(heya.world.owners).toHaveLength(5); expect([last.closed, first.closed]).toEqual([4010, undefined]);
  expect((await heya.enter("ろくばん")).no).toBe(4); expect(heya.errors).toEqual([]);
});
test("馬を持った人は、名前が合っていても消さない", async () => {
  const s = await roku(); s.world.owners[4]!.earned = 100; const heya = new Heya({}, s); await heya.enter("みかど");
  expect(heya.world.owners).toHaveLength(6);
});
