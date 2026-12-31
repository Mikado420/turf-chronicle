// 若駒の誕生と1歳の演出。準備の画面で1頭ずつ出し、牧場日誌からはもう一度見られる。
// 絵は作り置き（public/umare。作り方は tools/umare/）。流れ星・星の冠・花びらは、ここで動かす
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toku, type Page, type Toku } from "../game/nisshi";
import { absWeek } from "../game/seed";
import type { World } from "../game/types";
import { waitingView } from "./miru";
import { oto } from "./sound/oto";
import { useOshi } from "./oshi";
import "./tanjo.css";

type Uma = ReturnType<typeof waitingView>[number];
export interface Ban { p: Page; name: string }
export const eOf = (e: string): string => `./umare/${e}.webp`;
/** 1枚めと、その上に浮かぶ2枚め */
const sou = (p: Page): string[] => p.kind === "yoake" ? ["asa-0", `asa-${p.dan}`] : p.kind === "inazuma" ? ["rai-0", `rai-${p.dan}`] : p.kind === "mangetsu" ? ["yoru", `tsuki-${p.dan}`] : p.kind === "hoshi" || p.kind === "kanmuri" ? ["yoru"] : p.kind === "yuhi" ? ["yuhi"] : [p.e];
/** 日誌に載せる小さな絵 */
export const chiisai = (p: Page): string => eOf(p.kind === "hoshi" || p.kind === "kanmuri" ? p.kind : sou(p).at(-1)!);
/** 絵の中の馬の名前。年は、そのときの年齢 */
export const namaeOf = (x: Uma, p: Page): string => { const age = p.year - (x.year - 2); const t = age ? `${age}歳` : "当歳"; return `${x.name ? `${x.name}　${t}` : `${x.label.replace(/の(?:当歳|\d歳)$/, "")}の${t}`}　${x.sex}　${x.coatName}`; };

const IRO = { speed: "#ffd23e", stamina: "#5cf09a", burst: "#6cb8ff", guts: "#ff9048", power: "#c38bff" } as const, DAN = ["", "gin", "kin", "niji"] as const;
/** 流れ星の場所 [左, 上, 長さ, 遅れ]。段が上がるほど増える */
const NAGARE = [[270, 142, 370, 0], [165, 52, 140, .55], [545, 28, 150, .8], [70, 118, 120, 1.0], [660, 84, 170, 1.15], [410, 14, 110, 1.3], [745, 40, 110, 1.45]] as const;
const KAN = [[165, 154], [150, 62], [205, 107], [250, 29], [295, 107], [350, 62], [335, 154]] as const;

function Kazari({ p }: { p: Page }) {
  if (p.kind === "hoshi") return <div className="tj-sora">{NAGARE.slice(0, [0, 2, 4, 7][p.dan]).map(([x, y, w, d], i) => <i key={i} className={`tj-hoshi${i ? "" : " oo"}${p.dan === 3 && !i ? " niji" : ""}`} style={{ left: x, top: y, width: w, "--c": IRO[p.iro ?? "speed"], "--d": `${.7 + d}s` } as CSSProperties} />)}</div>;
  if (p.kind === "kanmuri") return <svg className={`tj-kan ${DAN[p.dan]}`} viewBox="0 0 844 390" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="tjk" gradientUnits="userSpaceOnUse" x1="150" x2="350" y1="0" y2="0"><stop stopColor="#ff9a9a" /><stop offset=".3" stopColor="#ffd97a" /><stop offset=".55" stopColor="#9cf0a8" /><stop offset=".8" stopColor="#7cc4ff" /><stop offset="1" stopColor="#d3a4ff" /></linearGradient></defs>
    <path pathLength={1} d={`M${KAN.map(q => q.join(" ")).join("L")}Z`} />{KAN.map(([x, y], i) => <g key={i} style={{ animationDelay: `${.4 + i * .16}s` }}><circle cx={x} cy={y} r="9" className="kasa" /><circle cx={x} cy={y} r="2.6" /><path className="hi" d={`M${x - 15} ${y}L${x} ${y - 1}L${x + 15} ${y}L${x} ${y + 1}ZM${x} ${y - 15}L${x + 1} ${y}L${x} ${y + 15}L${x - 1} ${y}Z`} /></g>)}</svg>;
  if (p.kind === "sakura" || p.kind === "kogarashi" || p.kind === "yuki" || p.e.startsWith("fuyu")) {
    const n = p.kind === "sakura" ? 14 + p.dan * 8 : p.kind === "kogarashi" ? 10 + p.dan * 6 : 26;
    return <div className={`tj-mau ${p.kind === "futsu" ? "yuki" : p.kind}`}>{Array.from({ length: n }, (_, i) => { const q = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; return <i key={i} style={{ left: `${q(1) * 112 - 4}%`, "--s": `${5 + q(2) * 7}px`, "--t": `${5 + q(3) * 6}s`, "--d": `${-q(4) * 11}s`, "--x": `${-60 - q(5) * 130}px`, "--r": `${q(6) * 360}deg` } as CSSProperties} />; })}</div>;
  }
  if (p.kind === "ame" || p.e.startsWith("yowai")) return <div className="tj-ame" />;
  return null;
}
/** 1歳の昼の絵に重ねる、段ごとの光 */
function Hikari({ p }: { p: Page }) {
  if (!["sento", "kogarashi", "ame", "natsu", "yuki", "sakura", "yuhi"].includes(p.kind) || !p.dan) return null;
  return <><div className={`tj-hi ${DAN[p.dan]} ${p.kind}`} />{p.dan === 2 && p.kind !== "yuhi" && <div className={`tj-asahi ${p.kind}`} />}{p.dan === 3 && <svg className="tj-niji" viewBox="0 0 844 390" preserveAspectRatio="xMidYMax slice">{["#ff5a5a", "#ff9d3c", "#ffe95c", "#6df07c", "#5fb4ff", "#7f74ff", "#d06cff"].map((c, i) => <circle key={c} cx="520" cy="520" r={492 - i * 5.5} stroke={c} />)}</svg>}</>;
}

/** 演出の板。1頭ずつ出し、押すと、動きの途中なら最後まで進め、終わっていれば次へ */
export function Engi({ list, onClose, again }: { list: Ban[]; onClose: () => void; /** 日誌から見ている */ again?: boolean }) {
  const [at, setAt] = useState(0), [owari, setOwari] = useState(false), [mieru, setMieru] = useState(-1), x = list[at], born = useRef(0);
  // 絵を読み終えてから始める。3秒待っても来なければ、そのまま始める
  useEffect(() => {
    if (!x) return;
    let live = true; const go = () => { if (live) { live = false; born.current = performance.now(); setMieru(at); if (x.p.dan && !again) oto("atari", .9); } }, id = setTimeout(go, 3000);
    void Promise.all([...sou(x.p), ...(list[at + 1] ? sou(list[at + 1]!.p) : [])].map((e, i) => new Promise<void>(f => { const m = new Image(); m.onload = m.onerror = () => f(); m.src = eOf(e); if (i >= sou(x.p).length) f(); }))).then(go);
    return () => { live = false; clearTimeout(id); };
  }, [at]);
  const next = () => { if (mieru !== at) return; const long = x!.p.dan ? 3400 : 900; if (!owari && performance.now() - born.current < long) return setOwari(true); if (at + 1 < list.length) { setOwari(false); setAt(at + 1); } else onClose(); };
  const osu = useOshi(next), tobasu = useOshi(onClose);
  if (!x) return null;
  const { p } = x, [a, b] = sou(p), dan = DAN[p.dan];
  return (
    <div className={`tj${p.dan ? ` toku ${dan}` : " futsu"} ${p.kind}${owari ? " owari" : ""}${again ? " again" : ""}`} role="dialog" aria-label={`${p.title || "牧場から"}　${p.say}`}>
      {mieru === at && <div key={at} className="tj-e">
        <i className={`tj-1${b ? "" : " yoru"}`} style={{ backgroundImage: `url(${eOf(a!)})` }} />{b && <i className="tj-2" style={{ backgroundImage: `url(${eOf(b)})` }} />}
        <Kazari p={p} /><Hikari p={p} /><i className="tj-kage" />
        {p.title ? <><b className={`tj-dai ${p.kind === "hoshi" && p.dan < 3 ? "iro" : dan}`} style={p.iro && { "--c": IRO[p.iro] } as CSSProperties}>{p.title}</b><span className="tj-na">{x.name}</span></> : <span className="tj-na">{x.name}</span>}
        <p className="tj-say"><em>牧場長</em><span>{p.say}</span></p>
      </div>}
      <button type="button" className="tj-osu" data-oto="mekuru" aria-label="次へ" {...osu} />
      {list.length > 1 && <span className="tj-kazu"><b className="n">{at + 1} / {list.length}</b><button type="button" data-oto="modoru" {...tobasu}>まとめて飛ばす</button></span>}
    </div>
  );
}

/** 開発中の確認用：?engi=yoake.2,hoshi.3.0.burst,futsu.soba-00 */
const mihon = (world: World): Ban[] => (new URLSearchParams(location.search).get("engi") ?? "").split(",").filter(Boolean).map(q => { const [k, d, c, iro] = q.split("."), base = { year: world.year, week: world.week, pop: true };
  return { name: "ニワカプリンセスの当歳　牡　青鹿毛", p: k === "futsu" ? { ...base, kind: "futsu", dan: 0, title: "", say: "無事に生まれました。母のそばを離れません", e: d! } : { ...base, ...toku(k as Toku, Number(d) as 1, Number(c ?? 0), iro as "speed") } }; });

/** 最後に見た週。端末に残し、同じ物を2度出さない */
const KAGI = "tc-nisshi";
const yomu = (id: string): number | undefined => { try { const v = JSON.parse(localStorage.getItem(KAGI) ?? "{}") as Record<string, number>; return v[id]; } catch { return kioku.get(id); } };
const kioku = new Map<string, number>();
const kaku = (id: string, abs: number): void => { kioku.set(id, abs); try { localStorage.setItem(KAGI, JSON.stringify({ [id]: abs })); } catch { /* 残せない端末では、開いている間だけ覚える */ } };
const SAKANOBORU = 6; // これより前の週の物は、日誌だけで見る

/** 準備の画面に入ったとき、まだ見ていない演出を出す */
export function Tanjo({ world }: { world: World }) {
  const now = absWeek(world), id = `${world.seed}-${world.owners[0]?.id ?? ""}`, seen = useMemo(() => Math.max(yomu(id) ?? now - 1, now - SAKANOBORU), [id, now]);
  const list = useMemo<Ban[]>(() => import.meta.env.DEV && location.search.includes("engi=") ? mihon(world) : waitingView(world).flatMap(x => (x.nisshi ?? []).filter(p => { const abs = absWeek(p); return p.pop && abs > seen && abs <= now; }).map(p => ({ p, name: namaeOf(x, p) }))).sort((a, b) => a.p.dan - b.p.dan), [now, seen]); // 特別な物は、あとに
  const [done, setDone] = useState(-1);
  useLayoutEffect(() => { if (!list.length) kaku(id, now); }, [now]);
  return list.length && done !== now ? <Engi list={list} onClose={() => { kaku(id, now); setDone(now); }} /> : null;
}
