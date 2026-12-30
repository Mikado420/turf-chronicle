// 愛馬の画面の形：上の帯、下の帯、引き出し、格の札、馬の絵。質感は kyusha.css
import { Fragment, type ReactNode } from "react";
import { Gamen, Nokori } from "../bu";
import { useTakasa } from "../takasa";
import type { Au } from "../miru";
import { surfaceName } from "./aiba-bu";
import "./yoso.css";
import "./bokujo/seisan.css";
import "./kyusha.css";

const E: Record<string, number> = { 芦毛: 1, 鹿毛: 2, 黒鹿毛: 3, 栗毛: 4, 青鹿毛: 5, 青毛: 6, 栃栗毛: 7, 白毛: 8 };
/** 厩舎の前に立つ馬の絵（毛色ごと。tools/uma/obi.py） */
export const umaE = (keiro: string): string => `./gamen/ai${E[keiro] ?? 2}.jpg`;

const KAKU = ["", "Ⅰ", "Ⅱ", "Ⅲ"];
/** 格の札 */
export function Kaku({ g }: { g: string }) {
  const n = +(/^(?:G|Jpn)([123])$/.exec(g)?.[1] ?? 0);
  return <span className={`ai-pl ${["", "qga", "qgb", "qgc"][n]}`}>{n ? g.slice(0, -1) + KAKU[n] : g === "OP" ? "OP" : "条件"}</span>;
}
export const Mato = () => <span className="ai-pl qkin">目標</span>;
export const Shirushi = ({ a }: { a: Au | "" }) => <span className={`ai-au ${a === "◎" ? "qa" : a === "〇" ? "qb" : a === "△" ? "qc" : ""}`}>{a || "－"}</span>;
/** 「10月 1週」。数字は大きく */
export function Hi({ t, className = "" }: { t: string; className?: string }) {
  const [, m, w] = /(\d+)月(\d+)週/.exec(t) ?? ["", "", ""];
  return <span className={`ai-hi ${className}`}><b>{m}</b><small>月</small><b>{w}</b><small>週</small></span>;
}
export const courseText = (r: { course: string; surface: string; distance: number }): string => `${r.course} ${r.surface === "dirt" ? "ダ" : "芝"}${r.distance}m`;
export const courseLong = (r: { course: string; surface: string; distance: number }): string => `${r.course} ${surfaceName(r.surface)}${r.distance}m`;

interface WakuProps { title: string; tabs?: readonly string[]; tab?: number; onTab?: (i: number) => void; onBack: () => void; medals: number; left: number; /** 下の帯 */ foot: ReactNode; children: ReactNode; /** 引き出し */ hiki?: ReactNode }
export const BAR = 44, ASHI = 46;
export function AibaWaku({ title, tabs, tab, onTab, onBack, medals, left, foot, children, hiki }: WakuProps) {
  const { tall, l, r } = useTakasa();
  return (
    <Gamen bg="./gamen/bgb_aiba.jpg" kurai full>
      <div className="y-bar" style={{ paddingLeft: l + 4, paddingRight: r + 12 }}>
        <button type="button" className="y-back" data-oto="modoru" aria-label="戻る" onClick={onBack}>‹</button>
        <b className="k-dai">{title}</b>
        {tabs && <div className="k-tabs ai-tabs">{tabs.map((t, i) => <button type="button" key={t} className={i === tab ? "on" : ""} aria-pressed={i === tab} onClick={() => onTab?.(i)}>{t}</button>)}</div>}
        <span className="ai-kane"><small>手持ち</small><b className="n">{medals.toLocaleString("en-US")}</b><small>枚</small>{left < Infinity && <Nokori left={left} />}</span>
      </div>
      <div className={`ai${tall < 430 ? " qhikui" : ""}`} style={{ top: BAR, height: tall - BAR - ASHI }}>{children}</div>
      <div className="ai-ft" style={{ paddingLeft: l + 10, paddingRight: r + 8 }}>{foot}</div>
      {hiki ?? <i hidden />}
    </Gamen>
  );
}

/** 下の帯の黒いボタンと、赤いボタン */
export const Kuro = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => <button type="button" className="ai-b" onClick={onClick} disabled={disabled}>{children}</button>;
export const Akai = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => <button type="button" className="ai-rd" onClick={onClick} disabled={disabled}>{children}</button>;

/** 右から出る引き出し。後ろを押しても閉じる */
export function Hikidashi({ t, s, onClose, foot, children }: { t: ReactNode; s?: ReactNode; onClose: () => void; foot?: ReactNode; children: ReactNode }) {
  const { r } = useTakasa();
  return (
    <div className="ai-hiki">
      <button type="button" className="ai-soto" aria-label="閉じる" data-oto="modoru" onClick={onClose} />
      <section style={{ paddingRight: r }}>
        <header><b>{t}</b><span>{s}</span><button type="button" aria-label="閉じる" data-oto="modoru" onClick={onClose}>×</button></header>
        <div className="ai-naka">{children}</div>
        {foot && <footer>{foot}</footer>}
      </section>
    </div>
  );
}
/** 選ぶ行。on=選んでいる */
export const Erabu = ({ on, onClick, disabled, children, className = "" }: { on: boolean; onClick: () => void; disabled?: boolean; children: ReactNode; className?: string }) => (
  <button type="button" className={`ai-er${on ? " on" : ""} ${className}`} aria-pressed={on} onClick={onClick} disabled={disabled}><i className="ai-ck">{on ? "✓" : ""}</i>{children}</button>
);
export const Bun = ({ g, children }: { g?: string; children: ReactNode }) => <p className="ai-bun">{g && <small>{g}</small>}<span>{children}</span></p>;

/** 合う距離の帯。at=そのレースの距離 */
export function Kyori({ min, max, at }: { min: number; max: number; at?: number }) {
  const A = 1000, B = 3600, p = (v: number) => (100 * (Math.min(B, Math.max(A, v)) - A)) / (B - A), mid = (p(min) + p(max)) / 2;
  return (
    <div className="ai-ky">
      <div><i style={{ left: `${p(min)}%`, width: `${Math.max(2, p(max) - p(min))}%` }} />{at !== undefined && <u style={{ left: `${p(at)}%` }} />}</div>
      {(at === undefined ? mid > 30 : p(at) > 16) && <span style={{ left: 0 }}>1000</span>}
      {at === undefined ? <span className="qaru" style={{ left: `${Math.min(84, Math.max(16, mid))}%` }}>{min}〜{max}m</span> : <span className="qima" style={{ left: `${Math.min(92, Math.max(8, p(at)))}%` }}>{at}m</span>}
      {(at === undefined ? mid < 70 : p(at) < 84) && <span style={{ right: 0 }}>3600</span>}
    </div>
  );
}
/** 見立ての文から、合う距離を取り出す */
export const kyoriOf = (text: string): [number, number] | null => { const m = /(\d+)〜(\d+)m/.exec(text); return m ? [+m[1]!, +m[2]!] : null; };
export const Tsunagu = ({ xs, sep }: { xs: ReactNode[]; sep: ReactNode }) => <>{xs.map((x, i) => <Fragment key={i}>{i > 0 && sep}{x}</Fragment>)}</>;
