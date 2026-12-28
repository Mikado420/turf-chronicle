// phase で画面を切り替える。開発中だけ /?scene=名前 で、仮の進み具合の画面を開ける
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CONFIG } from "../config";
import { ownerAt } from "../game/owner";
import { Forecast, type ForecastStart } from "./Forecast";
import { RaceView, type RaceStart } from "./RaceView";
import { Result, type ResultStart } from "./Result";
import { dispatch, load, prepare, preview, reset, tick, useStore } from "./store";
import { Record as YearRecord } from "./Record";
import { Junbi } from "./gamen/Junbi";
import { Kansen } from "./gamen/Kansen";
import { Saisho } from "./gamen/Saisho";
import { Toroku } from "./gamen/Toroku";
import { useSound } from "./sound/audio";
import { wantNames } from "./sound/names";
import { check, resumed, updateGate } from "./update";

type Screen = "title" | "owner" | "game";
const sceneName = import.meta.env.DEV ? new URLSearchParams(location.search).get("scene") : null;
const auto = import.meta.env.DEV && new URLSearchParams(location.search).get("auto") === "1";

/** 端末の大きさ。844×390 の画面をこの倍率で縮める */
function useViewport() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const f = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return { portrait: size.h > size.w, scale: Math.min(size.w / 844, size.h / 390) };
}

/** 1週にかかる秒数。この起動で終えた週がなければ、設定の時間 */
function useWeekSec(week: string | null): number {
  const last = useRef<{ week: string; at: number } | null>(null);
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    if (!week || last.current?.week === week) return;
    if (last.current) { const sec = (Date.now() - last.current.at) / 1000; setDone(d => [...d, sec]); }
    last.current = { week, at: Date.now() };
  }, [week]);
  return done.length ? done.reduce((a, b) => a + b, 0) / done.length : (CONFIG.pace.yearHours * 3600) / 52;
}

export function App() {
  const { world, loaded, error } = useStore();
  const [screen, setScreen] = useState<Screen>("title");
  const [start, setStart] = useState<ForecastStart>();
  const [raceStart, setRaceStart] = useState<RaceStart>();
  const [resultStart, setResultStart] = useState<ResultStart>();
  const [settings, setSettings] = useState(false);
  const [home, setHome] = useState(!sceneName); // 確認用の画面では、予想などを直接開けるようにする
  const [sceneReady, setSceneReady] = useState(false);
  const { portrait, scale } = useViewport();
  const weekSec = useWeekSec(world?.owners.length ? `${world.year}-${world.week}` : null);

  useEffect(() => {
    if (import.meta.env.DEV && auto) {
      void Promise.all([import("./auto"), prepare(CONFIG.koyomi.first)]).then(([{ autoYear }]) => { preview(autoYear(1)); setScreen("game"); });
      return;
    }
    if (!sceneName) { void load(); return; }
    void Promise.all([import("./scenes"), prepare(CONFIG.koyomi.first), prepare(CONFIG.koyomi.first + 1)]).then(([{ openScene }]) => {
      const scene = openScene(sceneName);
      if (!scene) { void load(); return; }
      preview(scene.world);
      setStart(scene.start);
      setRaceStart(scene.race);
      setResultStart(scene.result);
      setSettings(!!scene.settings);
      setHome(!!scene.home);
      setScreen(scene.screen);
      setSceneReady(true);
    });
  }, []);
  // 更新：続きの途中で読み直したときは、そのまま戻る。切り替えてよいのは、最初の画面と、週が変わった直後だけ
  const turn = world ? `${world.year}-${world.week}-${world.phase}` : "";
  useLayoutEffect(() => { if (loaded && !sceneName && resumed() && world?.owners.length) { tick(); setScreen("game"); } }, [loaded]);
  useEffect(() => {
    if (!loaded || sceneName) return;
    const playing = screen === "game", hold = screen === "owner" || (playing && (world?.phase === "vote" || world?.phase === "race"));
    const fresh = screen === "title" || (playing && world?.phase === "prep");
    updateGate({ safe: fresh, playing, hold });
    if (playing && world?.phase === "result") check(); // 結果を見ている間に、新しい版を探しておく
    const id = setTimeout(() => updateGate({ safe: screen === "title", playing, hold }), 1500);
    return () => clearTimeout(id);
  }, [loaded, screen, turn]);
  // 愛馬の名前の声を、裏で作っておく
  const mine = world?.owners.length ? Object.values(world.horses).filter(h => h.ownerId === ownerAt(world).id && !h.retired).map(h => h.name).join("|") : "", make = useSound().names;
  useEffect(() => { if (loaded && !sceneName && mine) void wantNames(mine.split("|")); }, [loaded, mine, make]);
  useEffect(() => { if (sceneReady && sceneName) document.body.dataset.scene = sceneName; }, [sceneReady]);

  if (portrait) return <div className="portrait">横にしてください</div>;
  if (!loaded) return null;

  const last = world?.log[world.log.length - 1];
  let body;
  if (screen === "owner") body = <Toroku onBack={() => setScreen("title")} onDone={(name, silk) => {
    void prepare(CONFIG.koyomi.first).then(async ok => { // 読めないときは、今の記録を消さない
      if (!ok) { setScreen("title"); return; }
      await reset(); dispatch({ type: "newGame", name, silk }, Math.floor(Math.random() * 2 ** 31)); setScreen("game"); });
  }} />;
  else if (screen === "title" || !world?.owners.length) body = <Saisho world={world} settings={settings} onContinue={() => { tick(); setScreen("game"); }} onStart={() => setScreen("owner")} />;
  else if (last?.week === 52 && world.seenRecord !== last.year) body = <YearRecord world={world} year={last.year} />;
  else if (world.phase === "prep" && home) body = <Junbi key={`${world.year}-${world.week}`} world={world} weekSec={weekSec} />;
  else if (world.phase === "prep") body = <Forecast key={`${world.year}-${world.week}`} world={world} weekSec={weekSec} start={start} />;
  else if (world.phase === "vote") body = <Kansen world={world} />;
  else if (world.phase === "race") body = <RaceView world={world} start={raceStart} />;
  else body = <Result world={world} start={resultStart} />;
  return (
    <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
      {body}
      {error && <div className="err">{error}</div>}
    </div>
  );
}
