// 予定のレースの出走予定馬。馬を押すと戦績、戦績のレースを押すとその結果
import { useState } from "react";
import type { RunRecord } from "../../core/types";
import type { World } from "../../game/types";
import { Chijimu } from "../Chijimu";
import { umaView, type Shutsuba, type ShutsubaUma } from "../miru";
import { useStore } from "../store";
import { SeisekiHyo } from "./YosoMigi";
import { YosoKekka } from "./YosoKekka";
import { CONFIG } from "../../config";

const Fuda = ({ x }: { x: ShutsubaUma }) => {
  const friends = useStore().net?.tomo?.friends;
  return x.kind === "hoka" ? <span /> : <span className={`ai-pl ${x.kind === "meiba" ? "qkin" : x.kind === "jibun" ? "qgb" : "qga"}`}>{x.kind === "meiba" ? "名馬" : x.kind === "jibun" ? "自分" : friends?.includes(x.no!) ? "友達" : "馬主"}</span>;
};
const Ume = ({ x }: { x: ShutsubaUma }) => <b className={x.sex === "牝" ? "qme" : "qos"}>{x.sex}{x.age}</b>;

export function AiteList({ v, onUma }: { v: Shutsuba | undefined; onUma: (x: ShutsubaUma) => void }) {
  if (!v) return <p className="ai-kara">読み込んでいます</p>;
  return (
    <div className="ai-ai">
      {v.rows.map(x => (
        <button type="button" key={x.id} className={x.kind === "jibun" ? "qji" : ""} aria-label={`${x.name}の戦績`} onClick={() => onUma(x)}>
          <Fuda x={x} />
          <span className="qna"><span><Chijimu>{x.name}</Chijimu><Ume x={x} /></span><small>{x.starts ? `${x.starts}戦${x.wins}勝` : "初出走"}・{x.style}{x.kind === "hito" && `・${x.owner}さん`}</small></span>
          <span className="qki"><span>{x.recent.map((p, i) => <b key={i} className={`p${p ?? 0}`}>{p ?? "止"}</b>)}</span>{(x.ato || x.kind === "hito" || x.kind === "jibun") && <small>このあと {x.ato ?? "未定"}</small>}</span><u>›</u>
        </button>
      ))}
      {!v.rows.length && <p className="ai-kara">{v.tooi ? "まだ、出る馬は分かりません" : "いま予定している馬はいません"}</p>}
      {!v.kimari && <p className="qhosoku">{v.tooi && `名馬の予定は、${CONFIG.yotei.meiba}週前から分かります。`}ほかの馬は、その週の始めに決まります。</p>}
    </div>
  );
}

/** 1頭の戦績 */
export function AiteUma({ world, x }: { world: World; x: ShutsubaUma }) {
  const h = umaView(world, x.id), [run, setRun] = useState<RunRecord | null>(null);
  if (h && run) return <div className="ai-aiu"><YosoKekka world={world} horse={h} run={run} entries={[]} full={false} wide onClose={() => setRun(null)} /></div>;
  return (
    <div className="ai-aiu">
      <p className="qpro"><Fuda x={x} /><Ume x={x} />{h && <span>{h.coatName}</span>}<span><b className="n">{x.starts}</b>戦<b className="n">{x.wins}</b>勝</span><span>{x.style}</span>{x.kind === "hito" && <Chijimu>{`${x.owner}さん`}</Chijimu>}{h?.title && <Chijimu className="qim">{h.title}</Chijimu>}</p>
      {h ? <SeisekiHyo h={h} full={false} wide onRun={setRun} /> : <p className="ai-kara">読み込んでいます</p>}
    </div>
  );
}
