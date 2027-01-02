// 若駒の特別な演出28種：絵の番号・名前・牧場長の一言と、出る条件。
// 名前と te（手がかり）が出るのは「事務所の壁」だけ。say=出来事の話、hint=能力をぼかして伝える話、oya=父か母も同じ演出だったときの話（say の代わり。頭に「父親」「母親」が付く）
// 絵は public/umare/<id>-1〜3（作り方は tools/umare/README.md）。数字は 2027-01-02 にユーザーが選んだ案の条件で、config.ts の nisshi
import { CONFIG } from "../config";
import type { Horse, StatKey } from "../core/types";
import { total } from "../core/horse";
import { g1Count, gr, N as sono } from "./imyo/kata";
import { coatOf } from "./keiro";
import { SANKAN } from "./seiseki";
import type { Owner, World } from "./types";

const J = CONFIG.nisshi.j;
export interface Enshutsu { id: string; name: string; te: string; /** 出る月。誕生はどれも4月 */ tsuki: number; /** 曲：1静か 2力強い 3あたたかい */ oto: 1 | 2 | 3; say: string; hint: string; oya: string }
/** めずらしい順。いくつも当てはまるときは、上の物だけ出す。a〜=誕生、b〜=1歳 */
export const ENSHUTSU: readonly Enshutsu[] = [
  { id: "a10", name: "赤い空", te: "空の赤い夜に", tsuki: 4, oto: 2, say: "言葉が出ません。空にも、この子にも", hint: "比べる馬が、思いつかないんです", oya: "が生まれた夜も、空が赤くなったんです" },
  { id: "a20", name: "あの日の2頭", te: "古い写真の2頭に", tsuki: 4, oto: 2, say: "あの日の続きが、ここから始まるんですね", hint: "2頭ぶんの夢を、しょって立つ子です", oya: "が生まれた夜も、古い写真を引っぱり出したんです" },
  { id: "a2", name: "地鳴り", te: "群れの集まる朝に", tsuki: 4, oto: 2, say: "馬には分かるんでしょうね。だれが来たのか", hint: "牧場の歴史が、変わるかもしれませんよ", oya: "のときも、群れがここに集まったんです" },
  { id: "a22", name: "三つ星", te: "星の並ぶ夜に", tsuki: 4, oto: 1, say: "欲ばりかもしれませんが、三つ願ってしまいました", hint: "3つそろえる話は、まだ早いですよね", oya: "が生まれた夜も、三つ星がきれいでした" },
  { id: "a7", name: "父の面影", te: "父を思い出す朝に", tsuki: 4, oto: 3, say: "思わず、父親の名前を呼んでしまいました", hint: "あの日の続きを、見せてくれるかもしれません", oya: "のときも、そのまた父親の名前を呼んだものです" },
  { id: "a9", name: "額の三日月", te: "細い月の夜に", tsuki: 4, oto: 1, say: "三日月は、これから満ちていく月ですからね", hint: "人には素直なのに、馬どうしだとゆずらないんです", oya: "が生まれた夜も、三日月が出ていました" },
  { id: "a23", name: "白くなる子", te: "黒く生まれた子に", tsuki: 4, oto: 1, say: "白くなるころには、どこまで行っているでしょうね", hint: "もう、まわりの馬が一目置いているんですよ", oya: "も、生まれたときは真っ黒だったんです" },
  { id: "a1", name: "停電の夜", te: "停電の夜に", tsuki: 4, oto: 1, say: "町じゅうの灯りが、あの子を待っていたみたいでした", hint: "この子には大きな舞台が似合う気がするんです", oya: "が生まれた夜も、こうして灯りが消えたんです" },
  { id: "a12", name: "雪の下の花", te: "雪の下をのぞくと", tsuki: 4, oto: 1, say: "雪を割って咲く花です", hint: "か弱く見えて、芯はだれより強い子です", oya: "のときも、最初に見つけたのがこの花でした" },
  { id: "a4", name: "北へ帰る白鳥", te: "白鳥の帰る空に", tsuki: 4, oto: 1, say: "白鳥は何千kmも飛ぶんだそうです", hint: "この子も長い旅が似合いそうです", oya: "が生まれた夜も、白鳥が通っていきました" },
  { id: "a6", name: "星の水面", te: "嵐のあとの夜に", tsuki: 4, oto: 1, say: "嵐のほうが、遠慮したんでしょう", hint: "静かな馬ほど、走ると変わるものです", oya: "が生まれた夜も、水が鏡みたいでした" },
  { id: "a25", name: "母より前", te: "初めての放牧の日に", tsuki: 4, oto: 3, say: "母親のほうが、ついていくのに必死です", hint: "だれかの後ろを走る姿が、想像できません", oya: "も、自分の母親より前を走っていました" },
  { id: "a26", name: "同じ夜に", te: "同じ夜の2頭に", tsuki: 4, oto: 2, say: "片方が鳴くと、もう片方も必ず鳴くんです", hint: "どちらも、相手にだけは負けたくないみたいです", oya: "にも、同じ夜に生まれた相手がいたんです" },
  { id: "a17", name: "同じ目", te: "暗い馬房の奥に", tsuki: 4, oto: 1, say: "ええ、間違いなく親子です", hint: "あれは、負けるのが何よりきらいな目です", oya: "の目も、暗がりでこうして光っていました" },
  { id: "a3", name: "なごり雪", te: "4月の雪の日に", tsuki: 4, oto: 3, say: "遅れて来るものも、いいものですね", hint: "何年か先の話を、したくなる子なんです", oya: "が生まれた年も、4月に雪が降りました" },
  { id: "a24", name: "霧の足音", te: "霧の朝に", tsuki: 4, oto: 2, say: "気がついたら、みんなあの子の背中を見ていました", hint: "ねらいを定めてからが、速いんです", oya: "も、霧の中をいちばん後ろから来る子でした" },
  { id: "b6", name: "ボスとにらみ合う", te: "霧の林のふちで", tsuki: 9, oto: 2, say: "にらみ合って、10分は動きませんでした", hint: "あきらめる、という顔をしたことがありません", oya: "も、ここでボスとにらみ合ったんです" },
  { id: "b7", name: "あなただけに", te: "あなたが来たときに", tsuki: 10, oto: 3, say: "その手を、だれにも見せたことのない顔で待っていましたよ", hint: "認めた相手にしか、本当の姿を見せないようです", oya: "も、あなたにしか甘えない馬でした" },
  { id: "b19", name: "柵ごしの母", te: "柵の向こうに", tsuki: 7, oto: 3, say: "母親が本気で走るのを、久しぶりに見ました", hint: "昔の母親を、もう一度見ているようです", oya: "も、柵ごしに母親と走っていました" },
  { id: "b18", name: "群れが動かない", te: "夜明けの丘に", tsuki: 8, oto: 3, say: "王様というのは、こういうものなんでしょうね", hint: "強い馬ほど、静かなものですよ", oya: "が歩くと、やっぱり群れがついていきました" },
  { id: "b10", name: "立てなかった子", te: "群れの先頭に", tsuki: 9, oto: 3, say: "倒れるたびに立とうとした子です", hint: "細い体のどこに、あんな力があるんでしょうね", oya: "も、最初は立てなかったんです" },
  { id: "b11", name: "波打ちぎわ", te: "海ぞいの朝に", tsuki: 11, oto: 2, say: "重い砂を、重いと思っていないようですね", hint: "足を取られる所ほど、すいすい進むんですよ", oya: "も、この浜を走るのが好きでした" },
  { id: "b5", name: "古馬を追う", te: "調教コースのわきで", tsuki: 10, oto: 2, say: "相手は3歳ですよ。向こうの乗り役が二度見していました", hint: "来年の夏が、もう待ち遠しいんです", oya: "も、1歳のころから古馬を追いかけていました" },
  { id: "b24", name: "空をこえる", te: "雨上がりの放牧地に", tsuki: 6, oto: 2, say: "空を飛んだように見えたのは、私だけでしょうか", hint: "ここだと決めたときの一歩が、ちがうんです", oya: "も、同じ水たまりを跳んだんです" },
  { id: "b1", name: "花火を見上げる", te: "夏祭りの夜に", tsuki: 8, oto: 2, say: "大歓声の中でも、この子なら大丈夫です", hint: "にぎやかな場所を、楽しめる子だと思います", oya: "も、花火の夜にひとりで空を見ていました" },
  { id: "b8", name: "おけを空にする", te: "夕飼いの時間に", tsuki: 11, oto: 1, say: "おかわり、という顔をしています", hint: "寒い日も暑い日も、顔色ひとつ変えないんです", oya: "も、おけを空にする名人でした" },
  { id: "b3", name: "列車と並ぶ", te: "列車の通る夕方に", tsuki: 6, oto: 2, say: "運転士さんが、汽笛を鳴らしてくれました", hint: "風を切る音が、ほかの子とちがうんですよ", oya: "も、よくあの列車と走っていたんです" },
  { id: "b2", name: "雪の上の輪", te: "初雪の朝に", tsuki: 12, oto: 1, say: "まだ走り足りない、という顔をしています", hint: "朝ごはんのあと、また走りに行きましたよ", oya: "も、初雪の朝に輪を描いていました" },];
/** 主役が1頭に決まらない絵と、毛色の決まった絵。毛色は変えない */
export const KOTEI: ReadonlySet<string> = new Set(["a2", "a20", "a23", "b7"]);
export const ENSHUTSU_BY_ID = new Map(ENSHUTSU.map(x => [x.id, x]));

/** 勝ち鞍を見るのは、その子が生まれるまで（あとの活躍で、昔の演出が変わらないように） */
const made = (p: Horse | undefined, h: Horse) => (p?.records ?? []).filter(r => r.year < h.birthYear);
const kachi = (p: Horse | undefined, h: Horse) => made(p, h).filter(r => r.place === 1);
const sankan = (p: Horse | undefined, h: Horse): boolean => { const w = kachi(p, h); return SANKAN.some(s => w.some(a => s.every(n => w.some(b => b.year === a.year && sono(b.name) === sono(n))))); };
/** 同じ重賞で、2頭が1着と2着 */
const wantsu = (a: Horse | undefined, b: Horse | undefined, h: Horse): boolean => { const y = made(b, h); return made(a, h).some(r => gr(r) && (r.place === 1 || r.place === 2) && y.some(q => q.raceId === r.raceId && q.year === r.year && q.week === r.week && q.place === 3 - r.place!)); };
/** 同じ年に、この牧場で生まれた子（売った子や手放した子は数えない） */
const douki = (world: World, o: Owner | undefined, h: Horse): Horse[] => !o ? [] : [...(o.colts ?? []).filter(c => !c.price).map(c => c.horse), ...Object.values(world.horses).filter(x => x.ownerId === o.id && !x.price && /^f\d/.test(x.id))].filter(x => x.birthYear === h.birthYear);

/** 当てはまる演出を、めずらしい順に1つ。kara〜made=出せる月の範囲（買った馬は、来る前の月を除く） */
export function ataru(world: World, h: Horse, o: Owner | undefined, toki: "a" | "b", kara = 1): Enshutsu | undefined {
  const p = h.peak, v = total(p), sire = h.sireId ? world.horses[h.sireId] : undefined, dam = h.damId ? world.horses[h.damId] : undefined, mine = (x?: Horse) => !!o && x?.kind === "player" && x.ownerId === o.id;
  const te = (...t: Horse["temper"][]) => t.includes(h.temper), ge = (k: StatKey, n: number) => p[k] >= n, ara = te("激しい", "気分屋"), g1 = (x?: Horse) => g1Count(kachi(x, h));
  const ok: Record<string, () => boolean> = {
    a10: () => v >= J.saikou && Math.max(...Object.values(p)) >= J.a10,
    a20: () => v >= J.oya && wantsu(sire, dam, h),
    a2: () => v >= J.saikou,
    a22: () => v >= J.oya && (sankan(sire, h) || sankan(dam, h)),
    a7: () => v >= J.oya && mine(sire) && g1(sire) >= 1 && coatOf(sire!) === coatOf(h),
    a9: () => te("素直") && ge("burst", J.a9) && ge("guts", J.a9),
    a23: () => coatOf(h) === "芦毛" && v >= J.oya,
    a1: () => v >= J.a1,
    a12: () => h.health < J.a12 && v >= J.takame,
    a4: () => ge("stamina", J.stamina) && h.aptitude.maxDistance >= J.a4,
    a6: () => te("素直") && v >= J.a6,
    a25: () => h.pref >= J.a25 && ge("speed", J.takame),
    a26: () => { const d = v >= J.oya ? douki(world, o, h).filter(x => total(x.peak) >= J.oya).sort((a, b) => (a.id < b.id ? -1 : 1)) : []; return d.length > 1 && d[0]!.id === h.id; }, // 2頭で1つの演出。初めの1頭に出す
    a17: () => ara && Math.max(p.burst, p.guts) >= J.a17,
    a3: () => (h.growth === "遅め" || h.growth === "晩成") && v >= J.takame,
    a24: () => h.pref < J.a24 && ge("burst", J.takame),
    b6: () => h.sex === "male" && ge("guts", J.b6),
    b7: () => ara && v >= J.takame,
    b19: () => v >= J.b19 && mine(dam) && kachi(dam, h).some(gr),
    b18: () => te("素直", "ふつう") && v >= J.b18,
    b10: () => h.health < J.b10 && ge("guts", J.takame),
    b11: () => h.aptitude.dirt >= J.dirt && ge("power", J.b11),
    b5: () => (h.growth === "早熟" || h.growth === "早め") && v >= J.takame,
    b24: () => ge("burst", J.b24),
    b1: () => te("素直", "前向き") && ge("guts", J.b1),
    b8: () => h.health >= J.b8,
    b3: () => ge("speed", J.b3),
    b2: () => ge("stamina", J.stamina),
  };
  return ENSHUTSU.find(x => x.id[0] === toki && x.tsuki >= kara && ok[x.id]!());
}
/** 父か母が自分の元愛馬で、同じ演出が出ていたか */
export function oyaMo(world: World, h: Horse, o: Owner | undefined, id: string): "父親" | "母親" | undefined {
  for (const [q, name] of [[h.damId, "母親"], [h.sireId, "父親"]] as const) {
    const x = q ? world.horses[q] : undefined;
    if (o && x?.kind === "player" && x.ownerId === o.id && !x.price && ataru(world, x, o, id[0] as "a")?.id === id) return name;
  }
  return undefined;
}
