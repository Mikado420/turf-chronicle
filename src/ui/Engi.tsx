// 若駒の演出の板。特別な演出は、場所だけ→主役に寄る→明るく開いて牧場長の一言2つ、の3場面で、曲が付く。
// 絵は作り置き（public/umare。作り方は tools/umare/）。主役の毛色は、切り抜いた絵を上に重ねて変える
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CONFIG } from "../config";
import type { Page } from "../game/nisshi";
import { umareOto, type UmareOto } from "./sound/umare";
import { useOshi } from "./oshi";
import "./tanjo.css";

export interface Ban { p: Page; name: string }
const eOf = (e: string): string => `./umare/${e}.webp`, [BA1, BA2] = CONFIG.nisshi.ba as [number, number];
/** 1つの場面の絵。毛色が鹿毛でなければ、上に切り抜きが乗る */
const sou = (p: Page, n: 1 | 2 | 3): string[] => [`${p.e}-${n}`, ...(p.k && n > 1 ? [`${p.e}-${n}-${p.k}`] : [])];
/** 場面の順。okaeri は、場所だけの絵から、あの日の絵が浮かぶ */
const bamen = (p: Page): string[][] => p.kind === "toku" ? [sou(p, 1), sou(p, 2), sou(p, 3)] : p.kind === "okaeri" ? [sou(p, 1), sou(p, 3)] : [[p.e]];
const haikei = (e: string[]): CSSProperties => ({ backgroundImage: e.slice().reverse().map(x => `url(${eOf(x)})`).join(",") });
/** 日誌と壁に載せる小さな絵 */
export const chiisai = (p: Page): CSSProperties => haikei(bamen(p).at(-1)!);

const MAU: Record<string, string> = { a3: "yuki", b2: "yuki", a24: "kiri", b6: "kiri" };
function Kazari({ p }: { p: Page }) {
  const mau = p.e.startsWith("fuyu") ? "yuki" : MAU[p.e];
  if (mau === "yuki") return <div className="tj-mau">{Array.from({ length: 30 }, (_, i) => { const q = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; return <i key={i} style={{ left: `${q(1) * 112 - 4}%`, "--s": `${2 + q(2) * 2.5}px`, "--t": `${5 + q(3) * 6}s`, "--d": `${-q(4) * 11}s`, "--x": `${-60 - q(5) * 130}px` } as CSSProperties} />; })}</div>;
  if (mau === "kiri") return <div className="tj-kiri" />;
  return p.e.startsWith("yowai") ? <div className="tj-ame" /> : null;
}

/** 1頭ずつ出す。押すと、動きの途中なら最後の場面まで進め、終わっていれば次へ */
export function Engi({ list, onClose, again }: { list: Ban[]; onClose: () => void; /** 日誌や壁から見ている */ again?: boolean }) {
  const [at, setAt] = useState(0), [ba, setBa] = useState(-1), [isogi, setIsogi] = useState(false), kyoku = useRef<UmareOto | null>(null), hiraita = useRef(0), x = list[at];
  const es = x ? bamen(x.p) : [], owari = es.length - 1;
  // 絵を読み終えてから始める。3秒待っても来なければ、そのまま始める
  useEffect(() => {
    if (!x) return;
    setBa(-1); setIsogi(false);
    let live = true; const ids: ReturnType<typeof setTimeout>[] = [], oto = x.p.oto ? umareOto(x.p.oto) : null; kyoku.current = oto;
    const go = () => {
      if (!live || ids.length > 1) return;
      setBa(b => Math.max(b, 0)); oto?.hajime(x.p.kind === "toku" ? 0 : Math.max(0, BA1 + BA2 - (x.p.kind === "okaeri" ? BA1 : 0)));
      ids.push(...es.slice(1).map((_, i) => setTimeout(() => setBa(b => Math.max(b, i + 1)), 1000 * (i ? BA1 + BA2 : BA1))), setTimeout(() => {}, 0));
    };
    ids.push(setTimeout(go, 3000));
    const yomu = (e: string) => new Promise<void>(f => { const m = new Image(); m.onload = m.onerror = () => f(); m.src = eOf(e); });
    void Promise.all(es.flat().map(yomu)).then(() => { go(); const n = list[at + 1]; if (n) bamen(n.p).flat().forEach(e => void yomu(e)); });
    return () => { live = false; ids.forEach(clearTimeout); oto?.owaru(); };
  }, [at]);
  useEffect(() => { if (ba === owari) hiraita.current = performance.now(); }, [ba, at]);
  const next = () => {
    if (ba < 0) return;
    if (ba < owari) { setIsogi(true); setBa(owari); kyoku.current?.hiraku(BA1 + BA2); return; }
    if (!isogi && performance.now() - hiraita.current < (es.length > 1 ? 1900 : 700)) return setIsogi(true); // 一言が出そろう前
    if (at + 1 < list.length) setAt(at + 1); else onClose();
  };
  const osu = useOshi(next), tobasu = useOshi(onClose);
  if (!x) return null;
  const { p } = x;
  const ita = (
    <div className={`tj ${es.length > 1 ? "toku" : "futsu"} ${p.kind}${ba === owari ? " aku" : ""}${isogi ? " owari" : ""}${again ? " again" : ""}`} role="dialog" aria-label={`${x.name}　${p.say}　${p.hint ?? ""}`}>
      {ba >= 0 && <div key={at} className="tj-e">
        {es.slice(0, ba + 1).map((e, i) => <i key={i} className={`tj-ba b${i + 1}`} style={haikei(e)} />)}
        {ba === owari && <><Kazari p={p} /><i className="tj-kage" /><span className="tj-na">{x.name}</span><p className={`tj-say${p.hint ? " ni" : ""}`}><em>牧場長</em><span><span>{p.say}</span>{p.hint && <span>{p.hint}</span>}</span></p></>}
      </div>}
      {es.length > 1 && <><i className="tj-obi ue" /><i className="tj-obi" /></>}
      <button type="button" className="tj-osu" data-oto="mekuru" aria-label="次へ" {...osu} />
      {list.length > 1 && <span className="tj-kazu"><b className="n">{at + 1} / {list.length}</b><button type="button" data-oto="modoru" {...tobasu}>まとめて飛ばす</button></span>}
    </div>
  ), sc = again ? document.querySelector(".sc") : null;
  return sc ? createPortal(ita, sc) : ita; // 牧場の枠の中からでも、画面いっぱいに出す
}
