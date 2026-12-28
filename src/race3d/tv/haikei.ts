// 画面の背景に使う1枚：愛馬の結果（kekka.js）と、牧場・厩舎の前・セリ会場（basho.js・karada.js）
import type { Race } from "../../core/types";
import type { StageHorse } from "../stage";
import type { BashoShot } from "./basho";
import type { TvStage } from "./index";

export type Basho = "boku" | "waka" | "nyukyu" | "shitami" | "seri" | "intai";
export type Haikei =
  | { kind: "kekka"; race: Race; month: number; going: number; horse: StageHorse }
  | { kind: Basho; month: number; coats: string[] };
const LOT = { no: "", a: "1歳馬のセリ", b: "" }; // 絵は使い回すので、番号は画面の文字に任せる

const RACE: Race = { id: "haikei", course: "東京", surface: "turf", distance: 1600, direction: "left" } as Race; // 場所の絵には写らない。舞台を用意するためだけ
/** 場所ごとの、馬の月齢と立つ所・カメラ。若駒・入厩・引退は右に一覧が来るので馬は左、下見は下に板が来るので馬は上に置く */
const SHOT: Record<Basho, (c: string[]) => Omit<BashoShot, "season" | "lot">> = {
  boku: c => ({ where: "boku", horses: [{ i: 0, x: 2.6, z: -5.2, yaw: 2.9, age: 60, coat: c[0] }, { i: 1, x: 1.0, z: -4.0, yaw: 2.6, age: 4, coat: c[1], born: c[0], ph: .6 }], cam: [.4, 1.5, 5.5], at: [.6, 1.25, -5], w: 8.2, dof: "win", tuft: .9 }),
  waka: c => ({ where: "boku", horses: [{ i: 0, x: -.85, z: -4.6, yaw: 2.85, age: 14, coat: c[0] }], lead: [[0, 1, 2]], cam: [.2, 1.45, 4], at: [.2, 1.2, -4.6], w: 6.2, dof: "win", tuft: .9 }),
  nyukyu: c => ({ where: "kyu", horses: [{ i: 0, x: .03, z: -.6, yaw: 2.95, age: 26, coat: c[0], v: 1.3 }], lead: [[0, 1, 1]], cam: [-.4, 1.5, 8], at: [.4, 1.35, -.6], w: 6.6, dof: "win" }),
  shitami: c => ({ where: "kyu", horses: [0, 1, 2].map(i => ({ i, x: -2.4 + i * 3.1, z: -1.0 + i * .5, yaw: 2.95, age: 15, coat: c[i % c.length] })), lead: [[0, 1, 3], [1, 1, 5], [2, 1, 1]], cam: [-.6, 1.6, 9], at: [.8, .1, -.6], w: 9, dof: "win" }),
  seri: c => ({ where: "seri", horses: [{ i: 0, x: 1.7, z: 1.4, yaw: 2.95, age: 15, coat: c[0], v: 1.2 }], lead: [[0, 1, 3]], cam: [.2, 1.7, 9.5], at: [.3, 1.9, 1], w: 7.4, dof: "win" }),
  intai: c => ({ where: "boku", horses: [{ i: 0, x: -1.3, z: -4.8, yaw: 2.8, age: 60, coat: c[0] }, { i: 1, x: 1.5, z: -8, yaw: .5, age: 60, coat: c[1] ?? "栗毛" }], cam: [.2, 1.5, 4.8], at: [.3, 1.3, -4.8], w: 7, dof: "win", tuft: .9 }),
};
const horse = (no: number): StageHorse => ({ no, name: "", coat: "鹿毛", cap: "#f4f4f4", silk: ["#f4f4f4", "#1f4fc4", 0], star: 0, stripe: 0, socks: [0, 0, 0, 0] });

/** 馬3頭だけの舞台を用意する */
export const base = (st: TvStage, month: number) => st.setRace({ race: RACE, month, going: 0, horses: [1, 2, 3].map(horse), sel: 0 });

/** 部品を読み、CK.out に1枚描く関数を返す（読む間に中継が始まっても、舞台には触らない） */
export async function prepare(o: Haikei, st: TvStage, px: number): Promise<() => void> {
  if (o.kind === "kekka") { const { kekka } = await import("./kekka.js"); return () => { kekka({ ...o, px }); }; }
  const [{ shot, bare }, { seasonOf, setMonth }, { sodatsu }, { hidePost }] = await Promise.all([import("./basho.js"), import("./kisetsu.js"), import("./karada.js"), import("./naoshi.js")]);
  return () => {
    setMonth(o.month); base(st, o.month); st.lv = 0; st.px = 0; st.setPixels(px); hidePost(st); bare(true);
    try { shot({ ...SHOT[o.kind](o.coats), season: seasonOf(o.month), lot: LOT }); } finally { for (const h of st.H) sodatsu(st, h, 0); bare(false); }
  };
}
