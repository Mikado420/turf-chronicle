// 3Dの中継。発走前 → レース → ゴールのあと。絵と帯は src/race3d/tv/ が描き、ここは時計・押す所・音だけを持つ
import { useEffect, useMemo, useRef, useState } from "react";
import { monthOf } from "../core/calendar";
import { tvRace } from "../game/chukei";
import { ownerAt } from "../game/owner";
import type { Replay } from "../game/replay";
import type { World } from "../game/types";
import type { RaceView as View } from "../game/view";
import type { Show } from "../race3d/tv";
import { setSound, soundConfig, useSound } from "./sound/audio";
import { tvSound } from "./sound/tv";
import { stageHorse, tv } from "./stage3d";
import { haba } from "./takasa";
import { iti, keika, michi, saisho, susumu } from "./douki";
import { Atama, InFuda, jirushiOf, ukaberu } from "./Shirushi";
import { InaMie, inaAt, kachiOf } from "./Ina";
import { online, useStore } from "./store";
import { yominaosu } from "./update";

/** 開発中の確認用。秒か、場面の名前（intro・fan・gate は発走前、goal はゴールの瞬間） */
export type At = number | string;
const EN: Record<string, string> = { 東京: "TOKYO", 京都: "KYOTO", 中山: "NAKAYAMA", 阪神: "HANSHIN", 中京: "CHUKYO", 新潟: "NIIGATA", 福島: "FUKUSHIMA", 小倉: "KOKURA", 札幌: "SAPPORO", 函館: "HAKODATE", 大井: "OI", 川崎: "KAWASAKI", 船橋: "FUNABASHI", 浦和: "URAWA", 門別: "MOMBETSU", 盛岡: "MORIOKA", 水沢: "MIZUSAWA", 金沢: "KANAZAWA", 笠松: "KASAMATSU", 名古屋: "NAGOYA", 園田: "SONODA", 姫路: "HIMEJI", 高知: "KOCHI", 佐賀: "SAGA" };
const NO = "第11競走"; // 重賞の番号。掲示板（chukei.js）と同じ

interface TvProps { world: World; view: View; r: Replay; parts: [number, number][]; long: boolean; at?: At; notice: (t: number, over: boolean) => string[]; jimaku: (t: number) => string | undefined /* 実況の字幕 */; hear: (t: number) => void /* 実況の声 */; next: () => void; skip: () => void }

export function Tv({ world, view, r, parts, long, at, notice, jimaku, hear, next, skip }: TvProps) {
  const ue = useRef<HTMLDivElement>(null), jirushi = useMemo(() => jirushiOf(view, r), [r]), kachi = useMemo(() => kachiOf(world, view), [r]);
  const film = useRef<HTMLDivElement>(null), show = useRef<Show | null>(null), air = useRef<ReturnType<typeof tvSound> | null>(null);
  const [t, setT] = useState<number | null>(null), [going, setGoing] = useState(false), [dark, setDark] = useState(false), [dame, setDame] = useState(false), { mute } = useSound();
  const mae = useStore().net?.mae?.[view.race.id], [mine, setMine] = useState(false), shown = t !== null;
  const ima = useRef(mae); ima.current = mae;
  /** 流す道すじと、流し始めてからの時計（wall=その時刻、e=そのときまでに流した秒） */
  const road = useRef<[number, number][]>([]), clock = useRef({ wall: 0, e: 0 });
  const awase = (t: number) => { clock.current = { wall: performance.now(), e: keika(road.current, t) }; };
  const shirushi = (on?: boolean) => online()?.tomo({ op: "mae", k: view.race.id, ...(on !== undefined && { on }) });
  // 読み込みの間から人数に入れてもらう（読み終わる前に、ほかの人だけで発走へ進まない）。やめるときは、待たせない印
  useEffect(() => { if (at !== undefined) return; shirushi(); return () => shirushi(true); }, []);
  useEffect(() => { if (shown && at === undefined) shirushi(false); }, [shown]);
  useEffect(() => { if (dame && at === undefined) shirushi(true); }, [dame]);
  useEffect(() => {
    let live = true, id = 0, last = 0, shown = -1e9; document.body.dataset.wait = "1";
    const stop = () => { if (live) { live = false; cancelAnimationFrame(id); air.current?.stop(); air.current = null; setDame(true); } }, tick = (now: number) => {
      const s = show.current; if (!live || !s) return; id = requestAnimationFrame(tick); const ms = last ? now - last : 16; last = now;
      if ((ima.current?.n ?? 0) > 1) { // ほかの人と見ているときは、遅れたらみんなの今の所まで進む（ほかのアプリを見て戻ったときなど）
        const e = clock.current.e + (now - clock.current.wall) / 1000;
        const dou = susumu(e - keika(road.current, s.t), s.t < s.near);
        if (dou === "awase") s.seek(iti(road.current, e)); else if (dou === "tsuzuki") awase(s.t);
      } else awase(s.t);
      const k = parts.findIndex(([, b]) => s.t < b); s.step(ms); const b = parts[k + 1];
      if (k >= 0 && b && s.t >= parts[k]![1] && b[0] > s.t + 0.2) s.seek(b[0]);
      ukaberu(ue.current, s, jirushi, r);
      hear(s.t); air.current?.at(); if (Math.abs(s.t - shown) >= 0.1) { shown = s.t; setT(s.t); }
      if (s.t >= s.end) { cancelAnimationFrame(id); live = false; next(); }
    };
    void tv().then(async m => {
      if (!live) return; const rep = tvRace(world, view, r), size = view.entries.length, me = ownerAt(world);
      const s = await m.open({ rep, race: view.race, month: monthOf(view.race), going: view.going, quality: soundConfig().quality, onLost: stop, width: haba(film.current!) * Math.min(2, devicePixelRatio || 1),
        horses: r.alive.map(i => stageHorse(view.entries[i]!, size, me)), info: { en: EN[view.race.course] ?? "", no: NO, mark: rep.H.reduce((a, b) => (b.pop < a.pop ? b : a)).no } });
      if (!live) return s.close(); // 準備の間に画面を離れた
      show.current = s; s.canvas.className = "film"; s.canvas.removeAttribute("style"); film.current!.replaceChildren(s.canvas);
      const mae = s.M.S.find(q => q.id === at); const from = long ? -s.pre - 1 : s.gate;
      road.current = michi(from, parts, s.end); s.seek(at === undefined ? iti(road.current, saisho(ima.current, Date.now())) : at === "goal" ? s.T + 0.1 : typeof at === "number" ? at : (mae?.t ?? 0) - s.pre + 1.5);
      ukaberu(ue.current, s, jirushi, r); setT(s.t); delete document.body.dataset.wait; if (at !== undefined) return;
      awase(s.t); air.current = tvSound(s); id = requestAnimationFrame(tick);
    }).catch(e => { if (import.meta.env.DEV) console.error(e); delete document.body.dataset.wait; stop(); });
    const hide = () => air.current?.dark(document.hidden); document.addEventListener("visibilitychange", hide);
    return () => { live = false; delete document.body.dataset.wait; cancelAnimationFrame(id); document.removeEventListener("visibilitychange", hide); air.current?.stop(); air.current = null; show.current?.close(); show.current = null; };
  }, [r]);

  /** 発走前を飛ばす：暗くしてから、枠入りの終わりへ進む */
  const osu = async () => {
    const s = show.current; if (!s || going) return; setGoing(true); const wait = (ms: number) => new Promise(ok => setTimeout(ok, ms));
    await wait(450); setDark(true); air.current?.dark(true); await wait(380);
    if (show.current === s && s.t < s.near) { s.seek(s.near); awase(s.near); setT(s.t); }
    setDark(false); setGoing(false); air.current?.dark(false);
  };
  // 一緒に見ている人がいれば、全員が押してから進む
  const minna = mae && mae.n > 1 ? mae : null;
  const osita = () => { if (!minna) return void osu(); setMine(!mine); shirushi(!mine); };
  useEffect(() => { if (mine && (!minna || minna.on >= minna.n)) { setMine(false); void osu(); } }, [mine, minna?.on, minna?.n]);
  if (dame) return <Tomatta course={view.race.course} skip={skip} />;
  const s = show.current, over = !!s && t !== null && t > r.end, news = t === null ? [] : notice(t, over), sub = t === null ? undefined : jimaku(t), ina = !s || t === null || going ? null : inaAt(s, view, r, kachi, t);
  return (
    <div className="live">
      <div ref={film} />
      {ina && <InaMie key={ina.key} x={ina} />}
      <div className={dark ? "ma on" : "ma"} />
      {t === null && <div className="wait">{view.race.course}競馬場を準備しています</div>}
      <div className="ue" ref={ue}><Atama list={jirushi} /></div>
      <div className="hidari">
        {t !== null && <InFuda list={jirushi} r={r} t={t} />}
        {news.length > 0 && <div className="news">{news.slice(0, 4).map(x => <div key={x}>{x}</div>)}</div>}
      </div>
      {s && t !== null && (going || t < s.near - 2) && <button className="osu" data-s={going ? "go" : ""} aria-label={going ? "発走へ進みます" : "発走へ進む"} aria-pressed={mine} onClick={osita}>{going ? "発走へ進みます" : <>発走へ<b>▶▶</b>{minna && `　${minna.on}/${minna.n}人`}</>}</button>}
      {sub && <div className={ina?.kachi ? "sub yoke" : "sub"} style={{ bottom: s?.band ? 390 - s.band + 4 : 14 }}><span>{sub}</span></div>}
      <div className="tools">
        <button aria-pressed={!mute} onClick={() => setSound({ mute: !mute })}>{mute ? "音を出す" : "音を消す"}</button>
        <button onClick={skip}>結果へ</button>
      </div>
      {over && <button className="btn rd" style={{ position: "absolute", right: 14, bottom: 14, width: 130, height: 36, textShadow: "none" }} onClick={next}>次へ</button>}
    </div>
  );
}

/** 中継を出せない・途中で止まったとき。読み直すか、結果へ進む（ここで行き止まりにしない） */
function Tomatta({ course, skip }: { course: string; skip: () => void }) {
  return (
    <div className="live"><div className="wait">
      {course}競馬場の中継を映せませんでした
      <span style={{ display: "flex", gap: 12, justifyContent: "center" }}>
        <button className="btn wh" style={{ width: 150, height: 44, background: "#fff" }} onClick={() => yominaosu()}>読み直す</button>
        <button className="btn rd" style={{ width: 150, height: 44, textShadow: "none" }} onClick={skip}>結果へ</button>
      </span>
    </div></div>
  );
}
