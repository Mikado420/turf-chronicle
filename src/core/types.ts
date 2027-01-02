export type Surface = "turf" | "dirt";
export type Sex = "male" | "female" | "gelding";
export type Policy = "auto" | "speed" | "stamina" | "slow" | "aim";
export type StatKey = "speed" | "stamina" | "burst" | "guts" | "power";
export type TraitKey = "gate" | "temper" | "nimble" | "hand" | "wet" | "pack";
export type SimTrait = TraitKey | "thread" | "lean" | "mood"; // レースの計算に渡す個性
/** 走り方。大逃げと自在は名馬だけ */
export const STYLES = ["大逃げ", "逃げ", "自在先行", "先行", "自在", "自在差し", "差し", "追込"] as const;
export type Style = (typeof STYLES)[number];
export type GrowthType = "早熟" | "早め" | "普通" | "遅め" | "晩成";
export type Temper = "素直" | "ふつう" | "前向き" | "激しい" | "気分屋";
/** 特性34種。「○○巧者」は競馬場ごとの名前（東京巧者など）で持つ */
export const GOOD_TRAITS = ["右回り巧者", "大舞台に強い", "リピーター", "勢いに乗る", "○○巧者", "刺客", "大駆け", "小回り巧者", "左回り巧者", "外枠に強い", "内枠に強い", "休み明けに強い", "冬場に強い", "遠征に強い", "巻き返し", "堅実派", "夏場に強い", "ロケットスタート", "馬群を割る"] as const;
export const BAD_TRAITS = ["右回りが苦手", "大歓声が苦手", "負け癖", "人気を裏切る", "小回りが苦手", "左回りが苦手", "初コースが苦手", "夏場が苦手", "冬場が苦手", "休み明けが苦手", "出遅れ癖", "遠征が苦手", "馬群が苦手", "もたれ癖", "物見癖"] as const;
export type TraitName = Exclude<(typeof GOOD_TRAITS)[number], "○○巧者"> | (typeof BAD_TRAITS)[number] | `${string}巧者`;
/** 引退後：種牡馬、繁殖牝馬、功労馬 */
export type Road = "stud" | "mare" | "merit";
export type Gear = "メンコ" | "ブリンカー" | "シャドーロール" | "リングハミ";
/** 血統表の1頭。親は id でつなぎ、分からない親は入れない */
export interface Kin { id: string; name: string; born?: number; sireId?: string; damId?: string }
export interface Pedigree { id: string; name: string; sire: Pedigree | null; dam: Pedigree | null }
export type Stats = Record<StatKey, number>;
export interface Race { id: string; name: string; grade: string; week: number; label: string; course: string; surface: Surface; track: string; distance: number; direction: string; max: number; age: string; sex: "any" | "female" | "maleFemale"; weight: "allowance" | "age" | "fixed" | "handicap"; prize1: number; trial?: { race: string; top: number } }
export type Note = "late" | "boxed" | "bump" | "hampered" | "shoe" | "bleed" | "fib" | "demoted";
export interface RunRecord extends RunMore { raceId: string; name: string; grade: string; year: number; week: number; surface: Surface; distance: number; place: number | null; status: "ok" | "stop" | "fall" | "exclude" | "scratch"; margin: number; corners: number[]; last3f: number; last3fRank: number; note?: Note; jockey?: string }
/** 画面に見える、くわしいこと（異名と特性の条件に使う）。course 競馬場、going 0良〜3不良、field 頭数、waku 枠、beat 勝ったときの2着との差（秒）、winner 勝った馬、over 重賞で負かした馬、top 3着以内にいっしょに入った馬 */
export interface RunMore { course?: string; going?: number; field?: number; pop?: number; odds?: number; waku?: number; body?: number; bodyDiff?: number; beat?: number; notes?: Note[]; tie?: boolean; record?: boolean; oonige?: boolean; top?: string[]; winner?: string; /** 勝った馬の名前（画面に渡すときだけ付ける） */ won?: string; /** 騎手の名前（自分の馬を画面に渡すときだけ付ける） */ nori?: string; over?: string[]; stars?: boolean; fav?: boolean; triple?: boolean; passed?: boolean }
/** 次走のあとの予定。abs=走る週（通しの週）、rest=前のレースのあとに休ませる週 */
export interface Yotei { id: string; abs: number; rest?: number }
export interface Horse {
  id: string; name: string; kind: "player" | "legend" | "fictional"; ownerId?: string; sex: Sex;
  birthYear: number;              // 年齢 = 今の年 - birthYear
  fixedAge?: number;              // 名馬は年をとらない
  peak: Stats;                    // 全盛期の能力（隠す）
  growth: GrowthType; long: boolean; trained: number; // long=成長力（隠す）
  health: number; healthYoung: number; temper: Temper; // 体質（healthYoung は3歳まで）と気性（隠す）
  traits: TraitName[]; traitsKnown: TraitKey[]; // 特性（隠す。5つまで）と、走って分かった個性
  aptitude: { turf: number; dirt: number; minDistance: number; maxDistance: number };
  style: Style;                   // 脚質。下の pref・flex は horse.ts の styleParts で決める
  pref: number;                   // 前へ行く好み 3逃げ〜0追込。4は大逃げ
  flex?: number;                  // 1＝自在先行・自在差し（となりの位置でもある程度走れる）、2＝自在（どの位置でも得意不得意なし）
  body: number; bodyDiff: number; fatigue: number; wave: number; lastRun: number; // lastRun は通しの週
  restUntil: number; bleedCount: number; earnings: number; rights: string[]; records: RunRecord[];
  sireId?: string; damId?: string; kodashi: number; // 子出し 0ランダム 1低い〜5とても高い（隠す）
  titles: string[]; title?: string; // 獲得した異名と、今付けている異名
  trainerId?: string; jockeyId?: string; yane?: string; /* 架空馬に続けて乗る騎手 */ baseTrainer?: string; newTrainer?: boolean; taught?: number; gear?: Gear; // jockeyId=主戦、baseTrainer=すすめの調教師、taught=調教師の差で足した点
  resting?: boolean; paused?: { from: number; to: number }; abroad?: { place: string; until: number }; // 休養（返事で選ぶ）、休止と海外遠征（通しの週）
  breed?: { from: number; to: number | null }; // 繁殖の始まりと終わりの年。null は今も続く
  // 愛馬の育成（gear と road のほかは隠す）。drill=調教の上乗せ、hurt=今のケガ、leg=脚部不安の元、tendon=屈腱炎の経験、boost=次の月末の調教の倍率、tune=次走の調子、skillWeek・asked=スキルを使った週と休養の返事をした週
  drill?: Partial<Stats>; hurt?: { type: string; weeks: number; healed?: number; clinic?: boolean }; leg?: { type: string; from: number }; tendon?: boolean; boost?: number; tune?: number; skillWeek?: number; asked?: number; road?: Road;
  got?: number; /* 買った週（通しの週）。牧場日誌は、ここから先だけ */ price?: number; policy?: Policy; nextRace?: string; yotei?: Yotei[]; mato?: string; kuzure?: { id: string; why: "kega" | "joken" | "waku" | "kyuyo" }[]; /* 次走のあとの予定、目標のレース、出られなくなった予定（game/yotei.ts） */ noAccident?: boolean; retired?: boolean; ranchPrice?: number /* 牧場で買った繁殖牝馬の買値 */; /** 牧場で買った牝馬の種類と、現役のときの成績。ko=お腹の子の父、kids=[子の数, 重賞を勝った子] */ ichi?: { kind: string; n: number; w: number; g: number; g1: number; ko?: string; kids?: [number, number] };
  serious?: number[]; // 重いケガをした週（通しの週）
}
export type BetType = "win" | "place" | "quinella" | "wide" | "exacta" | "trio" | "trifecta";
export interface Bet { type: BetType; horses: number[]; amount: number } // horses は 0 からの番号。馬単と3連単は着順の順
