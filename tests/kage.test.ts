// 影の World（src/ui/kage.ts）と窓口（miru.ts）。つないだ端末の画面が、サーバーの World をそのまま見せたときと同じ字になることを確かめる
import { createElement, type ComponentType } from "react";
import { expect, test, vi } from "vitest";
import "../tools/files";
import { all, Heya, keyOf, reach, savedOf, silk } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { apply } from "../src/game/game";
import type { World } from "../src/game/types";
import type { Soba } from "../src/ui/kage";
import { Tsushin } from "../src/ui/tsushin";

vi.mock("react", async original => ({ ...(await original<object>()), useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
vi.stubGlobal("Worker", class { postMessage() {} });
vi.stubGlobal("document", { baseURI: "http://localhost/", addEventListener() {}, body: { dataset: {} } });
vi.stubGlobal("location", { search: "", href: "http://localhost/" });
for (const [name, value] of [["innerWidth", 844], ["innerHeight", 390], ["devicePixelRatio", 2]] as const) vi.stubGlobal(name, value);
vi.stubGlobal("window", { addEventListener() {}, matchMedia: () => ({ matches: false }) });

const NOON = Date.UTC(2026, 11, 1), until = async (f: () => boolean) => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 5)); };

test("つないだ端末の画面は、サーバーの競馬界と同じ中身になる", async () => {
  const [{ renderToStaticMarkup }, miru, { kage }, { Junbi }, { Kansen }, { Result }, { Kiroku }] = await Promise.all([
    import("react-dom/server"), import("../src/ui/miru"), import("../src/ui/kage"), import("../src/ui/gamen/Junbi"), import("../src/ui/gamen/Kansen"), import("../src/ui/Result"), import("../src/ui/gamen/Kiroku")]);
  let june: World = start(5);
  while (june.week < 24) june = playWeek(june, "上手");
  const heya = new Heya({}, await savedOf(apply(june, { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 }), ["アリス", "ボブ"], NOON));
  const jobs: Promise<void>[] = [];
  const net: Tsushin = new Tsushin({
    key: keyOf("アリス"), keepCode: () => {}, id: (n => () => `k${n++}`)(0), now: () => heya.now, later: () => () => {}, changed: () => {}, say: t => { throw new Error(t); },
    connect: on => {
      const tel = heya.tel(), send = tel.conn.send;
      tel.conn.send = raw => { send(raw); on.text(raw); };
      queueMicrotask(() => on.open());
      return { send: raw => { if (raw !== "ping") { heya.now += 50; jobs.push(heya.room.receive(tel.conn, raw, heya.now)); } }, close: () => {} };
    },
  });
  miru.kikuAite({ ask: (name, ...args) => net.ask(name, ...args), changed: () => {} });
  net.open();
  await until(() => !!net.parts.me && !!net.parts.week);
  const bob = await heya.enter("ボブ");
  const soba: Soba = { watch: {}, trifecta: {} };
  const shadow = () => { if (net.parts.state!.phase === "prep") soba.boku = miru.kikuBoku() ?? soba.boku; soba.uma = miru.kikuUma(net.parts.week!.map(w => w.race.id)); return kage(net, soba)!; };
  /** 字だけを比べる。聞いた物が届くまで描き直す */
  const text = (screen: ComponentType<never>, world: World, props: object) => renderToStaticMarkup(createElement(screen as unknown as ComponentType<Record<string, unknown>>, { world, ...props })).replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|");
  const same = async (name: string, screen: ComponentType<never>, props: object = {}) => {
    let mine = "";
    for (let i = 0; i < 6; i++) { const next = text(screen, shadow(), props); await new Promise(r => setTimeout(r, 20)); await Promise.all(jobs.splice(0)); await new Promise(r => setTimeout(r, 5)); if (next === mine && i > 1) break; mine = next; }
    expect(mine.length, name).toBeGreaterThan(20);
    // 他人の重賞制覇を選ぶ切り替えだけは、つないだ端末では出さない
    expect(mine, name).toBe(text(screen, structuredClone(heya.world), props).replace(name === "記録 seiha" ? "|自分|ボブ" : "\0", ""));
  };

  const id = net.parts.stable![0]!.id, left = 100;
  await same("準備", Junbi, { start: undefined });
  for (const view of ["yoso", "kaime", "kumi"]) await same(view, Junbi, { start: { left, view } });
  await same("ニュース", Junbi, { start: { left, news: true } });
  for (const tab of [0, 1, 2, 3, 4]) await same(`愛馬 タブ${tab}`, Junbi, { start: { left, page: { view: "uma", tab, horseId: id } } });
  for (const view of ["home", "hyo", "race", "tasu", "rosen", "kishu", "sagasu", "shiji", "bagu", "skill", "imyo", "kyuyo", "intai"]) await same(`愛馬 ${view}`, Junbi, { start: { left, page: { view, horseId: id } } });
  for (const boku of ["top", "kau", "waka", "nyukyu", "hinba", "ranch", "meihin", "haigo", "shitami", "shisetsu", "intai"]) await same(`牧場 ${boku}`, Junbi, { start: { left, page: { view: "ranch", boku } } });
  for (const tab of ["dendo", "seiha", "seiseki"]) await same(`記録 ${tab}`, Kiroku, { tab });

  const tel = heya.tels[0]!;
  await all(heya, tel, bob);
  await reach(heya, "vote");
  miru.furuku("all");
  expect(shadow().phase).toBe("vote");
  await same("観戦の選択", Kansen);
  await all(heya, tel, bob);
  await reach(heya, "race");
  miru.furuku("all");
  const w = shadow(), race = w.races.at(-1)!;
  expect(miru.tapeOf(w, race)).toBeUndefined();
  await until(() => !!miru.tapeOf(shadow(), race));
  const tape = miru.tapeOf(shadow(), race) as Exclude<ReturnType<typeof miru.tapeOf>, "own" | undefined>;
  expect([!!tape.replay, tape.cues.length > 0]).toEqual([true, true]);
  await all(heya, tel, bob);
  await reach(heya, "result");
  miru.furuku("all");
  await same("結果", Result, { start: { page: "week" } });
  await same("結果のレース", Result, { start: { race: 0 } });
  expect(heya.errors).toEqual([]);
}, 120000);
