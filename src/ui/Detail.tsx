// 右の欄：馬の詳細（近5走）
import type { Note } from "../core/types";
import type { EntryView } from "../game/view";
import { frame, gradeClass, gradeLabel, surfaceLabel } from "./format";
import { placeClass, placeText, runsOf } from "./HorseTable";

const TAG: Record<Note, string> = { late: "出遅れ", boxed: "前が詰まる", bump: "接触", hampered: "不利", shoe: "落鉄", bleed: "鼻出血", fib: "心房細動", demoted: "降着" };

export function Detail({ entry: e, size, onClose }: { entry: EntryView; size: number; onClose: () => void }) {
  const h = e.horse, runs = runsOf(h).slice(-5).reverse();
  return (
    <div className="R scroll" style={{ background: "#fff", paddingTop: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
        <span className={`no w${frame(e.n, size)}`}>{e.n}</span><a style={{ fontSize: h.name.length > 8 ? 14 : 17, whiteSpace: "nowrap" }}>{h.name}</a>
        <button aria-label="閉じる" onClick={onClose} style={{ marginLeft: "auto", fontSize: 24, color: "#666", lineHeight: 1, padding: "0 4px" }}>×</button>
      </div>
      {h.title && <div style={{ fontSize: 11.5, fontWeight: 700, color: "#8a6100", marginTop: 2 }}>{h.title}</div>}
      <div style={{ fontSize: 11.5, color: "#444", marginTop: 2 }}>{h.sex}{h.age}　{h.style}　{h.body}kg ({h.bodyDiff > 0 ? "+" : ""}{h.bodyDiff})</div>
      {e.jockey && <div style={{ fontSize: 11.5, color: "#444" }}>騎手 <b>{e.jockey}</b>{e.rider && `　腕前${e.rider.arm}・${e.rider.item}${e.rider.rank}`}</div>}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 5, fontSize: 12, lineHeight: "17px" }}>
        <span style={{ width: 72, height: 34, borderRadius: 4, background: `url(./horse-${h.coat}.jpg) center 40%/cover`, flex: "none" }} />{e.hint?.text}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", marginTop: 4, fontSize: 12 }}>
        <b style={{ fontSize: 12.5, color: "#444" }}>近5走</b><span style={{ marginLeft: "auto", fontSize: 10.5, color: "#666" }}>通過順位　上がり</span>
      </div>
      {!runs.length && <div style={{ fontSize: 12, borderTop: "1px solid #e0e0e0", paddingTop: 6 }}>まだ走っていません</div>}
      {runs.map(r => (
        <div key={`${r.year}-${r.week}`} style={{ display: "flex", alignItems: "center", gap: 6, height: 35, borderTop: "1px solid #e0e0e0", whiteSpace: "nowrap" }}>
          <span className={placeClass(r.place)}>{placeText(r)}</span>
          <div style={{ flex: 1, minWidth: 0, lineHeight: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", fontSize: 12 }}>
              <b style={{ fontSize: 13, color: "#0b339d", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</b>
              {/^(G|Jpn)/.test(r.grade) && <span className={gradeClass(r.grade)} style={{ fontSize: 9, lineHeight: "12px", padding: "0 5px", marginLeft: 4 }}>{gradeLabel(r.grade)}</span>}
              {r.note && <span style={{ fontSize: 10, fontWeight: 700, color: "#b34700", border: "1px solid #e0a070", borderRadius: 2, lineHeight: "13px", padding: "0 3px", marginLeft: 5 }}>{TAG[r.note]}</span>}
              <span style={{ marginLeft: "auto", paddingLeft: 4, fontSize: 11.5 }}>{r.status !== "ok" ? "中止" : r.place === 1 ? "1着" : `${r.margin.toFixed(1)}秒差`}</span>
            </div>
            <div style={{ display: "flex", fontSize: 11.5, color: "#333" }}>
              <b>{surfaceLabel(r.surface)}{r.distance}</b><span style={{ marginLeft: "auto" }}>{r.corners.join("-")}</span>
              <b style={{ width: 34, marginLeft: 7, textAlign: "center", background: r.last3fRank === 1 ? "#fff08a" : r.last3fRank === 2 ? "#d3ebff" : r.last3fRank === 3 ? "#ffd9e6" : "none" }}>{r.status === "ok" && r.last3f ? r.last3f.toFixed(1) : "-"}</b>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
