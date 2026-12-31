// 第2段階のデータを、型を付けて取り出す。年ごとのファイルは、読み方（Reader）を外から渡す
import { styleParts } from "../core/horse";
import { normal } from "../core/sim";
import type { GrowthType, Horse, Kin, Sex, Style, Temper, TraitName } from "../core/types";
import hinbaData from "../data/hinba.json";
import hitoData from "../data/hito.json";
import hitokotoData from "../data/hitokoto.json";
import imyoData from "../data/imyo.json";
import kettoData from "../data/ketto.json";
import meibaData from "../data/meiba.json";
import shubobaData from "../data/shuboba.json";
import { blank, bodyOf } from "./blank";
import { shijitsuKeiro } from "./keiro";
import { seeded } from "./seed";

export interface Meiba {
  id: string; name: string; born: number; sex: Sex; level: number; stats: [number, number, number, number, number];
  health: number; healthYoung: number; turf: number; dirt: number; min: number; max: number;
  style: Style; temper: Temper; grow: GrowthType; long: boolean | number; traits: TraitName[];
  g1: number; g1eq: number; fee?: number | null; breed: [number, number] | null; futatsuna: string | null; guest?: string;
}
export interface Hinba { id?: string; name: string; kind: "haha" | "meiba"; meihin: boolean | number; from?: number; to?: number; sire?: string; bms?: string; born?: number; kodashi: number; foals: Record<string, 0 | 1>; rentFirst?: number; rent?: number }
export interface Shuboba { name: string; from: number; to: number; fee: number; kodashi: number; /** 海外の種牡馬だけ：向く馬場、距離、得意な力（言葉） */ surface?: string; dist?: string; good?: string }
export interface Hito { id: string; name: string; from: number; to: number; only?: boolean | number | number[]; st: number[]; rank: string; good?: unknown }
export interface Imyo { id: string; name: string; female: string; cond: string; rare: number; cat: string }
/** 再現の材料（README の saigen） */
export interface SaigenHorse { h: string; id?: string; o: number; p: number; od?: number; mg: number; t6: number; pref: number; flex?: number; kg: number; tk: number; sc?: unknown; j?: string }
export interface Saigen { race: string; name: string; md: [number, number]; n: number; tm?: number /* 勝ち時計（秒） */; R: { going: number }; H: SaigenHorse[] }
/** 戦歴の1行：年,月,日,場,レース,格,芝ダ,距離,馬場,頭数,人気,着順,着差,時計,上がり,斤量,勝ち馬か2着馬 */
export type Senreki = Record<string, (string | number | null)[][]>;

export const MEIBA = meibaData as unknown as Meiba[];
export const HINBA = hinbaData as unknown as Hinba[];
export const SHUBOBA = shubobaData as unknown as { kaigai: Shuboba[]; nihon: Shuboba[]; kodashi: Record<string, number> };
export const HITO = hitoData as unknown as { kishu: Hito[]; chokyoshi: Hito[] };
/** 史実の父と母の名前（分からなければ空）。kinBook だけが使う */
const KETTO = kettoData as unknown as Record<string, [string, string]>;
export const IMYO = imyoData as unknown as Imyo[];
/** レースの名前ごとの、CMの最後の一言 */
export const HITOKOTO = hitokotoData as unknown as Record<string, string[]>;

const kodashiOf = new Map<string, number>([...HINBA.flatMap(h => (h.id ? [[h.id, h.kodashi] as [string, number]] : [])), ...Object.entries(SHUBOBA.kodashi)]);

// ---- 血統のつながり。名前が2頭以上に当たるときは、つながない
const damKey = (h: Hinba) => h.id ?? `d:${h.name}`;
function kinBook(): Map<string, Kin> {
  const book = new Map<string, Kin>(MEIBA.map(m => [m.id, { id: m.id, name: m.name, born: m.born }]));
  const males = new Map(MEIBA.filter(m => m.sex === "male").map(m => [m.name, m])), all = new Map(MEIBA.map(m => [m.name, m]));
  const sireId = (name: string | undefined, born?: number): string | undefined => {
    if (!name) return;
    const m = males.get(name);
    if (m && (born === undefined || m.born < born)) return m.id;
    const id = `s:${name}`;
    if (!book.has(id)) book.set(id, { id, name });
    return id;
  };
  for (const h of HINBA) {
    const id = damKey(h), sire = sireId(h.sire, h.born);
    const k: Kin = book.get(id) ?? { id, name: h.name, ...(h.born && { born: h.born }) };
    if (sire) k.sireId = sire;
    const grand = sireId(h.bms, h.born);
    if (grand) { // 母の名は分からないが、母の父は分かる
      k.damId = `u:${id}`;
      book.set(k.damId, { id: k.damId, name: "", sireId: grand });
    }
    book.set(id, k);
  }
  const dams = new Map<string, Hinba[]>();
  for (const h of HINBA) for (const name of Object.keys(h.foals ?? {})) {
    const m = all.get(name);
    if (m && m.id !== h.id && (!h.born || h.born < m.born)) dams.set(m.id, [...(dams.get(m.id) ?? []), h]);
  }
  for (const [id, list] of dams) if (list.length === 1) {
    const k = book.get(id)!, dam = damKey(list[0]!);
    k.damId = dam;
    book.delete(`u:${id}`);
  }
  // 史実の父と母。上でつながった所はそのままにし、空いている所だけを足す
  const females = new Map([...HINBA.map(h => [h.name, damKey(h)] as const), ...MEIBA.filter(m => m.sex === "female").map(m => [m.name, m.id] as const)]);
  const link = (k: Kin): void => {
    const [sire, dam] = KETTO[k.name] ?? ["", ""];
    if (sire && !k.sireId) k.sireId = sireId(sire, k.born);
    if (dam && (!k.damId || k.damId.startsWith("u:"))) {
      if (k.damId) book.delete(k.damId);
      k.damId = females.get(dam) ?? `m:${dam}`;
      if (!book.has(k.damId)) book.set(k.damId, { id: k.damId, name: dam });
    }
  };
  for (const k of book.values()) link(k); // 足した親も、この繰り返しの中で順に回る
  return book;
}
const KIN = kinBook();
/** 史実の馬の親を引く。ゲームで生まれた馬は、world.horses を先に見てからこれを使う */
export const kinOf = (id: string): Kin | undefined => KIN.get(id);
/** 競馬界にいない史実の馬（種牡馬・名牝・引退した名馬）の毛色。分からなければ鹿毛 */
export const soraKeiro = (id: string): string => shijitsuKeiro(KIN.get(id)?.name ?? (id.startsWith("s:") ? id.slice(2) : "")) ?? "鹿毛";

/** 名馬1頭を、遊びの馬にする。馬体重と波は id で決まる */
export function toHorse(m: Meiba): Horse {
  const r = seeded(0, "body", m.id), [speed, stamina, burst, guts, power] = m.stats, kin = KIN.get(m.id);
  return {
    ...blank(), id: m.id, name: m.name, kind: "legend", sex: m.sex, birthYear: m.born,
    peak: { speed, stamina, burst, guts, power }, growth: m.grow, long: !!m.long, health: m.health, healthYoung: m.healthYoung,
    temper: m.temper, traits: [...m.traits], aptitude: { turf: m.turf, dirt: m.dirt, minDistance: m.min, maxDistance: m.max },
    style: m.style, ...styleParts(m.style), body: bodyOf(m.sex, r), wave: normal(r), kodashi: kodashiOf.get(m.id) ?? 3,
    ...(m.futatsuna && { titles: [m.futatsuna], title: m.futatsuna }),
    ...(m.breed && { breed: { from: m.breed[0], to: m.breed[1] || null } }),
    ...(kin?.sireId && { sireId: kin.sireId }), ...(kin?.damId && { damId: kin.damId }),
  };
}

/** public/data の中のファイルを読む。画面は fetch、テストと道具はファイルから */
export type Reader = (path: string) => Promise<unknown>;
/** 年ごとのファイルを、いる年だけ読む。同じ年は1度しか読まない */
export function yearLoader(read: Reader) {
  const cache = new Map<string, Promise<unknown>>();
  const once = <T>(path: string): Promise<T> => {
    let p = cache.get(path);
    if (!p) {
      p = read(path);
      cache.set(path, p);
      p.catch(() => cache.delete(path)); // 失敗は残さず、次にまた読む
    }
    return p as Promise<T>;
  };
  return { saigen: (year: number) => once<Saigen[]>(`saigen/${year}.json`), senreki: (born: number) => once<Senreki>(`senreki/${born}.json`), shotai: () => once<Senreki>("senreki/shotai.json") };
}
