// 愛馬の画面で何度も使う形
import { Aka, Gin, Ita, Wa } from "../bu";
import type { ReactNode } from "react";
import { CONFIG } from "../../config";
import { weekLabel } from "../format";
import "./aiba.css";

/** 「10月3週」 */
export const dayLabel = (week: number): string => weekLabel(CONFIG.koyomi.first, week).split(" ")[1]!;
export const surfaceName = (s: string): string => (s === "dirt" ? "ダート" : "芝");

/** 右側の見出し。閉じる輪で戻る */
export const Head = ({ t, s, onClose }: { t: string; s?: string; onClose: () => void }) => (
  <>
    <Ita x={470} y={54} w={374} h={32} className="ahead"><span className="f16 t">{t}</span>{s && <span className="f12 g">{s}</span>}</Ita>
    <Wa x={768} y={54} r={32} d="batsu" label="閉じる" onClick={onClose} />
  </>
);

/** 選んだしるし */
export const Chk = ({ on, x, y }: { on: boolean; x: number; y: number }) => <Wa x={x} y={y} r={32} m={on ? "ok" : undefined} d={on ? "ok" : undefined} />;

/** 下の黒いボタン */
export const Sub = ({ x, y = 332, w, h = 40, onClick, disabled, children }: { x: number; y?: number; w: number; h?: number; onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <Ita x={x} y={y} w={w} h={h} className="asub" onClick={onClick} disabled={disabled}>{children}</Ita>
);

/** 下の赤いボタン */
export const Red = ({ x = 470, y = 330, w = 374, h = 44, onClick, disabled, children }: { x?: number; y?: number; w?: number; h?: number; onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <Aka x={x} y={y} w={w} h={h} onClick={onClick} disabled={disabled}><span className="f16 t">{children}</span></Aka>
);

/** 2行目まで出す説明の板 */
export const Note = ({ x = 470, y, w = 374, h = 34, children }: { x?: number; y: number; w?: number; h?: number; children: ReactNode }) => (
  <Ita x={x} y={y} w={w} h={h} line={0} className="anote">{children}</Ita>
);

/** 選ぶと銀になる板 */
export function Row({ on, x, y, w, h, className, onClick, disabled, children }: { on: boolean; x: number; y: number; w: number; h: number; className?: string; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  const p = { x, y, w, h, className, onClick, disabled };
  return on ? <Gin {...p}>{children}</Gin> : <Ita {...p}>{children}</Ita>;
}
