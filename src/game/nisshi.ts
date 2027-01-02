// 牧場日誌：若駒の誕生と1歳の演出、牧場長の一言。馬の番号から毎回同じ答えを出すので、保存データには持たない。
// 隠す値（素質・気性・体質・成長）そのものは渡さない。渡すのは、絵の名前と一言だけ（2027-01-01、ユーザーの了承）
import { CONFIG } from "../config";
import type { Horse } from "../core/types";
import { soraKeiro } from "./data";
import { ataru, ENSHUTSU, ENSHUTSU_BY_ID, KOTEI, oyaMo, type Enshutsu } from "./enshutsu";
import { isG1 } from "./imyo/kata";
import { coatOf } from "./keiro";
import { monthAt } from "./koyomi";
import { absWeek, mix } from "./seed";
import type { Colt, Owner, World } from "./types";

const N = CONFIG.nisshi;
/** futsu=ふつうの記録、toku=特別な演出、okaeri=その馬がGⅠを勝った次の週、ayamari=演出の出なかった馬がGⅠを勝った次の週 */
export type Kind = "futsu" | "toku" | "okaeri" | "ayamari";
/** 日誌の1日。e=絵の名前、k=主役の毛色の番号、say・hint=牧場長の一言、oto=曲、pop=その週の準備の画面に出す */
export interface Page { year: number; week: number; kind: Kind; say: string; hint?: string; e: string; k: number; oto?: 1 | 2 | 3; pop: boolean }

const first = (month: number): number => { let w = 1; while (monthAt(w) !== month) w++; return w; };
const dice = (h: Horse, ...k: (string | number)[]): number => (mix(h.id, "nisshi", ...k) % 10007) / 10007;
const pick = (h: Horse, k: string, list: readonly string[]): string => list[Math.floor(dice(h, k) * list.length)]!;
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

const K: Record<string, number> = { 鹿毛: 0, 黒鹿毛: 1, 青鹿毛: 1, 青毛: 1, 栗毛: 2, 栃栗毛: 2, 芦毛: 3, 白毛: 4 };
const AKI = (): number => first(N.month.aki);
const ownerOf = (world: World, h: Horse): Owner | undefined => world.owners.find(o => h.ownerId === o.id || (o.colts ?? []).some(c => c.horse.id === h.id));
/** 特別な演出の1ページ。oya=父か母も同じ演出だったとき */
export const toku = (x: Enshutsu, k: number, oya?: string): Pick<Page, "kind" | "say" | "hint" | "e" | "k" | "oto"> => ({ kind: "toku", say: oya ? `${oya}${x.oya}` : x.say, hint: x.hint, e: x.id, k: KOTEI.has(x.id) ? 0 : k, oto: x.oto });

/** 1頭の日誌。古い順。got=手に入れた週（買った馬は、その前のことは書いていない） */
export function nisshiOf(world: World, c: Colt, o = ownerOf(world, c.horse)): Page[] {
  const h = c.horse, y = h.birthYear, now = absWeek(world), own = !c.price, from = own ? 0 : c.got ?? absWeek({ year: y + 1, week: AKI() });
  const k = K[coatOf(h)] ?? 0, ko = k === 3 ? 0 : Math.min(k, 2); // 芦毛は、生まれたときは別の色
  const out: Page[] = [], add = (year: number, month: number, pop: boolean, x: Enshutsu | undefined, futsu: string, e: string, color: number | string) => {
    const week = first(month), abs = absWeek({ year, week });
    if (abs > now || abs < from) return;
    out.push(x ? { year, week, ...toku(x, x.id[0] === "a" && k !== 4 ? ko : k, oyaMo(world, h, o, x.id)), pop } : { year, week, kind: "futsu", say: pick(h, futsu, FUTSU[futsu]!), e: `${e}-${color}`, k: 0, pop });
  };
  const haha = h.damId ? K[world.horses[h.damId] ? coatOf(world.horses[h.damId]!) : soraKeiro(h.damId)] ?? 0 : 0;
  const u = h.health < N.weak ? "yowai" : h.temper === "素直" ? "ottori" : h.temper === "ふつう" ? "soba" : "genki";
  add(y, N.month.umare, true, own ? ataru(world, h, o, "a") : undefined, u, u, `${Math.min(haha, 3)}${ko}`);
  add(y, N.month.aki, false, undefined, "aki", "aki", Math.min(k, 3));
  add(y + 1, N.month.umare, false, undefined, "haru", "haru", k);
  // 1歳の特別な演出は、その絵の季節に1つだけ。買った馬は、来たあとの季節の物から選ぶ
  let kara = 1; while (kara <= 12 && absWeek({ year: y + 1, week: first(kara) }) < from) kara++;
  const x = ataru(world, h, o, "b", kara), a = h.pref < N.ushiro ? "ushiro" : h.growth === "遅め" || h.growth === "晩成" ? "osoi" : "nakama";
  if (x && x.tsuki < N.month.aki) add(y + 1, x.tsuki, true, x, "", "", 0);
  add(y + 1, N.month.aki, !x || x.tsuki === N.month.aki, x?.tsuki === N.month.aki ? x : undefined, a, a, k);
  if (x && x.tsuki > N.month.aki && x.tsuki < N.month.fuyu) add(y + 1, x.tsuki, true, x, "", "", 0);
  add(y + 1, N.month.fuyu, !x || x.tsuki === N.month.fuyu, x?.tsuki === N.month.fuyu ? x : undefined, "fuyu", "fuyu", k);
  return out;
}

/** 入厩したあとの馬の日誌 */
const mukashi = (world: World, h: Horse, o: Owner): Page[] => nisshiOf(world, { horse: h, price: h.price ?? 0, sire: "", year: h.birthYear + 2, ...(h.got && { got: h.got }) }, o);
const aiba = (world: World, o: Owner): Horse[] => Object.values(world.horses).filter(h => h.ownerId === o.id && h.kind === "player");

export interface Ato { id: string; name: string; sex: Horse["sex"]; birthYear: number; coat: string; p: Page }
/** 初めてGⅠを勝った次の週に、牧場長が話すこと。演出の出た馬は同じ場所で、出なかった馬は日誌を直す。ここ数週の分だけ */
export function atoView(world: World, no = 0): Ato[] {
  const o = world.owners[no], now = absWeek(world); if (!o) return [];
  return aiba(world, o).flatMap(h => {
    const g1 = h.records.filter(r => r.place === 1 && isG1(r)).map(r => absWeek(r)), abs = Math.min(...g1) + 1;
    if (!g1.length || abs > now || abs < now - N.ato) return [];
    const list = mukashi(world, h, o), x = list.find(p => p.kind === "toku"), at = { year: abs > now - world.week ? world.year : world.year - 1, week: 0 };
    at.week = abs - absWeek({ year: at.year, week: 0 });
    const p: Page = x ? { ...at, kind: "okaeri", say: x.e[0] === "a" ? "ここで生まれたんです。この場所で" : "あの日も、ここだったんです。この場所で", e: x.e, k: x.k, oto: 3, pop: true }
      : { ...at, kind: "ayamari", say: "日誌に「元気です」としか書いていないんです。直しておきます", e: list[0]?.e ?? `nakama-${K[coatOf(h)] ?? 0}`, k: 0, oto: 3, pop: true };
    return [{ id: h.id, name: h.name, sex: h.sex, birthYear: h.birthYear, coat: coatOf(h), p }];
  });
}

/** 事務所の壁の額。まだ見ていない物は、名前を出さず手がかりだけ */
export interface Gaku { id: string; te: string; name?: string; uma?: string; p?: Page }
export function kabeView(world: World, no = 0): Gaku[] {
  const o = world.owners[no], mita = new Map<string, Gaku>(); if (!o) return [];
  for (const [h, list] of [...aiba(world, o).map(h => [h, mukashi(world, h, o)] as const), ...(o.colts ?? []).map(c => [c.horse, nisshiOf(world, c, o)] as const)])
    for (const p of list) if (p.kind === "toku" && !mita.has(p.e)) mita.set(p.e, { id: p.e, te: ENSHUTSU_BY_ID.get(p.e)!.te, name: ENSHUTSU_BY_ID.get(p.e)!.name, uma: `${h.name || "まだ名前のない子"}　${p.year}年`, p });
  return ENSHUTSU.map(x => mita.get(x.id) ?? { id: x.id, te: x.te });
}
