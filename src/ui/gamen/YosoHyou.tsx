// 左の白い紙：出馬表。18頭でも縦に動かして見る
import { useState } from "react";
import type { Race } from "../../core/types";
import type { Mark } from "../../game/types";
import type { EntryView } from "../../game/view";
import { Fuda, Kami, Waku } from "../bu";
import { markMenu } from "../bets";
import { useOshi } from "../oshi";
import { GOING, directionLabel, frame, surfaceLabel } from "../format";
import { placeText, runsOf } from "../HorseTable";

interface Props { race: Race; going: number; entries: EntryView[]; only: boolean; onOnly: () => void; shown: number; onPick: (n: number) => void; marks: Record<number, Mark>; onMark: (n: number, mark: Mark) => void }

const PAPER = 54, ROW = 39, HIGH = 324, MENU = 24 + 5 * 40 + 10; // 紙の上の端・1頭の行・紙・メニューの高さ
const YOBI: Record<Mark, string> = { "◎": "本命", "○": "対抗", "▲": "単穴", "△": "連下", "": "印なし" };

function Shirushi({ e, open, press }: { e: EntryView; open: boolean; press: (el: HTMLElement) => void }) {
  return <button type="button" className={`y-mark${e.mark ? " on" : ""}${e.mark === "○" ? " maru" : ""}${open ? " open" : ""}`} aria-label={`${e.n}番の印`} aria-expanded={open} aria-haspopup="menu" disabled={e.out} {...useOshi(ev => press(ev.currentTarget))}>{e.mark || "–"}</button>;
}
function Erabu({ mark, on, note, full, press }: { mark: Mark; on: boolean; note?: string; full?: boolean; press: () => void }) {
  return <button type="button" role="menuitemradio" data-oto="shirushi" aria-checked={on} className={on ? "on" : ""} disabled={full} {...useOshi(press)}><b className={mark === "○" ? "maru" : ""}>{mark || "–"}</b><span>{YOBI[mark]}{note && <small>{note}</small>}</span></button>;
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

export function YosoHyou({ race, going, entries, only, onOnly, shown, onPick, marks, onMark }: Props) {
  const [menu, setMenu] = useState<{ n: number; top: number } | null>(null);
  const marked = entries.filter(e => e.mark);
  const rows = only && marked.length ? marked : entries;
  return (
    <>
    <Kami x={44} y={PAPER} w={548} h={HIGH}>
      <div className="y-head">
        <em>{race.name}</em><Fuda grade={race.grade} />
        <span>{race.course}　<b className={race.surface}>{surfaceLabel(race.surface)}</b>{race.distance}m（{directionLabel(race.direction)}）　{entries.length}頭　{GOING[going]}</span>
        <button type="button" className={`y-only${only && marked.length ? " on" : ""}`} disabled={!marked.length} aria-pressed={only} onClick={onOnly}>印の馬だけ</button>
      </div>
      <div className="y-th"><span>枠</span><span>印</span><span className="l">馬名</span><span>騎手</span><span className="run">近3走（左が前走）</span><span>単勝</span></div>
      <div className="y-rows">
        {rows.map(e => {
          const h = e.horse, i = e.n - 1, runs = runsOf(h).slice(-3).reverse();
          return (
            <div key={e.n} className={`y-row${e.mark === "◎" ? " hon" : ""}${e.out ? " out" : ""}${e.n === shown ? " sel" : ""}`}>
              <span><Waku waku={frame(e.n, entries.length)} n={e.n} s={26} z={20} style={{ height: 34 }} /></span>
              <Shirushi e={e} open={menu?.n === i} press={el => { // 行の真ん中に合わせ、紙からはみ出さない高さに出す
                const at = el.offsetTop - el.closest(".y-rows")!.scrollTop + ROW / 2 - MENU / 2; setMenu({ n: i, top: PAPER + Math.min(HIGH - MENU - 4, Math.max(4, at)) });
              }} />
              <button type="button" className="y-name" onClick={() => onPick(i)}>
                <b className={h.mine ? "mine" : ""}>{h.name}</b>
                <small>{h.sex}{h.age} {h.style} {e.out ? <i>出走取消</i> : <i>{e.hint?.text}</i>}</small>
              </button>
              <span className="y-jk">{e.jockey ?? "－"}</span>
              {[0, 1, 2].map(k => {
                const r = runs[k];
                return (
                  <span key={k} className="y-run">
                    {r && <><u className={r.place && r.place <= 3 ? `p${r.place}` : ""}>{placeText(r)}</u><span><s>{r.name.replace("クラス", "").slice(0, 4)}</s><small><i className={r.surface}>{surfaceLabel(r.surface)}</i>{r.distance}</small></span></>}
                  </span>
                );
              })}
              <span className="y-odds">
                {e.out ? <small>取消</small> : e.odds && <><b className={e.odds.win < 10 ? "low" : ""}>{e.odds.win.toFixed(1)}</b><small>{e.odds.pop}人気</small></>}
              </span>
            </div>
          );
        })}
      </div>
    </Kami>
    {menu && <Menu {...menu} name={entries[menu.n]!.horse.name} marks={marks} onMark={onMark} close={() => setMenu(null)} />}
    </>
  );
}
