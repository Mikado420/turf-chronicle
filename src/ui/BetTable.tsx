// 組み合わせを選ぶ表。1着・2着・3着の欄を押す（1点も、ながしも、ボックスも同じ表）
import { useEffect, useState } from "react";
import { BET_TYPES, oddsOf } from "../core/money";
import type { Bet, BetType } from "../core/types";
import type { OddsTable } from "../game/types";
import type { EntryView } from "../game/view";
import { BET_COLOR, BET_LABEL, combos } from "./bets";
import { frame } from "./format";
import { askOdds } from "./store";

const FIRST: BetType[] = ["win", "place", "quinella"];
const MORE: BetType[] = ["wide", "exacta", "trio", "trifecta"];

interface Props { raceId: string; entries: EntryView[]; table?: OddsTable; bets: Bet[]; amount: number; limit: number; amounts: React.ReactNode; onAdd: (next: Bet[]) => boolean; onClose: () => void; start?: { type: BetType; legs: number[][] } }

export function BetTable({ raceId, entries, table, bets, amount, limit, amounts, onAdd, onClose, start }: Props) {
  const [type, setType] = useState<BetType>(start?.type ?? "win");
  const [legs, setLegs] = useState<number[][]>(start?.legs ?? [[], [], []]);
  const [more, setMore] = useState(!FIRST.includes(type));
  const { size } = BET_TYPES[type];
  const list = combos(type, legs.map(l => l.filter(i => !entries[i]?.out)));
  const same = (a: Bet, horses: number[]) => a.type === type && a.horses.join() === horses.join();
  const next: Bet[] = [...bets.filter(b => !list.some(h => same(b, h))), ...list.map(horses => ({ type, horses, amount }))];
  const total = next.reduce((a, b) => a + b.amount, 0), over = total > limit;

  // 3連単の倍率は、見ている組だけ計算してもらう
  const need = type === "trifecta" && list.length <= limit / 10 ? list.filter(h => table?.trifecta[h.join("-")] === undefined) : [];
  useEffect(() => { if (need.length) askOdds(raceId, need); }, [need.join(";"), !!table]);
  const odds = table ? list.map(h => oddsOf(table, type, h)).filter(o => o > 0) : [];
  const range = !odds.length ? "" : Math.min(...odds) === Math.max(...odds) ? `${odds[0]}倍` : `${Math.min(...odds)}〜${Math.max(...odds)}倍`;

  const toggle = (k: number, i: number) => setLegs(legs.map((l, j) => (j !== k ? l : l.includes(i) ? l.filter(x => x !== i) : [...l, i])));
  const tab = (t: BetType) => <button key={t} style={{ fontSize: 12, padding: "3px 6px", borderRadius: 3, border: `1px solid ${BET_COLOR[t]}`, background: type === t ? BET_COLOR[t] : "#fff", color: type === t ? "#fff" : BET_COLOR[t] }} onClick={() => setType(t)}>{BET_LABEL[t]}</button>;
  const heads = size === 1 ? ["選ぶ"] : ["1着", "2着", "3着"].slice(0, size);

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", flex: "none", paddingTop: 5 }}>
        {FIRST.map(tab)}{more ? MORE.map(tab) : <button style={{ fontSize: 12, color: "#2b57b5" }} onClick={() => setMore(true)}>もっと見る</button>}
        <button style={{ marginLeft: "auto", fontSize: 12.5 }} onClick={onClose}>戻る</button>
      </div>
      {amounts}
      <div className="scroll" style={{ flex: 1, marginTop: 4 }}>
        <div style={{ display: "flex", fontSize: 11.5, color: "#555", background: "#eee", position: "sticky", top: 0, lineHeight: "20px" }}>
          <span style={{ width: 30, textAlign: "center" }}>馬番</span><span style={{ flex: 1, paddingLeft: 4 }}>馬名</span>
          {heads.map(h => <span key={h} style={{ width: 38, textAlign: "center" }}>{h}</span>)}
        </div>
        {entries.filter(e => !e.out).map(e => (
          <div key={e.n} style={{ display: "flex", alignItems: "center", height: 28, borderBottom: "1px solid #e3e3e3" }}>
            <span style={{ width: 30, textAlign: "center" }}><span className={`no w${frame(e.n, entries.length)}`}>{e.n}</span></span>
            <span style={{ flex: 1, paddingLeft: 4, fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{e.horse.name}</span>
            {heads.map((h, k) => {
              const on = legs[k]!.includes(e.n - 1);
              return <button key={h} aria-label={`${e.n}番を${h}に`} aria-pressed={on} onClick={() => toggle(k, e.n - 1)} style={{ width: 30, height: 24, margin: "0 4px", border: "1px solid #bbb", borderRadius: 3, background: on ? BET_COLOR[type] : "#fff", color: on ? "#fff" : "#ddd", fontSize: 14 }}>✓</button>;
            })}
          </div>
        ))}
      </div>
      <div style={{ flex: "none", fontSize: 12, fontWeight: 700, textAlign: "center", lineHeight: "18px", color: over ? "#c8323c" : "#222" }}>
        {list.length}点　{(list.length * amount).toLocaleString()}枚{range && <span style={{ fontWeight: 500 }}>　{range}</span>}<br />
        買うと合計 {total.toLocaleString()}枚 ／ 上限 {limit.toLocaleString()}枚
      </div>
      <button className="btn bl" style={{ height: 32, flex: "none", marginBottom: 4, opacity: list.length && !over ? 1 : 0.5 }} disabled={!list.length || over} onClick={() => { if (onAdd(next)) onClose(); }}>買い目に足す</button>
    </>
  );
}
