// 右の白い紙：選んだ馬の近5走、買い目、取消の知らせ
import { useState } from "react";
import { CONFIG } from "../../config";
import type { Bet, Note } from "../../core/types";
import type { Mark } from "../../game/types";
import type { EntryView } from "../../game/view";
import { BET_LABEL, comboText, markBets, sum } from "../bets";
import { Aka, Kami, Shashin, Waku } from "../bu";
import { frame, surfaceLabel } from "../format";
import { placeText, runsOf } from "../HorseTable";

const TAG: Record<Note, string> = { late: "出遅れ", boxed: "前が詰まる", bump: "接触", hampered: "不利", shoe: "落鉄", bleed: "鼻出血", fib: "心房細動", demoted: "降着" };

export function Sengo({ entry: e, size, onKaime }: { entry: EntryView; size: number; onKaime: () => void }) {
  const h = e.horse, runs = runsOf(h).slice(-5).reverse();
  return (
    <>
      <Kami x={602} y={54} w={198} h={268}>
        <div className="y-side">
          <div className="y-who"><Waku waku={frame(e.n, size)} n={e.n} s={24} z={18} /><em>{h.name}</em></div>
          <div className="y-prof">
            <Shashin keiro={h.coatName} w={52} h={52} />
            <p>{h.sex}{h.age}　{h.style}　{e.jockey}<br />馬体重 {h.body}kg（{h.bodyDiff > 0 ? "+" : ""}{h.bodyDiff}）<br /><i>{e.hint?.text}</i></p>
          </div>
          {!runs.length && <div className="y-past">まだ走っていません</div>}
          {runs.map(r => (
            <div key={`${r.year}-${r.week}`} className="y-past">
              <u className={r.place && r.place <= 3 ? `p${r.place}` : ""}>{placeText(r)}</u>
              <div>
                <p><s>{r.name}</s><span>{r.status !== "ok" ? "中止" : r.place === 1 ? "1着" : `${r.margin.toFixed(1)}秒差`}</span></p>
                <p><small>{surfaceLabel(r.surface)}{r.distance}{r.note && <i>{TAG[r.note]}</i>}</small><small>{r.corners.join("-")}</small><b>{r.status === "ok" && r.last3f ? r.last3f.toFixed(1) : "-"}</b></p>
              </div>
            </div>
          ))}
          {h.title && <div className="y-more">{h.title}</div>}
          {e.rider && <div className="y-more">騎手の腕前{e.rider.arm}・{e.rider.item}{e.rider.rank}</div>}
          {e.sub && <div className="y-more">{e.sub}</div>}
        </div>
      </Kami>
      <Aka x={602} y={334} w={242} h={44} onClick={onKaime}>買い目を選ぶ</Aka>
    </>
  );
}

export const Amounts = ({ amount, onAmount }: { amount: number; onAmount: (a: number) => void }) => {
  const [free, setFree] = useState(![100, 300, 500].includes(amount));
  return (
    <>
      <div className="y-amt">
        {[100, 300, 500].map(a => <button type="button" key={a} className={!free && amount === a ? "on" : ""} onClick={() => { setFree(false); onAmount(a); }}>{a}</button>)}
        <button type="button" className={`ji${free ? " on" : ""}`} onClick={() => setFree(true)}>自由</button>
      </div>
      {free && (
        <div className="y-free">
          {[-100, -10].map(d => <button type="button" key={d} disabled={amount <= CONFIG.medal.minBet} onClick={() => onAmount(Math.max(CONFIG.medal.minBet, amount + d))}>{d}</button>)}
          <b>{amount}</b>
          {[10, 100].map(d => <button type="button" key={d} onClick={() => onAmount(amount + d)}>+{d}</button>)}
        </div>
      )}
    </>
  );
};

export const Kumi = ({ bet, size }: { bet: Pick<Bet, "type" | "horses">; size: number }) => (
  <span className="y-kumi">{bet.horses.map((h, k) => <span key={h}>{k > 0 && <i>{bet.type === "exacta" || bet.type === "trifecta" ? "›" : "-"}</i>}<Waku waku={frame(h + 1, size)} n={h + 1} s={22} z={16} /></span>)}</span>
);

interface KaimeProps { entries: EntryView[]; marks: Record<number, Mark>; bets: Bet[]; medals: number; limit: number; amount: number; onAmount: (a: number) => void; onBets: (b: Bet[]) => void; onKumi: () => void; onDone: () => void }

export function Kaime({ entries, marks, bets, medals, limit, amount, onAmount, onBets, onKumi, onDone }: KaimeProps) {
  const out = entries.filter(e => e.out).map(e => e.n - 1);
  const next = markBets(marks, amount, out), over = sum(next) > limit;
  return (
    <>
      <Kami x={602} y={54} w={198} h={268}>
        <div className="y-side flex">
          <div className="y-kh"><em>買い目</em><span>手持ち <b>{medals.toLocaleString()}</b></span></div>
          <button type="button" className="y-tile" disabled={!next.length || over} onClick={() => onBets(next)}>印どおりに買う</button>
          <Amounts amount={amount} onAmount={onAmount} />
          <div className="y-bets">
            {bets.map(b => (
              <div key={b.type + b.horses.join()}>
                <span>{BET_LABEL[b.type]}</span><Kumi bet={b} size={entries.length} /><em><b>{b.amount}</b>枚</em>
                <button type="button" aria-label="取り消す" onClick={() => onBets(bets.filter(x => x !== b))}>×</button>
              </div>
            ))}
            {!bets.length && <p>{next.length ? (over ? `上限 ${limit.toLocaleString()}枚を超えます` : "まだ買っていません") : "◎を付けると印どおりに買えます"}</p>}
          </div>
          <p className="y-lim">上限 {limit.toLocaleString()}枚</p>
          <button type="button" className="y-tile sub" disabled={limit < CONFIG.medal.minBet} onClick={onKumi}>組み合わせを選ぶ</button>
        </div>
      </Kami>
      <Aka x={602} y={334} w={242} h={44} onClick={onDone}><span className="y-go"><b>{sum(bets).toLocaleString()}</b>枚で決める</span></Aka>
    </>
  );
}

export function Torikeshi({ entries, bets, returned, onClose }: { entries: EntryView[]; bets: Bet[]; returned: Bet[]; onClose: () => void }) {
  const row = (b: Bet, back: boolean) => (
    <div key={b.type + b.horses.join()} className={back ? "back" : ""}>
      <span>{BET_LABEL[b.type]}</span><s>{comboText(b.type, b.horses)}</s><em>{b.amount}枚{back && "返還"}</em>
    </div>
  );
  return (
    <>
      <Kami x={602} y={54} w={198} h={268}>
        <div className="y-side flex">
          <div className="y-note">
            <b>出走取消</b>
            {entries.filter(e => e.out).map(e => <em key={e.n}>{e.n}番 {e.horse.name}</em>)}
            この馬を含む馬券は、使った枚数がそのまま戻ります。
          </div>
          <div className="y-bets">{returned.map(b => row(b, true))}{bets.map(b => row(b, false))}</div>
          <p className="y-lim">合計 {sum(bets).toLocaleString()}枚</p>
        </div>
      </Kami>
      <Aka x={602} y={334} w={242} h={44} onClick={onClose}>買い目に戻る</Aka>
    </>
  );
}
