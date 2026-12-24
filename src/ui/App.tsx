// phase で画面を切り替える。開発中だけ /?scene=名前 で、仮の進み具合の画面を開ける
import { useEffect, useRef, useState } from "react";
import { CONFIG } from "../config";
import { Forecast, type ForecastStart } from "./Forecast";
import { dispatch, load, preview, reset, useStore } from "./store";
import { NewOwner, Title } from "./Title";

type Screen = "title" | "owner" | "game";
const sceneName = import.meta.env.DEV ? new URLSearchParams(location.search).get("scene") : null;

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
  const p = CONFIG.popup;
  return done.length ? done.reduce((a, b) => a + b, 0) / done.length : p.prepSec + p.voteSec + p.keepResultSec;
}

export function App() {
  const { world, loaded, error } = useStore();
  const [screen, setScreen] = useState<Screen>("title");
  const [start, setStart] = useState<ForecastStart>();
  const [sceneReady, setSceneReady] = useState(false);
  const { portrait, scale } = useViewport();
  const weekSec = useWeekSec(world?.owners.length ? `${world.year}-${world.week}` : null);

  useEffect(() => {
    if (!sceneName) { void load(); return; }
    void import("./scenes").then(({ openScene }) => {
      const scene = openScene(sceneName);
      if (!scene) { void load(); return; }
      preview(scene.world);
      setStart(scene.start);
      setScreen(scene.screen);
      setSceneReady(true);
    });
  }, []);
  useEffect(() => { if (sceneReady && sceneName) document.body.dataset.scene = sceneName; }, [sceneReady]);

  if (portrait) return <div className="portrait">横にしてください</div>;
  if (!loaded) return null;

  let body;
  if (screen === "owner") body = <NewOwner onDone={(name, silk) => {
    void reset().then(() => { dispatch({ type: "newGame", name, silk }, Math.floor(Math.random() * 2 ** 31)); setScreen("game"); });
  }} />;
  else if (screen === "title" || !world?.owners.length) body = <Title world={world} onContinue={() => setScreen("game")} onStart={() => setScreen("owner")} />;
  else if (world.phase === "prep") body = <Forecast key={`${world.year}-${world.week}`} world={world} weekSec={weekSec} start={start} />;
  else {
    // 観戦の選択・レース・結果は、次の作業で作る
    const step = { vote: "run", race: "shown", result: "next" } as const;
    const type = step[world.phase];
    body = <div className="ph s5"><button className="btn rd" style={{ width: 240, height: 44, margin: "170px auto" }} onClick={() => dispatch({ type })}>次へ（準備中の画面）</button></div>;
  }
  return (
    <div className="stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
      {body}
      {error && <div className="err">{error}</div>}
    </div>
  );
}
