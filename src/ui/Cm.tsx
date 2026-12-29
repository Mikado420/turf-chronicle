// レースのCM。GⅠ・JpnⅠの週の準備の始めに1回だけ流す。絵は src/race3d/tv/cmplay.js、重い端末と「軽い」では絵と字だけで見せる
import { useEffect, useMemo, useRef, useState } from "react";
import "./cm.css";
import { monthOf } from "../core/calendar";
import type { Cm as Film } from "../game/cm";
import { ownerAt } from "../game/owner";
import type { WeekRace, World } from "../game/types";
import { cmOf, weekView } from "./miru";
import type { CmShow } from "../race3d/tv";
import { CmDaiji } from "./CmDaiji";
import { titleOf } from "./cmTitle";
import { setSound, soundConfig, useSound } from "./sound/audio";
import { cmMusic, type CmMusic } from "./sound/cm";
import { stageHorse, tv, want3d } from "./stage3d";

const E = { fan: "bg_kansen", black: "bg", koto: "bg", gate: "bg_kansen" } as const, SLOW = .45 + .235; // ゲートの場面が始まってから、スローに入るまで
export interface CmStart { at?: number; light?: boolean }

interface CmProps { world: World; w: WeekRace; start?: CmStart; onEnd: () => void }

/** 中身がそろってから流す。サーバーにつないでいるときは、届くまで題だけを出す */
export function Cm(p: CmProps) {
  const got = cmOf(p.world, p.w), [cm, setCm] = useState(got);
  useEffect(() => { if (cm === undefined && got !== undefined) setCm(got); }, [got]);
  useEffect(() => { if (cm === null) p.onEnd(); }, [cm]); // 作れなかったCMは飛ばす
  return cm ? <Nagasu {...p} cm={cm} /> : <div className="cm"><div className="mate">{p.w.race.name}</div></div>;
}

function Nagasu({ world, w, start, onEnd, cm }: CmProps & { cm: Film }) {
  const film = useRef<HTMLDivElement>(null), music = useRef<CmMusic | null>(null), show = useRef<CmShow | null>(null), clock = useRef(start?.at ?? 0), done = useRef(false);
  const title = useMemo(() => titleOf(w.race.name, w.race.grade), []), { mute } = useSound();
  const [light, setLight] = useState(() => !!start?.light || soundConfig().quality === "light" || !want3d()), [t, setT] = useState<number | null>(null);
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
      const s = await m.openCm({ race: w.race, month: monthOf(w.race), horses: view.entries.map(e => stageHorse(e, size, me)), stars: cm.stars.map(x => x.i), cuts: cm.cuts, info: {}, quality: soundConfig().quality, onSlow: slow, width: film.current!.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1) });
      if (!live) return s.close(); // 準備の間に飛ばした
      show.current = s; s.canvas.className = "film"; s.canvas.removeAttribute("style"); film.current!.replaceChildren(s.canvas); s.seek(clock.current); go(s.t); ready();
      if (at === undefined) run(ms => { s.step(ms); return s.t; });
    }).catch(e => { if (import.meta.env.DEV) console.error(e); slow(); });
    return stop;
  }, [light]);

  const c = t === null ? null : cutAt(t), star = c?.kind === "uma" ? cm.stars[c.h] : undefined, lastCut = !!star && !cm.cuts.some(x => x.kind === "uma" && x.h === c!.h && x.c > c!.c);
  const cue = star && t !== null ? star.cues.filter(q => q.t <= t).at(-1) : undefined, u = c?.kind === "gate" ? t! - c.a - SLOW : 0, dim = 1 - (1 - Math.min(1, Math.max(0, u / .4))) ** 3;
  const own = star && c ? cm.cuts.filter(x => x.kind === "uma" && x.h === c.h) : [], pic = star ? `uma${c!.h + 1}` : E[(c?.kind ?? "fan") as keyof typeof E], a0 = own[0]?.a ?? c?.a ?? 0;
  const veil = c?.kind === "black" ? 1 : t !== null && t < .4 ? 1 - t / .4 : t !== null && t > cm.long - .35 ? 1 - (cm.long - t) / .35 : 0;
  return (
    <div className="cm">
      {light ? <div className="e" style={{ backgroundImage: `url(./gamen/${pic}.jpg)`, transform: `scale(${1.02 + .012 * ((t ?? 0) - a0)})` }} /> : <div ref={film} />}
      {t === null && <div className="mate">{w.race.name}</div>}
      {star && <><div className="kage" /><div className="na">{lastCut && star.title && <i>{star.title}</i>}<b>{star.name}</b>{star.jockey && <span>{star.jockey}</span>}</div>{cue && <div className={cue.hot ? "ji hot" : "ji"}>{cue.text}</div>}</>}
      {c?.kind === "koto" && <div className="koto" style={{ opacity: Math.min(1, (t! - c.a) / .4) }}>{cm.koto}</div>}
      {c?.kind === "gate" && u > 0 && <><div className="e" style={{ opacity: dim, background: "linear-gradient(90deg, rgba(0,0,0,.66), rgba(0,0,0,.4) 45%, transparent 75%)" }} />{u < .13 && <div className="e" style={{ background: "#fff", opacity: .35 * (1 - u / .13) }} />}<CmDaiji title={title} u={u} /></>}
      {veil > 0 && <div className="kuro" style={{ opacity: veil }} />}
      <div className="osu2"><button aria-pressed={!mute} onClick={() => setSound({ mute: !mute })}>{mute ? "音を出す" : "音を消す"}</button><button onClick={end}>飛ばす</button></div>
    </div>
  );
}
