// 声のファイルの名前と、先に作っておく声の一覧
import calls from "../data/calls.json";
import styles from "../data/styles.json";
import legends from "../data/legends.json";
import names from "../data/names.json";
import races from "../data/races.json";
import { MEIJIKKYO } from "./bond";
import { MEIBA } from "./data";
import { bare, clockCall, cut, isHot, placeCall, raceCall, rankCall, lengthCall, type Key } from "./captions";

/** ファイル名。声の調子と文から決まる（voice/make.py はこの番号を受け取るだけ） */
export function voiceId(text: string, hot: boolean): string {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const c of (hot ? "h:" : "m:") + text) { const k = c.codePointAt(0)!; a = Math.imul(a ^ k, 0x01000193); b = Math.imul(b ^ (k + 77), 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0").slice(0, 4);
}

export interface Line { id: string; text: string; hot: boolean; kind: "call" | "race" | "name" }
export function allLines(): Line[] {
  const out = new Map<string, Line>(), add = (text: string, hot: boolean, kind: Line["kind"]) => { const id = voiceId(text, hot); out.set(id, { id, text, hot, kind }); };
  for (const [key, forms] of Object.entries(calls)) if (key !== "race") for (const f of forms) for (const x of cut(f)) if (!/^\{/.test(x) && bare(x)) add(bare(x), isHot(key as Key), "call");
  for (const set of Object.values(styles)) for (const [key, forms] of Object.entries(set)) for (const f of forms) for (const x of cut(f)) if (!/^\{/.test(x) && bare(x)) add(bare(x), isHot(key as Key), "call");
  for (const x of Object.values(MEIJIKKYO).flat()) for (const y of cut(x.s)) if (!/^\{/.test(y) && bare(y)) add(bare(y), "SGMAX".includes(x.w), "call"); // 名実況
  for (const m of [1.2, 2.4, 3.6, 4.8, 7.2, 9.6, 12, 16, 23]) add(lengthCall(m)!, false, "call");
  for (let n = 1; n <= 18; n++) { add(placeCall(n), false, "call"); add(rankCall(n), false, "call"); }
  for (let n = 550; n < 690; n++) add(clockCall(n / 10 + .001), false, "call");
  for (const r of races as { name: string }[]) add(raceCall(r.name), false, "race");
  const horses = new Set([...(legends as { name: string }[]), ...MEIBA].map(l => l.name));
  for (const a of names.head) for (const b of [...names.tail, ...names.femaleTail]) if ((a + b).length <= 9) horses.add(a + b);
  for (const n of horses) for (const hot of [false, true]) add(n, hot, "name");
  return [...out.values()];
}

/** 1音ずつの声。自由に付けた名前の声がまだないときに、つないで使う */
export const UNITS: string[] = [...("アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワンガギグゲゴザジズゼゾダデドバビブベボパピプペポヴ"),
  ..."キシチニヒミリギジビピ".split("").flatMap(c => ["ャ", "ュ", "ョ"].map(x => c + x)), "シェ", "ジェ", "チェ", "ティ", "ディ", "トゥ", "ドゥ", "ファ", "フィ", "フェ", "フォ", "ウィ", "ウェ", "ウォ", "ヴァ", "ヴィ", "ヴェ", "ヴォ", "ツァ", "ツェ", "ツォ", "イェ", "テュ", "デュ"];
const VOWEL: [RegExp, string][] = [[/[アァカサタナハマヤャラワガザダバパヮ]$/, "ア"], [/[イィキシチニヒミリギジヂビピ]$/, "イ"], [/[ウゥクスツヌフムユュルグズヅブプヴ]$/, "ウ"], [/[エェケセテネヘメレゲゼデベペ]$/, "エ"], [/[オォコソトノホモヨョロヲゴゾドボポ]$/, "オ"]];
/** 名前を1音ずつに分ける。「ー」は前の音の母音、「ッ」は間（""） */
export function unitsOf(name: string): string[] {
  const out: string[] = [];
  for (const c of name) {
    const last = out[out.length - 1];
    if (/[ァィゥェォャュョヮ]/.test(c) && last && UNITS.includes(last + c)) out[out.length - 1] = last + c;
    else if (c === "ー") out.push(VOWEL.find(([re]) => re.test(last ?? ""))?.[1] ?? "");
    else if (c === "ッ") out.push("");
    else out.push(({ ァ: "ア", ィ: "イ", ゥ: "ウ", ェ: "エ", ォ: "オ", ャ: "ヤ", ュ: "ユ", ョ: "ヨ", ヮ: "ワ", ヰ: "イ", ヱ: "エ", ヵ: "カ", ヶ: "ケ", ヲ: "オ", ヂ: "ジ", ヅ: "ズ" } as Record<string, string>)[c] ?? c);
  }
  return out;
}
