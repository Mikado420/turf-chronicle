// みんなで遊ぶ。友達、一言、セリの競り合い、おおぜいでの1週
import { expect, test } from "vitest";
import "../tools/files";
import { all, buy, cheap, Heya, reach, savedOf, silk, type Tel } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import type { World } from "../src/game/types";

const S = CONFIG.server, NAMES = ["アリス", "ボブ", "キャロル"];

/** 3人が前からいる部屋 */
async function three(world: World): Promise<{ heya: Heya; tels: Tel[] }> {
  let w = apply(world, { type: "newGame", name: NAMES[1]!, silk: silk(1), owner: 1 });
  w = apply(w, { type: "newGame", name: NAMES[2]!, silk: silk(2), owner: 2 });
  for (const o of w.owners) o.medals = 1_000_000; // セリで手持ちに困らないように
  const heya = new Heya({}, await savedOf(w, NAMES,Date.UTC(2026, 11, 1))), tels: Tel[] = [];
  for (const n of NAMES) tels.push(await heya.enter(n));
  return { heya, tels };
}

test("3人でセリをして、1頭が1人だけに売れる", async () => {
  let world = start(5);
  while (!world.seri) world = playWeek(world, "何もしない");
  world.seri.lots[0]!.cpu = 0; // 友達どうしの競りを見る。コンピューターは降りている
  const { heya, tels } = await three(world);
  expect(tels.map(t => t.no)).toEqual([0, 1, 2]);
  const lot = () => heya.world.seri!.lots[0]!;
  for (const [i, t] of tels.entries()) expect(await t.act({ type: "bid", up: i ? 1000 : 500 })).toBe("");
  for (let i = 0; i < 100 && lot().sold === undefined; i++) {
    await heya.rest(CONFIG.bokujo.seri.stepSec);
    expect(await tels[0]!.act({ type: "bid" })).toBe("");
  }
  const humans = heya.world.owners.slice(0, 3).map(o => o.id);
  expect(humans).toContain(lot().sold);
  const horse = lot().horse.id;
  expect(heya.world.owners.filter(o => o.colts?.some(c => c.horse.id === horse)).map(o => o.id)).toEqual([lot().sold]);
  expect(heya.errors).toEqual([]);
}, 120000);

test("一言は、友達どうし（両方が登録）にだけ届く", async () => {
  const { heya, tels: [a, b, c] } = await three(start(5)), text = "あしたは本命で勝負";
  await a!.send({ t: "tomo", op: "add", no: 1 });
  await a!.send({ t: "tomo", op: "add", no: 2 }); // キャロルは登録し返していない
  await b!.send({ t: "tomo", op: "add", no: 0 });
  await a!.send({ t: "tomo", op: "koto", k: "y:1976:x", text });
  await heya.rest(5);
  await b!.send({ t: "touch" });
  await c!.send({ t: "touch" });
  expect(JSON.stringify((b!.parts as { tomo?: unknown }).tomo)).toContain(text);
  expect(c!.got.join("")).not.toContain(text);
  expect(heya.errors).toEqual([]);
}, 120000);

test("自動の50人をつないで、1週を最後まで進められる", async () => {
  // 途中で登録した人は次の週まで観戦なので、前からいる形にする。勝負服は一人ずつ違う
  let world = start(5);
  for (let i = 1; i < S.people; i++) world = apply(world, { type: "newGame", name: `人${i}`, silk: { pattern: i % 6, base: i % 8, accent: (i + 1 + Math.floor(i / 24)) % 8 }, owner: i });
  const names = Array.from({ length: S.people }, (_, i) => `人${i}`), heya = new Heya({}, await savedOf(world, names, Date.UTC(2026, 11, 1))), tels: Tel[] = [];
  for (const n of names) tels.push(await heya.enter(n));
  expect(tels.filter(t => t.no! >= 0).length).toBe(S.people);
  // 準備を終えるには、まず全員が最初の1頭を買う
  for (const [i, t] of tels.entries()) expect(await t.act(buy(cheap(t), `テストア${"アイウエオカキクケコ"[i % 10]}${"アイウエオ"[Math.floor(i / 10)]}`))).toBe("");
  await all(heya, ...tels);
  await reach(heya, "race");
  await all(heya, ...tels);
  await reach(heya, "result");
  await all(heya, ...tels);
  await reach(heya, "prep");
  expect([heya.world.year, heya.world.week]).toEqual([1976, 2]);
  expect(heya.errors).toEqual([]);
}, 500000);
