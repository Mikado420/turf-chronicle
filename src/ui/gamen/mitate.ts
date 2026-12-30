// 愛馬の見立ての文を、短い札に分ける
import lines from "../../data/lines.json";
import { SEICHO, type Stage } from "../../game/kotoba";

const SEICHO_FUDA: Record<Stage, string> = { young: "まだ幼い", growing: "成長中", peak: "今が最盛期", long: "まだ伸びる", fade: "勢いは下り坂" };
/** 走って分かったこと（lines.json の trait）の、札に書く短い言い方。[良いほう, 苦手なほう] */
const TOKU_FUDA: Record<keyof typeof lines.trait, [string, string]> = { gate: ["スタートが良い", "出遅れやすい"], temper: ["折り合い良い", "力みやすい"], nimble: ["コーナー上手", "コーナー苦手"], hand: ["左回り向き", "右回り向き"], wet: ["重い馬場も平気", "重い馬場は苦手"], pack: ["馬群も平気", "囲まれると苦手"] };
/** 見立ての文を、距離と札に分ける。画面にもともと出していた文だけから作る */
export function mitateFuda(text: string, known: { text: string }[]): { kyori: string; fuda: [string, string][] } {
  const [, a, b] = /(\d+)〜(\d+)m/.exec(text) ?? [], stage = (Object.keys(SEICHO) as Stage[]).find(k => SEICHO[k].some(x => text.includes(x)));
  const fuda: [string, string][] = [text.includes("芝もダートも") ? ["芝・ダート", "#4a5a3a"] : text.includes("ダート向き") ? ["ダート", "#8a5a12"] : ["芝", "#1d6b3c"]];
  if (stage) fuda.push([SEICHO_FUDA[stage], "#2a4a7a"]);
  for (const k of known) for (const key of Object.keys(TOKU_FUDA) as (keyof typeof lines.trait)[]) { const n = lines.trait[key].indexOf(k.text); if (n >= 0) fuda.push([TOKU_FUDA[key][n]!, n && key !== "hand" ? "#a03010" : "#3f4a78"]); }
  return { kyori: a ? `${a}〜${b}mが合いそう` : "", fuda };
}
