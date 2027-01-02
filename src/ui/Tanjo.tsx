// 若駒の誕生と1歳の演出、初めてのGⅠのあとの話を、準備の画面に入ったときに出す
import { useLayoutEffect, useMemo, useState } from "react";
import { ENSHUTSU_BY_ID } from "../game/enshutsu";
import { toku, type Page } from "../game/nisshi";
import { absWeek } from "../game/seed";
import type { World } from "../game/types";
import { Engi, type Ban } from "./Engi";
import { atoView, waitingView } from "./miru";

type Uma = ReturnType<typeof waitingView>[number];
/** 絵の中の馬の名前。年は、そのときの年齢 */
export const namaeOf = (x: Uma, p: Page): string => { const age = p.year - (x.year - 2); const t = age ? `${age}歳` : "当歳"; return `${x.name ? `${x.name}　${t}` : `${x.label.replace(/の(?:当歳|\d歳)$/, "")}の${t}`}　${x.sex}　${x.coatName}`; };

/** 開発中の確認用：?engi=a1.2,b6.0,okaeri.a1.0,ayamari.genki-00,futsu.soba-00（番号.毛色） */
const mihon = (world: World): Ban[] => (new URLSearchParams(location.search).get("engi") ?? "").split(",").filter(Boolean).map(q => { const [a, b, c] = q.split("."), base = { year: world.year, week: world.week, pop: true }, t = (id: string, k?: string) => toku(ENSHUTSU_BY_ID.get(id)!, Number(k ?? 0));
  return { name: "ニワカプリンセスの当歳　牡　青鹿毛", p: a === "okaeri" ? { ...base, ...t(b!, c), kind: a, say: "ここで生まれたんです。この場所で", hint: undefined } : a === "futsu" || a === "ayamari" ? { ...base, kind: a, say: "無事に生まれました。母のそばを離れません", e: b!, k: 0 } : { ...base, ...t(a!, b) } }; });

/** 最後に見た週。端末に残し、同じ物を2度出さない */
const KAGI = "tc-nisshi";
const yomu = (id: string): number | undefined => { try { const v = JSON.parse(localStorage.getItem(KAGI) ?? "{}") as Record<string, number>; return v[id]; } catch { return kioku.get(id); } };
const kioku = new Map<string, number>();
const kaku = (id: string, abs: number): void => { kioku.set(id, abs); try { localStorage.setItem(KAGI, JSON.stringify({ [id]: abs })); } catch { /* 残せない端末では、開いている間だけ覚える */ } };
const SAKANOBORU = 6, JUN = { futsu: 0, toku: 1, ayamari: 2, okaeri: 3 } as const; // これより前の週の物は、日誌だけで見る。特別な物は、あとに

/** 準備の画面に入ったとき、まだ見ていない演出を出す */
export function Tanjo({ world }: { world: World }) {
  const now = absWeek(world), id = `${world.seed}-${world.owners[0]?.id ?? ""}`, seen = useMemo(() => Math.max(yomu(id) ?? now - 1, now - SAKANOBORU), [id, now]);
  const list = useMemo<Ban[]>(() => {
    if (import.meta.env.DEV && location.search.includes("engi=")) return mihon(world);
    const mada = (p: Page) => { const abs = absWeek(p); return p.pop && abs > seen && abs <= now; };
    return [...waitingView(world).flatMap(x => (x.nisshi ?? []).filter(mada).map(p => ({ p, name: namaeOf(x, p) }))), ...atoView(world).filter(a => mada(a.p)).map(a => ({ p: a.p, name: `${a.name}　${a.p.year - a.birthYear}歳　${a.sex}　${a.coat}` }))].sort((a, b) => JUN[a.p.kind] - JUN[b.p.kind]);
  }, [now, seen]);
  const [done, setDone] = useState(-1);
  useLayoutEffect(() => { if (!list.length) kaku(id, now); }, [now]);
  return list.length && done !== now ? <Engi list={list} onClose={() => { kaku(id, now); setDone(now); }} /> : null;
}
