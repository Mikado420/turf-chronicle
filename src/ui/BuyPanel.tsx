// 右の欄：買い目と、取消の知らせ
import { useState } from "react";
import type { Bet } from "../core/types";
import type { Mark, OddsTable } from "../game/types";
import type { EntryView } from "../game/view";
import { BET_COLOR, BET_LABEL, comboText, markBets, sum } from "./bets";
import { BetTable } from "./BetTable";
import { frame } from "./format";

const AMOUNTS = [100, 300, 500];

interface Props { raceId: string; table?: OddsTable; entries: EntryView[]; marks: Record<number, Mark>; bets: Bet[]; medals: number; limit: number; onBets: (bets: Bet[]) => void; onReady: () => void }

export function BuyPanel({ raceId, table, entries, marks, bets, medals, limit, onBets, onReady }: Props) {
  const [amount, setAmount] = useState(300);
  const [free, setFree] = useState(false);
  const [confirm, setConfirm] = useState<Bet[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState("");
  const out = entries.filter(e => e.out).map(e => e.n - 1);
  const num = (i: number) => <span className={`no w${frame(i + 1, entries.length)}`}>{i + 1}</span>;

  const place = (next: Bet[]) => {
    if (sum(next) > limit) return setMessage(`上限の${limit.toLocaleString()}枚を超えます`), false;
    setMessage(""); onBets(next); return true;
  };
  const byMarks = () => {
    const next = markBets(marks, amount, out);
    if (!next.length) return setMessage("先に◎を付けてください");
    if (sum(next) > limit) return setMessage(`上限の${limit.toLocaleString()}枚を超えます`);
    setMessage(""); setConfirm(next);
  };
  const amounts = (
    <>
      <div className="bg">
        {AMOUNTS.map(a => <span key={a} className={!free && amount === a ? "on" : ""} onClick={() => { setFree(false); setAmount(a); }}>{a}</span>)}
        <span className={free ? "on" : ""} onClick={() => setFree(true)}>自由</span>
      </div>
      {free && (
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10, fontSize: 13, marginTop: 4 }}>
          {[-100, -10].map(d => <button key={d} onClick={() => setAmount(a => Math.max(10, a + d))}>{d}</button>)}
          <b>{amount}枚</b>
          {[10, 100].map(d => <button key={d} onClick={() => setAmount(a => a + d)}>+{d}</button>)}
        </div>
      )}
    </>
  );

  return (
    <div className="s1" style={{ display: "contents" }}>
      <div className="R" style={{ display: "flex", flexDirection: "column", paddingBottom: 8 }}>
        {picking ? <BetTable raceId={raceId} entries={entries} table={table} bets={bets} amount={amount} limit={limit} amounts={amounts} onAdd={place} onClose={() => setPicking(false)} /> : (
          <>
            <h2>買い目<span style={{ fontSize: 11.5, fontWeight: 500, color: "#555" }}>手持ち {medals.toLocaleString()}枚</span></h2>
            <button className="btn bl" style={{ marginTop: 7, height: 35, flex: "none" }} onClick={byMarks}>印どおり買う</button>
            {amounts}
            <div className="scroll" style={{ flex: 1 }}>
              <div className="ls">
                {bets.map(b => (
                  <div key={b.type + b.horses.join()}>
                    <i style={{ background: BET_COLOR[b.type] }}>{BET_LABEL[b.type]}</i>{b.horses.map((h, k) => <span key={h}>{k > 0 && (b.type === "exacta" || b.type === "trifecta" ? "→" : "-")}{num(h)}</span>)}<em>{b.amount}枚</em>
                    <button aria-label="取り消す" style={{ paddingLeft: 6, color: "#666" }} onClick={() => place(bets.filter(x => x !== b))}>×</button>
                  </div>
                ))}
              </div>
              <div style={{ textAlign: "center", marginTop: 7 }}><a style={{ fontSize: 12.5 }} onClick={() => { setMessage(""); setPicking(true); }}>自分で組み合わせを選ぶ</a></div>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, textAlign: "center", lineHeight: "20px", color: message ? "#c8323c" : "#222" }}>{message || `${bets.length}点　合計 ${sum(bets).toLocaleString()}枚 ／ 上限 ${limit.toLocaleString()}枚`}</div>
            <button className="btn rd" style={{ height: 36, flex: "none" }} onClick={onReady}>準備完了</button>
          </>
        )}
      </div>
      {confirm && (
        <div className="dialog"><div>
          印どおりに買います<br /><b>{confirm.length}点　合計{sum(confirm).toLocaleString()}枚</b>
          <div className="two"><button className="btn wh" onClick={() => setConfirm(null)}>やめる</button><button className="btn rd" onClick={() => { place(confirm); setConfirm(null); }}>買う</button></div>
        </div></div>
      )}
    </div>
  );
}

export function Scratched({ entries, bets, returned, onClose }: { entries: EntryView[]; bets: Bet[]; returned: Bet[]; onClose: () => void }) {
  const row = (b: Bet, back: boolean) => (
    <div key={b.type + b.horses.join()} style={{ display: "flex", alignItems: "center", gap: 8, height: 33, borderTop: "1px solid #e3e3e3", fontSize: 13, color: back ? "#999" : undefined }}>
      <b style={{ background: back ? "#aaa" : BET_COLOR[b.type], color: "#fff", fontSize: 11, padding: "2px 6px", borderRadius: 2 }}>{BET_LABEL[b.type]}</b>
      <b style={{ textDecoration: back ? "line-through" : "none" }}>{comboText(b.type, b.horses)}</b>
      <span style={{ marginLeft: "auto" }}>{back ? <b style={{ color: "#c8323c" }}>{b.amount}枚を返還</b> : `${b.amount}枚`}</span>
    </div>
  );
  return (
    <div className="s2" style={{ display: "contents" }}>
      <div className="R scroll" style={{ background: "#fff", paddingTop: 9 }}>
        <div style={{ border: "1px solid #d9a0a0", background: "#fff3f2", borderRadius: 3, padding: "7px 9px 8px", fontSize: 12.5, lineHeight: "18px" }}>
          <b style={{ color: "#c8323c" }}>出走取消</b><br />
          {entries.filter(e => e.out).map(e => <div key={e.n}><b>{e.n}番 {e.horse.name}</b></div>)}
          この馬を含む馬券は、使った枚数がそのまま戻ります。
        </div>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: "#444", margin: "11px 0 5px" }}>買い目</div>
        {bets.map(b => row(b, false))}
        {returned.map(b => row(b, true))}
        <div style={{ display: "flex", borderTop: "1px solid #999", fontSize: 13, lineHeight: "30px", fontWeight: 700 }}><span>合計</span><span style={{ marginLeft: "auto" }}>{sum(bets)}枚</span></div>
        <button className="btn bl" style={{ height: 34, marginTop: 6 }} onClick={onClose}>買い目に戻る</button>
      </div>
    </div>
  );
}
