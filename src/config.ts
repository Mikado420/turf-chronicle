// 数値はすべてここ。根拠は docs/spec/05・06・10 と docs/資料-*.md。変えたら NOTES.md に前後の結果を書く
export const CONFIG = {
  medal: { start: 3000, weekly: 50, floor: 500, minBet: 10, betRate: 0.5, keepPerMonth: 70, cut: 0.15 },
  prizeShare: [1, 0.4, 0.25, 0.15, 0.1], // 1〜5着
  popup: { prepOwnSec: 300, prepSec: 150, voteSec: 10 }, // prepOwnSec=愛馬が出る週の準備の上限
  kansen: { mPerSec: 16.5, fullExtraSec: 10, digestSec: 40, maeSec: 130, loadSec: 40 }, // 見る時間の目安。maeSec=発走前の映像（GⅠと愛馬の出るレース）。サーバーが待つ時間には、読み込みの loadSec も足す
  pace: { yearHours: 5 }, // 1年の目安
  stable: { slotMin: 3, slotAt: [15000, 35000, 70000], mares: 6, skills: 20, facilityMax: 2 }, // 走らせる馬は最初から slotMin 頭。受け取った賞金の合計が slotAt に届くたびに1頭ずつ増える（6頭まで）
  odds: { samples: 300, back: 0.8, urite: { 1: 100000, 2: 50000, 3: 50000, other: 20000 } as Record<string, number>, kake: { quinella: 2, wide: 2, exacta: 2, trio: 2, trifecta: 3 } as Record<string, number> }, // urite=ほかの客が買っている分（格ごとの枚数）、kake=賭け方ごとの売上の倍数、back=売上のうち払い戻す割合。買った分だけ、その組の倍率が下がる（money.ts の kasane）
  legendAccidents: false,
  classLevel: { maiden: 52, c1: 57, c2: 61, c3: 64, G3: 68, Jpn3: 68, G2: 70, Jpn2: 70, G1: 73, Jpn1: 73 } as Record<string, number>, // 出走馬の総合力の平均
  statSd: 3,
  letters: [[82, "S"], [77, "A"], [72, "B"], [67, "C"], [61, "D"], [55, "E"], [-99, "F"]] as [number, string][], // 能力の文字。見せ方だけで、レースの計算には使わない
  ratingSteps: [[6, 1], [3, 2], [0, 3]] as [number, number][], // [出走数以上, 評価の幅（段階）]
  growth: { types: { // share=割合、peak=強くなりきる年齢、plain・long=[強い時期の年数, そのあと1年で落ちる点]（long は成長力あり）
      早熟: { share: 0.1, peak: 3.3, plain: [0.3, 3], long: [1.3, 1.7] }, 早め: { share: 0.2, peak: 3.8, plain: [0.6, 2.4], long: [1.8, 1.4] }, 普通: { share: 0.45, peak: 4.3, plain: [0.9, 2], long: [2.2, 1.2] },
      遅め: { share: 0.17, peak: 5.1, plain: [0.8, 1.9], long: [2.2, 1.1] }, 晩成: { share: 0.08, peak: 6, plain: [0.8, 1.7], long: [2, 1] },
    } as Record<string, { share: number; peak: number; plain: [number, number]; long: [number, number] }>, longShare: 0.3, debut: 2.45, drop: 13, pow: 1.4, trainMax: 4 },
  health: { mean: 73, sd: 7 }, // 体質（80〜とても丈夫、74〜丈夫、66〜ふつう、60〜弱い）
  temper: { 素直: 0.2, ふつう: 0.45, 前向き: 0.17, 激しい: 0.09, 気分屋: 0.09 } as Record<string, number>,
  traits: { max: 5, innate: [0.4, 0.4, 0.2] }, // innate=生まれつき0・1・2つの割合
  traitForce: { ロケットスタート: { gate: 1.5 }, 出遅れ癖: { gate: -1.5 }, 馬群を割る: { thread: 1 }, 馬群が苦手: { pack: -1.5 }, もたれ癖: { lean: 1 } } as Record<string, Record<string, number>>, // レースの計算での効き目
  // 特性。stat=条件が合うときに5つの能力へ足し引きする点、small=効き目の小さい特性、rest=「休み明け」になる週、wave=大駆け・堅実派が調子の波に掛ける数、inherit=親から受けつぐ割合（miracle=奇跡の血量のとき）
  tokusei: { stat: 1.2, small: 0.6, rest: 10, wave: { 大駆け: 1.5, 堅実派: 0.5 } as Record<string, number>, inherit: { good: 0.25, bad: 0.15, miracle: 2 }, badRate: 0.5,
    left: ["東京", "中京", "新潟", "盛岡", "川崎", "船橋", "浦和"], tight: ["福島", "小倉", "函館", "札幌", "川崎", "浦和", "園田", "名古屋", "佐賀", "高知", "金沢"], main: ["東京", "中山", "京都", "阪神"], winter: [12, 1, 2], summer: [6, 7, 8] },
  temperForce: { 素直: { temper: -1 }, ふつう: {}, 前向き: { temper: 1.2 }, 気分屋: { mood: 0.5 }, 激しい: { temper: 1.2, mood: 0.5 } } as Record<string, Record<string, number>>,
  styles: { 大逃げ: [4], 逃げ: [3], 自在先行: [2, 1], 先行: [2], 自在: [1.5, 2], 自在差し: [1, 1], 差し: [1], 追込: [0] } as Record<string, [number, number?]>, // [pref, flex]
  wave: { keep: 0.6, aim: 0.4 }, // 調子の波（標準偏差1）。aim=次走に合わせる
  fatigue: { run: 35, runG1: 40, rest: -8, restAfter: -4, afterWeeks: 2, start: 30 }, // 架空馬と名馬の軽い計算。愛馬は下の ikusei
  // 愛馬の疲れ。steps=ふつう・疲れ気味・限界の始まり、gain・back=体質5段（とても丈夫〜とても弱い）の、たまり方と抜け方、easy・close=2着（勝ち馬）との秒差、trip=遠征なし・国内・海外、far=国内の遠征になる競馬場、layoff=[間隔の週, 能力の低下]
  ikusei: { steps: [20, 38, 56], floor: 5, run: 33, runG1: 36, gain: [30 / 36, 33 / 36, 1, 44 / 36, 46 / 36], back: [1.1, 1, 1, 0.85, 0.75], week: -8, afterWeek: -4, afterWeeks: 2, restRate: 2,
    close: { sec: 0.08, add: 10 }, easy: { sec: 0.35, add: -8 }, long: { from: 2400, add: 3 }, trip: [0, 3, 6], far: ["札幌", "函館", "小倉"], order: { auto: 0, speed: 0.5, stamina: 0.5, slow: -1, aim: 0.5 } as Record<string, number>, layoff: [[31, 2], [21, 0.7]] as [number, number][],
    build: { from: 3.7, to: 4.4, weak: 66, rate: 0.4, gain: [8, 14] }, // 体質の成長：若いときの値から大人の値へ移る年齢と、弱い若駒が丈夫になる割合・点
    young: -4, fade: -0.5, misread: 0.2, // 成長の言葉：「まだ緩い」と「下り坂」の境（全盛期との差）、買うときの見立てが外れる割合
    monthly: { auto: 0.12, fit: 0.2, miss: 0.05 }, statMax: 8 }, // 月1回の指示の上乗せ（5能力の平均）。合計は growth.trainMax まで
  // 愛馬のケガ。rate=1走あたり、rest=休む週、retire=引退の割合。骨折は、レースの途中でやめた分を引いてある。重いケガは mult（疲れの段）倍で、stopMax=レースの途中でやめる危険の上限。sign の割合に前触れがあり、そのまま走ると hit で起きる
  kega: { mult: [0.5, 1, 1.6, 2.5], stopMax: 3, sign: 0.6, hit: 0.5, recur: 3, leg: 4, fever: { rate: 0.012, rest: [2, 4] }, light: { 筋肉痛: { rate: 0.02, rest: [2, 4] }, ソエ: { rate: 0.03, rest: [4, 8], until: 3.5 }, 裂蹄: { rate: 0.012, rest: [4, 8] } } as Record<string, { rate: number; rest: [number, number]; until?: number }>,
    heavy: { 骨折: { rate: 0.0125, rest: [12, 24], retire: 0.2 }, 屈腱炎: { rate: 0.009, rest: [24, 36], retire: 0.6 }, 繋靭帯炎: { rate: 0.0015, rest: [24, 36], retire: 0.5 } } as Record<string, { rate: number; rest: [number, number]; retire: number }> },
  rest: { big: [22, 27, 47, 52], bigWeeks: [6, 3, 0], tired: [3, 5], summer: [27, 28], summerWeeks: [6, 3, 0], again: 4, max: 26, pauseMax: 104 }, // 休養をたずねる場面。big=春と秋の大きなレースの週、again=断ったあと聞かない週、pauseMax=休止の上限
  yotei: { max: 8, auto: 4, gap: [5, 10], ahead: 44, rests: [0, 2, 3, 4, 6], keep: 3, meiba: 8 }, // 予定。meiba=名馬の出走予定を何週先まで見せるか、max=次走も入れた数、auto=おまかせで組む数、gap=おまかせの間隔（週）、ahead=おまかせで見る先、rests=自動で入れる休養、keep=残せる自分の路線
  gear: { calm: 0.3, dull: -0.7, focus: 1, push: 0.8, look: 0.7, slow: -1, stiff: -0.7 }, // 馬具。calm=気性の残る割合、dull・stiff=合わない馬の能力、focus=馬群、push=力み、look=物見癖の集中、slow=スタート
  skill: { train: [0.4, 0.8, 1.6], cure: [0.1, 0.25, 0.5], boost: [1.5, 2, 3], relax: [0.4, 0.6, 0.8], heal: [2, 4, 6], tune: [0.4, 0.8, 1.4], healMax: 0.5, tier: [70, 25, 5], run: [0.2, 0.5, 1], hit: 0.2 }, // 段ごとの効き目。tier=段の出る割合、run=出走で手に入る割合（着外・2〜3着・1着）、hit=的中したレースごと
  retire: { age: 8, breedAge: 4, breedMonth: 4 },
  injury: { light: [0.01, 0.001], lightRest: [3, 6], heavy: [0.0015, 0.00015], heavyRest: 13, after: { fall: [.6, .25, .12, .03], stop: [0, .35, .45, .2] }, longRest: [13, 40], retireFrom: 50, retire: 0.0004, bleedRest: [4, 9, 13], fibRest: 4, stopRisk: 0.1 }, // heavy はレース後に分かる分。レース中の中止は計算の中で起きる
  body: { male: 480, female: 455, sd: 14 },
  market: { price: [[500, 65], [1000, 67], [2000, 69.5], [3000, 71.5], [8000, 74]] as [number, number][], sd: 3.5 }, // price=値段と素質の古い物差し、sd=牧場の若い馬の素質のばらつき
  // 牧場（kimari 4・5）。level は素質の平均。2歳は1歳の同じ値段＋young2
  bokujo: {
    // 値段と素質の平均の物差し（1歳）。牧場もセリも同じ。本当の強さは sd だけ散らばるので、高い馬でも外れ、安い馬から大物も出る
    curve: [[300, 57], [1000, 59], [3000, 61.3], [8000, 62.8], [15000, 64.5], [30000, 66.2], [60000, 68.5]] as [number, number][], sd: 4,
    young2: -0.7, toLate: 0.8, colts: 12, // young2=2歳の素質の差、toLate=当歳の値引き（長く待つ分）、colts=入厩を待てる頭数
    breedMonth: 5, birthMonth: 4, // 配合する月、翌年に仔が生まれる月
    // 5つの牧場。n=頭数、price=値段の幅、sd・low=素質の散らばりと平均の差、health=丈夫さの上乗せ
    ranch: [
      { name: "白樺ファーム", say: "血統が良い", n: 8, price: [5000, 15000] },
      { name: "日の出牧場", say: "丈夫な馬が多い", n: 6, price: [1500, 9000], health: 8 },
      { name: "砂丘ステーブル", say: "ダート・短距離", n: 6, price: [1200, 12000], dirt: true },
      { name: "北斗国際牧場", say: "海外の父の子", n: 5, price: [3000, 15000], kaigai: true },
      { name: "大川さんの牧場", say: "安い。大物も", n: 7, price: [300, 1500], sd: 5.5, low: -1 },
    ] as { name: string; say: string; n: number; price: [number, number]; health?: number; dirt?: true; kaigai?: true; sd?: number; low?: number }[],
    ages: [2, 1, 2, 1, 0, 1, 2, 0], // 牧場に並ぶ年齢の順。当歳は生まれる月から
    mare: { count: [30, 35, 40], ages: [4, 8], sell: { g1: 3000, graded: 2000, win: 500, none: 100 }, boughtRate: 0.5, oldAge: 10, oldRate: 0.5,
      kinds: ["現役", "子", "未出走", "現役", "海外", "子", "現役", "活躍", "未出走", "子"] as const, // 売っている牝馬の種類の並び
      price: { none: 700, few: 1500, win: 700, many: 4500, more: 800, graded: 10000, graded2: 4000, g1: 26000, kids: 8000 }, abroad: 1.15, aged: 0.06, spread: [0.75, 1.25] }, // 成績から決まる値段、海外の上乗せ、1歳ごとの値引き、ばらつき
    // セリ：7月の2週目。price と share は対（その組が出る割合）、start は開始価格の割合、cpu は CPU の上限の幅。step=[この値段から, 刻み]、big=大馬主が競る値段、medama=必ず出る最高級の頭数、gradeSd・gradeSdBokujo=馬体の見立てのずれ（セリは検査つきで当たりやすく、牧場は外れやすい）
    seri: { month: 7, weekNo: 2, lots: 8, price: [3000, 8000, 15000, 30000, 60000], share: [0.15, 0.25, 0.3, 0.22, 0.08], medama: 1, jitter: [0.85, 1], start: 0.6, grade: [61.5, 66], gradeSd: 2.5, gradeSdBokujo: 9, step: [[30000, 2000], [10000, 1000], [0, 500]] as [number, number][], stepSec: 4, cpu: [0.75, 1.2], sellRate: 0.6, big: 9000, consign: [64, 0.5, 0.5] },
    // 施設：0・1・2段の効き目。walk=休養の疲れの抜けの倍率、clinic=ケガの休みが短くなる週、pasture=丈夫になる割合の倍率、miss=見立てが外れる割合
    facility: { cost: [10000, 30000], walk: [1, 1.2, 1.4], clinic: [0, 2, 4], pasture: [1, 1.3, 1.6], miss: [0.2, 1 / 7, 0.1] },
  },
  rivals: { total: 600, byAge: { 2: 100, 3: 170, 4: 330 }, minGap: 3, level: 63, levelSd: 2.5, // level=架空馬の総合力の平均
    dirt: 0.35, lastAge: 8,
    centers: [1200, 1600, 2000, 2400, 3000], centerTurf: [0.2, 0.27, 0.3, 0.15, 0.08], centerDirt: [0.3, 0.4, 0.3, 0, 0], reach: 400,
    pref: [0.25, 0.35, 0.32, 0.08], prefJitter: 0.3, offSurface: [0.7, 0.92], // pref=追込・差し・先行・逃げ
    pickFrom: { 1: 0.05, 2: 0.15, 3: 0.3 } as Record<number, number>, pickNoise: 2.5, // 重賞に出る架空馬：格ごとに、出られる馬を強い順に並べた上からどれだけ飛ばすか、並べるときのぶれ（点）
    fit: 0.95, maxFatigue: 45, minField: 8, fieldFill: 0.8,
    past: { runs: { 2: [1, 2], 3: [2, 5], 4: [5, 8], 5: [6, 9] } as Record<number, [number, number]>, debut: 25, gap: [3, 8], break: [12, 22], breakRate: 0.15, enough: 5, long: 16,
      level: { maiden: 53, c1: 56.5, c2: 59, c3: 61, op: 62.5, g3: 64, g2: 65, g1: 67 } as Record<string, number>, spread: 2.5, noise: 2.5, guess: 1.5, near: 5, sec: 0.11, field: [10, 17], graded: 0.35, openPrize: 2300,
      last3f: { turf: 35.4, dirt: 37.4 }, going: [0.68, 0.17, 0.09, 0.06] } },
  // 人気と倍率のもとになる、世間の評価（game/hyoka.ts、直近5走だけを見る）。mix=史実の人気が分かるレースで、この評価を混ぜる重さ。k.base=強さ（試し走りで勝つ割合）を混ぜる重さ、ほかの k は戦績の重さ。recent=近走の点、rate=勝率、zero=未勝利の引き。sharp=人気の集まり方
  // level=相手の強さ、win・beat=勝ったときの上乗せ（beat は2着との1秒あたり）、top・sec・far=負けたときの点（1秒あたり sec を引き、far 秒で止める）、stop=中止の引き、runs=見る走りの数、old=1走古くなるごとの重さ、other=芝とダートが違うとき、none=走っていない馬の見立て
  hyoka: { mix: 0.4, k: { base: 0.3, recent: 0.2, rate: 0.67, zero: 0.13 }, sharp: 1.15, level: { maiden: 53, c1: 56.5, c2: 59, c3: 61, op: 62.5, G3: 64, Jpn3: 63, G2: 65.5, Jpn2: 64.5, G1: 68, Jpn1: 66 } as Record<string, number>,
    win: 2.6, beat: 2.5, top: 2.2, sec: 4.5, far: 2.4, stop: 4, runs: 5, old: 0.75, other: 0.7, distance: 2500, none: { weight: 0.8, point: 52.5, age: 1.5 } },
  koyomi: { first: 1976, lap: 48, last: 2026, shiftWeeks: 5, trip: { before: 3, after: 1, stay: 12 } }, // 始まりの年、1周の年数、史実の日程がある最後の年。shiftWeeks=これより時期のずれた出走は順番に使わない、trip=海外にいる週（前、後、次の海外戦まで続けているとみなす間隔）
  hint: { count: [4, 6], tired: 50, wave: 1 }, scratchNotice: [20, 120], scratchRest: 3, biasSd: 1.3,
  margins: [[0.02, "ハナ"], [0.05, "アタマ"], [0.08, "クビ"], [0.13, "1/2"], [0.18, "3/4"], [0.22, "1"]] as [number, string][], marginStep: 0.17, marginMax: 10,
  goingRate: { base: [0.70, 0.18, 0.08, 0.04], wet: [0.55, 0.27, 0.12, 0.06], wetMonths: [6, 7, 9] },
  conditionRaces: [["中山", "turf", "outer", 1200], ["東京", "turf", "single", 1600], ["中山", "turf", "inner", 2000], ["東京", "turf", "single", 2400], ["中山", "dirt", "single", 1200], ["東京", "dirt", "single", 1400], ["中山", "dirt", "single", 1800]] as [string, "turf" | "dirt", string, number][],
  // 架空馬の過去の戦績（src/game/kako.ts）。runs=年齢ごとの走った回数、gap・break=間隔の週、enough・long=これだけ走っていて間隔が短ければ足さない、level=相手の強さの平均、spread・noise・guess=相手・その日・人気の散らばり、near=記録の欠けた名馬に足す走りで、相手の平均より強く見る上限、sec=1点の差の秒（1800m）、graded=始まる前の年に重賞を走る割合
  // （架空馬の平均は rivals.level の63。オープンで真ん中くらいの着順になる）
  conditionPrize: { maiden: 600, c1: 800, c2: 1200, c3: 1800 } as Record<string, number>,
  handicap: { perPoint: 1 / 3, max: 4 }, allowanceG1: { per: 1, max: 3 },
  // 騎手と調教師（kimari 3）。jockey・trainer=力1点の効き目、good=得意、combo=[乗った回数, 効き目]、usual=すすめのままのコンビの平均、finish=仕上げ1点（GⅠの日）、teach=調教した月に近づく点
  hito: { jockey: 0.2, trainer: 0.13, good: 0.3, combo: [[10, 0.3], [6, 0.2], [3, 0.1]] as [number, number][], usual: 0.18, finish: 0.1, teach: 0.15 },
  // 配合（kimari 4・5）。素質の平均＝父の成績＋父の子出し＋母の基礎＋母の子出し＋母の成績＋配合の点
  // 蹄鉄（銅・銀・金・虹）。graded・g1=勝つともらえる色、kaeru=1つ上の色1個に要る数、nedan=架空の幼駒に要る銅の数 [この値段から, 個数]、mare=牧場の牝馬
  tei: { graded: 0, g1: 1, kaeru: [10, 10, 10], nedan: [[45000, 5], [25000, 3], [9000, 1]] as [number, number][], mare: [9000, 2],
    // 偉業と年の終わりの表彰でもらえる数 [色, 個数]。juu=GⅠ10勝ごと（地方の大レースは2つで1つ）、sho=部門賞、nendo=年度代表馬、…S=自分の生産馬のときの上乗せ
    waza: { juu: [2, 1], renpa: [1, 5], grandprix: [1, 5], san: [1, 5], sankan: [2, 5], muhai: [3, 1], zen: [3, 1] } as Record<"juu" | "renpa" | "grandprix" | "san" | "sankan" | "muhai" | "zen", [number, number]>,
    sho: { bumon: [1, 3], bumonS: [1, 2], nendo: [2, 1], nendoS: [2, 1] } as Record<"bumon" | "bumonS" | "nendo" | "nendoS", [number, number]> },
  // 史実馬の査定。dan=牝馬の段（銅・銀・金・虹）の境目（能力の平均）、koma=幼駒の7段の境目、price・iru=幼駒の値段と蹄鉄 [色, 個数]、rent・rentIru=牝馬を1年借りる、ko=その牝馬の子の素質の上乗せ
  satei: { dan: [74, 76, 78], koma: [72.5, 74, 75, 76, 77, 78], price: [10000, 15000, 20000, 30000, 40000, 50000, 60000], iru: [[1, 1], [1, 3], [1, 5], [2, 1], [2, 3], [2, 5], [3, 1]] as [number, number][], rent: [7000, 12000, 20000, 30000], rentIru: [[0, 1], [0, 3], [0, 5], [1, 1]] as [number, number][], ko: [0.5, 1, 1.5, 2] },
  // 調教師の見立てる素質。dan=S〜Eの境目（強くなりきったときの平均）、sd=走った回数ごとの、見立てのずれ
  soshitsu: { dan: [[78, "S"], [72, "A"], [68, "B"], [64, "C"], [60, "D"], [56, "E"], [-99, "F"]] as [number, string][], sd: [[6, 0], [3, 0.7], [0, 1.5]] as [number, number][] },
  haigo: {
    sd: 4, denseSd: 5.5, // 濃いクロスは当たり外れが大きい
    sire: [[5000, 65], [3000, 64.5], [1500, 64], [500, 63.5], [0, 62.5]] as [number, number][], // 始まりの種付け料がこの枚数以上の父
    kodashi: [0, -1, -0.5, 0, 1, 2], damKodashi: 0.5, kodashiRandom: [0.05, 0.15, 0.6, 0.15, 0.05], kodashiShift: 0.2, // 子出しの段（1低い〜5とても高い）の点、母の効き目、ランダムの割合、名馬を1段ずらす割合
    dam: { none: -1, few: -0.5, many: 0, graded: 0.7, g1: 1, manyWins: 4 }, // 愛馬と、牧場で買った母の成績（名馬の牝馬・名牝は satei.ko）
    point: { nicks: 1, bms: 1, line: 1, thin: 1, miracle: 1.5, dense: 0 }, lineG1: 2, // 札1つの点、牝系の札に要るGⅠ馬の頭数
    blood: { miracle: 18.7, dense: 18.8 }, depth: 5, // 血量%の境目
    lean: { thin: 1.5, miracle: 3, dense: 1, bms: 1.5 }, strong: 2, // 伸びる力の寄り、平均よりこの点だけ高い力を「得意」とする
    shape: 0.5, distanceSd: 150, distanceCross: 100, dirtCross: 0.04, offSurface: [0.75, 0.9], neutral: [1400, 2200], // 親の能力の形と適性の伝わり方
    umi: { surface: [1, 0.82], both: 0.92, good: 3, far: [[1000, 1600], [1600, 2200], [2000, 3000]] }, // 能力の数字がない種牡馬：向く馬場と向かない馬場の適性、両方走れるときのダート、得意な力の強さ、短い・中くらい・長い距離
    health: { keep: 0.5, out: 3, dense: -8 }, temper: { parent: 0.35, rough: 0.3, gentle: 0.25 },
    growth: { same: [0.15, 0.7, 0.15], one: [0.45, 0.5, 0.05], both: [0.75, 0.25, 0], mixed: [0.25, 0.5, 0.25] }, // 早熟・普通・晩成になる割合
    long: [0.15, 0.35, 0.6], longCross: { thin: 0.1, miracle: 0.2, dense: 0.1 }, // 成長力（持つ親が0・1・2頭）
    fee: { step: 1000, max: 6000, none: 100, graded: 500, g1: [1500, 3000, 5000] }, oldFoal: 5, // 種付け料。oldFoal=記録のない史実の子が、この年齢で勝ったあととみなす
    breed: { least: 5, male: { age: 25, base: [0.022, 0.03, 0.042, 0.052, 0.076] }, female: { age: 20, base: [0.014, 0.026, 0.03, 0.042, 0.05] }, grow: 0.3 }, // 愛馬の繁殖が終わる割合（とても丈夫〜とても弱い）
  },
  oto: { voice: 1.5, duck: 0.42 }, // 実況の声の持ち上げと、話している間の歓声・足音の大きさ（直線の歓声は、そのままだと声より大きい）
  jimaku: { hold: 1.5, stay: 8 }, // 実況の字幕：1つの文を出す秒（最短と最長）
  // レースのCM（kimari 8）。秒は曲の拍（0.75秒）に合わせる。star=主役から順の長さ、cuts=その中のカット、lines=1頭の字幕の数、hold=字幕の最短の秒、long=名実況の長さの上限（字）、vol=音楽の大きさ（ふだん・一言の間）
  cm: { fan: 3, star: [6.75, 6, 5.25, 5.25, 5.25], cuts: [[2.25, 1.875, 2.625], [1.875, 1.5, 2.625], [2.25, 3], [2.25, 3], [2.25, 3]], black: 0.5, koto: 4.2, gate: 5.2, lines: [3, 2, 2, 2, 2], hold: 1.5, long: 36, aiba: 5, ninki: 3, vol: [0.8, 0.3] },
  // 共通の競馬界（server/）。秒と回数の上限。stay=切れても参加中とみなす、idle=触らないと人数から外す（60+20）、result=結果の画面、back=1人から2人に戻ったときの最低の残り、slack=レース1つの前後の余裕、share=ほかの人へまとめて配る間
  // people=馬主、conns=同時の接続、same=同じ所からの同時の接続、bytes=1つの文、bets=1レースの点数、mute=ping が来ない接続を切れたとみなす秒、rate・burst=1秒とまとめての回数、wrong=引き継ぎの間違いを待たせない回数、wait=待つ秒（倍に増える、最大 waitMax）、joins=同じ所から1日の登録、keep=控えの日数、acts=二重を防ぐために覚える操作の数、retry=失敗したときにやり直すまで（倍に増える、最大 retryMax）
  server: { stay: 120, idle: 80, mute: 75, result: 60, back: 30, slack: 20, share: 1.5, people: 50, conns: 120, same: 20, bytes: 262144, bets: 5000, rate: 20, burst: 60, wrong: 5, wait: 30, waitMax: 3600, joins: 5, keep: 7, acts: 30, retry: 5, retryMax: 300, tomo: 30, koto: 30, kotoKeep: 100, tsuho: 100 },
  // 牧場日誌の演出（game/nisshi.ts・enshutsu.ts）。weak=体が弱いとみる体質、ushiro=後ろから行くとみる前へ行く好み、ato=GⅠを勝った話をさかのぼって出す週、ba=1つめ・2つめの場面の長さ（秒）、vol=曲の大きさ
  // j=特別な演出の境目（5つの力の平均、または1つの力）：saikou=最高クラス、oya=血筋の演出に要る平均、takame=よく使う「強い」の線、ほかは演出の番号か力の名前
  nisshi: { weak: 66, ushiro: 1, ato: 6, ba: [2.2, 2.2], vol: 0.8, month: { umare: 4, aki: 10, fuyu: 12 }, j: { saikou: 80, oya: 72, takame: 73, stamina: 77, dirt: 0.96, a1: 77, a4: 2600, a6: 74, a9: 74, a10: 86, a12: 66, a17: 74, a24: 0.5, a25: 2.5, b1: 75, b3: 78, b6: 77, b8: 88, b10: 68, b11: 70, b18: 75, b19: 70, b24: 76 } },
  // 馬のマーキング（game/shirushi.ts）。kao=顔の形0〜5の出る割合、mae・ushiro=前脚・後ろ脚の白の長さ0〜3の割合（kuri=栗毛の仲間、hoka=ほか）。star〜socks=形ごとの3Dの大きさ（m）。star の負の数は三日月
  shirushi: { kuri: { kao: [0.16, 0.24, 0.12, 0.14, 0.24, 0.1], mae: [0.72, 0.14, 0.09, 0.05], ushiro: [0.5, 0.2, 0.19, 0.11] }, hoka: { kao: [0.32, 0.32, 0.1, 0.12, 0.12, 0.02], mae: [0.86, 0.08, 0.05, 0.01], ushiro: [0.66, 0.16, 0.14, 0.04] },
    star: [0, 0.7, 1.25, 1, 1.15, 1.4, -1.1], stripe: [0, 0, 0, 0.008, 0.017, 0.034, 0], hana: [0, 0, 0, 0, 0.022, 0.05, 0], socks: [0, 0.13, 0.22, 0.36] },
  kekka: { years: 6 }, // 終わったレースの結果を残す年数
  hitokoto: ["これは来る", "穴で狙う", "応援してる", "楽しみ", "すごい", "悔しい"], // 一言の決まった言葉
  // 端末からサーバーへのつなぎ方（ui/tsushin.ts）。秒。retry=つなぎ直すまで（倍に増える、最大 retryMax）、ping=生きているか確かめる間、dead=何も届かなければ切れたとみなす、quick=画面に戻ったときの返事の期限、touch=さわっている印の間（server.idle より短く）、asks=同時に聞く数
  tsushin: { retry: 1, retryMax: 30, ping: 20, dead: 45, quick: 5, touch: 20, asks: 8, torikae: 4, sawari: 600 },
  koe: true as boolean, // 実況の声のスイッチ。切ると字幕だけになる（NOTES.md「音と実況」）。tools/web.mjs がこの行を読む
};
export type Config = typeof CONFIG;
