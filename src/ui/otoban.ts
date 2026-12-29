// 押したとき以外の効果音の番。画面の状態が変わった瞬間を見て鳴らす（押した音は sound/oto.ts）
import { useEffect, useRef } from "react";
import { ownerAt } from "../game/owner";
import type { World } from "../game/types";
import { ownRuns } from "./gamen/Kekka";
import { netOto, oto, type Oto } from "./sound/oto";
import { current, type State } from "./store";
import type { Net } from "./tsunagu";

/** 今週の結果で鳴らす音：愛馬が勝った、馬券が当たった、異名や特性を手に入れた */
export function kekkaOto(world: World): Oto[] {
  const l = ownerAt(world).ledger;
  return [ownRuns(world).some(r => r.place === 1) && "kachi", l?.bets.some(b => b.settled.some(s => s.pay > 0 && !s.refund)) && "atari", l?.got?.some(g => g.titles.length || g.learned.length) && "imyo"].filter(Boolean) as Oto[];
}

export function useOtoban({ world, error, net }: State, playing: boolean): void {
  const old = useRef<Net | undefined>(undefined);
  useEffect(() => { const s = netOto(old.current, net); old.current = net; if (s && playing) oto(s); }, [net]);
  useEffect(() => { if (error) oto("dame"); }, [error]);
  const at = playing && world?.phase === "result" && world.owners.length ? `${world.year}-${world.week}` : "";
  useEffect(() => { if (at) kekkaOto(current() ?? world!).forEach((s, i) => oto(s, 0.35 + i * 1.5)); }, [at]);
}

/** 残り30秒・10秒と、5秒からの1秒ごと（short は3秒からだけ）。押し終えた人には鳴らさない */
export function useNokori(left: number, off: boolean, short = false): void {
  const was = useRef(left);
  useEffect(() => {
    const a = was.current; was.current = left;
    if (off || left >= a || left > 30) return; // 開いた瞬間と、時計が戻ったときは鳴らさない
    if ((left === 30 || left === 10) && !short) oto("nokori"); else if (left >= 1 && left <= (short ? 3 : 5)) oto("byo");
  }, [left]);
}
