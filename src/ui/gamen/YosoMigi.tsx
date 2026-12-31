// 右の表：選んだ馬の成績表、買い目、取消の知らせ
import { Mon } from "../Mon";
import { useState } from "react";
import { CONFIG } from "../../config";
import type { Bet, Note, RunRecord } from "../../core/types";
import type { HorseView, Mark } from "../../game/types";
import type { EntryView } from "../../game/view";
import { BET_LABEL, comboText, markBets, sum, ugokasu } from "../bets";
import { faceOf } from "../bu/keiro";
import { surfaceLabel } from "../format";
import { placeText, runsOf } from "../HorseTable";
import { Ban, iroOf, kakuOf } from "./YosoHyou";
import { Chijimu } from "../Chijimu";

const TAG: Record<Note, string> = { late: "出遅れ", boxed: "前が詰まる", bump: "接触", hampered: "不利", shoe: "落鉄", bleed: "鼻出血", fib: "心房細動", demoted: "降着" }, MIJIKA: Partial<Record<Note, string>> = { late: "出遅", boxed: "詰まり", bleed: "鼻血", fib: "心房" }; // MIJIKA=表の中での短い言い方。狭いときは丸い「!」だけ

const BABA = ["良", "稍", "重", "不"];
/** 着差。勝ったときは2着につけた差 */
const sa = (r: RunRecord) => (!r.place ? (r.status === "ok" ? "－" : "中止") : r.place === 1 ? (r.beat ? `+${r.beat.toFixed(1)}` : "1着") : r.margin.toFixed(1));

interface SeisekiProps { entry: EntryView; size: number; /** 広げた形（勝った馬と頭数も出す） */ full: boolean; /** 狭い右側で、競馬場の名前まで入るか */ wide: boolean; onFull: () => void; /** 今日と近い距離か。目印を消しているときは渡さない */ near?: (r: RunRecord) => boolean; /** レースを押した */ onRun: (r: RunRecord) => void }
/** 選んだ馬の成績表。新しい順に縦に並べる */
export function Seiseki({ entry: e, size, full, wide, onFull, near, onRun }: SeisekiProps) {
  const h = e.horse, face = faceOf(h.coatName), runs = runsOf(h).slice().reverse();
  return (
    <div className={`y-seiseki${full ? " full" : wide ? "" : " semai"}`}>
      <div className={`y-who${h.ina ? " ina" : ""}`} style={{ backgroundImage: `linear-gradient(90deg, #0000 66px, #12161bd8 104px, #1b222a), url(${face.im})`, backgroundPosition: `0 0, -318px ${-Math.round(face.src[1] * 0.355) + 6}px` }}>
        <Ban n={e.n} size={size} />
        <div>
          {h.ina && <p className="y-ina">{h.ina[0]}</p>}
          <p className="y-na"><em>{h.name}</em><Mon h={h} s={20} o />{h.sex}{h.age}　{full && `${h.style}　`}<span>{e.jockey ?? "－"}</span>{h.nushi && !h.mine && <span className="y-nu cut">{h.nushi.name}</span>}</p>
          <p>{runs.length}戦{runs.filter(r => r.place === 1).length}勝　{h.body}kg({h.bodyDiff > 0 ? "+" : ""}{h.bodyDiff})　<i>{e.hint?.text ? `パドック：${e.hint.text}` : ""}</i>{full && e.rider && <span>　騎手の腕前{e.rider.arm}・{e.rider.item}{e.rider.rank}</span>}{full && e.sub && <span>　{e.sub}</span>}</p>
        </div>
        <button type="button" className={full ? "" : "hiro"} aria-label={full ? "戻す" : "広げる"} onClick={onFull}>{full ? "戻す" : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 3h5v5M17 3l-6 6M8 17H3v-5M3 17l6-6" /></svg>}</button>
      </div>
      <SeisekiHyo h={h} full={full} wide={wide} near={near} onRun={onRun} />
    </div>
  );
}

/** 成績表の表だけ。新しい順。1行押すと、そのレース */
export function SeisekiHyo({ h, full, wide, near, onRun }: Pick<SeisekiProps, "full" | "wide" | "near" | "onRun"> & { h: HorseView }) {
  const runs = runsOf(h).slice().reverse();
  return (
    <>
      <div className="y-sh y-sg"><span>着</span><span className="l">レース<small>（押すと結果）</small></span><span className="l">コース</span><span>着差</span><span>人気</span>{full && <><span>頭数</span><span className="l">勝った馬</span></>}<span>通過順</span><span>上がり</span></div>
      <div className="y-srows" key={h.id}>
        {!runs.length && <p className="y-none">まだ走っていません</p>}
        {runs.map((r, i) => {
          const [t, c] = kakuOf(r);
          return (
            <button type="button" key={i} className={`y-sr y-sg ${iroOf(r)}${near?.(r) ? " near" : ""}`} aria-label={`${r.year}年 ${r.name}の結果`} onClick={() => onRun(r)}>
              <b>{placeText(r)}</b>
              <span className="l re"><i style={{ background: c }}>{t}</i><Chijimu>{r.name}</Chijimu>{r.note && (full ? <u>{MIJIKA[r.note] ?? TAG[r.note]}</u> : <u className="maru" title={TAG[r.note]}>!</u>)}</span>
              <span className="l">{(full || wide) && r.course ? `${r.course} ` : ""}<i className={r.surface}>{surfaceLabel(r.surface)}</i>{r.distance}{r.going !== undefined ? ` ${BABA[r.going]}` : ""}</span>
              <span className="n">{sa(r)}</span><span className="n">{r.pop ?? "－"}</span>
              {full && <><span className="n">{r.field ?? "－"}</span><span className="l ka">{r.won ?? "－"}</span></>}
              <span className="n">{r.corners.slice(-4).join("-") || "－"}</span>
              <span className={`n${r.last3fRank === 1 ? " haya" : ""}`}>{r.status === "ok" && r.last3f ? r.last3f.toFixed(1) : "－"}</span>
            </button>
          );
        })}
      </div>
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
          {[-1000, -100].map(d => <button type="button" key={d} disabled={amount <= CONFIG.medal.minBet} onClick={() => onAmount(ugokasu(amount, d))}>－{(-d).toLocaleString()}</button>)}
          <b>{amount.toLocaleString()}</b>
          {[100, 1000].map(d => <button type="button" key={d} onClick={() => onAmount(ugokasu(amount, d))}>＋{d.toLocaleString()}</button>)}
        </div>
      )}
    </>
  );
};

export const Kumi = ({ bet, size }: { bet: Pick<Bet, "type" | "horses">; size: number }) => (
  <span className="y-kumi">{bet.horses.map((h, k) => <span key={h}>{k > 0 && <i>{bet.type === "exacta" || bet.type === "trifecta" ? "›" : "-"}</i>}<Ban n={h + 1} size={size} /></span>)}</span>
);

interface KaimeProps { entries: EntryView[]; marks: Record<number, Mark>; bets: Bet[]; medals: number; limit: number; amount: number; onAmount: (a: number) => void; onBets: (b: Bet[]) => void; onKumi: () => void; onDone: () => void }

export function Kaime({ entries, marks, bets, medals, limit, amount, onAmount, onBets, onKumi, onDone }: KaimeProps) {
  const out = entries.filter(e => e.out).map(e => e.n - 1);
  const next = markBets(marks, amount, out), over = sum(next) > limit;
  return (
    <>
      <div className="y-side">
        <div className="y-kh"><em>買い目</em><span>手持ち <b>{medals.toLocaleString()}</b>　上限 <b>{limit.toLocaleString()}</b></span></div>
        <Amounts amount={amount} onAmount={onAmount} />
        <button type="button" className="y-tile" disabled={!next.length || over} onClick={() => onBets(next)}>{over ? `上限 ${limit.toLocaleString()}枚を超えます` : `印どおりに買う${next.length ? `（${next.length}点・${sum(next).toLocaleString()}枚）` : ""}`}</button>
        <div className="y-bets">
          {bets.map(b => (
            <div key={b.type + b.horses.join()}>
              <span>{BET_LABEL[b.type]}</span><Kumi bet={b} size={entries.length} /><em><b>{b.amount.toLocaleString()}</b>枚</em>
              <button type="button" aria-label="取り消す" onClick={() => onBets(bets.filter(x => x !== b))}>×</button>
            </div>
          ))}
          {!bets.length && <p>{next.length ? "まだ買っていません" : "◎を付けると印どおりに買えます"}</p>}
        </div>
      </div>
      <div className="y-foot"><button type="button" className="gin" disabled={limit < CONFIG.medal.minBet} onClick={onKumi}>組み合わせを選ぶ</button><button type="button" className="aka" onClick={onDone}><b>{sum(bets).toLocaleString()}</b>枚で決める</button></div>
    </>
  );
}

export function Torikeshi({ entries, bets, returned, onClose }: { entries: EntryView[]; bets: Bet[]; returned: Bet[]; onClose: () => void }) {
  const row = (b: Bet, back: boolean) => (
    <div key={b.type + b.horses.join()} className={back ? "back" : ""}>
      <span>{BET_LABEL[b.type]}</span><s>{comboText(b.type, b.horses)}</s><em>{b.amount.toLocaleString()}枚{back && "返還"}</em>
    </div>
  );
  return (
    <>
        <div className="y-side">
          <div className="y-note">
            <b>出走取消</b>
            {entries.filter(e => e.out).map(e => <em key={e.n}>{e.n}番 {e.horse.name}</em>)}
            この馬を含む馬券は、使った枚数がそのまま戻ります。
          </div>
          <div className="y-bets">{returned.map(b => row(b, true))}{bets.map(b => row(b, false))}</div>
          <p className="y-lim">合計 {sum(bets).toLocaleString()}枚</p>
        </div>
      <div className="y-foot"><button type="button" className="aka" onClick={onClose}>買い目に戻る</button></div>
    </>
  );
}
