// 馬の詳細：評価、見立て、走って分かったこと、全成績
import { outlook } from "../game/stable";
import type { HorseView, World } from "../game/types";
import { surfaceLabel, weekLabel } from "./format";
import { placeClass, placeText, runsOf } from "./HorseTable";
import { Ratings } from "./Ratings";
import { GradeTag } from "./Stable";

const resultText = (r: HorseView["records"][number]) =>
  r.status !== "ok" ? "中止" : r.place !== 1 ? `${r.margin.toFixed(1)}秒差` : r.margin ? `${Math.abs(r.margin).toFixed(1)}秒差で勝ち` : "勝ち";

export function HorseDetail({ world, horse: h, onClose }: { world: World; horse: HorseView; onClose: () => void }) {
  const runs = runsOf(h).reverse();
  return (
    <div style={{ position: "absolute", top: 36, left: 0, right: 0, bottom: 0, display: "grid", gridTemplateColumns: "448px 1fr", background: "#fff" }}>
      <div className="scroll" style={{ padding: "9px 12px 0 var(--L)", borderRight: "1px solid #ccc" }}>
        <div style={{ display: "flex", gap: 11 }}>
          <span style={{ width: 130, height: 82, borderRadius: 4, background: `url(./horse-${h.coat}.jpg) center/cover`, flex: "none" }} />
          <div>
            <a style={{ fontSize: 19 }}>{h.name}</a>
            <div style={{ fontSize: 12, lineHeight: "19px", marginTop: 2 }}>
              {h.sex}{h.age}　{h.trainer}<br />
              {h.sire && <>父 {h.sire}<br /></>}
              獲得賞金 <b>{h.earnings.toLocaleString()}枚</b>　購入額 <b>{(h.price ?? 0).toLocaleString()}枚</b>
            </div>
          </div>
        </div>
        <Ratings rating={h.rating} />
        <div className="box" style={{ marginTop: 8 }}>
          <div className="t0">調教師の見立て</div>
          <div style={{ padding: "4px 10px 5px", fontSize: 12.5, lineHeight: "17px" }}>{outlook(world, h.id)}</div>
        </div>
        {!!h.known?.length && (
          <div className="box" style={{ marginTop: 8, marginBottom: 8 }}>
            <div className="t0">走って分かったこと</div>
            <div style={{ padding: "4px 10px 5px", fontSize: 12.5, lineHeight: "17px" }}>{h.known.map(k => <div key={k.key}>{k.text}</div>)}</div>
          </div>
        )}
      </div>
      <div style={{ padding: "0 var(--R) 0 12px", display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, fontSize: 13.5, lineHeight: "32px" }}>
          全成績　{runs.length}戦{h.wins}勝
          <button aria-label="閉じる" onClick={onClose} style={{ fontSize: 22, color: "#666" }}>×</button>
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          {!runs.length && <div style={{ fontSize: 12.5, borderTop: "1px solid #ddd", paddingTop: 8 }}>まだ走っていません</div>}
          {runs.map(r => (
            <div key={`${r.year}-${r.week}`} style={{ display: "flex", alignItems: "center", gap: 8, height: 52, borderTop: "1px solid #ddd", fontSize: 12, whiteSpace: "nowrap" }}>
              <span className={placeClass(r.place)}>{placeText(r)}</span>
              <div style={{ lineHeight: "17px" }}>
                <a style={{ fontSize: 14 }}>{r.name}</a><GradeTag grade={r.grade} /><br />
                <span style={{ color: "#555" }}>{weekLabel(r.year, r.week).split(" ")[1]}　<b style={{ color: "#222" }}>{surfaceLabel(r.surface)}{r.distance}m</b></span>
              </div>
              <span style={{ marginLeft: "auto" }}>{resultText(r)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
