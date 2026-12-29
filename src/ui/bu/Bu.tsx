// 画面の部品。後ろに絵を敷き、文字は普通の文字のまま。x y w h を渡すとその場所に置き、渡さなければ行の中に並ぶ
import { useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { BaCtx, still } from "./ba";
import type { EName } from "./e";
import { useOshi } from "../oshi";
import type { Oto } from "../sound/oto";
import { faceOf } from "./keiro";
import { W, type Src } from "./kit";
import { loadImage, imageOf, type Box, type Kind, type Kinzoku, type Mitame } from "./paint";

export interface Oku { x?: number; y?: number; w?: number; h?: number; className?: string; style?: CSSProperties; children?: ReactNode; onClick?: () => void; disabled?: boolean; label?: string; /** 押せる所を左へ広げる（左の輪の分） */ hidari?: number; /** 沈む動きを待たず、離したらすぐ効かせる（続けて速く押す所） */ soku?: boolean; /** 押したときの音を名指しする（sound/oto.ts）。"none" は鳴らさない */ oto?: Oto | "none" }

/** 画面（844×390）の中での場所。動いている途中の大きさは使わない（見本の paint1 と同じ） */
function measure(e: HTMLElement, root: HTMLElement): Box {
  const R = root.getBoundingClientRect(), Z = R.width / W, q = e.getBoundingClientRect(), moving = Math.abs(q.width / Z / e.offsetWidth - 1) > .012;
  const w = moving ? e.offsetWidth : q.width / Z, h = moving ? e.offsetHeight : q.height / Z;
  return { x: (q.x + q.width / 2 - R.x) / Z - w / 2, y: (q.y + q.height / 2 - R.y) / Z - h / 2, w, h };
}

/** すべての部品のもと */
export function Bu({ b, o = {}, x, y, w, h, className = "", style, children, onClick, disabled, label, hidari, soku, oto }: Oku & { b: Kind; o?: Mitame }) {
  const ba = useContext(BaCtx), slot = useRef<HTMLElement>(null), look = JSON.stringify(o), im = o.im;
  if (!ba) throw new Error("部品は Gamen の中で使う");
  const { fude, root, want } = ba, oshi = useOshi(() => onClick?.());
  useLayoutEffect(() => {
    const s = slot.current!, e = s.parentElement!;
    if (!fude) { if (im) want(im); return; }
    let live = true, size = "";
    const draw = () => {
      if (!live || !root.current || !e.offsetWidth) return;
      const r = measure(e, root.current);
      size = `${e.offsetWidth},${e.offsetHeight}`;
      s.replaceChildren(); s.append(fude.get(b, JSON.parse(look) as Mitame, r));
    };
    if (!im || imageOf(im)) draw(); else void loadImage(im).then(draw, draw);
    // 中身で大きさが決まる物だけ、大きさが変わったら描き直す
    const ro = w === undefined || h === undefined ? new ResizeObserver(() => { if (`${e.offsetWidth},${e.offsetHeight}` !== size) draw(); }) : null;
    ro?.observe(e);
    return () => { live = false; ro?.disconnect(); s.replaceChildren(); };
  }, [fude, b, look, x, y, w, h]);

  const place: CSSProperties = { ...(x !== undefined && { left: x, top: y }), width: w, height: h, ...(hidari && { "--hidari": `${hidari}px` }), ...style };
  const props = { className: `bu b-${b}${x === undefined ? " in" : ""}${onClick ? " osu" : ""} ${className}`, style: place, "aria-label": label, "data-oto": oto };
  const inner = <><i className="bgs" ref={slot} />{children}</>;
  if (!onClick) return <div {...props}>{inner}</div>;
  if (soku) return <button type="button" {...props} disabled={disabled} {...oshi}>{inner}</button>;
  return <button type="button" {...props} disabled={disabled} onClick={() => { setTimeout(onClick, still() ? 0 : 70); }}>{inner}</button>;
}

/** 黒い板 */
export const Ita = ({ m, cut, line, hot, fuku, fukuIro, ...p }: Oku & Pick<Mitame, "m" | "cut" | "line" | "hot" | "fuku" | "fukuIro">) => <Bu b="kuro" o={{ m, cut, line, hot, fuku, fukuIro }} {...p} />;
/** 銀の板（選んでいる物）。字は黒 */
export const Gin = ({ cut, fuku, fukuIro, ...p }: Oku & Pick<Mitame, "cut" | "fuku" | "fukuIro">) => <Bu b="gin" o={{ cut, fuku, fukuIro }} {...p} />;
/** 赤いボタン（1画面に1つ、次へ進む物）。go で右に矢印 */
export const Aka = ({ go = true, className = "", children, ...p }: Oku & { go?: boolean }) => <Bu b="aka" className={`${go ? "go" : ""} ${className}`} {...p}>{children}<i className="sh lp" /></Bu>;
/** 金の枠（いちばん大事な物）。thin は細い枠 */
export const Kin = ({ thin, children, ...p }: Oku & { thin?: boolean }) => <Bu b="kin" o={{ thin }} {...p}>{children}{!thin && <i className="sh" />}</Bu>;
/** 白い紙（表をのせる） */
export const Kami = (p: Oku) => <Bu b="paper" {...p} />;
/** 金属の輪。d は中の絵（e.ts の名前）、im と src は写真、iro は面の色 */
export const Wa = ({ d, m, im, src, iro, r, ...p }: Omit<Oku, "w" | "h"> & { r: number; d?: EName; m?: Kinzoku; im?: string; src?: Src; iro?: string }) => <Bu b="ring" o={{ d, m, im, src, iro }} w={r} h={r} {...p} />;
/** 枠番の札。waku 枠、n 馬番 */
export const Waku = ({ waku, n, s = 22, z = 16, style, ...p }: Oku & { waku: number; n: ReactNode; s?: number; z?: number }) => <Bu b="waku" className={[1, 5, 7, 8].includes(waku) ? "koi" : ""} o={{ n: waku }} w={s} h={s - 1} style={{ fontSize: z, ...style }} {...p}>{n}</Bu>;
/** 小さな色の札。iro 色、e 縁の色 */
export const Tile = ({ iro, e, ...p }: Oku & { iro: string; e?: string }) => <Bu b="tile" o={{ n: iro, e }} {...p} />;

/** 格の字（GⅠ、JpnⅡ、OP） */
export const kakuText = (grade: string): string => grade.replace(/^(G|Jpn)([123])$/, (_, g: string, n: string) => g + "ⅠⅡⅢ"[+n - 1]);
/** 格の札 */
export const Fuda = ({ grade, ...p }: Oku & { grade: string }) => <Bu b="tag" o={{ n: grade.match(/^(?:G|Jpn)([123])$/)?.[1] ?? "#4a545f" }} {...p}>{kakuText(grade)}</Bu>;
/** 馬の顔の絵。毛色で選ぶ */
export const Shashin = ({ keiro, ...p }: Oku & { keiro: string }) => <Bu b="photo" o={faceOf(keiro)} {...p} />;
