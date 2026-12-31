// 左の表：出馬表。18頭でも縦に動かして見る。近走は着順と格だけ（中身は右の成績表）
import { useState } from "react";
import type { RunRecord } from "../../core/types";
import type { Mark } from "../../game/types";
import type { EntryView } from "../../game/view";
import { WAKU } from "../bu/kit";
import { kakuText } from "../bu";
import { markMenu } from "../bets";
import { useOshi } from "../oshi";
import { frame } from "../format";
import { placeText, runsOf } from "../HorseTable";
import { Mon } from "../Mon";
import { Katachi } from "../Shirushi";

const HEAD = 24, ROW = 44, MENU = 24 + 5 * 40 + 10; // 見出し・1頭の行・メニューの高さ
const YOBI: Record<Mark, string> = { "◎": "本命", "○": "対抗", "▲": "単穴", "△": "連下", "": "印なし" }, AKA = "#c01820";
/** 印の絵。見た目の大きさがそろうよう、丸は少し小さく描く */
export const Ji = ({ m, s = 24, c = AKA }: { m: Mark; s?: number; c?: string }) => (m ? <Katachi m={m} s={m === "▲" || m === "△" ? s : s * 0.92} c={c} /> : <>–</>);

/** 枠の色の札 */
export function Ban({ n, size, className = "" }: { n: number; size: number; className?: string }) {
  const k = frame(n, size);
  return <span className={`y-ban ${className}`} style={{ background: WAKU[k], color: [1, 5, 8].includes(k) ? "#14181d" : "#fff" }}>{n}</span>;
}
/** 脚質。左から 逃げ・先行・差し・追込。間の脚質は2つに付く */
const ASHI: Record<string, number[]> = { 大逃げ: [0], 逃げ: [0], 自在先行: [1, 2], 先行: [1], 自在: [1, 2], 自在差し: [1, 2], 差し: [2], 追込: [3] };
export const Ashi = ({ style }: { style: string }) => <span className="y-ashi" aria-hidden>{[0, 1, 2, 3].map(i => <u key={i}>{ASHI[style]?.includes(i) && <svg width="8" height="9" viewBox="0 0 8 9"><path d="M7.5 0V9L.5 4.5Z" fill="#1b222a" /></svg>}</u>)}</span>;

const IRO: Record<string, string> = { "1": "#1d45ad", "2": "#b51d25", "3": "#156a30" }, JOKEN: Record<string, string> = { c1: "1勝", c2: "2勝", c3: "3勝" };
/** レースの格。GⅠ青・GⅡ赤・GⅢ緑、ほかは灰色 */
export function kakuOf(r: Pick<RunRecord, "grade" | "name">): [string, string] {
  const g = /^(?:G|Jpn)([123])$/.exec(r.grade)?.[1];
  return g ? [kakuText(r.grade), IRO[g]!] : [/新馬/.test(r.name) ? "新馬" : /未勝利/.test(r.name) ? "未勝" : JOKEN[r.grade] ?? /^([123])勝/.exec(r.name)?.[0] ?? "OP", "#69737e"];
}
/** 1〜3着は色、大きく負けた走りは薄い字 */
export const iroOf = (r: RunRecord) => (r.place && r.place <= 3 ? `p${r.place}` : !r.place || (r.place > 5 && r.margin > 0.5) ? "lo" : "");

function Erabu({ mark, on, note, full, press }: { mark: Mark; on: boolean; note?: string; full?: boolean; press: () => void }) {
  return <button type="button" role="menuitemradio" data-oto="shirushi" aria-checked={on} className={on ? "on" : ""} disabled={full} {...useOshi(press)}><b><Ji m={mark} s={21} /></b><span>{YOBI[mark]}{note && <small>{note}</small>}</span></button>;
}
/** 印のメニュー。押した印の横に縦に出る。外を押すと閉じる */
function Menu({ n, name, top, marks, onMark, close }: { n: number; name: string; top: number; marks: Record<number, Mark>; onMark: (n: number, mark: Mark) => void; close: () => void }) {
  return (
    <>
      <div className="y-soto" data-oto="modoru" {...useOshi(close)} />
      <div className="y-menu" role="menu" aria-label={`${n + 1}番の印を選ぶ`} style={{ top }}>
        <p>{n + 1}番　{name}</p>
        {markMenu(marks, n).map(x => <Erabu key={x.mark} mark={x.mark} on={(marks[n] ?? "") === x.mark} full={x.full} note={x.from !== undefined ? `${x.from + 1}番から移す` : x.full ? "3頭まで" : undefined} press={() => { onMark(n, x.mark); close(); }} />)}
      </div>
    </>
  );
}
function MarkBtn({ e, open, press }: { e: EntryView; open: boolean; press: (el: HTMLElement) => void }) {
  return <button type="button" className={`y-mark${open ? " open" : ""}`} aria-label={`${e.n}番の印`} aria-expanded={open} aria-haspopup="menu" disabled={e.out} {...useOshi(ev => press(ev.currentTarget))}><Ji m={e.mark} c={open ? "#fff" : undefined} /></button>;
}

interface Props { rows: EntryView[]; size: number; high: number; ninki: boolean; onNinki: () => void; shown: number; onPick: (n: number) => void; marks: Record<number, Mark>; onMark: (n: number, mark: Mark) => void }
export function YosoHyou({ rows, size, high, ninki, onNinki, shown, onPick, marks, onMark }: Props) {
  const [menu, setMenu] = useState<{ n: number; top: number } | null>(null);
  return (
    <>
      <div className="y-th hyou"><span>枠</span><span>印</span><span className="l">馬名・脚質</span><button type="button" aria-pressed={ninki} onClick={onNinki}>{ninki ? "人気順▼" : "単勝"}</button><span>前走</span><span>2走</span><span>3走</span></div>
      <div className="y-rows">
        {rows.map(e => {
          const h = e.horse, i = e.n - 1, runs = runsOf(h).slice(-3).reverse();
          return (
            <div key={e.n} className={`y-row${e.out ? " out" : ""}${e.n === shown ? " sel" : ""}`}>
              <Ban n={e.n} size={size} />
              <MarkBtn e={e} open={menu?.n === i} press={el => { // 行の真ん中に合わせ、画面からはみ出さない高さに出す
                const at = HEAD + el.offsetTop - el.closest(".y-rows")!.scrollTop + ROW / 2 - MENU / 2; setMenu({ n: i, top: Math.min(high - MENU - 4, Math.max(4, at)) });
              }} />
              <button type="button" className="y-uma" aria-pressed={e.n === shown} onClick={() => onPick(i)}>
                <span className="y-name"><b className={h.name.length > 8 ? "nagai" : ""}>{h.name}</b><small><Ashi style={h.style} />{e.out ? <i>出走取消</i> : h.style}<span className="y-mon"><Mon h={h} s={18} /></span></small></span>
                <span className="y-odds">{e.out ? <small>取消</small> : e.odds && <><b className={e.odds.win < 10 ? "low" : ""}>{e.odds.win.toFixed(1)}</b><small>{e.odds.pop}人気</small></>}</span>
                {[0, 1, 2].map(k => { const r = runs[k], g = r && kakuOf(r); return <span key={k} className={`y-run ${r ? iroOf(r) : ""}`}>{r && <><b>{placeText(r)}</b><i style={{ background: g![1] }}>{g![0]}</i></>}</span>; })}
              </button>
            </div>
          );
        })}
      </div>
      {menu && <Menu {...menu} name={rows.find(e => e.n === menu.n + 1)?.horse.name ?? ""} marks={marks} onMark={onMark} close={() => setMenu(null)} />}
    </>
  );
}
