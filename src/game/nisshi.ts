// 牧場日誌：若駒の誕生と1歳の演出、牧場長の一言。馬の番号から毎回同じ答えを出すので、保存データには持たない。
// 隠す値（素質・気性・体質・成長）そのものは渡さない。渡すのは、絵の名前・題名・一言だけ（2027-01-01、ユーザーの了承）
import { CONFIG } from "../config";
import type { Horse, StatKey } from "../core/types";
import { soraKeiro } from "./data";
import { total } from "../core/horse";
import { count, g1Count, gr } from "./imyo/kata";
import { coatOf } from "./keiro";
import { MEIBA_BY_ID } from "./kettou";
import { monthAt } from "./koyomi";
import { absWeek, mix } from "./seed";
import type { Colt, World } from "./types";

const N = CONFIG.nisshi;
/** 特別な演出の種類 */
export type Toku = "yoake" | "hoshi" | "inazuma" | "mangetsu" | "sakura" | "kanmuri" | "sento" | "yuhi" | "kogarashi" | "ame" | "natsu" | "yuki";
export type EKind = Toku | "futsu";
/** 日誌の1日。dan=0 ふつう・1 銀・2 金・3 虹、e=絵の名前、iro=流れ星の色（一芸の力）、pop=その週の準備の画面に出す */
export interface Page { year: number; week: number; kind: EKind; dan: 0 | 1 | 2 | 3; title: string; say: string; e: string; iro?: StatKey; pop: boolean }

const first = (month: number): number => { let w = 1; while (monthAt(w) !== month) w++; return w; };
const dice = (h: Horse, ...k: (string | number)[]): number => (mix(h.id, "nisshi", ...k) % 10007) / 10007;
const pick = (h: Horse, k: string, list: readonly string[]): string => list[Math.floor(dice(h, k) * list.length)]!;
const danOf = (v: number, line: readonly number[]): 0 | 1 | 2 | 3 => (v >= line[2]! ? 3 : v >= line[1]! ? 2 : v >= line[0]! ? 1 : 0);

const TITLE: Record<Toku, readonly [string, string, string]> = {
  yoake: ["白銀の朝", "黄金の夜明け", "虹の夜明け"], hoshi: ["流れ星", "流れ星", "流れ星"], inazuma: ["稲妻の夜", "稲妻の夜", "稲妻の夜"], mangetsu: ["満月", "満月", "満月"], sakura: ["桜吹雪", "桜吹雪", "桜吹雪"], kanmuri: ["星の冠", "星の冠", "星の冠"],
  sento: ["先頭の景色", "先頭の景色", "先頭の景色"], yuhi: ["夕陽の独走", "夕陽の独走", "夕陽の独走"], kogarashi: ["木枯らし", "木枯らし", "木枯らし"], ame: ["雨を裂く", "雨を裂く", "雨を裂く"], natsu: ["ひと夏の成長", "ひと夏の成長", "ひと夏の成長"], yuki: ["初雪の朝", "初雪の朝", "初雪の朝"],
};
/** 牧場長の一言（銀・金・虹） */
const SAY: Record<Exclude<Toku, "hoshi">, readonly [string, string, string]> = {
  yoake: ["いい顔をした子です。将来が楽しみですよ", "立ち上がった瞬間、牧場の空気が変わりました", "長くこの仕事をしていますが、こんな子は初めてです"],
  inazuma: ["元気が良すぎて、手を焼きそうです", "近寄ると耳を伏せます。大物はこれくらいでないと", "手がつけられません。でも、目が離せないんです"],
  mangetsu: ["あわてずに待ちましょう。伸びる子です", "いまは細くても、古馬になって化けますよ", "5歳、6歳でいちばん強くなる。そんな気がします"],
  sakura: ["丈夫そうな子で、ひと安心です", "骨がしっかりしています。長く走れますよ", "こんなに体の強い子は、めったにいません"],
  kanmuri: ["父も母も重賞を勝った馬です。期待しましょう", "GⅠ馬どうしの子です。牧場中がそわそわしています", "とんでもない血統です。預かる手がふるえます"],
  sento: ["追いかけっこでは、いつも前にいます", "並ばれると、もうひと伸びするんです", "ほかの子が、追うのをやめてしまいました"],
  yuhi: ["よく走るのに、息が乱れません", "みんなが休んでも、日が落ちるまで止まりません", "3000mを走る姿が、もう見えます"],
  kogarashi: ["動き出しの速さに驚かされます", "一歩で、ほかの子を置き去りにします", "目で追ったときには、もういませんでした"],
  ame: ["雨の日でも、休もうとしません", "びしょ濡れになっても、前を譲らないんです", "どんな日でも、最後まで走り抜きます"],
  natsu: ["春とは見違えました", "春とは別の馬です。すぐにでも競馬に使えそうです", "もう古馬のような体です。2歳の夏が待てません"],
  yuki: ["人の言うことを、よく聞く子です", "雪に驚く仲間を、あの子が落ち着かせていました", "教えることが、もう残っていないくらいです"],
};
const HOSHI: Record<StatKey, readonly [string, string, string]> = {
  speed: ["もう駆け出しました。脚が速くなりそうです", "母馬が追いつくのに苦労しています", "目を離したら、もう放牧地の端にいました"],
  stamina: ["一日じゅう動き回っています", "いくら走っても、息が乱れません", "疲れるということを、知らないようです"],
  burst: ["ばねのある歩き方をします", "はじけるように跳ぶんです。ばねが違います", "あの一歩を、早く競馬場で見たいですね"],
  guts: ["転んでも、すぐに立ち上がります", "母のそばを取られると、必ず取り返しに行きます", "負けん気の強さは、もう古馬なみです"],
  power: ["脚の太い、がっしりした子です", "踏み込むたびに、土が深くえぐれます", "生まれたばかりとは思えない力です"],
};
const FUTSU: Record<string, readonly string[]> = {
  soba: ["無事に生まれました。母のそばを離れません", "母子ともに元気です", "まだ分かりませんが、私は好きな馬です"],
  genki: ["もう、ひとりで歩き回っています", "好奇心の強い子です。何にでも近づいていきます", "母が呼んでも、なかなか戻ってきません"],
  ottori: ["おっとりした子です", "人が近づいても、落ち着いています", "よく飲んで、よく眠ります"],
  yowai: ["まだ線が細いので、そばで見ています", "少し小さめですが、これからですよ", "無理をさせずに、ゆっくり育てます"],
  aki: ["乳離れも済んで、よく食べています", "ひとりでも、しっかり歩いています", "ずいぶん馬らしくなってきました"],
  haru: ["1歳になりました。体重も順調です", "冬を越して、背が伸びました", "春の草を、おいしそうに食べています"],
  nakama: ["仲間とうまくやっています。体重も順調です", "この秋で、体がしっかりしてきました", "ほかの子と、よく一緒にいます"],
  ushiro: ["いつも後ろからついていきます。控える競馬が合いそうです", "群れの後ろが好きなようです", "あわてずに、後ろから見ている子です"],
  osoi: ["まだ子どもっぽいですが、あわてなくて大丈夫です", "ゆっくり育っています。待ちましょう", "体つきは、まだこれからです"],
  fuyu: ["よく食べます。この冬で、もうひと回り大きくなりますよ", "寒くても元気です", "冬毛が伸びて、ふっくらしてきました"],
};

const stats = (h: Horse) => Object.entries(h.peak) as [StatKey, number][];
/** 重賞とGⅠの勝ち数。公になっている成績だけを見る */
function kachi(world: World, id?: string): [number, number] {
  if (!id) return [0, 0];
  const h = world.horses[id], m = MEIBA_BY_ID.get(id);
  if (h?.ichi) return [h.ichi.g, h.ichi.g1];
  if (m) return [1, m.g1eq];
  const w = h?.records.filter(r => r.place === 1) ?? [];
  return [count(w, gr), g1Count(w)];
}
/** この牝馬の、ゲームの中での初めての子か */
const uigo = (world: World, h: Horse): boolean => ![...Object.values(world.horses), ...world.owners.flatMap(o => (o.colts ?? []).map(c => c.horse))].some(x => x.damId === h.damId && x.id !== h.id && /^f\d/.test(x.id) && x.birthYear < h.birthYear);

/** 生まれた週に当てはまる演出 */
function atUmare(world: World, h: Horse): [Toku, number, StatKey?][] {
  const v = total(h.peak), [top, max] = stats(h).reduce((a, b) => (b[1] > a[1] ? b : a)), late = h.growth === "遅め" || h.growth === "晩成", hard = h.temper === "激しい" || h.temper === "気分屋";
  const s = kachi(world, h.sireId), d = kachi(world, h.damId), kan = s[1] >= N.kan && d[1] >= N.kan ? 3 : s[1] && d[1] ? 2 : s[0] && d[0] ? 1 : 0;
  return [["yoake", danOf(v, N.yoake)], ["hoshi", danOf(max, N.hoshi), top], ["inazuma", hard ? danOf(Math.max(h.peak.burst, h.peak.guts), N.inazuma) : 0], ["mangetsu", late ? danOf(v + (h.long ? N.long : 0), N.mangetsu) : 0],
    ["sakura", danOf(h.health, N.sakura)], ["kanmuri", kan && uigo(world, h) ? kan : 0]];
}
/** 1歳の秋に当てはまる演出 */
function atAki(h: Horse): [Toku, number, StatKey?][] {
  const v = total(h.peak), early = h.growth === "早熟" || h.growth === "早め";
  return [["sento", danOf(v, N.yoake)], ["yuhi", danOf(h.peak.stamina, N.yuhi)], ["kogarashi", danOf(h.peak.burst, N.kogarashi)], ["ame", danOf(h.peak.guts, N.ame)], ["natsu", early ? danOf(v, N.natsu) : 0]];
}
/** いちばん珍しい1つ。同じ段なら、前に出たのと違う意味の物、並びの前の物 */
const best = (list: [Toku, number, StatKey?][], not?: Toku) => list.filter(x => x[1]).sort((a, b) => b[1] - a[1] || +(a[0] === not) - +(b[0] === not))[0];

/** 色の違いが見えない夜や逆光の絵は、毛色ごとに分けない */
const YORU = new Set<Toku>(["yoake", "hoshi", "inazuma", "mangetsu", "kanmuri", "yuhi"]);
/** 特別な演出の題名・一言・絵。k=毛色の番号 */
export const toku = (kind: Toku, dan: 1 | 2 | 3, k: number, iro?: StatKey): Pick<Page, "kind" | "dan" | "title" | "say" | "e" | "iro"> =>
  ({ kind, dan, title: TITLE[kind][dan - 1]!, say: (kind === "hoshi" ? HOSHI[iro!] : SAY[kind])[dan - 1]!, e: YORU.has(kind) ? kind : `${kind}-${k}`, ...(kind === "hoshi" && { iro }) });

const K: Record<string, number> = { 鹿毛: 0, 黒鹿毛: 1, 青鹿毛: 1, 青毛: 1, 栗毛: 2, 栃栗毛: 2, 芦毛: 3, 白毛: 4 };
/** 1頭の日誌。古い順。got=手に入れた週（買った馬は、その前のことは書いていない） */
export function nisshiOf(world: World, c: Colt): Page[] {
  const h = c.horse, y = h.birthYear, now = absWeek(world), own = !c.price, from = own ? 0 : c.got ?? absWeek({ year: y + 1, week: first(N.month.aki) });
  const k = K[coatOf(h)] ?? 0, ko = k === 3 ? 0 : Math.min(k, 2); // 芦毛は、生まれたときは別の色
  const out: Page[] = [], add = (year: number, month: number, pop: boolean, x: ReturnType<typeof best>, futsu: string, e: string, color: number | string) => {
    const week = first(month), abs = absWeek({ year, week });
    if (abs > now || abs < from) return;
    const [kind, dan, iro] = x ?? [];
    out.push(kind ? { year, week, ...toku(kind, dan as 1 | 2 | 3, kind === "sakura" ? ko : k, iro), pop }
      : { year, week, kind: "futsu", dan: 0, title: "", say: pick(h, futsu, FUTSU[futsu]!), e: `${e}-${color}`, pop });
  };
  const umare = dice(h, "umare") < N.rate ? best(atUmare(world, h)) : undefined;
  const haha = h.damId ? K[world.horses[h.damId] ? coatOf(world.horses[h.damId]!) : soraKeiro(h.damId)] ?? 0 : 0;
  const u = h.health < N.weak ? "yowai" : h.temper === "素直" ? "ottori" : h.temper === "ふつう" ? "soba" : "genki";
  add(y, N.month.umare, true, umare, u, u, `${Math.min(haha, 3)}${ko}`);
  add(y, N.month.aki, false, undefined, "aki", "aki", Math.min(k, 3));
  add(y + 1, N.month.umare, false, undefined, "haru", "haru", k);
  const aki = best(atAki(h), umare && ONAJI[umare[2] ?? umare[0]]), a = h.pref < N.ushiro ? "ushiro" : h.growth === "遅め" || h.growth === "晩成" ? "osoi" : "nakama";
  add(y + 1, N.month.aki, true, aki, a, a, k);
  const yuki = !aki && h.temper === "素直" ? danOf(total(h.peak), N.yuki) : 0;
  add(y + 1, N.month.fuyu, true, yuki ? ["yuki", yuki] : undefined, "fuyu", "fuyu", k);
  return out;
}
/** 生まれたときの演出と、同じことを言う1歳の演出 */
const ONAJI: Partial<Record<string, Toku>> = { yoake: "sento", stamina: "yuhi", burst: "kogarashi", guts: "ame" };
