// サーバーにつないだときの画面の確認用（留守中・引き継ぎ・観戦）。線はつながないので、押しても何も送らない
import { planWeek } from "../game/entries";
import { ownerAt } from "../game/owner";
import { leaveOut, rusuView } from "../game/rusu";
import { absWeek } from "../game/seed";
import type { World } from "../game/types";
import type { Net } from "./tsunagu";

const NET: Net = { line: "on", no: 0, code: "AB23-CDEF-GHJK-LMNP", kansen: false, done: false, closing: false, rusu: null, busy: 0, phase: "prep" };

/** 6週いなかった人が戻ったところ */
function away(world: World): Net {
  const away = leaveOut(world, 0);
  world.week += 6;
  planWeek(world);
  ownerAt(world).medals += 1240;
  const rusu = rusuView(world, 0, { ...away, to: absWeek(world) });
  return { ...NET, rusu: { ...rusu, bids: [{ name: "ミナトノカゼの仔", price: 820 }], foals: ["アオバノウタの仔"], news: ["はるとさんのユウナギコードが安田記念で2着", "はるとさんが安田記念で312.5倍を的中"] } };
}
/** 友達が2人（1人は登録待ち）いる競馬界の、友達の画面 */
function friendsScene(world: World) {
  const race = world.races.at(-1)!.race.id;
  const fuda = (no: number, horse: number, amount: number, rate: number) => ({ no, rate, marks: { [race]: { [horse]: "◎" as const } }, bets: { [race]: [{ type: "win" as const, horses: [horse], amount }] } });
  const tomo: NonNullable<Net["tomo"]> = {
    shotai: "", add: [1, 2], friends: [1], minna: { [race]: { 0: 4, 2: 2, 1: 1 } },
    koto: [{ no: 1, k: `y:${world.year}:${race}`, text: "これは来る" }, { no: 0, k: `y:${world.year}:${race}`, text: "穴で狙う" }],
    fuda: [fuda(0, 2, 300, 1.12), fuda(1, 0, 1000, 0.84)],
  };
  return { screen: "game" as const, world, start: { tomo: true }, net: { ...NET, names: ["あなた", "はると", "ゆい", "そうた", "りん"], tomo } };
}
/** 名前に合う場面の Net。ない名前は undefined。留守中は world も進める */
export function netOf(name: string, world: () => World): { screen: "title" | "game"; world: World; net: Net; settings?: "hikitsugi"; start?: { tomo: boolean } } | undefined {
  if (name === "引き継ぎ") return { screen: "title", world: world(), net: NET, settings: "hikitsugi" };
  if (name === "引き継ぎ-入れる") return { screen: "title", world: world(), net: { ...NET, no: -1, code: undefined }, settings: "hikitsugi" };
  if (name === "観戦の週") return { screen: "game", world: world(), net: { ...NET, kansen: true } };
  if (name === "友達") return friendsScene(world());
  if (name !== "留守中") return;
  const w = world();
  return { screen: "game", net: away(w), world: w };
}
