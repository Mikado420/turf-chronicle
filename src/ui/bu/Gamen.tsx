// 画面1枚。背景・上の帯・手持ち・残り時間と、出てくるときの動き（見本の go）
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { BaCtx, NagareCtx, still, type Ba } from "./ba";
import { Ita } from "./Bu";
import { Nokori, useFuda } from "./Nokori";
import { useTakasa } from "../takasa";
import { H, W, canvas, pen, type Src } from "./kit";
import { Fude, loadImage } from "./paint";
import "../bu.css";

/** 字の書体（見本と同じ物）。最初の1回だけ読む */
let fonts: Promise<unknown> | null = null;
const loadFonts = () => (fonts ??= Promise.all(([["MP", "m-plus-1p-japanese-700", "700", undefined], ["BC", "barlow-condensed-latin-600", "600", "U+0020-00FF"]] as const).map(([name, file, weight, range]) => {
  const f = new FontFace(name, `url(./tv/f/${file}-normal.woff2)`, { weight, ...(range && { unicodeRange: range }) });
  document.fonts.add(f);
  return f.load().catch(() => null);
})));

/** 1pxを何点で描くか。端末の細かさに合わせる（1.6〜3） */
const fine = () => Math.min(3, Math.max(1.6, Math.min(innerWidth / W, innerHeight / H) * Math.min(3, devicePixelRatio || 1)));
function useFine(): number {
  const [K, set] = useState(fine);
  useEffect(() => {
    let id = 0;
    const f = () => { clearTimeout(id); id = window.setTimeout(() => set(fine()), 200); };
    addEventListener("resize", f);
    return () => { clearTimeout(id); removeEventListener("resize", f); };
  }, []);
  return K;
}

/** 出てくる動き：板は近い側の端から滑り込み、輪は少し弾む。奥の景色はゆっくり寄る */
function enterMove(s: HTMLElement, dir: number, same: boolean) {
  const [back, ...rest] = [...s.children] as HTMLElement[];
  if (!same) back!.animate({ opacity: [0, 1], scale: [1.07, 1] }, { duration: 620, easing: "cubic-bezier(.16,.8,.3,1)" });
  const R = s.getBoundingClientRect(), at = rest.map(e => [e, e.getBoundingClientRect()] as const).map(([e, q]) => [e, (q.x + q.width / 2 - R.x) / R.width, (q.y - R.y) / R.height] as const);
  for (const [e, x, y] of at) {
    const ring = e.classList.contains("b-ring"), img = e.tagName === "IMG";
    const frames = ring ? { opacity: [0, 1], scale: [.4, 1.12, 1] } : img ? { opacity: [0, 1], scale: [1.35, .98, 1], filter: ["brightness(3)", "brightness(1.6)", getComputedStyle(e).filter] } : { opacity: [0, 1], translate: [`${(x < .42 ? -46 : 46) * dir}px 0`, "0 0"] };
    e.animate(frames as unknown as PropertyIndexedKeyframes, { duration: ring ? 300 : 330, delay: 70 + y * 190 + (ring ? 90 : 0), easing: ring ? "ease-out" : "cubic-bezier(.12,.85,.25,1)", fill: "backwards" });
  }
}

/** 押したときの反応。押せる物は軽く沈み、離すと弾む */
const dent = () => {
  let dn: Element | null = null;
  const off = () => { dn?.classList.remove("dn"); dn?.classList.add("up"); dn = null; };
  return {
    onPointerDown: (ev: PointerEvent) => { const t = (ev.target as Element).closest(".osu"); if (!t || t.matches(":disabled")) return; dn = t; t.classList.remove("up"); t.classList.add("dn"); },
    onPointerUp: () => { setTimeout(off, 60); }, onPointerCancel: off, onPointerLeave: off,
  };
};

export interface GamenProps {
  /** 背景の絵（./gamen/…）と、その一部だけを使うときの切り出す所 */ bg: string; kiri?: Src;
  /** 表が多い画面は背景を暗くする */ kurai?: boolean;
  /** 左上の帯：画面の名前と、小さな説明 */ title?: string; sub?: ReactNode; titleW?: number; onBack?: () => void;
  /** 右上の帯：手持ちの枚数と、残りの秒 */ medals?: number; left?: number;
  /** 縦も端まで使う（中身は、上の端を0として置く） */ full?: boolean;
  children: ReactNode;
}
interface Paper { fude: Fude; bg: string; back: CSSProperties }

export function Gamen({ bg, kiri, kurai, title, sub, titleW = 230, onBack, medals, left, full, children }: GamenProps) {
  const { tall, pad } = useTakasa();
  const root = useRef<HTMLDivElement>(null), wants = useRef(new Set<string>()), K = useFine();
  const [paper, setPaper] = useState<Paper | null>(null), flow = useContext(NagareCtx), press = useMemo(dent, []);
  const cut = kiri?.join(","), fuda = useFuda(left);

  // 絵と書体がそろってから、道具を作る。背景が変わるあいだは前のまま見せる
  useEffect(() => {
    let live = true;
    void Promise.all([loadImage(bg).catch(() => null), loadFonts(), ...[...wants.current].map(u => loadImage(u).catch(() => null))]).then(([im]) => {
      if (!live) return;
      const back = canvas(W, H), [x, y, w, h] = kiri ?? [0, 0, im?.naturalWidth ?? W, im?.naturalHeight ?? H], c = pen(back);
      c.imageSmoothingQuality = "high";
      const k = tall / H, dx = W * (1 - k) / 2; // 縦に長い画面では、絵を同じ割合で広げて、上下の空きまでうめる
      if (im) c.drawImage(im, x, y, w, h, dx, -pad, W * k, H * k);
      const zx = W * k / w, zy = H * k / h;
      setPaper({ fude: new Fude(back, K), bg: bg + (cut ?? ""), back: im ? { backgroundImage: `url(${bg})`, backgroundSize: `${im.naturalWidth * zx}px ${im.naturalHeight * zy}px`, backgroundPosition: `${-x * zx + dx}px ${-y * zy}px` } : {} });
    });
    return () => { live = false; };
  }, [bg, cut, K, tall]);
  const fude = paper?.fude ?? null;
  useLayoutEffect(() => () => fude?.drop(), [fude]);

  // 描き終えたら出す
  useLayoutEffect(() => { flow.join(); }, []);
  const shown = !!paper;
  // 撮影の道具に、動き終わりまで待たせる
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    document.body.dataset.wait = "1";
    const id = shown ? setTimeout(() => { delete document.body.dataset.wait; }, 900) : 0;
    return () => { clearTimeout(id); delete document.body.dataset.wait; };
  }, [shown]);
  useLayoutEffect(() => {
    if (!paper) return;
    const s = root.current!, same = flow.enter(paper.bg);
    if (still()) return;
    enterMove(s, flow.dir, same);
    const id = setTimeout(() => s.querySelectorAll(".b-kin>.sh").forEach(e => e.classList.add("go1")), 380);
    return () => clearTimeout(id);
  }, [shown]);
  // 抜けていく
  useLayoutEffect(() => {
    if (!flow.leaving || still()) return;
    for (const e of [...root.current!.children].slice(1)) e.animate({ opacity: [1, 0], translate: ["0 0", `${-14 * flow.dir}px 0`] }, { duration: 110, fill: "forwards", easing: "ease-in" });
  }, [flow.leaving]);

  const ba = useMemo<Ba>(() => ({ fude, root, want: im => { wants.current.add(im); } }), [fude]);
  return (
    <BaCtx value={ba}>
      <div ref={root} className={`sc${kurai ? " k" : ""}`} style={{ ...(full ? { top: -pad, height: tall } : { "--pad": `${-pad}px` }), visibility: shown ? undefined : "hidden", ...(flow.leaving && { pointerEvents: "none", zIndex: 0 }) } as CSSProperties} {...press}>
        <div className="bgi" style={paper?.back} />
        {title !== undefined && <Ita x={0} y={14} w={titleW} h={36} cut={14} style={{ paddingLeft: 44 }} onClick={onBack} label={onBack && `${title}から戻る`}>{onBack && <i className="bk" />}<b className="f20 t">{title}</b><span className="f12 g" style={{ marginLeft: 12 }}>{sub}</span></Ita>}
        {medals !== undefined && <Ita x={fuda ? 484 : 534} y={14} w={fuda ? 360 : 310} h={30} style={{ padding: "0 44px 0 18px" }}><span className="f12 g">手持ち</span><b className="n" style={{ fontSize: 22, marginLeft: 8 }}>{medals.toLocaleString("en-US")}</b><span className="f12" style={{ marginLeft: 3 }}>枚</span>{left !== undefined && left < Infinity && <Nokori left={left} />}</Ita>}
        {children}
      </div>
    </BaCtx>
  );
}
