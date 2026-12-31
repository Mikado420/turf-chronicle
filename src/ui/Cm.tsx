// レースのCM。GⅠ・JpnⅠの週の準備の始めに1回だけ流す。絵は src/race3d/tv/cmplay.js、重い端末と「軽い」では絵と字だけで見せる
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import "./cm.css";
import { monthOf, RACES } from "../core/calendar";
import type { Cm as Film } from "../game/cm";
import { ownerAt } from "../game/owner";
import type { WeekRace, World } from "../game/types";
import { cmOf, weekView } from "./miru";
import type { CmShow } from "../race3d/tv";
import { CmDaiji, Futatsuna } from "./CmDaiji";
import { titleOf } from "./cmTitle";
import { setSound, soundConfig, useSound } from "./sound/audio";
import { cmMusic, type CmMusic } from "./sound/cm";
import { venue } from "../race3d/venues";
import { stageHorse, tv } from "./stage3d";
import { haba } from "./takasa";

const E = { fan: "bg_kansen", black: "bg", koto: "bg", gate: "bg_kansen" } as const, SLOW = .45 + .235; // ゲートの場面が始まってから、スローに入るまで
const cl = (x: number) => Math.min(1, Math.max(0, x)), out3 = (x: number) => 1 - (1 - cl(x)) ** 3;
const IRO = ["#c8242e", "#2350b8", "#bf8a1e", "#1f8a45", "#c4601c"]; // 名札の色。出る順
export interface CmStart { at?: number; light?: boolean }

interface CmProps { world: World; w: WeekRace; start?: CmStart; onEnd: () => void }

/** 中身がそろってから流す。サーバーにつないでいるときは、届くまで題だけを出す */
export function Cm(p: CmProps) {
  const got = cmOf(p.world, p.w), [cm, setCm] = useState(got);
  useEffect(() => { if (cm === undefined && got !== undefined) setCm(got); }, [got]);
  useEffect(() => { if (cm === null) p.onEnd(); }, [cm]); // 作れなかったCMは飛ばす
  return cm ? <Nagasu {...p} cm={cm} /> : <div className="cm"><div className="mate">{p.w.race.name}</div></div>;
}

/** 右側の縦書きの言葉。1字ずつ浮かび、2行目はひと呼吸おいて出る。u＝出てからの秒、z＝消えるまでの秒 */
function Tate({ text, u, z }: { text: string; u: number; z: number }) {
  const rows = text.split("\n"), em = Math.max(...rows.map((r, i) => 1.35 * i + 1.06 * r.length)), size = Math.min(rows.length > 1 ? 40 : 50, 312 / em); let k = 0;
  return <><div className="kage migi" style={{ opacity: cl(u / .4) * cl(z / .25) }} /><div className="tate" style={{ fontSize: size, opacity: cl(z / .25) }}>{rows.map((r, i) => { if (i) k += 6; return <p key={i} style={{ paddingTop: `${1.35 * i}em` }}>{[...r].map((c, j) => { const v = out3((u - .1 - .06 * k++) / .4); return <i key={j} style={{ opacity: v, transform: `translateX(${7 * (1 - v)}px)`, filter: v < 1 ? `blur(${3 * (1 - v)}px)` : undefined }}>{c}</i>; })}</p>; })}</div></>;
}

function Nagasu({ world, w, start, onEnd, cm }: CmProps & { cm: Film }) {
  const film = useRef<HTMLDivElement>(null), music = useRef<CmMusic | null>(null), show = useRef<CmShow | null>(null), clock = useRef(start?.at ?? 0), done = useRef(false);
  const title = useMemo(() => titleOf(w.race.name, w.race.grade), []), { mute } = useSound();
  const [light, setLight] = useState(() => !!start?.light || soundConfig().quality === "light"), [t, setT] = useState<number | null>(null);
  const cutAt = (x: number) => cm.cuts.filter(c => c.a <= x).at(-1) ?? cm.cuts[0]!, end = () => { if (!done.current) { done.current = true; onEnd(); } };
  const go = (x: number) => { clock.current = x; setT(x); if (start?.at !== undefined) return; const c = cutAt(x); (music.current ??= cmMusic()).at(x, c.kind === "koto" || c.kind === "black" || (c.kind === "gate" && x < c.a + SLOW)); };
  useEffect(() => () => { music.current?.stop(); music.current = null; }, []);

  useEffect(() => {
    let live = true, id = 0, last = 0; const at = start?.at;
    const run = (step: (ms: number) => number) => { const tick = (now: number) => { if (!live) return; const ms = last ? now - last : 16; last = now; const x = step(ms); go(x); if (x >= cm.long) { live = false; end(); return; } id = requestAnimationFrame(tick); }; id = requestAnimationFrame(tick); };
    const ready = () => { delete document.body.dataset.wait; };
    const stop = () => { live = false; cancelAnimationFrame(id); ready(); show.current?.close(); show.current = null; };
    if (light) { go(clock.current); if (at === undefined) run(ms => Math.min(cm.long, clock.current + Math.min(100, ms) / 1000)); return stop; }
    document.body.dataset.wait = "1"; const slow = () => { if (live) setLight(true); };
    void tv().then(async m => {
      if (!live) return; const view = weekView(world).find(v => v.race.id === w.race.id)!, me = ownerAt(world), size = view.entries.length;
      const s = await m.openCm({ race: w.race, month: monthOf(w.race), horses: view.entries.map(e => stageHorse(e, size, me)), stars: cm.stars.map(x => x.i), ba: cm.stars.map(x => (x.ba ?? []).map(b => { const race = RACES.find(r => r.id === b.raceId) ?? w.race; return { race, month: monthOf(race), going: b.going ?? 0, ...(b.mate !== undefined && { mate: b.mate }) }; })), cuts: cm.cuts, info: {}, quality: soundConfig().quality, onSlow: slow, width: haba(film.current!) * Math.min(2, devicePixelRatio || 1) });
      if (!live) return s.close(); // 準備の間に飛ばした
      show.current = s; s.canvas.className = "film"; s.canvas.removeAttribute("style"); film.current!.replaceChildren(s.canvas); s.seek(clock.current); go(s.t); ready();
      if (at === undefined) run(ms => { s.step(ms); return s.t; });
    }).catch(e => { if (import.meta.env.DEV) console.error(e); slow(); });
    return stop;
  }, [light]);

  const c = t === null ? null : cutAt(t), star = c?.kind === "uma" ? cm.stars[c.h] : undefined, lastCut = !!star && !cm.cuts.some(x => x.kind === "uma" && x.h === c!.h && x.c > c!.c);
  const cue = star && t !== null ? star.cues.filter(q => q.t <= t).at(-1) : undefined, u = c?.kind === "gate" ? t! - c.a - SLOW : 0;
  const own = star && c ? cm.cuts.filter(x => x.kind === "uma" && x.h === c.h) : [], pic = star ? `uma${c!.h + 1}` : E[(c?.kind ?? "fan") as keyof typeof E], a0 = own[0]?.a ?? c?.a ?? 0;
  // 名札は1頭ぶんを通して出す（入りだけ左から滑り込む）。q＝その馬の番になってからの秒、z＝場面の残りの秒
  const now = t ?? 0, q = now - a0, z = (own.at(-1)?.b ?? c?.b ?? 0) - now, na = Math.min(1, Math.max(0, z / .2)) * out3(q / .3), line = out3((q - .12) / .35), k = c ? now - c.a : 0;
  const veil = c?.kind === "black" ? 1 : c?.kind === "fan" ? 1 - .92 * cl(k / .6) : c?.kind === "koto" ? 1 - .92 * cl(k / .5) * cl(z / .4) : c?.kind === "gate" ? 1 - cl(k / .12) * cl(z / .45) : 0;
  return (
    <div className="cm">
      {light ? <div className="e" style={{ backgroundImage: `url(./gamen/${pic}.jpg)`, transform: `scale(${1.02 + .012 * ((t ?? 0) - a0)})` }} /> : <div ref={film} />}
      {t === null && <div className="mate">{w.race.name}</div>}
      {c?.kind === "fan" && <img className="kyaku" src="./tv/kyaku.webp" alt="" style={{ transform: `scaleX(${venue(w.race).dir > 0 ? 1 : -1}) translate(${6.6 * Math.sin(k * .8)}px,${2.6 * Math.sin(k * 2.1)}px)` }} />}
      {star && <>
        <div className="kage" />
        {lastCut && star.title && <><div className="kage ni" style={{ opacity: out3(k / .35) }} /><Futatsuna text={star.title} u={k - .12} out={z} /></>}
        <div className="na" style={{ opacity: na, transform: `translateX(${-33 * (1 - out3(q / .3))}px)`, "--iro": IRO[c!.h] } as CSSProperties}>
          <small>{star.ba?.[c!.c]?.text}</small><b>{star.name}<i style={{ transform: `scaleX(${line})` }} /></b>
          {star.jockey && <span style={{ clipPath: `inset(0 ${100 * (1 - line)}% 0 0)` }}><u style={{ opacity: out3((q - .3) / .2) }}>{star.jockey}</u></span>}
        </div>
        {cue && (cue.hot ? <div className="ji" style={{ opacity: cl((now - cue.t) / .12) }}>{cue.text}</div> : <Tate key={cue.t} text={cue.text} u={now - cue.t} z={(star.cues.find(q => q.t > cue.t)?.t ?? own.at(-1)!.b) - now} />)}
      </>}
      {c?.kind === "koto" && <><div className="kage yoko" /><div className="koto" style={{ opacity: cl((k - .9) / .6) * cl((z - .2) / .5), fontSize: Math.min(30, 420 / (cm.koto.length * .92)) }}>{cm.koto}</div></>}
      {c?.kind === "gate" && u > 0 && <>{light && <div className="e" style={{ opacity: out3(u / .4) * .55, background: "#000" }} />}{u < .13 && <div className="e" style={{ background: "#fff", opacity: .35 * (1 - u / .13) }} />}<CmDaiji title={title} u={u} /></>}
      {veil > 0 && <div className="kuro" style={{ opacity: veil }} />}
      <div className="osu2"><button aria-pressed={!mute} onClick={() => setSound({ mute: !mute })}>{mute ? "音を出す" : "音を消す"}</button><button onClick={end}>飛ばす</button></div>
    </div>
  );
}
