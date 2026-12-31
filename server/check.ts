// 端末から来た文を確かめて、知っている形に作り直す。知らない項目は捨て、範囲の外は断る
import { CONFIG } from "../src/config";
import { BET_TYPES } from "../src/core/money";
import type { Bet, BetType } from "../src/core/types";
import { FACILITIES, type Action, type Owner, type Watch } from "../src/game/types";

const S = CONFIG.server;
/** 操作として受ける種類。進行（close・watch・run・shown・next）と登録（newGame）は、ここからは受けない */
export type Move = Exclude<Action["type"], "newGame" | "close" | "watch" | "run" | "shown" | "next">;
import type { TomoMsg } from "./tomo";
export type ClientMsg =
  | { t: "hello"; key: string; pass?: string /* 確認用の競馬界（test）の合言葉 */ } | { t: "join"; key: string; name: string; silk: Owner["silk"] } | { t: "move"; code: string; key: string } | { t: "code" }
  | { t: "act"; id: string; at?: string /* 押したときの段階 */; action: Action } | { t: "ready"; at: string; on: boolean } | { t: "vote"; at: string; votes: Record<string, Watch> } | { t: "done"; at: string }
  | TomoMsg | { t: "touch" } | { t: "rusu" /* 「留守中のできごと」を見終わった */ } | { t: "ask"; id: string; name: string; args: unknown[] };

/** 断る理由。id は、どの操作・問い合わせへの返事か */
export class Bad extends Error { id?: string }
const bad = (): never => { throw new Bad("送られた内容が正しくありません"); };
type Raw = Record<string, unknown>;
export const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** 文字。長さの上限、見えない文字、決まった名前（__proto__ など）を確かめる */
export const str = (v: unknown, max = 64): string => (typeof v === "string" && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v) && !(v in {}) ? v : bad());
export const int = (v: unknown, from: number, to: number): number => (typeof v === "number" && Number.isInteger(v) && v >= from && v <= to ? v : bad());
const one = <T extends string>(v: unknown, list: readonly T[]): T => list.find(x => x === v) ?? bad();
const flag = (v: unknown): boolean => (typeof v === "boolean" ? v : bad());
const KEY = /^[A-Za-z0-9_-]{43}$/; // 32バイトを base64url にした形
const keyText = (v: unknown): string => (typeof v === "string" && KEY.test(v) ? v : bad());

const OPS = ["add", "remove", "invite", "link", "koto", "report", "mae"] as const;
const POLICIES = ["auto", "speed", "stamina", "slow", "aim"] as const, GEARS = ["メンコ", "ブリンカー", "シャドーロール", "リングハミ"] as const, ROADS = ["stud", "mare", "merit"] as const;
const MARKS = ["◎", "○", "▲", "△", ""] as const, WATCH = ["skip", "digest", "full"] as const, TYPES = Object.keys(BET_TYPES) as BetType[];

function bet(v: unknown): Bet {
  if (!isObj(v)) return bad();
  const type = one(v.type, TYPES);
  if (!Array.isArray(v.horses) || v.horses.length !== BET_TYPES[type].size) return bad();
  return { type, horses: v.horses.map(h => int(h, 0, 17)), amount: int(v.amount, 1, 1e8) };
}

/** 組んだ予定の1走ずつと、路線のレースの並び */
export const kumi = (v: unknown): { id: string; rest?: number }[] => (Array.isArray(v) && v.length <= CONFIG.yotei.max ? v.map(k => (isObj(k) ? { id: str(k.id), ...(k.rest !== undefined && { rest: int(k.rest, 0, 26) }) } : bad())) : bad());
const ids = (v: unknown): string[] => (Array.isArray(v) && v.length <= CONFIG.yotei.max ? v.map(x => str(x)) : bad());
const horse = (a: Raw) => ({ horseId: str(a.horseId) });
const make: { [K in Move]: (a: Raw) => Extract<Action, { type: K }> } = {
  buy: a => ({ type: "buy", offer: int(a.offer, 0, 99), name: str(a.name, 9) }),
  mark: a => ({ type: "mark", raceId: str(a.raceId), n: int(a.n, 0, 17), mark: one(a.mark, MARKS) }),
  bet: a => (Array.isArray(a.bets) && a.bets.length <= S.bets ? { type: "bet", raceId: str(a.raceId), bets: a.bets.map(bet) } : bad()),
  answer: a => ({ type: "answer", ...horse(a), next: a.next === null ? null : str(a.next), ...(a.policy !== undefined && { policy: one(a.policy, POLICIES) }), ...(a.yotei !== undefined && { yotei: kumi(a.yotei) }), ...(a.rest !== undefined && { rest: int(a.rest, 0, 26) }), ...(a.mato !== undefined && { mato: a.mato === null ? null : str(a.mato) }) }),
  rosen: a => ({ type: "rosen", ...(a.drop !== undefined ? { drop: int(a.drop, 0, 9) } : { name: str(a.name, 20), ids: ids(a.ids) }) }),
  rest: a => ({ type: "rest", ...horse(a), weeks: int(a.weeks, 0, 99) }),
  pause: a => ({ type: "pause", ...horse(a), ...(a.weeks !== undefined && { weeks: int(a.weeks, 1, 999) }) }),
  resume: a => ({ type: "resume", ...horse(a) }),
  gear: a => ({ type: "gear", ...horse(a), gear: a.gear === null ? null : one(a.gear, GEARS) }),
  skill: a => ({ type: "skill", ...horse(a), skill: str(a.skill) }),
  retire: a => ({ type: "retire", ...horse(a), ...(a.road !== undefined && { road: one(a.road, ROADS) }) }),
  jockey: a => ({ type: "jockey", ...horse(a), jockeyId: str(a.jockeyId) }),
  trainer: a => ({ type: "trainer", ...horse(a), trainerId: str(a.trainerId) }),
  name: a => ({ type: "name", id: str(a.id), name: str(a.name, 9) }),
  release: a => ({ type: "release", id: str(a.id) }),
  buyMare: a => ({ type: "buyMare", id: str(a.id) }),
  sellMare: a => ({ type: "sellMare", id: str(a.id) }),
  build: a => ({ type: "build", facility: one(a.facility, FACILITIES) }),
  breed: a => ({ type: "breed", sire: str(a.sire), dam: str(a.dam) }),
  moshi: a => ({ type: "moshi", id: str(a.id) }),
  kaeru: a => ({ type: "kaeru", k: int(a.k, 0, 2) }),
  limit: a => ({ type: "limit", lot: int(a.lot, 0, 999), max: int(a.max, 0, 1e8) }),
  consign: a => ({ type: "consign", id: str(a.id) }),
  bid: a => ({ type: "bid", ...(a.up !== undefined && { up: int(a.up, 1, 1e6) }), ...(a.drop !== undefined && { drop: flag(a.drop) }) }),
  title: a => ({ type: "title", ...horse(a), name: str(a.name) }),
  recordSeen: () => ({ type: "recordSeen" }),
  cmSeen: a => ({ type: "cmSeen", raceId: str(a.raceId) }),
};

/** 操作を作り直す。owner と sec は、書いてあっても捨てる（持ち主は接続から決める） */
export function readAction(v: unknown): Action {
  if (!isObj(v) || typeof v.type !== "string" || !Object.hasOwn(make, v.type)) return bad();
  return make[v.type as Move](v);
}

function silk(v: unknown): Owner["silk"] {
  if (!isObj(v)) return bad();
  return { pattern: int(v.pattern, 0, 5), base: int(v.base, 0, 7), accent: int(v.accent, 0, 7) }; // 柄6・色8（登録の画面と同じ）
}

/** 1つの文を読む。形が違えば Bad を投げる */
export function readMsg(text: string): ClientMsg {
  if (text.length > S.bytes) return bad();
  let v: unknown;
  try { v = JSON.parse(text); } catch { return bad(); }
  if (!isObj(v)) return bad();
  try { return shape(v); } catch (e) {
    if (e instanceof Bad && typeof v.id === "string" && v.id.length <= 24) e.id = v.id;
    throw e;
  }
}
function shape(v: Raw): ClientMsg {
  switch (v.t) {
    case "hello": return { t: "hello", key: keyText(v.key), ...(v.pass !== undefined && { pass: str(v.pass, 128) }) };
    case "join": return { t: "join", key: keyText(v.key), name: str(v.name, 40), silk: silk(v.silk) };
    case "move": return { t: "move", code: str(v.code, 40), key: keyText(v.key) };
    case "code": return { t: "code" };
    case "act": return { t: "act", id: str(v.id, 24), ...(v.at !== undefined && { at: str(v.at, 24) }), action: readAction(v.action) };
    case "ready": return { t: "ready", at: str(v.at, 24), on: flag(v.on) };
    case "vote": {
      if (!isObj(v.votes) || Object.keys(v.votes).length > 30) return bad();
      return { t: "vote", at: str(v.at, 24), votes: Object.fromEntries(Object.entries(v.votes).map(([id, w]) => [str(id), one(w, WATCH)])) };
    }
    case "done": return { t: "done", at: str(v.at, 24) };
    case "touch": return { t: "touch" };
    case "tomo": return { t: "tomo", op: one(v.op, OPS), ...(v.no !== undefined && { no: int(v.no, 0, S.people) }), ...(v.token !== undefined && { token: str(v.token, 64) }), ...(v.k !== undefined && { k: str(v.k, 80) }), ...(v.text !== undefined && { text: v.text === "" ? "" : str(v.text, 120) }), ...(v.on !== undefined && { on: flag(v.on) }) };
    case "rusu": return { t: "rusu" };
    case "ask": return Array.isArray(v.args) && v.args.length <= 6 ? { t: "ask", id: str(v.id, 24), name: str(v.name, 24), args: v.args } : bad();
    default: return bad();
  }
}

/** 接続元の住所。IPv6 は1軒に /64 が配られるので、前半だけを見る */
export function placeOf(ip: string): string {
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.split("::"), a = head.split(":").filter(Boolean), b = (tail ?? "").split(":").filter(Boolean);
  const all = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return all.slice(0, 4).map(x => x.toLowerCase().replace(/^0+(?=.)/, "")).join(":");
}
/** 同じ場所の画面からの接続だけを受ける */
export function sameHost(url: string, origin: string | null): boolean {
  try { return origin !== null && new URL(origin).host === new URL(url).host; } catch { return false; }
}
