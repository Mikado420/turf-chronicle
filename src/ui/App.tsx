// phase で画面を切り替える。開発中だけ /?scene=名前 で、仮の進み具合の画面を開ける
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CONFIG } from "../config";
import { cmKey } from "../game/cm";
import { ownerAt } from "../game/owner";
import { Cm, type CmStart } from "./Cm";
import { sakiHe, tsugi, type Mite } from "./douki";
import { RaceView, type RaceStart } from "./RaceView";
import { Result, type ResultStart } from "./Result";
import { cmLeft, weekView } from "./miru";
import { dispatch, load, online, prepare, preview, reset, tick, useStore } from "./store";
import { Kiroku } from "./gamen/Kiroku";
import { Junbi } from "./gamen/Junbi";
import { Kansen } from "./gamen/Kansen";
import { KansenKari } from "./gamen/KansenKari";
import { Rusuchu } from "./gamen/Rusuchu";
import { Saisho } from "./gamen/Saisho";
import { Toroku } from "./gamen/Toroku";
import { useOtoban } from "./otoban";
import { Machi, machiText, Obi, Tomari } from "./gamen/Tsunagi";
import { usedSilks } from "./miru";
import type { ForecastStart } from "./gamen/Yoso";
import { useSound } from "./sound/audio";
import { useTakasa } from "./takasa";
import { wantNames } from "./sound/names";
import { check, resumed, updateGate } from "./update";

type Screen = "title" | "owner" | "game";
const sceneName = import.meta.env.DEV ? new URLSearchParams(location.search).get("scene") : null;
const auto = import.meta.env.DEV && new URLSearchParams(location.search).get("auto") === "1";


export function App() {
  const store = useStore(), { world, loaded, error, net } = store;
  const [screen, setScreen] = useState<Screen>("title");
  const [start, setStart] = useState<ForecastStart>();
  const [raceStart, setRaceStart] = useState<RaceStart>();
  const [resultStart, setResultStart] = useState<ResultStart>();
  const [cmStart, setCmStart] = useState<CmStart>();
  const [settings, setSettings] = useState<boolean | "hikitsugi">(false);
  const [sceneReady, setSceneReady] = useState(false);
  const { portrait, scale, tall, pad } = useTakasa();

  useEffect(() => {
    if (import.meta.env.DEV && auto) {
      void import("./auto-gamen").then(({ drive }) => drive(() => setScreen("game"))).catch(e => console.error(e));
      return;
    }
    if (!sceneName) { void load(); return; }
    void Promise.all([import("./scenes"), prepare(CONFIG.koyomi.first), prepare(CONFIG.koyomi.first + 1)]).then(([{ openScene }]) => {
      const scene = openScene(sceneName);
      if (!scene) { void load(); return; }
      preview(scene.world, scene.net);
      setStart(scene.start);
      setRaceStart(scene.race);
      setResultStart(scene.result);
      setCmStart(scene.cm);
      setSettings(scene.settings ?? false);
      setScreen(scene.screen);
      setSceneReady(true);
    });
  }, []);
  // つないでいるとき、ほかの人が先へ進んでも、見ている中継と結果は最後まで見せる
  const mite = useRef<Mite | null>(null), [, kaku] = useState(0);
  mite.current = net && screen === "game" && net.line !== "taken" && net.line !== "shut" ? tsugi(mite.current, world?.owners.length ? world : null, !!net.done) : null;
  const miteru = mite.current, saki = !!miteru && sakiHe(miteru, world);
  const owari = () => { if (mite.current) mite.current = { ...mite.current, end: true }; if (world?.phase === "race" && !saki) dispatch({ type: "shown" }); kaku(n => n + 1); };
  const tojiru = () => { mite.current = null; kaku(n => n + 1); };
  useOtoban(store, screen === "game" && !miteru);
  // 更新：続きの途中で読み直したときは、そのまま戻る。切り替えてよいのは、最初の画面と、週が変わった直後だけ
  const turn = world ? `${world.year}-${world.week}-${world.phase}` : "";
  useLayoutEffect(() => { if (loaded && !sceneName && resumed() && (net || world?.owners.length)) { tick(); setScreen("game"); } }, [loaded]);
  useEffect(() => {
    if (!loaded || sceneName || auto) return;
    const playing = screen === "game", hold = screen === "owner" || !!miteru || (playing && (world?.phase === "vote" || world?.phase === "race"));
    const fresh = screen === "title" || (playing && !miteru && world?.phase === "prep");
    updateGate({ safe: fresh, playing, hold });
    if (playing && world?.phase === "result") check(); // 結果を見ている間に、新しい版を探しておく
    const id = setTimeout(() => updateGate({ safe: screen === "title", playing, hold }), 1500);
    return () => clearTimeout(id);
  }, [loaded, screen, turn, !!miteru]);
  // 愛馬の名前の声を、裏で作っておく
  const mine = world?.owners.length ? Object.values(world.horses).filter(h => h.ownerId === ownerAt(world).id && !h.retired).map(h => h.name).join("|") : "", make = useSound().names;
  const week = world?.owners.length || net ? `${world?.year}-${world?.week}-${world?.races.length}` : "";
  useEffect(() => { // ほかの馬主の愛馬は、今週走る分だけ。先に作った声で呼べる馬は送らない
    if (!CONFIG.koe || !loaded || sceneName || !world || !week) return; let live = true;
    void import("../game/voices").then(({ hasVoice }) => {
      const run = weekView(world).flatMap(v => v.entries.map(e => e.horse.name)).filter(n => !hasVoice(n));
      if (live) void wantNames([...new Set([...(mine ? mine.split("|") : []), ...run])]);
    }).catch(() => { if (live && mine) void wantNames(mine.split("|")); });
    return () => { live = false; };
  }, [loaded, mine, make, week]);
  useEffect(() => { if (sceneReady && sceneName) document.body.dataset.scene = sceneName; }, [sceneReady]);

  if (portrait) return <div className="portrait">横にしてください</div>;
  if (!loaded) return null;

  const last = world?.log[world.log.length - 1], miru = !!net?.kansen; // miru=見るだけの週。押した物を残せないので、CMと表彰は次の週に出す
  const cm = world && !miru && (!sceneName || cmStart) ? cmLeft(world)[0] : undefined; // 今週まだ見ていないCM
  let body;
  if (net && (net.line === "taken" || net.line === "shut")) body = <Tomari net={net} />;
  else if (screen === "owner") body = <Toroku used={net && world ? usedSilks(world) : undefined} onBack={() => setScreen("title")} onDone={async (name, silk) => {
    if (net) { await online()?.join(name, silk); setScreen("game"); return; } // 断られたら、理由は登録の画面に出る
    if (!await prepare(CONFIG.koyomi.first)) { setScreen("title"); return; } // 読めないときは、今の記録を消さない
    await reset(); dispatch({ type: "newGame", name, silk }, Math.floor(Math.random() * 2 ** 31)); setScreen("game");
  }} />;
  else if (screen === "title" || (net ? net.no === -1 : !world?.owners.length)) body = <Saisho world={world} net={net} settings={settings} onContinue={() => { tick(); setScreen("game"); }} onInvite={() => { tick(); setStart({ tomo: true }); setScreen("game"); setTimeout(() => setStart(undefined), 1000); }} onStart={() => setScreen("owner")} />;
  else if (miteru?.end && miteru.kekka) body = <Result key={miteru.key} world={miteru.kekka} onNext={tojiru} />;
  else if (miteru && !net?.rusu) body = <RaceView key={miteru.key} world={miteru.race} onEnd={owari} />;
  else if (!world?.owners.length) body = net?.races && !net.kansen && !net.done ? <KansenKari races={net.races} until={net.until} /> : <Machi text={net ? machiText(net) : ""} />;
  else if (net?.rusu) body = <Rusuchu world={world} rusu={net.rusu} prep={net.phase === "prep" && !miru} />;
  else if (net && ((world.phase === "vote" && miru) || (world.phase === "race" && net.done))) body = <Machi text={machiText(net)} />;
  else if (!miru && last?.week === 52 && world.seenRecord !== last.year) body = <Kiroku world={world} tab="hyosho" onBack={() => dispatch({ type: "recordSeen" })} />;
  else if (cm) body = <Cm key={cmKey(world, cm.race.id)} world={world} w={cm} start={cmStart} onEnd={() => dispatch({ type: "cmSeen", raceId: cm.race.id })} />;
  else if (world.phase === "prep") body = <Junbi key={`${world.year}-${world.week}`} world={world} start={start} />;
  else if (world.phase === "vote") body = <Kansen world={world} />;
  else if (world.phase === "race") body = <RaceView world={world} start={raceStart} />;
  else body = <Result world={world} start={resultStart} />;
  return (
    <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})`, height: tall }}>
      <div className="naka" style={{ top: pad }}>{body}</div>
      {net && screen === "game" && net.line !== "taken" && net.line !== "shut" && <Obi net={net} />}
      {saki && <div className="saki" role="status">ほかの人は先に進みました。このまま最後まで見られます</div>}
      {error && <div className="err">{error}</div>}
    </div>
  );
}
