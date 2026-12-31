// 生産の画面（牧場の表・配合・若駒・繁殖牝馬）で共通の形：上の帯、左の馬の札、下の帯、血統表。縦は端末に合わせて伸びる
import type { CSSProperties, ReactNode } from "react";
import type { KettoNode, KettoView, KoView } from "../../miru";
import { Gamen, Nokori } from "../../bu";
import { faceOf } from "../../bu/keiro";
import { useStore } from "../../store";
import { useTakasa } from "../../takasa";
import { Chikara } from "./Chikara";
import { num } from "./parts";
import "../yoso.css";
import "./seisan.css";
import { Chijimu } from "../../Chijimu";

/** 画面の土台。foot=下の帯のボタン */
export function Waku({ title, head, tabs, tab, onTab, onBack, left, medals, foot, why, narabi, children }: { title: string; head?: ReactNode; tabs?: readonly string[]; tab?: number; onTab?: (i: number) => void; onBack: () => void; left: number; medals: number; foot: ReactNode; why?: ReactNode; /** 左に札を並べない画面 */ narabi?: boolean; children: ReactNode }) {
  const { tall, l, r } = useTakasa(), { error } = useStore();
  return (
    <Gamen bg="./gamen/bgb_boku.jpg" kurai full>
      <div className="y-bar" style={{ paddingLeft: l + 4, paddingRight: r + 10 }}>
        <button type="button" className="y-back" data-oto="modoru" aria-label="戻る" onClick={onBack}>‹</button>
        <b className="k-dai">{title}</b>{head}
        {tabs && <div className="k-tabs">{tabs.map((t, i) => <button type="button" key={t} className={i === tab ? "on" : ""} aria-pressed={i === tab} onClick={() => onTab?.(i)}>{t}</button>)}</div>}
      </div>
      <div className={`k-naka${narabi ? " narabi" : ""}${tall < 450 ? " hikui" : ""}`} style={{ left: Math.max(8, l), right: Math.max(8, r), top: 50, height: tall - 44 - 45 - 12 }}>{children}</div>
      <div className="k-ashi" style={{ paddingLeft: l + 14, paddingRight: r + 8 }}>
        <span className="k-kane">手持ち <b className="n">{num(medals)}</b>枚</span>
        {left < Infinity && <span className="k-nokori"><Nokori left={left} /></span>}
        <span className={`k-why${error ? " ng" : typeof why === "object" ? " ni" : ""}`}>{error || why}</span>
        {foot}
      </div>
    </Gamen>
  );
}

/** 毛色で選んだ馬の顔 */
export function Kao({ keiro, w, h = w, className = "" }: { keiro: string; w: number; h?: number; className?: string }) {
  const { im, src: [x, y, s] } = faceOf(keiro), k = Math.max(w, h) / s; // 絵の横は1688
  const style: CSSProperties = { width: w, height: h, backgroundImage: `url(${im})`, backgroundSize: `${1688 * k}px auto`, backgroundPosition: `${-(x * k) + (w - s * k) / 2}px ${-(y * k) + (h - s * k) / 2}px` };
  return <i className={`k-kao ${className}`} style={style} aria-hidden="true" />;
}

/** 得意な力のマーク。ji=言葉も添える */
export const Tokui = ({ list, ji, s }: { list: string[]; ji?: boolean; s?: number }) => <>{list.map(x => <span key={x} className="k-tk"><Chikara x={x} s={s} />{ji && x}</span>)}</>;
const maru = (m: string): string => m.replace("○", "〇"); // この書体の「○」は小さい
export const Baba = ({ turf, dirt }: { turf: string; dirt: string }) => <><u className="k-ba t">芝{maru(turf)}</u><u className="k-ba d">ダ{maru(dirt)}</u></>;

/** 左の馬の札。矢印で前後の馬へ */
export function Uma({ iro, role, note, name, keiro, ketto, sub, onMove }: { iro: "chichi" | "haha" | "ko"; role: string; note: ReactNode; name: string; keiro: string; ketto?: KettoView; sub?: string; onMove?: (d: -1 | 1) => void }) {
  return (
    <div className={`k-uma ${iro}`}>
      <div className="k1"><em>{role}</em><span>{note}</span></div>
      <div className="k2">{onMove && <button type="button" aria-label={`前の${role}`} onClick={() => onMove(-1)}>‹</button>}<b className={name.length > 9 ? "nagai" : ""}>{name}</b>{onMove && <button type="button" aria-label={`次の${role}`} onClick={() => onMove(1)}>›</button>}</div>
      <div className="k3"><Kao keiro={keiro} w={64} h={80} /><div><p><Tokui list={(ketto?.fuda ?? []).slice(0, 2)} s={26} /></p>{ketto?.baba ? <><p><Baba {...ketto.baba} /></p><p className="n k-m">{Math.max(1000, ketto.baba.min)}〜{ketto.baba.max}m</p></> : <p className="f12">{sub}</p>}</div></div>
    </div>
  );
}

/** 血統表の半分（父の側か母の側）。下の代は gens 列。aka=重なる先祖は赤い字 */
export function Hyo({ top, gens = 3, aka = [], oya }: { top?: KettoNode; gens?: number; aka?: string[]; /** 左端に親の名前も出す */ oya?: "父" | "母" }) {
  const cells: ReactNode[] = [], rows = 2 ** gens;
  const put = (x: KettoNode | undefined, g: number, i: number): void => {
    if (g > gens) return;
    const span = rows / 2 ** g, male = i % 2 === 0, saki = g === gens ? [x?.s, x?.d].find(y => y && aka.includes(y.name))?.name : undefined; // saki=この先（5代前）で重なる先祖
    cells.push(
      <div key={`${g}-${i}`} className={`k-c g${g} ${male ? "ma" : "fe"}${x ? "" : " nai"}`} style={{ gridColumn: x ? g : `${g} / -1`, gridRow: `${i * span + 1} / span ${span}` }}>
        <b className={x && aka.includes(x.name) ? "aka" : ""}><Chijimu>{x?.name || "記録なし"}</Chijimu></b>{!x && g === 1 && <small>血統の記録がありません</small>}{saki && <b className="aka saki">←{saki}</b>}{x && !saki && x.fuda.length > 0 && <span><Tokui list={x.fuda.slice(0, 2)} s={g === 1 ? 24 : 20} /></span>}
      </div>);
    if (x) { put(x.s, g + 1, i * 2); put(x.d, g + 1, i * 2 + 1); }
  };
  if (top?.s || top?.d) { put(top.s, 1, 0); put(top.d, 1, 1); }
  else cells.push(<div key="nai" className="k-c g1 nai" style={{ gridColumn: "1 / -1", gridRow: "1 / -1" }}><b>記録なし</b><small>血統の記録がありません</small></div>);
  return (
    <div className={`k-hyo${oya ? " oya" : ""}`}>
      {oya && <div className={`k-oya ${oya === "父" ? "chichi" : "haha"}`}><em>{oya}</em><b>{top?.name || "不明"}</b><span><Tokui list={(top?.fuda ?? []).slice(0, 2)} s={24} /></span></div>}
      <div className="k-ko" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>{top ? cells : <p className="k-none">読み込んでいます</p>}</div>
    </div>
  );
}

/** 子の成績の表。chichi=母の子を見るとき（父の名前を出す） */
export function Ko({ name, ko, chichi }: { name: string; ko?: KoView; chichi?: boolean }) {
  return (
    <div className="k-kami k-kos">
      <h4>{name}の子{ko && <span>子 <b>{ko.total}頭</b>　重賞馬 <b>{ko.stakes}頭</b>　GⅠ馬 <b>{ko.g1}頭</b></span>}</h4>
      <div className="k-kr th"><span className="l">名前</span><span>性</span><span>{chichi ? "父" : "生まれ"}</span><span>成績</span><span>一番の勝ち</span></div>
      <div className="k-suberu">
        {ko?.rows.map(x => <div key={x.name + x.born} className="k-kr"><b className="l">{x.name}</b><b className={x.sex === "牡" ? "osu_" : "mesu"}>{x.sex}</b><span>{chichi ? x.sire || "不明" : `${x.born}年`}</span><span className="n">{x.starts ? `${x.starts}戦${x.wins}勝` : "－"}</span><span><i className={x.best === "GⅠ" ? "g1" : x.best === "重賞" ? "ju" : ""}>{x.best}</i></span></div>)}
        {!ko && <p className="k-none">読み込んでいます</p>}
        {ko && !ko.rows.length && <p className="k-none">子は、まだいません</p>}
      </div>
    </div>
  );
}
