// 2人を自動で動かして続ける。ボブは途中で切れて戻る。止まらないこと、2人に届く物が食い違わないこと。1年分は FUTARI=52 npx vitest run tests/futari.test.ts
import { expect, test } from "vitest";
import "../tools/files";
import { Hito } from "../tools/futari";
import { Heya, reach, savedOf, silk, type Tel } from "../tools/heya";
import { playWeek, start } from "../tools/player";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import { mado, open, text } from "../server/mado";

const FUTARI = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env.FUTARI;
const S = CONFIG.server, WEEKS = Number(FUTARI ?? 6), YEAR = WEEKS >= 52;
const NG = /亡くな|死亡|死去|事故|安楽死|予後不良|急逝|追悼/, SECRET = /"(peak|growth|trained|health|healthYoung|temper|traits|fatigue|wave|kodashi|drill|tendon|boost|tune|fate|input|asHistory|risk|seed|salt)":/;

test(`2人で${WEEKS}週。片方が切れて戻っても、止まらず、食い違わない`, async () => {
  let world = start(5);
  if (!YEAR) while (world.week < 24) world = playWeek(world, "何もしない");
  world = apply(world, { type: "newGame", name: "ボブ", silk: silk(3), owner: 1 });
  if (YEAR) for (const o of world.owners) { o.medals = 300_000; o.earned = 100_000; } // 牧場、配合、セリ、施設、何頭もの厩舎まで通す
  const heya = new Heya({}, await savedOf(world, ["アリス", "ボブ"], Date.UTC(2026, 11, 1)));
  const a = new Hito(await heya.enter("アリス"), "アリ"), b = new Hito(await heya.enter("ボブ"), "ボブ"), bad: string[] = [];
  let on = true, cuts = 0, races = 0;
  const from = heya.world.year * 52 + heya.world.week;
  const say = (what: string) => { bad.push(`${heya.at} ${what}`); };
  /** 2人に届いた物と、サーバーの今の中身が同じか */
  const same = () => {
    const { world, meta } = heya.room.peek(), tels: [Tel, number][] = on ? [[a.tel, 0], [b.tel, 1]] : [[a.tel, 0]];
    if (on && text(a.tel.parts.state) !== text(b.tel.parts.state)) say("state が2人で違う");
    if (open(world)) for (const [t, no] of tels) for (const [name, v] of Object.entries(mado(world, meta, no))) if (text(v) !== text((t.parts as Record<string, unknown>)[name])) say(`${no} の ${name} が古い`);
    if (on && open(world)) for (const name of ["news", "awards"] as const) if (text(a.tel.parts[name]) !== text(b.tel.parts[name])) say(`${name} が2人で違う`);
    if (on && world.phase === "result" && text(a.tel.parts.week!.map(r => (r as { result?: unknown }).result)) !== text(b.tel.parts.week!.map(r => (r as { result?: unknown }).result))) say("結果が2人で違う");
    for (const o of world.owners) if (!Number.isInteger(o.medals) || o.medals < 0) say(`手持ちが ${o.medals}`);
  };
  const cut = async () => { await b.tel.drop(); on = false; cuts++; };
  const back = async () => { b.tel = await heya.enter("ボブ"); on = true; if (b.tel.no !== 1) say("戻れない"); };
  const push = async (m: object) => { await a.tel.send(m); if (on) await b.tel.send(m); };

  for (let n = 0; n < WEEKS; n++) {
    const long = YEAR ? n >= 30 && n < 34 : n === 3, cutAt = long ? "" : ["", "prep", "vote", "race", "result", "close"][n % 6]!; // 切れる段階は週ごとに変える。long の間はずっと留守
    if (long && on) await cut();
    if (!long && !on) await back();
    const week = heya.at.replace("prep", "");
    await heya.rest(5);
    if (cutAt === "prep") { await cut(); await heya.rest(30); await back(); await heya.rest(5); }
    await a.junbi();
    if (on) await b.junbi();
    await heya.rest(S.share + 1);
    same();
    await push({ t: "ready", at: heya.at, on: true });
    if (!on) await heya.rest(S.stay + 5);
    if (cutAt === "close") { await cut(); await heya.room.tick(heya.now); heya.reopen(); await back(); } // 計算の途中で、サーバーも止まる
    await reach(heya, "vote");
    const votes = Object.fromEntries(heya.world.races.map((w, i) => [w.race.id, i ? "digest" : "full"]));
    if (cutAt === "vote") { await cut(); await heya.rest(3); await back(); }
    await push({ t: "vote", at: heya.at, votes });
    await push({ t: "done", at: heya.at });
    await heya.until(() => /race|result/.test(heya.at));
    if (heya.at.endsWith("race")) {
      if (cutAt === "race") { await cut(); await heya.rest(3); await back(); }
      await heya.rest(S.share + 1);
      same();
      for (const w of heya.world.races) {
        races++;
        const x = await a.tel.ask("tv", w.race.id) as { replay: unknown };
        if (on && text(x.replay) !== text((await b.tel.ask("tv", w.race.id) as { replay: unknown }).replay)) say(`${w.race.name} の中継が2人で違う`);
        if (!x.replay) say(`${w.race.name} の中継がない`);
      }
      await push({ t: "done", at: heya.at });
      await reach(heya, "result");
    }
    if (cutAt === "result") { await cut(); await heya.rest(3); await back(); }
    await a.kekka();
    if (on) await b.kekka();
    await heya.rest(S.share + 1);
    same();
    await push({ t: "done", at: heya.at });
    await heya.until(() => heya.at.endsWith("prep") && !heya.at.startsWith(week));
    if (heya.world.week === 1) { await a.tel.act({ type: "recordSeen" }); if (on) await b.tel.act({ type: "recordSeen" }); }
    for (const t of heya.tels) { for (const x of t.got) { const hit = SECRET.exec(x) ?? NG.exec(x); if (hit) say(`送った文に ${hit[0]}`); } t.got.length = 0; }
    if (n % 5 === 4) { const was = text(heya.world.owners); heya.reopen(); await a.tel.send({ t: "touch" }); if (text(heya.world.owners) !== was) say("保存から戻すと違う"); }
  }
  if (FUTARI) console.log(JSON.stringify({ at: heya.at, races, cuts, did: [a.did, b.did], no: [a.no, b.no], medals: heya.world.owners.map(o => o.medals), bad: bad.slice(0, 40), errors: heya.errors.slice(0, 5).map(String) }, null, 1));
  expect(heya.world.year * 52 + heya.world.week - from).toBe(WEEKS);
  expect(heya.errors).toEqual([]);
  expect(bad).toEqual([]);
  expect([...a.odd, ...b.odd].filter(x => x.includes("できませんでした"))).toEqual([]);
}, YEAR ? 580_000 : 120_000);
