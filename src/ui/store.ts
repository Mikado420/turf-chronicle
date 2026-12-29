// 画面の状態。1手ごとに IndexedDB に保存する
import { useSyncExternalStore } from "react";
import { del, get, set } from "idb-keyval";
import { CONFIG } from "../config";
import { apply, newWorld } from "../game/game";
import type { Action, World } from "../game/types";
import { sound, START_NEW } from "./backup";
import type { OddsReply, OddsRequest } from "./odds.worker";
import { SERVER, tsunagu, type Net } from "./tsunagu";
import { hasYears, yearsFrom } from "./years";

const KEY = "turf-chronicle-2", OLD_KEY = "turf-chronicle"; // OLD_KEY=第1段階の記録。読み込まず、消しもしない
/** net=サーバーにつないでいるときだけ。このときの world は、届いた物から作った影（kage.ts） */
export interface State { world: World | null; loaded: boolean; error: string; net?: Net }

let state: State = { world: null, loaded: false, error: "" };
let ready: OddsReply | null = null; // 先に計算した倍率
let dry = false; // 開発用の仮の画面では保存しない
let saving: Promise<unknown> = Promise.resolve();
let since = Date.now(); // 段階ごとの秒を測る時計
export const tick = (): void => { since = Date.now(); };
/** 書きかけの記録が終わるのを待つ */
export const whenSaved = (): Promise<unknown> => saving;
const listeners = new Set<() => void>();
const worker = new Worker(new URL("./odds.worker.ts", import.meta.url), { type: "module" });

function emit(patch: Partial<State>): void {
  state = { ...state, ...patch };
  for (const f of listeners) f();
}

function commit(world: World): void {
  emit({ world, error: "" });
  if (dry) return;
  saving = saving.then(() => set(KEY, world)).catch(() => emit({ error: "保存できませんでした" }));
}

const years = yearsFrom(document.baseURI);
/** その年と次の年の史実を読んでおく。読めなければ false */
export async function prepare(year: number): Promise<boolean> {
  try { await years(year); return true; } catch { emit({ error: "データを読めませんでした。通信できる所で、もう一度押してください" }); return false; }
}

let wire: ReturnType<typeof tsunagu> | undefined;
/** サーバーとの線。端末の中だけで動くときは undefined */
export const online = () => wire;

const keyOf = (w: World) => `${w.seed}-${w.year}-${w.week}`;

/** 今の週の倍率が用意できていれば入れる */
function fill(world: World): World {
  if (!ready || ready.key !== keyOf(world) || world.races.every(w => w.odds?.trio)) return world;
  const tables = ready.tables;
  return { ...world, races: world.races.map(w => { const t = tables.find(x => x.raceId === w.race.id); return t ? { ...w, odds: t.odds, oddsAfterScratch: t.oddsAfterScratch } : w; }) };
}

function order(world: World): void {
  const next = world.phase === "result";
  if (!world.owners.length || (!next && (world.phase !== "prep" || world.races.every(w => w.odds?.trio)))) return;
  worker.postMessage({ world, next, base: document.baseURI } satisfies OddsRequest);
}

/** 見ている3連単の組の倍率を頼む。届いたら表に足す */
export function askOdds(raceId: string, combos: number[][]): void {
  if (wire) wire.trifecta(raceId, combos);
  else if (state.world) worker.postMessage({ world: state.world, next: false, base: document.baseURI, raceId, combos } satisfies OddsRequest);
}

function addTrifecta(world: World, { raceId, odds, afterScratch }: NonNullable<OddsReply["trifecta"]>): World {
  return { ...world, races: world.races.map(w => (w.race.id !== raceId || !w.odds ? w : {
    ...w, odds: { ...w.odds, trifecta: { ...w.odds.trifecta, ...odds } },
    ...(w.oddsAfterScratch && { oddsAfterScratch: { ...w.oddsAfterScratch, trifecta: { ...w.oddsAfterScratch.trifecta, ...afterScratch } } }),
  })) };
}

worker.onmessage = (e: MessageEvent<OddsReply>) => {
  const t = e.data.trifecta;
  if (t) {
    if (state.world && keyOf(state.world) === e.data.key) commit(addTrifecta(state.world, t));
    return;
  }
  ready = e.data;
  if (!state.world) return;
  const world = fill(state.world);
  if (world !== state.world) commit(world);
};

export async function load(): Promise<void> {
  if (SERVER) { // 端末の記録は読まず、消しもしない
    wire ??= tsunagu((world, net) => emit({ world, net, loaded: true }), error => emit({ error }), prepare, hasYears);
    return wire.open();
  }
  const read = (key: string) => get<unknown>(key).catch(() => undefined);
  const saved = await read(KEY), world = sound(saved) ? saved : null;
  const old = !world && (saved ?? (await read(OLD_KEY))) !== undefined;
  tick();
  emit({ world, loaded: true, error: old ? START_NEW : "" });
  if (world) { order(world); void years(world.year).catch(() => {}); }
}

/** 今の World（開発中の自動の操作用） */
export const current = (): World | null => state.world;

/** 仮の進み具合を表示する（開発中の確認用） */
export function preview(world: World | null, net?: Net): void {
  dry = true;
  emit({ world, loaded: true, error: "", ...(net && { net }) });
}

let waiting = false; // 史実を読んでいる間は、次の1手を受けない
export function dispatch(action: Action, seed = 1): void {
  if (wire) { if (state.error) emit({ error: "" }); return wire.act(action); }
  if (waiting) return;
  const year = state.world?.year ?? CONFIG.koyomi.first;
  if (!hasYears(year)) {
    waiting = true;
    void prepare(year).then(ok => { waiting = false; if (ok) dispatch(action, seed); });
    return;
  }
  try {
    const before = state.world ?? newWorld(seed), now = Date.now(), timed = action.type !== "newGame" && action.type !== "recordSeen" && action.type !== "cmSeen";
    const world = fill(apply(before, timed ? { ...action, sec: (now - since) / 1000 } : action));
    since = now;
    commit(world);
    if (!hasYears(world.year)) void years(world.year).catch(() => {}); // 年が変わったら、次の年を裏で読む
    if (action.type === "newGame" || action.type === "shown" || action.type === "next") order(world);
  } catch (e) {
    emit({ error: e instanceof Error ? e.message : String(e) });
  }
}

export async function reset(): Promise<void> {
  if (wire) return; // 全員の競馬界は、端末からは消さない
  await saving;
  if (!dry) await del(KEY);
  ready = null;
  emit({ world: null, error: "" });
}

/** 読み込んだ記録と入れ替える */
export async function restore(world: World): Promise<void> {
  if (wire) return;
  ready = null;
  tick();
  commit(world);
  order(world);
  await saving;
}

const subscribe = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f); };
export const useStore = (): State => useSyncExternalStore(subscribe, () => state);
