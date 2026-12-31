// 厩舎からの言葉：疲れ4段、成長6段、脚部不安、体質の変化、休養の相談。数字は言わず、言葉だけで伝える
import { CONFIG } from "../config";
import { exactAge, healthNow, healthStep, tsukareStep } from "../core/ikusei";
import { growthCurve, growthLine } from "../core/horse";
import type { Horse } from "../core/types";
import { absWeek, mix } from "./seed";
import type { World } from "./types";

export const TSUKARE = [
  ["馬房で元気いっぱいです。", "はつらつとしています。いつでも走れます。", "毛づやもよく、動きが軽いです。"],
  ["変わりありません。", "落ち着いて過ごしています。", "いつもどおりの様子です。"],
  ["飼葉を少し残しています。", "少し疲れが見えます。", "動きがいつもより重いです。"],
  ["休ませてください。", "だいぶ疲れています。今は休ませたいです。", "疲れが抜けていません。無理はさせられません。"],
];
/** 上の4段の短い言い方 */
export const TSUKARE_FUDA = ["残っていない", "ふつう", "少しある", "たまっている"];
export const SEICHO = {
  early: ["早くから走れそうな馬です。", "仕上がりの早そうな体つきです。", "若いうちから動けそうです。"],
  normal: ["ふつうに育っていきそうな馬です。", "3歳から4歳にかけて、力をつけそうです。", "あせらず進めれば、順調に育ちそうです。"],
  late: ["じっくり育てたい馬です。", "良くなるのは、まだ先になりそうです。", "長い目で見てあげたい馬です。"],
  young: ["体がまだ緩いですね。", "まだ体を持て余しています。", "しっかりしてくるのは、これからです。"],
  growing: ["使うごとに良くなっています。", "ひと走りごとに力をつけています。", "体に厚みが出てきました。"],
  peak: ["本格化しました。今がいちばんです。", "体も気持ちも充実しています。", "今が走りごろです。"],
  long: ["この年でも、まだ良くなっています。", "年を重ねても、衰えを感じさせません。", "まだまだ力をつけています。"],
  fade: ["前ほどの勢いがありません。", "若いころのようには、いかなくなってきました。", "動きが少し落ち着いてきました。"],
};
export const ASHI = ["脚元に少し熱があります。大事を取りますか？", "脚元が気になります。少し休ませますか？", "歩き方に少し硬さがあります。様子を見ますか？"];
export const TAISHITSU = ["体がしっかりしてきました。もう少し間隔を詰められそうです。", "丈夫になってきました。続けて使っても、こたえなくなっています。", "体に芯が入りました。疲れの抜けも早くなっています。"];
export const KEGA = ["{k}で休んでいます。戻るまで、あと{w}週ほどです。", "{k}の治療をしています。あと{w}週ほどかかりそうです。", "{k}ですが、落ち着いています。あと{w}週ほど休ませます。"];
export const KYUYO = ["牧場でゆっくり休んでいます。あと{w}週で戻ります。", "のんびり過ごしています。戻るのは{w}週あとです。", "牧場でくつろいでいます。あと{w}週休ませます。"];
export const KYUSHI = ["休止中です。いつでも始められます。", "休止しています。今のまま待っています。", "休止中です。声がかかるのを待っています。"];
export const ASHI_AFTER = ["脚元には、まだ気をつけたいです。", "脚元の様子を、毎日見ています。", "脚元に無理をかけないようにしています。"];
export const SODAN = {
  leg: ASHI,
  big: ["大きなレースを走りました。少し休ませますか？", "ここまでよく頑張りました。ひと息入れますか？", "大一番のあとです。休みを取りますか？"],
  tired: ["疲れが見えます。休ませますか？", "疲れが抜けきりません。ひと息入れますか？", "少し使いすぎたかもしれません。休みを取りますか？"],
  summer: ["暑さがこたえているようです。夏は休ませますか？", "この暑さです。涼しくなるまで休ませますか？", "夏の間は、無理をさせないほうがよさそうです。休みますか？"],
};

export const say = (words: string[], ...seed: (string | number)[]): string => words[mix(...seed) % words.length]!;

/** 疲れの言葉 */
export const tsukareText = (world: World, h: Horse): string => say(TSUKARE[tsukareStep(h.fatigue)]!, h.id, absWeek(world), "tsukare");

export type Stage = "young" | "growing" | "peak" | "long" | "fade";
/** 今の成長の段 */
export function stageOf(h: Horse, year: number, week: number): Stage {
  const g = CONFIG.growth.types[h.growth]!, age = exactAge(h, year, week), curve = growthCurve(h.growth, age, h.long);
  if (age < g.peak) return curve < CONFIG.ikusei.young ? "young" : "growing";
  return curve < CONFIG.ikusei.fade ? "fade" : h.long && age > g.peak + g.plain[0] ? "long" : "peak";
}
export const seichoText = (h: Horse, year: number, week: number): string => { const s = stageOf(h, year, week); return say(SEICHO[s], h.id, s); };

/** 買うときの見立て。決まった割合で外れる（育成厩舎で外れにくくなる） */
export function mitateText(h: Horse, miss: number = CONFIG.ikusei.misread): string { return say(SEICHO[mitateKata(h, miss)], h.id, "mitate-text"); }
/** 見立てた成長の早さ（文と同じ） */
export function mitateKata(h: Horse, miss: number = CONFIG.ikusei.misread): "early" | "normal" | "late" {
  const all = ["early", "normal", "late"] as const, u = (mix(h.id, "mitate") % 10007) / 10007, at = all.indexOf(growthLine(h.growth));
  return u < miss ? all[at === 1 ? (mix(h.id, "side") % 2) * 2 : 1]! : all[at]!;
}

/** 体質の段が上がってから4週のあいだ伝える言葉 */
export function taishitsuText(world: World, h: Horse): string {
  const abs = absWeek(world), step = (a: number) => healthStep(healthNow(h, a));
  return step(abs) < step(abs - 4) ? say(TAISHITSU, h.id, "taishitsu") : "";
}
