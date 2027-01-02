// 馬のマーキング（顔と脚の白い模様）。名馬は史実（data/shirushi.json）、ほかは馬の番号から決まる。能力とは関係がないので、画面に出してよい
import data from "../data/shirushi.json";
import type { Horse } from "../core/types";
import { CONFIG } from "../config";
import { coatOf } from "./keiro";
import { mix } from "./seed";

const M = CONFIG.shirushi;
/** kao=顔の形（0なし〜6三日月）、ashi=脚の白の長さ [左前,右前,左後,右後]（0なし・1小白・2半白・3長白） */
export interface Shirushi { kao: Kao; ashi: [number, number, number, number]; /** 輪郭のゆらぎ（0〜1）。馬ごとに形を変える */ kata: number }
export type Kao = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** 顔の形の言葉。並びは kao の番号 */
export const KAO = ["", "星", "大きな星", "細い流星", "流星", "大流星", "三日月の星"] as const;

/** 史実のマーキング「顔・左前・右前・左後・右後」。- は分からない所、調べていない馬は undefined（作り方は tools/shirushi.py） */
export const shijitsuShirushi = (name: string): string | undefined => (data as Record<string, string>)[name];
const pick = (rate: readonly number[], u: number): number => { let i = 0; while (i < rate.length - 1 && (u -= rate[i]!) >= 0) i++; return i; };

export function shirushiOf(h: Horse): Shirushi {
  const real = (h.kind === "legend" || h.id.startsWith("kai")) && shijitsuShirushi(h.name);
  // 分からない所と架空の馬は、馬の番号から決める。栗毛の仲間は白い所が多い
  const u = (k: string | number) => (mix(h.id, "shirushi", k) % 10007) / 10007, r = /栗/.test(coatOf(h)) ? M.kuri : M.hoka;
  const at = (i: number, rate: readonly number[]): number => (real && real[i] !== "-" ? +real[i]! : pick(rate, u(i)));
  return { kao: at(0, r.kao) as Kao, ashi: [1, 2, 3, 4].map(i => at(i, i < 3 ? r.mae : r.ushiro)) as Shirushi["ashi"], kata: u("kata") };
}
/** 3Dの馬に渡す数：額の星、鼻すじの太さ（半分の幅、m）、鼻の白、脚の白の高さ（m） */
export const shirushi3d = (s: Shirushi): { star: number; stripe: number; hana: number; kata: number; socks: [number, number, number, number] } =>
  ({ star: M.star[s.kao]!, stripe: M.stripe[s.kao]!, hana: M.hana[s.kao]!, kata: s.kata, socks: s.ashi.map(a => M.socks[a]!) as [number, number, number, number] });
