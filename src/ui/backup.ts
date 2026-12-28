// 記録の保存と読み込み。遊びの全部を、縮めて文字にした1つのファイルにする（縮めてあるので、隠す値はそのままでは読めない）
import { CONFIG } from "../config";
import type { World } from "../game/types";

const HEAD = "TURF-CHRONICLE-2:", OLD = "TURF-CHRONICLE-1:"; // OLD=第1段階の記録。読み込まない
export const START_NEW = "新しい競馬界を始める";

async function pipe(bytes: Uint8Array<ArrayBuffer>, by: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());
}

export async function pack(world: World): Promise<string> {
  const z = await pipe(new TextEncoder().encode(JSON.stringify(world)), new CompressionStream("gzip"));
  let s = "";
  for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
  return HEAD + btoa(s);
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const count = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 1;

/** 続きを遊べる形か。欠けている記録と、前の版の記録は読み込まない */
export function sound(w: unknown): w is World {
  if (!isObject(w) || w.version !== 2 || typeof w.seed !== "number" || !count(w.year) || w.year < CONFIG.koyomi.first || !count(w.week) || w.week > 52) return false;
  if (!["prep", "vote", "race", "result"].includes(w.phase as string)) return false;
  if (!["horses", "bias"].every(k => isObject(w[k])) || !["owners", "races", "answered", "log", "condition"].every(k => Array.isArray(w[k]))) return false;
  const { owners, races, horses } = w as unknown as World;
  if (!owners.length || !owners.every(o => isObject(o) && typeof o.id === "string" && typeof o.name === "string" && Number.isFinite(o.medals) && isObject(o.silk) && Number.isFinite(o.earned) && [o.keep, o.marks, o.bets, o.facilities].every(isObject) && [o.market, o.mares, o.skills].every(Array.isArray))) return false;
  return races.length > 0 && races.every(r => isObject(r) && isObject(r.race) && Array.isArray(r.entries) && r.entries.every(e => !!horses[e.horseId]));
}

/** 読めないファイル、途中で切れたファイルは、誤りにする */
export async function unpack(text: string): Promise<World> {
  const t = text.trim();
  if (t.startsWith(OLD)) throw new Error(`前の版の記録は使えません。${START_NEW}`);
  if (!t.startsWith(HEAD)) throw new Error("ターフクロニクルの記録ではありません");
  let world: unknown;
  try {
    const bytes = Uint8Array.from(atob(t.slice(HEAD.length)), c => c.charCodeAt(0));
    world = JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream("gzip"))));
  } catch { throw new Error("ファイルが壊れているため、読み込めません"); }
  if (!sound(world)) throw new Error("ファイルの中身が足りないため、読み込めません");
  return world;
}

/** ファイルを渡す。iPhoneのホーム画面版では、共有の画面から「"ファイル"に保存」を選ぶ */
export async function give(name: string, text: string): Promise<void> {
  const file = new File([text], name, { type: "text/plain" });
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
