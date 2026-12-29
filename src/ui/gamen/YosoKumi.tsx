// 組み合わせを選ぶ画面。式別7つ。1着・2着・3着の欄を押す（1点も、ながしも、ボックスも同じ表）
import { useEffect, useState } from "react";
import { BET_TYPES, oddsOf } from "../../core/money";
import type { Bet, BetType } from "../../core/types";
import type { Mark, OddsTable } from "../../game/types";
import type { EntryView } from "../../game/view";
import { BET_LABEL, combos, sum } from "../bets";
import { Aka, Gin, Ita, Kami, Waku } from "../bu";
import { frame } from "../format";
import { useOshi } from "../oshi";
import { askOdds } from "../store";
import { Amounts, Kumi } from "./YosoMigi";

const TYPES: BetType[] = ["win", "place", "quinella", "wide", "exacta", "trio", "trifecta"];

/** 1着・2着・3着の欄 */
function Box({ on, disabled, label, press }: { on: boolean; disabled?: boolean; label: string; press: () => void }) {
  return <button type="button" className={`y-box${on ? " on" : ""}`} disabled={disabled} aria-label={label} aria-pressed={on} {...useOshi(press)}>✓</button>;
}

interface Props { raceId: string; entries: EntryView[]; table?: OddsTable; marks: Record<number, Mark>; bets: Bet[]; medals: number; limit: number; amount: number; onAmount: (a: number) => void; onAdd: (next: Bet[]) => void }

export function YosoKumi({ raceId, entries, table, marks, bets, medals, limit, amount, onAmount, onAdd }: Props) {
  const [type, setType] = useState<BetType>("win");
  const [legs, setLegs] = useState<number[][]>([[], [], []]);
  const { size } = BET_TYPES[type];
  const list = combos(type, legs.map(l => l.filter(i => !entries[i]?.out)));
  const same = (a: Bet, horses: number[]) => a.type === type && a.horses.join() === horses.join();
  const next: Bet[] = [...bets.filter(b => !list.some(h => same(b, h))), ...list.map(horses => ({ type, horses, amount }))];
  const total = sum(next), over = total > limit;

  // 3連単の倍率は、見ている組だけ計算してもらう
  const need = type === "trifecta" && list.length <= limit / 10 ? list.filter(h => table?.trifecta[h.join("-")] === undefined) : [];
  useEffect(() => { // 続けて押している間は頼まず、手が止まってからまとめて頼む
    if (!need.length) return;
    const id = setTimeout(() => askOdds(raceId, need), 250);
    return () => clearTimeout(id);
  }, [need.join(";"), !!table]);
  const odds = (h: number[]) => { const o = table ? oddsOf(table, type, h) : 0; return o > 0 ? o.toFixed(1) : "－"; };

  const toggle = (k: number, i: number) => setLegs(now => now.map((l, j) => (j !== k ? l : l.includes(i) ? l.filter(x => x !== i) : [...l, i])));
  const heads = size === 1 ? ["選ぶ"] : ["1着", "2着", "3着"].slice(0, size);
  const rows = [...entries].sort((a, b) => (a.odds?.pop ?? a.n) - (b.odds?.pop ?? b.n));

  return (
    <>
      {TYPES.map((t, i) => {
        const p = { x: 44 + i * 79, y: 52, w: 74, h: 28, className: "y-type", soku: true, onClick: () => { setType(t); setLegs([[], [], []]); }, children: BET_LABEL[t] };
        return t === type ? <Gin key={t} {...p} /> : <Ita key={t} line={0.8} {...p} />;
      })}
      <Kami x={44} y={90} w={470} h={288}>
        <div className="y-th kumi"><span>枠</span><span>印</span><span className="l">馬名</span><span>単勝</span><span className="boxes">{heads.map(h => <u key={h}>{h}</u>)}</span></div>
        <div className="y-rows kumi">
          {rows.map(e => (
            <div key={e.n} className={`y-row kumi${e.out ? " out" : ""}`}>
              <span><Waku waku={frame(e.n, entries.length)} n={e.n} s={28} z={19} style={{ height: 32 }} /></span>
              <span className="y-shirushi">{marks[e.n - 1]}</span>
              <span className="y-kn">{e.horse.name}</span>
              <span className="y-odds">{e.out ? <small>取消</small> : e.odds && <b className={e.odds.win < 10 ? "low" : ""}>{e.odds.win.toFixed(1)}</b>}</span>
              <span className="boxes">
                {heads.map((h, k) => {
                  const on = !e.out && legs[k]!.includes(e.n - 1);
                  return <Box key={h} on={on} disabled={e.out} label={`${e.n}番を${h}に`} press={() => toggle(k, e.n - 1)} />;
                })}
              </span>
            </div>
          ))}
        </div>
      </Kami>
      <Kami x={526} y={90} w={274} h={232}>
        <div className="y-side flex kumi">
          <div className="y-kh"><em>{BET_LABEL[type]} <b>{list.length}</b><i>点</i></em><span>手持ち <b>{medals.toLocaleString()}</b></span></div>
          <div className="y-bets">
            {list.slice(0, 60).map(h => <div key={h.join()}><Kumi bet={{ type, horses: h }} size={entries.length} /><em><b>{odds(h)}</b>倍</em></div>)}
            {list.length > 60 && <p>ほか{list.length - 60}点</p>}
            {!list.length && <p>左の欄を押して選びます</p>}
          </div>
          <Amounts amount={amount} onAmount={onAmount} />
          <p className={`y-total${over ? " over" : ""}`}>1点 <b>{amount}</b>枚　全部で <strong>{total.toLocaleString()}</strong>枚{over && `（上限${limit.toLocaleString()}）`}</p>
        </div>
      </Kami>
      <Aka x={526} y={334} w={318} h={44} soku disabled={!list.length || over} onClick={() => onAdd(next)}>買い目に入れる</Aka>
    </>
  );
}
