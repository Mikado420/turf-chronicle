// 予想の表。1行目は愛馬、あとは見出しで並べ替え
import { useState } from "react";
import type { Race } from "../core/types";
import { STYLES, type HorseView, type Mark } from "../game/types";
import type { EntryView } from "../game/view";
import { MARKS } from "./bets";
import { frame, surfaceLabel } from "./format";

type Key = "n" | "mark" | "name" | "style" | "body" | "weight" | "win";
const VALUE: Record<Key, (e: EntryView) => number | string> = {
  n: e => e.n, mark: e => MARKS.indexOf(e.mark), name: e => e.horse.name, style: e => STYLES.indexOf(e.horse.style),
  body: e => -e.horse.body, weight: e => -e.weight, win: e => (e.out ? Infinity : (e.odds?.win ?? Infinity)),
};
export const runsOf = (h: HorseView) => h.records.filter(r => r.status !== "scratch" && r.status !== "exclude");
export const placeText = (r: HorseView["records"][number]) => (r.place ?? (r.status === "fall" ? "落" : "止"));
export const placeClass = (p: number | null) => "sq " + (p && p <= 3 ? `r${p}` : "");

export function HorseTable({ race, entries, onMark, onName }: { race: Race; entries: EntryView[]; onMark: (n: number) => void; onName: (n: number) => void }) {
  const [sort, setSort] = useState<Key>("n");
  const weighted = race.weight === "handicap" || race.weight === "allowance";
  const mixed = new Set(entries.map(e => e.horse.sex)).size > 1 || new Set(entries.map(e => e.horse.age)).size > 1;
  const rows = [...entries].sort((a, b) => {
    if (a.horse.mine !== b.horse.mine) return a.horse.mine ? -1 : 1;
    const x = VALUE[sort](a), y = VALUE[sort](b);
    return (x < y ? -1 : x > y ? 1 : 0) || a.n - b.n;
  });
  const th = (key: Key | null, label: React.ReactNode, left = false) => (
    <th style={{ height: 25, ...(left && { paddingLeft: "var(--L)" }), ...(sort === key && { textDecoration: "underline" }) }} onClick={() => key && setSort(key)}>{label}</th>
  );
  return (
    <div className="scroll">
      <table>
        <tbody>
          <tr>
            {th("n", "馬番", true)}{th("mark", "印")}{th("name", "馬名")}{th(null, "騎手")}{th("style", <>走り<br />方</>)}{th("body", <>馬体<br />重</>)}
            {weighted && th("weight", <>斤<br />量</>)}{th(null, "近3走（左が前走）")}{th("win", "単勝")}
          </tr>
          {rows.map(e => {
            const h = e.horse, diff = h.bodyDiff > 0 ? `+${h.bodyDiff}` : `${h.bodyDiff}`;
            const sub = [mixed ? `${h.sex}${h.age}` : "", e.out ? "出走取消" : (e.hint?.text ?? "")].filter(Boolean).join("　");
            return (
              <tr key={e.n} style={{ height: 42, ...(h.mine && { background: "#fffbdc" }), ...(e.out && { opacity: 0.45 }) }}>
                <td className={`n w${frame(e.n, entries.length)}`} style={{ fontSize: 14.5 }}>{e.n}</td>
                <td style={{ width: 38 }} onClick={() => !e.out && onMark(e.n - 1)}>
                  <button aria-label={`${e.n}番の印`} disabled={e.out} className={e.mark ? "ck m" : "ck"}>
                    {e.mark || <svg viewBox="0 0 20 16" fill="none" stroke="#ccc" strokeWidth="2.6"><path d="M2 8l5.500 5.500L18 2" /></svg>}
                  </button>
                </td>
                <td className="nm" style={{ whiteSpace: "nowrap" }}>
                  <a style={{ fontSize: h.name.length > 8 ? 12 : 14 }} onClick={() => onName(e.n - 1)}>{h.name}</a>
                  {sub && <><br /><span className="nt" style={{ display: "inline-block", maxWidth: 118, overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "top" }}>{sub}</span></>}
                </td>
                <td style={{ width: 54, whiteSpace: "nowrap", lineHeight: "15px", padding: "0 2px" }}>
                  <b style={{ display: "block", maxWidth: 54, overflow: "hidden", textOverflow: "ellipsis", fontSize: 11.5 }}>{e.jockey ?? "—"}</b>
                  {e.rider && <span className="nt">腕{e.rider.arm} {e.rider.item.slice(0, 1)}{e.rider.rank}</span>}
                </td>
                <td style={{ width: 30, fontWeight: 700, whiteSpace: "nowrap", lineHeight: 1.2, fontSize: h.style === "大逃げ" ? 10.5 : 12.5, padding: "0 2px" }}>{h.style.startsWith("自在") && h.style !== "自在" ? <>自在<br />{h.style.slice(2)}</> : h.style}</td>
                <td className="wt" style={{ width: 36 }}><b style={{ fontSize: 12.5 }}>{h.body}</b><small style={{ fontSize: 10.5 }}>({diff})</small></td>
                {weighted && <td style={{ width: 26, fontSize: 12, fontWeight: 700, textAlign: "center" }}>{e.weight}</td>}
                <td style={{ width: weighted ? 156 : 178 }}>
                  <div className="rn3">
                    {runsOf(h).slice(-3).reverse().map(r => (
                      <div key={`${r.year}-${r.week}`}><span className={placeClass(r.place)}>{placeText(r)}</span><p><b>{r.name.slice(0, 4)}</b>{surfaceLabel(r.surface)}{r.distance}</p></div>
                    ))}
                  </div>
                </td>
                <td className="od" style={{ width: 48 }}>
                  {e.out ? <b>取消</b> : e.odds ? <><b className={e.odds.win < 10 ? "red" : ""}>{e.odds.win.toFixed(1)}</b><small>{e.odds.pop}人気</small></> : <b>—</b>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
