// 共通の競馬界のサーバーの、保存・控え・やり直し・種・接続元（週の進行と通信は server.test.ts）
import { expect, test } from "vitest";
import "../tools/files";
import { all, buy, cheap, wakai, Heya, keyOf, reach, savedOf, silk } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import links from "../src/data/links.json";
import { relive } from "../src/game/bond";
import { apply, newWorld } from "../src/game/game";
import { mix } from "../src/game/seed";
import type { World } from "../src/game/types";
import { placeOf, sameHost } from "../server/check";
import { Store } from "../server/store";
import { decide } from "../server/susumu";

const S = CONFIG.server;

test("保存は変わった分だけ。読み戻すと、まったく同じ競馬界になる", async () => {
  let world = start(7);
  for (let i = 0; i < 30; i++) world = playWeek(world, "上手");
  const heya = new Heya({}, await savedOf(world, ["アリス"], 0)), a = await heya.enter("アリス"), back = new Store(heya.kv).load()!;
  expect(back.world).toEqual(JSON.parse(JSON.stringify(world)));
  expect(Object.keys(back.world.horses)).toEqual(Object.keys(world.horses));
  // 読み戻した競馬界から進めても、続けて進めたときと同じになる（undefined や NaN が計算に効いていないこと）
  let x = world, y = back.world;
  for (let i = 0; i < 3; i++) { x = playWeek(x, "上手"); y = playWeek(JSON.parse(JSON.stringify(y)) as World, "上手"); }
  const plain = (w: World) => [Object.keys(w.horses), JSON.parse(JSON.stringify(w))]; // 馬の並びは計算に効くので、順も比べる
  expect(plain(y)).toEqual(plain(x));
  await heya.rest(5);
  heya.writes = 0;
  await a.send({ t: "touch" });
  expect(heya.writes).toBe(0);
  await a.act({ type: "build", facility: "x" });
  expect(heya.writes).toBeLessThanOrEqual(4);
}, 120000);

test("1日1回の控えを7日ぶん残し、控えから戻せる。いまの鍵は残り、同じ指示は1回だけ効く", async () => {
  const heya = new Heya(), a = await heya.enter("アリス");
  await a.act(buy(cheap(a), "テストアルファ"));
  for (let d = 0; d < 10; d++) { heya.now += 24 * 3600_000; await a.send({ t: "touch" }); }
  const days = [...heya.boxes.keys()].sort();
  expect(days).toHaveLength(S.keep);
  const from = days[days.length - 1]!, medals = heya.world.owners[0]!.medals;
  await a.act(buy(wakai(a), ""));
  expect(heya.world.owners[0]!.medals).toBeLessThan(medals);
  heya.reopen({ restore: from });
  await a.send({ t: "touch" });
  expect(heya.world.owners[0]!.medals).toBe(medals);
  expect([...heya.boxes.keys()].filter(k => k.startsWith("main-mae/"))).toHaveLength(1); // 戻す前の状態も残る
  await a.act(buy(wakai(a), ""));
  heya.reopen();
  await a.send({ t: "touch" });
  expect(heya.world.owners[0]!.medals).toBeLessThan(medals); // 起き直しても、もう戻らない
  heya.reopen({ restore: "main/2000-01-01" }); // 無い控えなら、今のまま続ける
  await a.send({ t: "touch" });
  expect(heya.world.owners[0]!.medals).toBeLessThan(medals);
  expect(heya.errors).toHaveLength(1);
  const again = await heya.enter("アリス");
  expect(again.no).toBe(0);
}, 60000);

test("失敗しても間をあけてやり直し、続きから進む。合言葉のある部屋は、違えば切る", async () => {
  let broken = false;
  const heya = new Heya(), a = await heya.enter("アリス"), write = heya.kv.write.bind(heya.kv);
  await a.act(buy(cheap(a), "テストアルファ"));
  heya.kv.write = (put, del) => { if (broken) throw new RangeError("書けない"); write(put, del); };
  await heya.rest(10);
  await all(heya, a);
  broken = true;
  await heya.room.tick(heya.now);
  expect(heya.errors.length).toBeGreaterThan(0);
  expect(heya.wakeAt).toBeGreaterThanOrEqual(heya.now + S.retry * 1000);
  broken = false;
  await reach(heya, "vote");
  expect(a.got.join("\n")).not.toContain("書けない");
  const test = new Heya({ pass: "ひみつ" }), x = test.tel(), y = test.tel();
  await x.send({ t: "hello", key: keyOf("x") });
  await y.send({ t: "hello", key: keyOf("y"), pass: "ひみつ" });
  expect([x.closed, x.got.length, y.no]).toEqual([4003, 0, -1]);
}, 60000);

test("投票：一番多い見方、同じ数なら長いほう。愛馬が出る人が見たいなら飛ばさない", () => {
  const world = apply(newWorld(3), { type: "newGame", name: "テスト", silk: silk(0) }), w = world.races[0]!, id = w.race.id;
  expect(decide(world, id, { 0: "skip", 1: "skip", 2: "full" })).toBe("skip");
  expect(decide(world, id, { 0: "skip", 1: "digest" })).toBe("digest");
  expect(decide(world, id, { 0: "full", 1: "digest", 2: "digest" })).toBe("digest");
  world.horses[w.entries[0]!.horseId]!.ownerId = "o1";
  expect(decide(world, id, { 0: "full", 1: "skip", 2: "skip" })).toBe("digest");
});

test("共通の競馬界の種（53ビット）でも、再現の回は70%±3%で、同じ組なら必ず同じ結果。種の上の桁も効く", async () => {
  const big = 2 ** 52, groups = links.groups as string[][];
  let hit = 0;
  for (let i = 0; i < 4000; i++) hit += +relive(big + i * 7919, "1999有馬記念");
  expect(Math.abs(hit / 4000 - 0.7)).toBeLessThanOrEqual(0.03);
  for (const g of groups) for (let i = 1; i <= 50; i++) expect(new Set(g.map(k => relive(big + i, k))).size, g[0]).toBe(1);
  expect(new Set(Array.from({ length: 500 }, (_, i) => mix(big + i * 2 ** 32, "x"))).size).toBeGreaterThan(495); // 下の32ビットが同じでも、違う結果になる
  const heya = new Heya();
  await heya.enter("アリス");
  expect(heya.world.seed).toBeGreaterThanOrEqual(big);
  expect(Number.isSafeInteger(heya.world.seed)).toBe(true);
});

test("よその場所の画面からはつなげない。同じ家の IPv6 は、同じ所と数える", () => {
  expect(sameHost("https://a.example/ws/main", "https://a.example")).toBe(true);
  for (const o of ["https://b.example", "https://a.example.b.example", "null", "", null]) expect(sameHost("https://a.example/ws/main", o), String(o)).toBe(false);
  expect(placeOf("203.0.113.9")).toBe("203.0.113.9");
  expect(placeOf("2001:DB8:0:1::5")).toBe("2001:db8:0:1");
  expect(placeOf("2001:db8:0000:0001:a:b:c:d")).toBe("2001:db8:0:1");
  expect(placeOf("::1")).toBe("0:0:0:0");
});
