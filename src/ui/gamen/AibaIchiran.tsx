// 愛馬の最初の画面：全頭の一覧と、全頭の予定表
import { useState, type CSSProperties } from "react";
import type { HorseView, World } from "../../game/types";
import { Chijimu, mijika } from "../Chijimu";
import { kyusha, needsAnswer, type YoteiKun } from "../miru";
import { useTakasa } from "../takasa";
import { dayLabel } from "./aiba-bu";
import { AibaWaku, Akai, Hi, Kaku, Kuro, Mato, courseText, umaE } from "./aiba-wa";
import type { View } from "./Aiba";

interface Props { world: World; horses: HorseView[]; medals: number; left: number; yotei: boolean; onTab: (yotei: boolean) => void; onBack: () => void; go: (id: string, view: View) => void; /** 返事を待っている馬の予定を、このまま伝える */ onTell: () => void; machi: number; /** 組みかえたまま、まだ伝えていない馬 */ mada: (id: string) => boolean }

/** 今の様子の短い言葉 */
export const youI = (h: HorseView): [string, "qyo" | "qwa" | ""] => (h.paused ? ["休止中", ""] : h.resting ? ["休養中", ""] : h.restUntil ? ["療養中", "qwa"] : h.yousu?.ashi ? ["脚元に不安", "qwa"] : h.yousu?.tsukare === "少しある" || h.yousu?.tsukare === "たまっている" ? [`疲れが${h.yousu.tsukare}`, "qwa"] : ["順調", "qyo"]);

export function Ichiran(p: Props) {
  const { world, horses, medals, left, yotei, onTab, onBack, onTell, machi } = p, k = kyusha(world);
  return (
    <AibaWaku title="愛馬" tabs={["一覧", "予定表"]} tab={yotei ? 1 : 0} onTab={i => onTab(i === 1)} onBack={onBack} medals={medals} left={left}
      foot={<><span className="ai-memo">厩舎 <b>{k.now}</b>／{k.max}頭{machi > 0 && <em>{machi}頭が返事を待っています</em>}</span><Akai onClick={onTell} disabled={!machi}>{machi ? "まとめて伝える »" : "すべて伝えました"}</Akai></>}>
      {yotei ? <Hyo {...p} /> : <Narabi {...p} />}
    </AibaWaku>
  );
}

const Fuda = ({ y }: { y: YoteiKun }) => (
  <span className={`ai-cd ${/^(G|Jpn)[123]$/.test(y.grade) ? ["qa", "qb", "qc"][+y.grade.slice(-1) - 1] : ""}`}>
    <span className="qhi"><Hi t={dayLabel(y.week)} /><Kaku g={y.grade} /></span>
    <Chijimu className="qna">{mijika(y.name)}</Chijimu>
    <small>{courseText(y)}</small>
  </span>
);

function Narabi({ world, horses, go, mada }: Props) {
  const { l, r } = useTakasa();
  return (
    <div className={`ai-ichi${horses.length > 4 ? " qooi" : ""}`}>
      {horses.map(h => {
        const [yo, iro] = youI(h), rows = h.yotei ?? [], need = needsAnswer(world, h.id);
        return (
          <button type="button" key={h.id} className="ai-uma" style={{ "--l": `${l}px` } as CSSProperties} onClick={() => go(h.id, "uma")} aria-label={`${h.name}を開く`}>
            <span className="qe" style={{ backgroundImage: `url(${umaE(h.coatName)})` }} /><span className="qkage" />
            <span className="qna" style={{ paddingLeft: l + 14 }}>
              {h.title && <i>{h.title}</i>}
              <Chijimu className="ai-gin">{h.name}</Chijimu>
              <small><b className={h.sex === "牝" ? "qme" : "qos"}>{h.sex}{h.age}</b>{h.starts}戦{h.wins}勝{mada(h.id) ? <em className="qmi2">まだ伝えていません</em> : <em className={iro}>{yo}</em>}</small>
            </span>
            <span className="qyo" style={{ paddingRight: r }}>
              {rows.length ? rows.slice(0, 3).map(y => <Fuda key={y.id} y={y} />) : <span className="qnashi"><b>予定がありません</b><small>{h.paused ? "休止中です" : "押して次走を決める"}</small></span>}
              <span className="qato">{rows.length > 3 && <small>ほか{rows.length - 3}走</small>}{need && <b className="qno">！</b>}<u>›</u></span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

const HABA = 26; // 1画面に出す週
function Hyo({ world, horses, go }: Props) {
  const { l, r } = useTakasa(), [from, setFrom] = useState(0), L = l + 176, w = (844 - L - r - 6) / HABA;
  const weeks = Array.from({ length: HABA }, (_, i) => dayLabel(((world.week - 1 + from + i) % 52) + 1).match(/(\d+)月(\d+)週/)!.slice(1) as [string, string]);
  const tsuki = weeks.flatMap(([m], i) => (i && weeks[i - 1]![0] === m ? [] : [{ m, i, n: weeks.slice(i).findIndex(x => x[0] !== m) }])).map(x => ({ ...x, n: x.n < 0 ? HABA - x.i : x.n }));
  return (
    <div className={`ai-hyo${horses.length > 4 ? " qooi" : ""}`}>
      <div className="th">
        <span className="qto" style={{ left: l + 8 }}><button type="button" disabled={!from} onClick={() => setFrom(0)} aria-label="前の半年">‹</button>{from ? "次の半年" : "この半年"}<button type="button" disabled={!!from} onClick={() => setFrom(HABA)} aria-label="次の半年">›</button></span>
        {tsuki.map(t => <b key={t.i} style={{ left: L + t.i * w, width: t.n * w }}>{t.n > 1 ? `${t.m}月` : ""}</b>)}
        {weeks.map((x, i) => <i key={i} className={i + from === 0 ? "qima" : ""} style={{ left: L + i * w, width: w }}>{x[1]}</i>)}
      </div>
      {horses.map(h => {
        const [yo, iro] = youI(h), all = h.yotei ?? [], rows = all.filter(y => y.ahead >= from && y.ahead < from + HABA);
        const x = (a: number) => L + (a - from) * w, at: number[] = [];
        rows.forEach((y, i) => at.push(Math.min(Math.max(x(y.ahead) + 1, i ? at[i - 1]! + 40 : 0), 844 - r - (i === rows.length - 1 ? 100 : 62))));
        return (
          <div key={h.id} className="qro">
            {tsuki.slice(1).map(t => <u key={t.i} style={{ left: L + t.i * w }} />)}
            <button type="button" className="qna" style={{ paddingLeft: l + 8, width: L }} onClick={() => go(h.id, "uma")}>
              <span className="qe" style={{ backgroundImage: `url(${umaE(h.coatName)})` }} />
              <span><Chijimu>{h.name}</Chijimu><small><b className={h.sex === "牝" ? "mesu" : "osu_"}>{h.sex}{h.age}</b>　{h.starts}戦{h.wins}勝</small><small className={iro}>{yo}</small></span>
            </button>
            {all.map((y, i) => {
              if (!y.rest) return null;
              const a = Math.max(from, i ? all[i - 1]!.ahead + 1 : 0), b = Math.min(from + HABA, (i ? all[i - 1]!.ahead + 1 : 0) + y.rest);
              return b > a && <span key={`k${y.id}`} className="ai-kyu" style={{ left: x(a), width: (b - a) * w }}><Chijimu>{`休養${y.rest}週`}</Chijimu></span>;
            })}
            {rows.map((y, i) => (
              <button type="button" key={y.id} className="qma" style={{ left: at[i], width: Math.min(96, (at[i + 1] ?? 844 - r - 4) - at[i]! - 3) }} onClick={() => go(h.id, "uma")}>
                <span className="qhi"><Kaku g={y.grade} />{y.mato && <Mato />}</span><Chijimu className="qnm">{mijika(y.name)}</Chijimu><Chijimu className="qco">{courseText(y)}</Chijimu>
              </button>
            ))}
            {!all.length && !h.paused && <span className="qnai" style={{ left: L + 14 }}><button type="button" className="qaka" onClick={() => go(h.id, "tasu")}>レースを足す</button><button type="button" onClick={() => go(h.id, "rosen")}>路線から組む</button></span>}
            {!!all.length && !rows.length && <span className="qnai qji" style={{ left: L + 14 }}>この半年に予定はありません</span>}
          </div>
        );
      })}
    </div>
  );
}
