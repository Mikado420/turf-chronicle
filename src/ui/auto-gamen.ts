// 開発中の確認用。/?auto=1 で、1998年10月から1999年12月までを、本物の画面のボタンを押して進める（保存はしない）。通すのは npm run toshi
import { prepare as plan } from "../../tools/player";
import { cmLeft } from "../game/cm";
import { apply } from "../game/game";
import { weekOf } from "../game/koyomi";
import { makeWorld } from "../game/rivals";
import { autoWeek } from "../game/run";
import { ownRuns } from "./gamen/Kekka";
import { current, prepare, preview, restore } from "./store";
import { keep3d } from "./stage3d";
import type { World } from "../game/types";

const FROM = 1998, TO = 1999;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const buttons = () => [...document.querySelectorAll<HTMLButtonElement>(".stage button:not(:disabled)")];
const find = (re: RegExp) => buttons().find(b => re.test(b.getAttribute("aria-label") ?? "") || re.test((b.textContent ?? "").trim()));
/** その文字のボタンを押す。出るまで少し待ち、なければ false */
async function press(re: RegExp, ms = 1500): Promise<boolean> {
  for (let t = 0; t <= ms; t += 50) { const b = find(re); if (b) { b.click(); await wait(130); return true; } await wait(50); }
  return false;
}
const BACK = /^戻る$|戻る$/;
const need = async (re: RegExp) => { if (!(await press(re, 20000))) throw new Error(`ボタンがない：${re.source}`); };

/** 仮の記録のまま入れ替える（倍率も頼む） */
const put = (world: World) => { preview(world); return restore(world); };

/** 準備の画面から行ける所を、1つずつ開いて戻る。中の行は、週ごとに1つ開く */
async function tour(n: number): Promise<void> {
  for (const [name, row] of [["予想", ".y-tab"], ["愛馬", ".arow, .asub"], ["牧場", ".krow"], ["ニュース", ".nw-row"], ["記録", ".bu.osu"]] as const) {
    if (!(await press(new RegExp(`^${name}`), 0))) continue;
    const rows = [...document.querySelectorAll<HTMLButtonElement>(row)].filter(b => b.tagName === "BUTTON" && !b.disabled && !BACK.test(b.getAttribute("aria-label") ?? ""));
    if (rows.length) { rows[n % rows.length]!.click(); await wait(200); }
    for (let k = 0; k < 4 && !find(/^準備完了$/); k++) await press(BACK, 500);
  }
}

async function step(world: World, n: number): Promise<void> {
  const last = world.log[world.log.length - 1];
  if (last?.week === 52 && world.seenRecord !== last.year) return need(BACK); // 1年の表彰
  if (cmLeft(world)[0]) { await wait(n % 8 ? 100 : 3000); return need(/^飛ばす$/); }
  if (world.phase === "prep") {
    await put(plan(world, "上手"));
    await wait(100);
    await tour(n);
    return need(/^準備完了$/);
  }
  if (world.phase === "vote") {
    await need(/^全部飛ばす$/);
    if (n % 4 === 0) { keep3d(n % 16 === 0); await need(/ ダイジェスト$/); } // 4週に1回は中継も見る。3Dは16週に1回
    return need(/^これで見る$/);
  }
  if (world.phase === "race") {
    if (world.races.every(w => w.watch === "skip")) { await wait(50); return; }
    await wait(2500);
    return need(/^結果へ$/);
  }
  for (const _ of ownRuns(world)) await press(/^次へ$/, 1000);
  document.querySelector<HTMLButtonElement>(".kk-row")?.click();
  await wait(200);
  await press(BACK, 500);
  return need(/^次の週へ$/);
}

export async function drive(show: () => void): Promise<void> {
  for (const y of [FROM - 1, FROM, TO]) await prepare(y);
  const base = makeWorld(1, FROM);
  for (let w = weekOf(10, 1); base.week < w;) autoWeek(base);
  await put(apply(base, { type: "newGame", name: "テスト", silk: { pattern: 0, base: 0, accent: 1 } }));
  show();
  let n = 0, week = "";
  for (let w = current()!; w.year <= TO; w = current()!) {
    if (week !== `${w.year}-${w.week}`) { week = `${w.year}-${w.week}`; n++; }
    document.body.dataset.auto = `${week}-${w.phase}`;
    await step(w, n);
    await wait(100);
  }
  document.body.dataset.auto = "done";
}
