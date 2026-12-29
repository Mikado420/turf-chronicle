// 左の白い紙：出馬表。18頭でも縦に動かして見る
import type { Race } from "../../core/types";
import type { EntryView } from "../../game/view";
import { Fuda, Kami, Waku } from "../bu";
import { GOING, directionLabel, frame, surfaceLabel } from "../format";
import { placeText, runsOf } from "../HorseTable";

interface Props { race: Race; going: number; entries: EntryView[]; only: boolean; onOnly: () => void; shown: number; onPick: (n: number) => void; onMark: (n: number) => void }

export function YosoHyou({ race, going, entries, only, onOnly, shown, onPick, onMark }: Props) {
  const marked = entries.filter(e => e.mark);
  const rows = only && marked.length ? marked : entries;
  return (
    <Kami x={44} y={54} w={548} h={324}>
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
              <button type="button" className={`y-mark${e.mark ? " on" : ""}${e.mark === "○" ? " maru" : ""}`} aria-label={`${e.n}番の印`} disabled={e.out} onClick={() => onMark(i)}>{e.mark || "–"}</button>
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
  );
}
