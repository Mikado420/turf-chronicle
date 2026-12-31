// 画面の切り替えと、数え上げ（見本の go と count）
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { NagareCtx, still, type Nagare } from "./ba";

/** 中の画面を入れ替える。id が変わると、新しい画面を描き終えてから前の画面を抜けさせる。dir は 1 進む／-1 戻る */
export function Kirikae({ id, dir = 1, children }: { id: string; dir?: number; children: ReactNode }) {
  const [cur, setCur] = useState({ id, no: 0, dir }), [old, setOld] = useState<{ no: number; node: ReactNode } | null>(null), [leaving, setLeaving] = useState(false);
  const node = useRef(children), bg = useRef(""), joined = useRef(false);
  if (id !== cur.id) { setOld({ no: cur.no, node: node.current }); setCur({ id, no: cur.no + 1, dir }); setLeaving(false); }
  const oldNo = old?.no, noRef = useRef(cur.no);
  // 新しい画面の中の部品より後に動く。Gamen でない画面なら待たずに替える
  useLayoutEffect(() => { node.current = children; });
  useLayoutEffect(() => { noRef.current = cur.no; if (!joined.current) { bg.current = ""; setLeaving(true); } joined.current = false; }, [cur.no]);
  useEffect(() => {
    if (!leaving || oldNo === undefined) return;
    const t = setTimeout(() => setOld(o => (o?.no === oldNo ? null : o)), still() ? 0 : 260);
    return () => clearTimeout(t);
  }, [leaving, oldNo]);
  const now = useMemo<Nagare>(() => ({
    dir: cur.dir, leaving: false, join: () => { joined.current = true; },
    enter: b => { const same = bg.current === b; bg.current = b; setLeaving(true); return same; },
  }), [cur.no]);
  const past = useMemo<Nagare>(() => ({ dir: cur.dir, leaving, join: () => {}, enter: () => true }), [cur.no, leaving]);
  return <>{old && <NagareCtx key={old.no} value={past}>{old.node}</NagareCtx>}<NagareCtx key={cur.no} value={now}>{children}</NagareCtx></>;
}

/** 賞金などの数。0から数え上げる */
export function Kazu({ n, className = "n gin", size, sign = "" }: { n: number; className?: string; size?: number; sign?: string }) {
  const [v, setV] = useState(() => (still() ? n : 0));
  useEffect(() => {
    if (still()) { setV(n); return; }
    const t0 = performance.now() + 420;
    let id = requestAnimationFrame(function f(u) { const q = Math.min(1, Math.max(0, (u - t0) / 700)); setV(Math.round(n * (1 - (1 - q) ** 3))); if (q < 1) id = requestAnimationFrame(f); });
    return () => cancelAnimationFrame(id);
  }, [n]);
  return <b className={className} style={{ fontSize: size }}>{sign}{v.toLocaleString("en-US")}</b>;
}
