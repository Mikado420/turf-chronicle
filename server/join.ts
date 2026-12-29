// 参加の決まり：引き継ぎコード、間違いを待たせる、名前の検査
import { CONFIG } from "../src/config";
import type { World } from "../src/game/types";
import type { Meta } from "./store";

const S = CONFIG.server;
/** 32文字。見間違えやすい 0・O・1・I は使わない。16字で80ビット */
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", LONG = 16;

/** 新しいコード。4字ごとに区切って見せる */
export const newCode = (random: (n: number) => Uint8Array): string =>
  [...random(LONG)].map((b, i) => (i && i % 4 === 0 ? "-" : "") + LETTERS[b % 32]!).join("");
/** 打ち込まれたコードを、比べる形にそろえる。長さが違えば空 */
export const plainCode = (text: string): string => {
  const t = text.normalize("NFKC").toUpperCase().replace(/[^0-9A-Z]/g, "");
  return t.length === LONG ? t : "";
};

/** 日付（日本の時刻） */
export const dayOf = (now: number): string => new Date(now + 9 * 3600_000).toISOString().slice(0, 10);

/** 引き継ぎを、あと何秒待つか。0なら試せる */
export const waitLeft = (meta: Meta, from: string, now: number): number => Math.max(0, Math.ceil(((meta.tries[from]?.until ?? 0) - now) / 1000));
/** 間違えた。決めた回数から、待つ時間が倍に増える */
export function missed(meta: Meta, from: string, now: number): void {
  const n = (meta.tries[from]?.n ?? 0) + 1;
  meta.tries[from] = { n, until: n < S.wrong ? 0 : now + Math.min(S.waitMax, S.wait * 2 ** (n - S.wrong)) * 1000 };
}
export const joinedToday = (meta: Meta, from: string, now: number): number => (meta.joins[from]?.day === dayOf(now) ? meta.joins[from]!.n : 0);
/** 日が変わったら、もう要らない記録を捨てる。間違いは1日たてば忘れる */
export function sweep(meta: Meta, now: number): void {
  for (const [k, v] of Object.entries(meta.joins)) if (v.day !== dayOf(now)) delete meta.joins[k];
  for (const [k, v] of Object.entries(meta.tries)) if (v.until < now) delete meta.tries[k];
}

// ---- 使えない言葉。まねる名前（運営など）と、人を傷つける言葉
const ANYWHERE = [
  "うんえい", "運営", "管理者", "管理人", "かんりしゃ", "公式", "開発者", "admin", "gamemaster", "ゲームマスター",
  "きちがい", "気違い", "基地外", "ちんこ", "ちんぽ", "ちんちん", "まんこ", "おめこ", "せっくす", "ふぇら", "ざーめん", "れいぷ", "強姦", "ごうかん", "ちかん", "痴漢", "きんたま", "おっぱい", "しこしこ",
  "ころす", "殺", "死ね", "しねよ", "じさつ", "自殺", "めくら", "つんぼ", "かたわ", "びっこ", "ちょんこう", "しなじん", "えた非人", "土人", "ひとらー", "なちす",
  "fuck", "shit", "nigger", "nigga", "bitch", "penis", "vagina", "rape", "hitler", "nazi", "sex",
];
/** 短くて、ほかの言葉（シネマなど）にも入るので、名前の全部がこれのときだけ弾く */
const WHOLE = ["しね", "うんこ", "うんち", "くそ", "ばか", "あほ", "ぶす", "でぶ", "はげ", "かす", "ごみ", "えた", "ひにん", "ちょん", "しな", "くず", "きもい", "えろ", "まん", "null", "undefined", "cpu"];

/** 比べる形。全角と半角、大文字と小文字、カタカナとひらがな、間の記号をそろえる */
export const plain = (text: string): string => text.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[^\p{L}\p{N}]/gu, "");
const BAD = ANYWHERE.map(plain), BAD_WHOLE = new Set(WHOLE.map(plain));
/** 使える名前か（馬名と馬主名） */
export function clean(text: string): boolean {
  const t = plain(text), flat = t.replace(/ー/g, "");
  return !!t && ![t, flat].some(x => BAD_WHOLE.has(x) || BAD.some(b => x.includes(b)));
}

/** 馬主の名前。だめなときは理由、よければ空 */
export function ownerNameError(world: World, name: string): string {
  if (!name || [...name].length > 8) return "名前は8文字までです";
  if (!/^[\p{L}\p{N}ー・ ]+$/u.test(name)) return "名前に使えるのは、文字と数字だけです";
  if (!clean(name)) return "その名前は使えません";
  return world.owners.some(o => plain(o.name) === plain(name)) ? "その名前は、もう使われています" : "";
}
export const tidyName = (name: string): string => name.normalize("NFKC").replace(/\s+/g, " ").trim();
