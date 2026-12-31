// 友達、予想の一言・ニュースのひとこと、通報、発走前を飛ばす印。一言は、友達どうし（両方が登録）にしか配らない
import { CONFIG } from "../src/config";
import type { World } from "../src/game/types";
import { yosoSeiseki } from "../src/game/kiroku";
import { Bad } from "./check";
import { clean } from "./join";
import type { Meta, Saved } from "./store";

const S = CONFIG.server;
export type TomoOp = "add" | "remove" | "invite" | "link" | "koto" | "report" | "mae";
export interface TomoMsg { t: "tomo"; op: TomoOp; no?: number; token?: string; k?: string; text?: string; on?: boolean }

const no = (text: string): never => { throw new Bad(text); };
const added = (meta: Meta, at: number): number[] => meta.members[at]?.tomo ?? [];
/** 両方が登録している相手 */
export const friendsOf = (meta: Meta, at: number): number[] => added(meta, at).filter(x => added(meta, x).includes(at) && !meta.members[x]!.stop);

function add(meta: Meta, from: number, to: number): void {
  const me = meta.members[from]!;
  if (added(meta, from).includes(to)) return;
  if (added(meta, from).length >= S.tomo) no("友達はこれ以上登録できません");
  me.tomo = [...added(meta, from), to];
}

/** 友達まわりの1手。断るときは Bad を投げる */
export function tomoAct({ world, meta }: Saved, at: number, m: TomoMsg, now: number, random: () => string): void {
  const me = meta.members[at]!;
  const other = (): number => (m.no !== undefined && m.no !== at && meta.members[m.no] ? m.no : no("その人はいません"));
  switch (m.op) {
    case "add": return add(meta, at, other());
    case "remove": { const x = other(); me.tomo = added(meta, at).filter(y => y !== x); return; }
    case "link": me.shotai ??= random(); return;
    case "invite": { // 招待のリンクから来た人は、はじめから友達どうし
      const from = m.token ? meta.members.findIndex(x => x.shotai === m.token) : -1;
      if (from < 0 || from === at) return no("招待のリンクが使えません");
      add(meta, at, from); add(meta, from, at); return;
    }
    case "koto": {
      const k = m.k || no("どこへの一言か分かりません"), text = (m.text ?? "").trim(), koto = { ...me.koto };
      delete koto[k];
      if (text) {
        if ([...text].length > S.koto) no(`一言は${S.koto}文字までです`);
        if (!clean(text)) no("その言葉は使えません");
        koto[k] = text;
      }
      me.koto = Object.fromEntries(Object.entries(koto).slice(-S.kotoKeep));
      return;
    }
    case "report": {
      const x = other(), list = (meta.tsuho ?? []).filter(r => !(r.from === at && r.no === x));
      meta.tsuho = [...list, { from: at, no: x, at: now, text: (m.text ?? "").slice(0, S.koto) }].slice(-S.tsuho);
      return;
    }
    case "mae": { // 発走前。読み込み中は on なし、見始めたら false、飛ばす・見るのをやめたら true
      if (world.phase !== "race" || !world.races.some(w => w.race.id === m.k)) return;
      const race = ((meta.stage.mae ??= {})[m.k!] ??= {});
      if (m.on === undefined) { race[at] ??= false; return; } // 読み込み中の人も数に入れて、置いて先へ飛ばさない
      race[at] = m.on; // もう一度押すと取り消し
      if (!m.on) (meta.stage.hajime ??= {})[m.k!] ??= { at: now };
    }
  }
}

/** 発走前を見ている人の数と、飛ばすを押した数。iru=いなくなっていない人（いなくなった人は待たない） */
export const maeOf = (meta: Meta, iru: number[]): Record<string, { n: number; on: number; at?: number }> =>
  Object.fromEntries(Object.entries(meta.stage.mae ?? {}).map(([id, all]) => { const v = iru.flatMap(no => (no in all ? [all[no]!] : [])); return [id, { n: v.length, on: v.filter(Boolean).length, ...meta.stage.hajime?.[id] }]; }));

/** 1人に配る友達の部分。友達でない人の一言・◎・馬券は入れない（◎は頭数だけ） */
export function tomoView(world: World, meta: Meta, at: number) {
  const friends = friendsOf(meta, at), seen = [at, ...friends];
  const minna: Record<string, Record<number, number>> = {};
  for (const o of world.owners) for (const [race, marks] of Object.entries(o.marks)) {
    if (!world.races.some(w => w.race.id === race)) continue;
    for (const [n, mark] of Object.entries(marks)) if (mark === "◎") (minna[race] ??= {})[+n] = ((minna[race] ?? {})[+n] ?? 0) + 1;
  }
  const rates = yosoSeiseki(world, world.owners[at]!.id, world.year).friends;
  return {
    shotai: meta.members[at]!.shotai ?? "", add: added(meta, at), friends, minna,
    koto: seen.flatMap(x => Object.entries(meta.members[x]!.koto ?? {}).map(([k, text]) => ({ no: x, k, text }))),
    fuda: seen.map(x => ({
      no: x, rate: rates[x]?.rate ?? null,
      marks: Object.fromEntries(Object.entries(world.owners[x]!.marks).filter(([race]) => world.races.some(w => w.race.id === race))),
      bets: Object.fromEntries(Object.entries(world.owners[x]!.bets).filter(([race, b]) => b.length && world.races.some(w => w.race.id === race))),
    })),
  };
}
export type TomoView = ReturnType<typeof tomoView>;
