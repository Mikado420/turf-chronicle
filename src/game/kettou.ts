// 血統を読む：親の引き方、クロスと血量、クロスになる馬の個性、相性の良い組（kimari 4）
import { CONFIG } from "../config";
import { total } from "../core/horse";
import type { Horse, Kin, StatKey, Stats } from "../core/types";
import kana from "../data/kana.json";
import { kinOf, MEIBA, SHUBOBA, toHorse, type Meiba, type Shuboba } from "./data";
import type { World } from "./types";

const H = CONFIG.haigo;
export type Lookup = (id: string) => Kin | undefined;
export const STATS: StatKey[] = ["speed", "stamina", "burst", "guts", "power"];

/** ゲームの馬を先に見て、いなければ史実の血統を引く。データにない父は名前だけの馬にする */
/** 牧場やセリの馬の、名前と父だけの母。番号の中に名前と父を入れて、別の置き場所を持たない */
export const haneId = (name: string, sireId: string): string => `h:${name}|${sireId}`;
const hane = (id: string): Kin | undefined => { if (!id.startsWith("h:")) return undefined; const at = id.indexOf("|"); return { id, name: id.slice(2, at), sireId: id.slice(at + 1) }; };
/** 牧場で売っている牝馬（まだ競馬界にいない） */
const uri = (world: World, id: string): Kin | undefined => { if (!/^r\d+-/.test(id)) return undefined; for (const o of world.owners) { const h = o.ranchMares?.find(x => x.id === id); if (h) return h; } return undefined; };
export const lookupOf = (world: World): Lookup => id => world.horses[id] ?? kinOf(id) ?? hane(id) ?? uri(world, id) ?? (id.startsWith("s:") ? { id, name: id.slice(2) } : undefined);

export const MEIBA_BY_ID = new Map<string, Meiba>(MEIBA.map(m => [m.id, m]));
/** 能力の分かる馬（愛馬と名馬）。海外の種牡馬や、名馬でない母は undefined */
export function horseOf(world: World, id: string): Horse | undefined {
  const m = MEIBA_BY_ID.get(id);
  return world.horses[id] ?? (m && toHorse(m));
}

/** 血統表に出す名前。よく出る英語の名前はカタカナにする */
export const yomi = (name: string): string => (kana as Record<string, string>)[name] ?? name;

// ---- クロス
export type Kosa = "薄い" | "奇跡の血量" | "濃い";
export interface Cross { id: string; name: string; sire: number; dam: number; blood: number; kind: Kosa }
export const kosaOf = (blood: number): Kosa => (blood < H.blood.miracle ? "薄い" : blood < H.blood.dense ? "奇跡の血量" : "濃い");

type Path = { gen: number; child?: string };
/** 1頭の先祖を、5代前まで全部の道でたどる */
function paths(id: string | undefined, lookup: Lookup, gen = 1, child?: string, out = new Map<string, Path[]>()): Map<string, Path[]> {
  const k = id && gen <= H.depth ? lookup(id) : undefined;
  if (!k) return out;
  out.set(k.id, [...(out.get(k.id) ?? []), { gen, ...(child && { child }) }]);
  paths(k.sireId, lookup, gen + 1, k.id, out);
  return paths(k.damId, lookup, gen + 1, k.id, out);
}
/** 父の側と母の側の両方にいる馬。血量の多い順。クロスした馬の先祖は、それだけでは数えない */
export function crossesOf(sireId: string, damId: string, lookup: Lookup): Cross[] {
  const a = paths(sireId, lookup), b = paths(damId, lookup), both = (id?: string) => !!id && a.has(id) && b.has(id), out: Cross[] = [];
  for (const [id, up] of a) {
    const down = b.get(id), name = lookup(id)?.name;
    if (!down || !name) continue;
    const x = up.filter(p => !both(p.child)), y = down.filter(p => !both(p.child));
    if (!x.length && !y.length) continue;
    const blood = [...up, ...down].reduce((s, p) => s + 0.5 ** p.gen, 0) * 100, near = (p: Path[]) => Math.min(...p.map(q => q.gen));
    out.push({ id, name, sire: near(up), dam: near(down), blood, kind: kosaOf(blood) });
  }
  return out.sort((p, q) => q.blood - p.blood || p.sire + p.dam - q.sire - q.dam);
}
/** 5代にクロスがないと言えるか。両方の親の父が分からないときは、決めつけない */
export const knownBoth = (sireId: string, damId: string, lookup: Lookup): boolean => !!lookup(sireId)?.sireId && !!lookup(damId)?.sireId;

// ---- クロスになる馬の個性。all=全体に少し、dist=距離（−1短い 1長い）、stars=このクロスの名馬
export interface Kosei { up: StatKey[]; all?: boolean; rough?: boolean; gentle?: boolean; long?: boolean; surface?: "turf" | "dirt"; dist?: -1 | 1; said?: string; stars?: string[] }
const KOSEI: Record<string, Kosei> = {
  ナスルーラ: { up: ["speed"], rough: true },
  ネアルコ: { up: [], all: true },
  ハイペリオン: { up: ["guts"], gentle: true },
  ノーザンダンサー: { up: [], all: true },
  アルマームード: { up: ["stamina"], surface: "turf" },
  ネイティヴダンサー: { up: ["power"], surface: "dirt" },
  レイズアネイティヴ: { up: ["speed", "power"], surface: "dirt", dist: -1 },
  ボールドルーラー: { up: ["speed"], dist: -1 },
  サンデーサイレンス: { up: ["burst"], surface: "turf", rough: true },
  ヘイルトゥリーズン: { up: ["stamina", "burst"], dist: 1 },
  ヘイロー: { up: ["stamina"], surface: "turf", rough: true },
  ノーザンテースト: { up: ["burst"], long: true, said: "「産駒は3度変わる」と言われた種牡馬", stars: ["オルフェーヴル", "ドリームジャーニー"] },
  リファール: { up: ["stamina"], surface: "turf", dist: 1 },
  ミスタープロスペクター: { up: ["power"], surface: "dirt" },
  ロベルト: { up: ["stamina", "guts"], dist: 1 },
  ディープインパクト: { up: ["burst"], surface: "turf", dist: 1 },
  クロフネ: { up: ["speed", "power"], surface: "dirt" },
  ステイゴールド: { up: ["stamina"], rough: true },
  ロードカナロア: { up: ["power", "speed"], dist: -1 },
};
/** 昔からよく出る種牡馬の個性（知られている特徴から置いた）。名前：得意な力、d ダート t 芝、+ 長い距離 - 短い距離、! 気性 */
const V: Record<string, StatKey> = { ス: "speed", タ: "stamina", 瞬: "burst", 根: "guts", パ: "power" };
const MUKASHI: Record<string, Kosei> = Object.fromEntries(`
ニジンスキー タ+t|ニアークティック ス|ヌレイエフ スパt|サドラーズウェルズ タパ+t|プリンスキロ タ+|ナシュア パd|リボー タ+!|ネヴァーベンド ス|ヒンドスタン タ+t|バックパサー パ根d|セクレタリアト スパ|ネヴァーセイダイ タ
マイバブー ス|シアトルスルー スパd|ダンジグ ス-|ストームキャット スパ-d!|トニービン タ瞬+t|ブラッシンググルーム ス瞬t|フェアトライアル ス-|フレンチデピュティ パd|デインヒル スパ-t|マームード タ|インリアリティ スd|ヴィクトリアパーク タ
グロースターク タ+|クリムゾンサタン ス!|プリンスジョン タ|キングマンボ パ|ファロス タt|ターントゥ ス|サーゲイロード スt|クリスエス パタ|リヴァーマン スt|デピュティミニスター パd|ドナテッロ タ+|Roman ス-|ヴェイグリーノーブル タ+t
ネヴァービート タ|ビッグゲーム ス|ガーサント タt|トムフール ス|グレイソヴリン スt!|オーエンテューダー タ+|クレイロン スt|ミルリーフ タt|レリック ス!|ロイヤルチャージャー ス!|スワップス スd|フォルリ タ|ダンシングブレーヴ 瞬タt|ブレニム タ
レッドゴッド ス!|フォーティナイナー スパ-d|ポリネシアン ス-|ストームバード ス|ジェベル ス|ゴーンウェスト パス-|トムロルフ タ|プリンスリーギフト ス-t|パレスタイン ス|リュティエ スt|アンビオリクス タ|ダマスカス パd|カロ ス瞬|シルバーシャーク ス-
ヴェンチア ス-t|セントクレスピン タt|ファリス タt|ロイヤルスキー ス-|サーアイヴァー 瞬t|ファピアノ スパd|チャイナロック タ+|テューダーミンストレル ス-|ラストタイクーン スt|フェアリーキング スt|シンザン タ根t|ハイセイコー パス|アローエクスプレス ス-t|タケシバオー スパ|ヤマニンスキー タt|ルーラーシップ タ+t|アリシドン タ+|アルサイド タ+|セフト ス-|クラリオン ス`
  .trim().split(/[|\n]/).map(x => {
    const [name, c] = x.split(" ") as [string, string], has = (k: string) => c.includes(k);
    return [name, { up: [...c].flatMap(k => V[k] ?? []), ...(has("!") && { rough: true }), ...(has("d") ? { surface: "dirt" as const } : has("t") && { surface: "turf" as const }), ...(has("+") ? { dist: 1 as const } : has("-") && { dist: -1 as const }) }];
  }));

// ---- 海外の種牡馬（shuboba.json）。能力の数字はないので、書いてある特徴から形を作る
const UMI = new Map<string, Shuboba>(SHUBOBA.kaigai.map(s => [`s:${s.name}`, s]));
const KYORI: Record<string, [number, number]> = { 短距離: [1000, 1400], マイル: [1400, 1800], 中距離: [1800, 2200], 長距離: [2400, 3200] };
const goodOf = (s: { good?: string }): StatKey[] => STATS.filter(k => s.good?.includes({ speed: "スピード", stamina: "スタミナ", burst: "瞬発力", guts: "根性", power: "パワー" }[k]));
/** 適性と、平均からの得意・不得意 */
export interface Katachi { turf: number; dirt: number; min: number; max: number; form: Stats }
const formOf = (up: StatKey[]): Stats => Object.fromEntries(STATS.map(k => [k, !up.length ? 0 : up.includes(k) ? H.umi.good : (-H.umi.good * up.length) / (STATS.length - up.length)])) as Stats;
/** 愛馬・名馬は能力から、海外の種牡馬と昔の種牡馬は書いてある特徴から。どれでもなければ undefined */
export function katachiOf(world: World, id: string): Katachi | undefined {
  const h = horseOf(world, id), s = UMI.get(id), [on, off] = H.umi.surface as [number, number];
  if (h) { const m = total(h.peak), a = h.aptitude; return { turf: a.turf, dirt: a.dirt, min: a.minDistance, max: a.maxDistance, form: Object.fromEntries(STATS.map(k => [k, h.peak[k] - m])) as Stats }; }
  if (s?.surface) {
    const d = Object.entries(KYORI).filter(([k]) => s.dist?.includes(k)).map(([, v]) => v), turf = s.surface.includes("芝"), dirt = s.surface.includes("ダート");
    return { turf: turf ? on : off, dirt: dirt ? on : off, min: d.length ? Math.min(...d.map(x => x[0])) : H.neutral[0]!, max: d.length ? Math.max(...d.map(x => x[1])) : H.neutral[1]!, form: formOf(goodOf(s)) };
  }
  const o = id.startsWith("s:") ? MUKASHI[id.slice(2)] : undefined;
  if (!o) return undefined;
  const [min, max] = H.umi.far[(o.dist ?? 0) + 1]!;
  return { turf: o.surface === "dirt" ? off : on, dirt: o.surface === "turf" ? off : o.surface === "dirt" ? on : H.umi.both, min: min!, max: max!, form: formOf(o.up) };
}
/** その馬の得意な力（平均より高い力を2つまで） */
const strong = (h: Horse): StatKey[] => { const m = total(h.peak); return STATS.filter(k => h.peak[k] >= m + H.strong).sort((a, b) => h.peak[b] - h.peak[a]).slice(0, 2); };
/** クロスになる馬の個性。表にない馬は、その馬の能力から決める。能力も分からなければ undefined */
export function koseiOf(world: World, id: string): Kosei | undefined {
  const name = lookupOf(world)(id)?.name, fixed = name && !world.horses[id]?.ownerId ? KOSEI[name] : undefined;
  if (fixed) return fixed;
  const old = name && !id.startsWith("m:") && !world.horses[id] ? MUKASHI[name] : undefined, umi = UMI.get(id), h = horseOf(world, id);
  if (old) return old;
  if (umi) { const k = katachiOf(world, id)!, mid = (k.min + k.max) / 2; return { up: goodOf(umi), surface: k.dirt > k.turf ? "dirt" : "turf", ...(mid < 1500 ? { dist: -1 as const } : mid > 2200 ? { dist: 1 as const } : {}) }; }
  if (!h) return undefined;
  const up = strong(h), mid = (h.aptitude.minDistance + h.aptitude.maxDistance) / 2;
  return {
    up, ...(!up.length && { all: true }), ...((h.temper === "激しい" || h.temper === "気分屋") && { rough: true }), ...(h.temper === "素直" && { gentle: true }), ...(h.long && { long: true }),
    surface: h.aptitude.dirt > h.aptitude.turf ? "dirt" : "turf", ...(mid < 1500 ? { dist: -1 as const } : mid > 2200 ? { dist: 1 as const } : {}),
  };
}

// ---- ニックス。相性が良いとよく言われる組（父の系統, 母父の系統）。ほかは、ゲームで実績ができた組を足す（haigo.ts）
const NICKS: [string, string][] = [
  ["ステイゴールド", "メジロマックイーン"], ["サンデーサイレンス", "ノーザンテースト"], ["サンデーサイレンス", "トニービン"], ["キングカメハメハ", "サンデーサイレンス"],
  ["シンボリクリスエス", "サンデーサイレンス"], ["ロードカナロア", "サンデーサイレンス"], ["エピファネイア", "キングカメハメハ"], ["モーリス", "ディープインパクト"],
];
/** 父か父の父と、母父か母父の父が、相性の良い組か */
export function famousNicks(sireId: string, bmsId: string, lookup: Lookup): boolean {
  const line = (id: string) => { const k = lookup(id); return [k?.name, k?.sireId && lookup(k.sireId)?.name]; };
  const a = line(sireId), b = line(bmsId);
  return NICKS.some(([x, y]) => a.includes(x) && b.includes(y));
}
