import type { Runner } from "../core/sim"; import type { Fate } from "./settle";
// 画面と計算をつなぐ約束。変えるときは、使っている所をすべて直してから NOTES.md に書く
import type { Bet, BetType, Sex, Gear, Horse, Policy, Race, Road, RunRecord, Style, TraitKey } from "../core/types"; import type { Settled } from "../core/money"; import type { SimEvent } from "../core/sim";
import type { YoteiKun } from "./yotei";
import type { Shirushi } from "./shirushi";
export type Phase = "prep" | "vote" | "race" | "result";
export type Watch = "skip" | "digest" | "full";
export type Mark = "◎" | "○" | "▲" | "△" | "";
export interface Owner { id: string; name: string; silk: { pattern: number; base: number; accent: number }; medals: number; keep: Record<string, number>; sires?: Record<string, string>; market: Offer[]; colts?: Colt[]; ranchMares?: Horse[]; plans?: Plan[]; rosen?: { name: string; ids: string[] }[]; /* 自分で残した路線 */ serial?: number /* 牧場の馬の番号 */; tei?: number[] /* 蹄鉄の数 [銅,銀,金,虹] */; moshi?: Moshi; kaiYear?: number /* 史実の幼駒を買った年 */
  earned: number; mares: string[]; skills: string[]; facilities: Record<Facility, number>; // earned=受け取った賞金の合計（枠はこれで決まる）、mares=繁殖牝馬（6頭まで）、skills=20個まで、facilities=0〜2段
  marks: Record<string, Record<number, Mark>>; bets: Record<string, Bet[]>; ledger?: Ledger; cm?: string[]; away?: true } // away=今週は留守（手当を配らない）。cm=今週見たレースのCM（年-週|raceId）。keep=馬ごとの、たまった預託料。marks・bets の鍵は raceId。現役の馬は horses の ownerId で引く（6頭まで）
export const FACILITIES = ["ウォーキングマシン", "診療所", "放牧地", "育成厩舎", "繁殖厩舎"] as const;
export type Facility = (typeof FACILITIES)[number];
/** 蹄鉄 [色（0銅 1銀 2金 3虹）, 個数] */
export type Iru = [number, number];
/** 牧場の幼駒。ranch=牧場の番号、rec=母の成績 */
/** 血統から見た見込み：向く距離と、継ぎそうな力 */
export interface Ko { min: number; max: number; up: string[] }
export interface Offer { horse: Horse; price: number; comment: string; sire: string; ranch?: number; rec?: string; ko?: Ko }
/** 売り物の幼駒を見て分かること。grade=馬体、seicho=成長、karada=丈夫さ（どれも見立てで、外れることがある） */
export interface Miru { grade: "A" | "B" | "C"; muki: "芝" | "ダ"; min: number; max: number; up: string[]; seicho: string; karada: string }
/** 史実の幼駒への申し込み。お金と蹄鉄は先に受け取り、外れたら返す */
export interface Moshi { id: string; born: number; name: string; price: number; iru: Iru }
/** 入厩を待つ馬（1歳・生まれた仔・5月までに買った2歳）。year=その年の6月から入厩できる。名前が空なら入厩のときに付ける */
export interface Colt { horse: Horse; price: number; sire: string; year: number; /** 買った週（通しの週）。牧場日誌は、ここから先だけ書く */ got?: number }
/** 種付け・借りた牝馬の予定。6月に抽選、翌年4月に生まれる */
export interface Plan { sire: string; dam: string; name: string; fee: number; rent: number; year: number; drawn?: boolean; iru?: Iru; /** 種付け料を受け取る馬主（友達の愛馬を付けたとき） */ to?: string }
/** セリの1頭。limits=馬主ごとの上限額、cpu=CPUの上限（画面に渡さない）、sold=落札した馬主（"cpu"・""=買い手なし） */
export interface Lot { horse: Horse; sire: string; bms: string; rec?: string; ko?: Ko; start: number; cpu: number; price: number; leader?: string; consignor?: string; limits: Record<string, number>; sold?: string }
export interface Seri { year: number; at: number; lots: Lot[] }
export interface Entry { horseId: string; weight: number; hint?: { kind: "tired" | "good" | "bad" | "neutral"; text: string }; jockey?: string; sub?: string; base?: number } // 番号は配列の位置（馬番＝位置＋1）。jockey=騎手の番号（一覧にいない人は名前）、sub=代わりの騎手をすすめた理由、base=すすめの騎手の効き目（画面に渡さない）
export interface OddsTable { places: number; win: number[]; place: number[]; quinella: Record<string, number>; wide: Record<string, number>; exacta: Record<string, number>; trio: Record<string, number>; trifecta: Record<string, number>; pop: number[] } // 鍵は money.ts の comboKey。trifecta は買った組と見ている組だけ。pop=人気順
export interface RaceResult { order: number[]; place: (number | null)[]; time: number[]; margin: string[]; last3f: number[]; last3fRank: number[]; corners: number[][]; status: ("ok" | "stop" | "fall")[]; events: SimEvent[]; inquiry: null | { by: number; i: number; demoted: boolean; was: number }; ties: [number, number][]; passed?: number[] } // passed=直線で先頭に立ってから抜かれた馬番（愛馬のいるレースだけ）
export interface WeekRace { race: Race; going: number; seed: number; entries: Entry[]; scratched: number[]; scratchAt: number; excluded: number[]; /** このレースで異名が変わった馬の、走る前の異名（なければ空） */ maeIna?: Record<number, string>; odds?: OddsTable; oddsAfterScratch?: OddsTable; result?: RaceResult; watch?: Watch; input?: RaceInput } // scratchAt=残り何秒で知らせるか、input=観戦の再生に使う走る前の値（画面には出さない）
export interface RaceInput { /** 走りの計算の版。無い物は、先頭が流す前の計算で走らせ直す */ v?: number; runners: Runner[]; risk: number[]; fate?: Fate } // fate=再現の回の、先に決めた着順。画面に渡す形（View）には入れない
export interface Ledger { prize: { horseId: string; race: string; place: number; gross: number; cut: number; fee: number; net: number }[]; bets: { raceId: string; settled: Settled[] }[]; got?: { horseId: string; titles: string[]; learned: string[] /* 覚えた特性の名前（画面に見せる言葉） */ }[]; tei?: { race: string; g1: boolean; /** 偉業のとき、もらった [色, 個数]。race はその文 */ iru?: Iru }[] /* 今週もらった蹄鉄 */; skills?: string[] /* 今週手に入れた異名・特性・スキル */; allowance: number; topUp: number; before: number; after: number }
export interface World { version: 2; kai?: Record<string, string> /* 馬主が買った史実馬（id|生まれ年 → 馬主） */; shiryo?: Shiryo; kekka?: Record<string, string>; /* 終わったレースの結果（"年-週" → 文字にした物。kekka.ts） */ namae?: 2; /* 架空馬の名前の作り方（2＝今の作り方） */ seed: number; year: number; week: number; phase: Phase; horses: Record<string, Horse>; owners: Owner[]; races: WeekRace[]; bias: Record<string, number>; answered: string[]; log: PlayLog[]; condition: { horseId: string; race: Race; place: number; margin: number }[]; notices?: Notice[]; pending?: Notice[]; guests?: Record<string, RunRecord[]>; traitRuns?: Record<string, Partial<Record<TraitKey, number>>>; asHistory?: string[]; oboe?: string[] /* 消えた馬の、名実況の条件に要る事実（tashikame.ts） */; closing?: { at: number; due: { horseId: string; raceId: string }[] } /* 締め切りの計算の途中（at=次にする所、due=条件戦を走る馬） */; sec?: PlayLog["sec"]; seenRecord?: number; best?: Record<string, number>; foals?: Record<string, FoalNote>; seri?: Seri; news?: NewsIssue[] /* 新しい順の最後が今週 */; newsTop?: { score: number; title: string }[] /* 今年の10大ニュースの候補 */; awards?: Award[] /* 年の終わりの表彰。古い順 */ } // foals=引退して外した馬の、親と勝ち数（"id|生まれ年"）、asHistory=史実どおりに終わったレース（"1999有馬記念"）、notices=今週の報告、pending=次の週の分、guests=招待馬が前に日本で走った成績、traitRuns=個性が効く条件で走った回数
/** 子の成績の記録（種付け料・借り賃・牝系に使う）。g=重賞の勝ち数、g1=GⅠの勝ち数（地方の大レースは2つで1つ） */
export interface FoalNote { id: string; born: number; sireId?: string; damId?: string; g: number; g1: number }
export interface Notice { horseId?: string; owner?: string; kind: "injury" | "retire" | "abroad" | "skill" | "trainer" | "kai"; weeks?: number; name?: string; race?: string; text?: string } // abroad=名馬が海外のGⅠ（race）を勝った、injury・retire の name=ケガの名前、skill=馬主（owner）がスキル（name）を手に入れた。text があれば horseId に使った（調教師の言葉）
/** 調教師からの休養の相談。weeks は返事の候補（0は休ませない） */
export interface Sodan { kind: "leg" | "big" | "tired" | "summer"; weeks: number[]; text: string }
/** 表彰。horse=年度代表馬、owner=最優秀馬主（その年の賞金）、tipster=最優秀予想家（回収率） */
/** 部門賞の1頭。sho=部門、wins=その部門で数えた重賞の勝ち（大きい順）、nushi=馬主（いれば）、seisan=その馬主の生産馬 */
export interface BumonSho { sho: string; id: string; name: string; sex: Sex; age: number; coat: string; wins: string[]; nushi?: { no: number; name: string }; seisan?: true }
export interface Award { year: number; /** 部門賞（2026-12-31 より前の年には無い）。horse が無い部門は該当なし */ bumon?: (BumonSho | { sho: string })[]; /** 年度代表馬の馬主 */ nushi?: { no: number; name: string }; seisan?: true; age?: number; horse?: { id: string; name: string; sex: Sex; coat: string; g1: string[] }; owner?: { name: string; medals: number }; tipster?: { name: string; rate: number } }
export interface PlayLog { owner: string; year: number; week: number; sec: Partial<Record<Phase, number>>; bet: number; points: number; watch: Record<string, Watch>; answered: boolean; mood?: Mood; pay?: number; hits?: number; refunds?: number; g1?: boolean; prize?: number; races?: number; top?: { odds: number; race: string; type: BetType }[] } // sec=段階ごとの秒、bet=賭けた枚数、pay=払い戻し（返還を含む）、refunds=返還の点数
/** 留守の記録（通しの週）。from=最後にいた週、to=最後に留守で始まった週、stopped=自動で休止にした馬、had=そのとき持っていた馬 */
export interface Away { from: number; to: number; medals: number; stopped: string[]; had: string[] }
/** 「留守中のできごと」の見せる形。age=いま戻したときの年齢、wait=年をとらずに戻せるまでの週（0ならいま）、bids=代理入札で落とした馬、news=話題（4件まで） */
export interface Rusu { from: { year: number; week: number }; to: { year: number; week: number }; weeks: number; medals: number; was: number; horses: { id: string; name: string; now: number; age: number; wait: number; coat: string; auto: boolean; run?: string }[]; bids: { name: string; price: number }[]; foals: string[]; news: string[] }
export type NewsCat = "結果" | "展望" | "データ" | "次走" | "愛馬" | "馬券" | "騎手" | "血統" | "牧場" | "記録" | "海外" | "引退" | "対決" | "馬主" | "番付" | "名勝負" | "厩舎" | "中央" | "地方"; // データ・次走・騎手・牧場・厩舎・中央・地方は、前の作り方の記事に残っている分だけ
/** 記事の表の1行：[左の見出し, 馬番, 枠, 名前, 数字, 着差など, 数字2, 右の字]。馬番0は出さない */
export type NewsRow = [string, number, number, string, string, string, string, string];
export interface NewsPay { name: string; rate: string }
/** sub=小見出し（レース名と格など）、pic=絵の名前（public/news）、head=表の見出し、hot=注目の点 */
export interface NewsArticle { cat: NewsCat; title: string; body: string | string[]; sub?: string; coat?: string; next?: string; pic?: string; rows?: NewsRow[]; head?: string[]; pay?: NewsPay[]; hot?: number }
/** 記事に使う、この競馬界の積み重ね。races=レースごとの過去の勝ち馬 [年, 人気, 馬, 時計, 走り]、best=コースごとの最速、jockey・sire=今年の重賞の勝ち数、ban=番付の前回の順（生まれ年ごと） */
export interface Shiryo { year: number; jockey: Record<string, number>; sire: Record<string, number>; races: Record<string, [number, number, string, number, string][]>; best: Record<string, [number, string, number]>; ban?: Record<string, string[]> }
export interface NewsStar { id: string; name: string; reason: string; move: "new" | "up" | "down" | "same" }
export interface NewsIssue { year: number; week: number; articles: NewsArticle[]; stars: NewsStar[]; top?: string[] } // year・week=出た週（中身は前の週のできごと）
export type Mood = "退屈" | "ふつう" | "面白い"
export { STYLES, type Style } from "../core/types";
/** 画面に渡してよい馬の情報。peak・traits・wave・fatigue・growth は決して入れない */
export interface HorseView { id: string; name: string; sex: string; age: number; style: Style; body: number; bodyDiff: number; coat: 1 | 2 | 3; coatName: string; /** 顔と脚の白い模様 */ shirushi: Shirushi; records: RunRecord[]; starts: number; wins: number; earnings: number; mine: boolean; title?: string /* 異名・二つ名 */; /** 画面に出す異名と、めずらしさ（mon.ts） */ ina?: [string, number]; /** 史実馬の札 */ gi?: "名馬" | "史実"; /** 馬主の番号と名前 */ nushi?: { no: number; name: string }; /** 調教師の見立てた素質（自分の馬だけ） */ soshitsu?: { j: string; t: string; toki: string }; rating?:Record<"speed" | "stamina" | "burst" | "guts" | "power", string>; known?: { text: string }[]; report?: string; opinion?: string; policy?: Policy; next?: string; restUntil?: number; price?: number; sire?: string; trainer?: string
  gear?: Gear; resting?: boolean; paused?: boolean; skillUsed?: boolean; ask?: Sodan; roads?: Road[]; yousu?: { tsukare: string; ashi: boolean }; yotei?: YoteiKun[]; kuzure?: { name: string; why: string }[] } // skillUsed=今週スキルを使った、ask=休養の相談、roads=引退したら選べる道、yousu=疲れの言葉と脚元の不安（報告の文と同じ中身）、yotei=次走からの予定、kuzure=出られなくなった予定
/** owner=持ち主の番号（owners の位置）。書かなければ 0 */
export type Action = { sec?: number; owner?: number } & ({ type: "newGame"; name: string; silk: Owner["silk"] } | { type: "buy"; offer: number; name: string } | { type: "mark"; raceId: string; n: number; mark: Mark } | { type: "bet"; raceId: string; bets: Bet[] } | { type: "answer"; horseId: string; next: string | null; policy?: Policy; /** 次走のあとの予定 */ yotei?: { id: string; rest?: number }[]; /** 次走の前に、いまから休ませる週 */ rest?: number; mato?: string | null } | { type: "rosen"; name?: string; ids?: string[]; drop?: number }
  | { type: "rest"; horseId: string; weeks: number } | { type: "pause"; horseId: string; weeks?: number } | { type: "resume"; horseId: string } | { type: "gear"; horseId: string; gear: Gear | null } | { type: "skill"; horseId: string; skill: string } | { type: "retire"; horseId: string; road?: Road }
  | { type: "jockey"; horseId: string; jockeyId: string } | { type: "trainer"; horseId: string; trainerId: string }
  | { type: "name"; id: string; name: string } | { type: "release"; id: string } | { type: "buyMare"; id: string } | { type: "sellMare"; id: string } | { type: "build"; facility: Facility } | { type: "breed"; sire: string; dam: string }
  | { type: "moshi"; id: string } | { type: "kaeru"; k: number }
  | { type: "limit"; lot: number; max: number } | { type: "consign"; id: string } | { type: "bid"; up?: number; drop?: boolean }
  | { type: "close" } | { type: "watch"; raceId: string; watch: Watch } | { type: "run" } | { type: "shown" } | { type: "next"; mood?: Mood } | { type: "title"; horseId: string; name: string } | { type: "recordSeen" } | { type: "cmSeen"; raceId: string });
