// 声のファイルの名前と、先に作っておく声の一覧
import calls from "../data/calls.json";
import styles from "../data/styles.json";
import legends from "../data/legends.json";
import races from "../data/races.json";
import names from "../data/names.json";
import { MEIJIKKYO } from "./bond";
import { MEIBA } from "./data";
import { bare, clockCall, cut, isHot, placeCall, raceCall, rankCall, lengthCall, type Key } from "./captions";

/** ファイル名。声の調子と文から決まる（voice/make.py はこの番号を受け取るだけ） */
export function voiceId(text: string, hot: boolean): string {
  let a = 0x811c9dc5, b = 0x1000193;
  for (const c of (hot ? "h:" : "m:") + text) { const k = c.codePointAt(0)!; a = Math.imul(a ^ k, 0x01000193); b = Math.imul(b ^ (k + 77), 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0").slice(0, 4);
}

/** head・tail＝架空馬の名前の前半と後半。kana＝抑揚つきの読み、moras＝つなぎ言葉を付けて読ませ、残す音の数（head は頭から、tail は終わりから） */
export interface Line { id: string; text: string; hot: boolean; kind: "call" | "race" | "name" | "head" | "tail"; kana?: string; moras?: number }
const KATA = names.kata as { a: string[]; b?: string[] }[];
const HEADS = new Set(KATA.filter(k => k.b).flatMap(k => k.a)), TAILS = new Set([...KATA.flatMap(k => k.b ?? []), ...names.female]), WHOLE = KATA.filter(k => !k.b).flatMap(k => k.a);
export const partId = (part: "head" | "tail", text: string, hot: boolean): string => voiceId(`${part}:${text}`, hot);
/** 架空馬の名前を、前半と後半に分ける。分け方がいくつもあるときは、長さの近い分け方にする */
export function splitName(name: string): [string, string] | null {
  let best: [string, string] | null = null;
  for (let k = 1; k < name.length; k++) { const a = name.slice(0, k), b = name.slice(k); if (KATA.some(q => q.b && q.a.includes(a) && (q.b.includes(b) || names.female.includes(b))) && (!best || Math.abs(a.length - b.length) < Math.abs(best[0].length - best[1].length))) best = [a, b]; }
  return best;
}
let READY: Set<string> | undefined;
/** 先に作った声だけで呼べる名前か（名馬・1語の架空馬・前半と後半に分かれる架空馬） */
export const hasVoice = (name: string): boolean => (READY ??= new Set([...(legends as { name: string }[]).map(l => l.name), ...MEIBA.map(l => l.name), ...WHOLE])).has(name) || !!splitName(name);
/** 複合語の抑揚：後半の1音目（長ければ終わりから3音目）で下がる。後半が2音以下なら、前半の終わりで下がる */
function kanaOf(part: "head" | "tail", text: string): { kana: string; moras: number } {
  const u = unitsOf(text).map(x => x || "ッ"), n = u.length;
  if (part === "head") return { kana: `${u.join("")}ロ'オド`, moras: n };
  let at = n <= 2 ? -1 : n <= 4 ? 0 : n - 3; while (at > 0 && (/^[ンッ]$/.test(u[at]!) || (/^[アイウエオ]$/.test(u[at]!) && text.includes("ー")))) at--;
  return { kana: at < 0 ? `ミナモ'${u.join("")}` : `ミナモ${u.slice(0, at + 1).join("")}'${u.slice(at + 1).join("")}`, moras: n };
}
/** 戦績の数が入る言葉は、出やすい数の分だけ作る。ほかの数は字幕だけになる */
const kazu = (s: string): string[] => {
  const put = (k: string, list: number[], from: string[]) => from.flatMap(t => (t.includes(`<${k}>`) ? list.map(n => t.replace(`<${k}>`, String(n))) : [t]));
  if (s.includes("<戦>")) return [6, 7, 8, 9, 10, 11].flatMap(n => [0, 1, 2, 3, 4].map(k => s.replace("<戦>", String(n)).replace("<勝>", String(n - k))));
  return put("頭", [3, 4, 5, 6, 7, 8], put("冠", [2, 3, 4, 5, 6, 7], [s]));
};
export function allLines(): Line[] {
  const out = new Map<string, Line>(), add = (text: string, hot: boolean, kind: Line["kind"]) => { const id = voiceId(text, hot); out.set(id, { id, text, hot, kind }); };
  for (const [key, forms] of Object.entries(calls)) if (key !== "race") for (const f of forms) for (const x of cut(f)) if (!/^\{/.test(x) && bare(x)) add(bare(x), isHot(key as Key), "call");
  for (const set of Object.values(styles)) for (const [key, forms] of Object.entries(set)) for (const f of forms) for (const x of cut(f)) if (!/^\{/.test(x) && bare(x)) add(bare(x), isHot(key as Key), "call");
  for (const x of Object.values(MEIJIKKYO).flat()) for (const y of [x, ...(x.kae ?? [])].flatMap(k => kazu(k.s)).flatMap(cut)) if (!/^\{/.test(y) && bare(y)) add(bare(y), "SGMAX".includes(x.w), "call"); // 名実況
  for (const m of [1.2, 2.4, 3.6, 4.8, 7.2, 9.6, 12, 16, 23]) add(lengthCall(m)!, false, "call");
  for (let n = 1; n <= 18; n++) { add(placeCall(n), false, "call"); add(rankCall(n), false, "call"); }
  for (let n = 550; n < 690; n++) add(clockCall(n / 10 + .001), false, "call");
  for (const r of races as { name: string }[]) add(raceCall(r.name), false, "race");
  // 架空馬は組み合わせが約3万通りあるので、前半と後半に分けて作り、つないで言う。分けられない名前は1音ずつ
  const horses = new Set([...[...(legends as { name: string }[]), ...MEIBA].map(l => l.name), ...WHOLE]);
  for (const n of horses) for (const hot of [false, true]) add(n, hot, "name");
  for (const [part, set] of [["head", HEADS], ["tail", TAILS]] as const) for (const text of set) for (const hot of [false, true]) { const id = partId(part, text, hot); out.set(id, { id, text, hot, kind: part, ...kanaOf(part, text) }); }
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
