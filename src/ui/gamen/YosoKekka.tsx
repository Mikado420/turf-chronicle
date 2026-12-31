// 右側：成績表のレースを押すと、そのレースの結果に切り替わる
import type { ReactNode } from "react";
import type { RunRecord } from "../../core/types";
import type { KekkaRow } from "../../game/kekka";
import { monthAt } from "../../game/koyomi";
import type { World } from "../../game/types";
import type { EntryView } from "../../game/view";
import { BET_LABEL } from "../bets";
import { WAKU } from "../bu/kit";
import { GOING, surfaceLabel } from "../format";
import { kekkaOf } from "../miru";
import { bashin } from "../../game/chakusa";
import { kakuOf } from "./YosoHyou";
import { tani } from "./YosoMigi";

const YAMETA: Record<RunRecord["status"], string> = { ok: "－", stop: "中止", fall: "落馬", exclude: "除外", scratch: "取消" };
const clock = (t: number) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}` : t.toFixed(1));
/** 枠の色の札。中に枠番を必ず書く。分からない馬は横線 */
const Waku = ({ k }: { k?: number }) => (k ? <span className="y-waku" style={{ background: WAKU[k], color: [1, 5, 8].includes(k) ? "#14181d" : "#fff" }}>{k}</span> : <>－</>);

/** 列。w=幅（狭い右側、右側、広げた形）。0 の形では出さない。has がどの馬にも無い列も出さない（古いレースは、残っている項目が少ない） */
interface Retsu { t: string; w: [number, number, number]; l?: boolean; c?: string; has?: (x: KekkaRow) => unknown; e: (x: KekkaRow) => ReactNode }

interface Props { world: World; horse: { id: string; name: string }; run: RunRecord; /** 今日の出走馬。同じ馬に印を付ける */ entries: EntryView[]; full: boolean; wide: boolean; onClose: () => void }
export function YosoKekka({ world, horse, run, entries, full, wide, onClose }: Props) {
  const k = kekkaOf(world, horse.id, run), [kaku, iro] = kakuOf(run), at = full ? 2 : wide ? 1 : 0;
  const rows = k?.rows ?? [], fast = Math.min(...rows.map(x => x.last3f ?? 99)), today = new Map(entries.map(e => [e.horse.name, e.n])), size = k?.size ?? run.field;
  const all: Retsu[] = [
    { t: "枠", w: [27, 30, 42], has: x => x.waku, e: x => <Waku k={x.waku} /> },
    { t: "馬番", w: [26, 28, 44], has: x => x.n, e: x => x.n ?? "－" },
    { t: "馬名", w: [-1, -1, -1], l: true, c: "re", e: x => { const n = today.get(x.name); return <><s className={x.name.length > 8 ? "nagai" : ""}>{x.name}</s>{n && <u>今日{n}番</u>}</>; } },
    { t: "性齢", w: [0, 0, 50], e: x => x.sa || "－" },
    { t: "騎手", w: [0, 0, 104], l: true, has: x => x.jockey, e: x => x.jockey ?? "－" },
    { t: "時計", w: [0, 0, 64], has: x => x.time, e: x => (x.time ? clock(x.time) : "－") },
    { t: "着差", w: [48, 52, 62], e: x => (x.place === 1 ? "" : x.place && x.margin !== undefined ? tani(bashin(x.margin)) : "－") },
    { t: "人気", w: [27, 32, 46], has: x => x.pop, e: x => x.pop ?? "－" },
    { t: "単勝", w: [0, 0, 58], has: x => x.win, e: x => x.win?.toFixed(1) ?? "－" },
    { t: "通過順", w: [68, 76, 104], has: x => x.corners.length, e: x => x.corners.join("-") || "－" },
    { t: "上がり", w: [38, 42, 60], has: x => x.last3f, e: x => <span className={x.last3f === fast ? "haya" : ""}>{x.last3f?.toFixed(1) ?? "－"}</span> },
  ];
  const cols = all.filter(c => c.w[at] && (!c.has || rows.some(c.has))), grid = { gridTemplateColumns: `${[36, 40, 52][at]}px ${cols.map(c => (c.w[at]! < 0 ? "minmax(0, 1fr)" : `${c.w[at]}px`)).join(" ")}` };
  return (
    <div className="y-kekka">
      <div className="y-kh1" style={{ backgroundImage: `linear-gradient(90deg, #0a0d11e6, #141a20b0 60%, #141a2050), url(./news/${run.surface === "turf" ? "turf2" : "dirt2"}.jpg)` }}>
        <div>
          <p><em>{run.name}</em><i style={{ background: iro }}>{kaku}</i></p>
          <p>{run.year}年{monthAt(run.week)}月　{run.course}{surfaceLabel(run.surface)}{run.distance}m{run.going !== undefined ? ` ${GOING[run.going]}` : ""}{size ? `　${size}頭` : ""}{k?.time ? `　${clock(k.time)}` : ""}</p>
        </div>
        <button type="button" data-oto="modoru" onClick={onClose}>‹ {full ? "成績表に戻る" : "戻る"}</button>
      </div>
      <div className="y-sh y-kg" style={grid}><span>着</span>{cols.map(c => <span key={c.t} className={c.l ? "l" : ""}>{c.t}</span>)}</div>
      <div className="y-srows">
        {k === undefined && <p className="y-none">読み込んでいます</p>}
        {k === null && <p className="y-none">このレースの記録は残っていません</p>}
        {rows.map((x, i) => (
          <div key={i} style={grid} className={`y-kr y-kg${x.place && x.place <= 3 ? ` p${x.place}` : ""}${x.name === horse.name ? " me" : ""}`}>
            <b>{x.place ?? <small>{YAMETA[x.status]}</small>}</b>
            {cols.map(c => <span key={c.t} className={c.l ? `l ${c.c ?? ""}` : "n"}>{c.e(x)}</span>)}
          </div>
        ))}
        {!!k?.pay.length && <div className="y-harai">{k.pay.map(p => <p key={p.type + p.kumi}><i>{BET_LABEL[p.type]}</i><span>{p.kumi}</span><b>{p.rate >= 100 ? Math.round(p.rate).toLocaleString() : p.rate.toFixed(1)}</b>倍</p>)}</div>}
        {k && !k.all && <p className="y-chu">{rows.length <= 1 ? "この馬の記録だけが残っています" : `記録が残っている${rows.length}頭だけを出しています`}</p>}
      </div>
    </div>
  );
}
