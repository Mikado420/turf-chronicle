// 大きなレース、冠、連勝、距離、競馬場
import { age, count, courses, gap, gr, isG1, nar, nset, raceOf, repeat, run, sameYear, unbeaten, won, type C, type Test } from "./kata";

// 大きなレースを勝った：異名とレース名
const RACE: Record<string, string> = {
  砂の開幕王: "フェブラリーS", 春の電撃王: "高松宮記念", 浪速の春王: "大阪杯", 川崎の新春王: "川崎記念", 桜の女王: "桜花賞", 皐月の俊英: "皐月賞", 羽田の一番星: "羽田盃", 春の盾の主: "天皇賞（春）", 潮風のマイル王: "かしわ記念", 若きマイル王: "NHKマイルC", 春風の女王: "ヴィクトリアマイル", 樫の女王: "オークス", 世代の頂点: "日本ダービー",
  初夏のマイル王: "安田記念", 砂の世代王: "東京ダービー", 夏のグランプリ王: "宝塚記念", 浦和の韋駄天: "さきたま杯", 真夏の砂王: "帝王賞", 秋の電撃王: "スプリンターズS", 砂の若大将: "ジャパンダートクラシック", 北国の砂王: "マイルCS南部杯", 秋華の女王: "秋華賞", 菊の大輪: "菊花賞", 秋の盾の主: "天皇賞（秋）", 砂の祭典の主役: "JBCクラシック", 砂の電撃王: "JBCスプリント",
  砂の歌姫: "JBCレディスクラシック", 古都の女王: "エリザベス女王杯", 秋のマイル王: "マイルチャンピオンシップ", 世界を迎え撃った王: "ジャパンC", 砂の総大将: "チャンピオンズC", 二歳の女王: "阪神ジュベナイルF", 砂の神童: "全日本2歳優駿", 早熟の天才: "朝日杯フューチュリティS", 希望の星: "ホープフルS", 冬のグランプリ王: "有馬記念", 年の瀬の砂王: "東京大賞典",
};
export const COLTS = ["皐月賞", "日本ダービー", "菊花賞"], FILLIES = ["桜花賞", "オークス", "秋華賞"];
const DIRT = ["羽田盃", "東京ダービー", "ジャパンダートクラシック"];
// 競馬場：異名と［競馬場, 勝ち数］
const COURSE: Record<string, [string, number]> = {
  北都の人気者: ["札幌", 3], 港町の快速: ["函館", 3], 福の島の名物馬: ["福島", 3], 越後の長脚: ["新潟", 3], 府中の花形: ["東京", 4], 中山の坂巧者: ["中山", 4], 尾張の風雲児: ["中京", 3], 淀の坂の達人: ["京都", 4], 仁川の看板役者: ["阪神", 4], 九州の暴れん坊: ["小倉", 3], 大井の夜の花形: ["大井", 3],
  川崎の曲がり名人: ["川崎", 2], 船橋の浜風: ["船橋", 2], 浦和の小回り職人: ["浦和", 2], 盛岡の坂の主: ["盛岡", 2], 門別の砂嵐: ["門別", 2], 名古屋の金の鯱: ["名古屋", 2], 加賀の百万石: ["金沢", 2], 園田の人情馬: ["園田", 2], 佐賀の葉隠れ武者: ["佐賀", 1], 土佐のいごっそう: ["高知", 1],
};
const kinds = (c: C, list: C["W"], ok: (course: string) => boolean) => new Set(list.flatMap(r => (r.course && ok(r.course) ? [r.course] : []))).size;
const surfaces = (list: C["W"]) => new Set(list.map(r => r.surface)).size;
const perYear = (list: C["W"]) => Math.max(0, ...list.map(r => count(list, x => x.year === r.year)));
const wins = (n: number): Test => c => run(c.A, r => r.place === 1) >= n;
const dist = (n: number, f: (d: number) => boolean, graded = false): Test => c => count(graded ? c.G : c.W, r => f(r.distance)) >= n;

export const KANMURI: Record<string, Test> = {
  ...Object.fromEntries(Object.entries(RACE).map(([k, name]) => [k, (c: C) => won(c, name)])),
  冠を重ねた者: c => c.g1.length >= 3, 五つ星の王者: c => c.g1.length >= 5, 七つの冠の覇者: c => c.g1.length >= 7, 伝説になった馬: c => c.g1.length >= 10,
  二冠の若武者: c => nset(c, ...COLTS) >= 2, 三冠の覇者: c => nset(c, ...COLTS) >= 3, 二冠の才媛: c => nset(c, ...FILLIES) >= 2, 三冠の女王: c => nset(c, ...FILLIES) >= 3, 砂の三冠王: c => nset(c, ...DIRT) >= 3,
  変則二冠の雄: c => ["日本ダービー", "桜花賞", "オークス"].some(n => sameYear(c, "NHKマイルC", n)),
  春を統べた王: c => sameYear(c, "大阪杯", "天皇賞（春）", "宝塚記念"), 秋を統べた王: c => sameYear(c, "天皇賞（秋）", "ジャパンC", "有馬記念"),
  春秋の盾の主: c => nset(c, "天皇賞（春）", "天皇賞（秋）") >= 2, 春秋のグランプリ王: c => nset(c, "宝塚記念", "有馬記念") >= 2, 春秋の電撃王: c => nset(c, "高松宮記念", "スプリンターズS") >= 2, 春秋のマイル王: c => nset(c, "安田記念", "マイルチャンピオンシップ") >= 2,
  芝と砂の二刀流: c => surfaces(c.G) === 2, 芝と砂の支配者: c => surfaces(c.g1) === 2,
  三階級の覇者: c => c.g1.some(r => r.distance <= 1400) && c.g1.some(r => r.distance === 1600) && c.g1.some(r => r.distance >= 2000),
  王座を守った者: c => repeat(c.g1, 2), 三連覇の絶対王者: c => repeat(c.g1, 3),
  名物レースの主: c => c.G.some(a => count(c.G, b => b.name === a.name) >= 2),
  古馬を退けた新星: c => c.g1.some(r => age(c, r) === 3 && raceOf(r)?.age === "3+"),
  牡馬を退けた女傑: c => c.h.sex === "female" && c.g1.some(r => raceOf(r)?.sex !== "female"),
  早咲きの大輪: c => [2, 3].every(a => c.g1.some(r => age(c, r) === a)),
  長く咲いた大輪: c => new Set(c.g1.map(r => r.year)).size >= 3,
  一年を支配した王: c => perYear(c.g1) >= 4,
  時代の顔: () => false, 時代を築いた者: () => false, // 年度代表馬を選ぶしくみは、まだない

  期待の新星: c => c.A[0]?.place === 1, 衝撃の新人: c => c.A[0]?.place === 1 && gap(c.A[0]) >= 1,
  三連勝の勢い者: wins(3), 五連勝の疾風: wins(5), 七連勝の怪物: wins(7), 十連勝の伝説: wins(10),
  土つかずの新鋭: c => c.A.length >= 3 && c.A.slice(0, 3).every(r => r.place === 1),
  無敗の重賞馬: c => unbeaten(c, gr), 無敗の王者: c => unbeaten(c, isG1), 無敗のダービー馬: c => unbeaten(c, r => r.name === "日本ダービー"),
  土つかずの名馬: c => !!c.h.retired && c.A.length >= 5 && c.A.every(r => r.place === 1),
  連を外さなかった精鋭: c => run(c.A, r => r.place! <= 2) >= 10, 盤石の走者: c => c.A.length >= 10 && c.A.every(r => r.place! <= 3), 鉄壁の掲示板: c => run(c.A, r => r.place! <= 5) >= 12,
  重賞三連勝の主役: c => run(c.A.filter(gr), r => r.place === 1) >= 3,
  階段を駆け上がった馬: c => c.A.some((r, i) => i >= 3 && r.place === 1 && gr(r) && c.A.slice(i - 3, i).every(x => x.place === 1 && !gr(x))),

  電撃の快足: dist(3, d => d <= 1200), 短距離の貴公子: dist(3, d => d <= 1400, true),
  直千の矢: c => c.W.some(r => r.course === "新潟" && r.distance === 1000),
  マイルの職人: dist(3, d => d === 1600), 千八の仕事人: dist(3, d => d === 1800), 二千の求道者: dist(3, d => d === 2000),
  王道を歩んだ者: dist(2, d => d >= 2400, true), 無尽蔵のスタミナ: dist(2, d => d >= 3000),
  距離の壁を越えた馬: c => c.W.some(r => r.distance <= 1400) && c.W.some(r => r.distance >= 2200),
  短距離一筋: c => c.A.length >= 10 && c.A.every(r => r.distance <= 1400), 砂一筋の職人: c => c.A.length >= 15 && c.A.every(r => r.surface === "dirt"),
  新しい道を見つけた馬: c => c.A.findIndex((r, i) => i > 0 && r.surface !== c.A[i - 1]!.surface) >= 0 && c.A.find((r, i) => i > 0 && r.surface !== c.A[i - 1]!.surface)!.place === 1,

  ...Object.fromEntries(Object.entries(COURSE).map(([k, [course, n]]) => [k, (c: C) => count(c.W, r => r.course === course) >= n])),
  日本を巡った旅馬: c => kinds(c, c.A, x => courses.includes(x)) >= 10,
  どこでも千両役者: c => kinds(c, c.G, x => courses.includes(x)) >= 5,
  全国行脚の砂王: c => kinds(c, c.G, x => nar.includes(x)) >= 4,
};
