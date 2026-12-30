// 最初の画面。馬を持つまでは無人のコースで「始める」、持ったら「続きから」
import { useState } from "react";
import { CONFIG } from "../../config";
import { ownerAt, waiting } from "../../game/owner";
import type { World } from "../../game/types";
import { Aka, Fuda, Gamen, Ita } from "../bu";
import { gradedOf, weekLabel } from "../format";
import type { Net } from "../tsunagu";
import { Settei } from "./Settei";

/** net=サーバーにつないでいるとき。settings=設定を開いておく（"hikitsugi" は引き継ぎまで） */
export interface SaishoProps { world: World | null; net?: Net; onContinue: () => void; onStart: () => void; /** 友達の画面を開く */ onInvite: () => void; settings?: boolean | "hikitsugi" }

/** 自分の馬がいる（入厩を待つ馬も数える） */
function hasHorse(world: World): boolean {
  const me = ownerAt(world);
  return waiting(me) > 0 || Object.values(world.horses).some(h => h.ownerId === me.id);
}

export function Saisho({ world, net, onContinue, onStart, onInvite, settings = false }: SaishoProps) {
  const [config, setConfig] = useState(settings);
  const started = !!world?.owners.length, owned = started && hasHorse(world!);
  const now = started || net ? world : null, year = now?.year ?? net?.year ?? CONFIG.koyomi.first, week = now?.week ?? net?.week ?? 1; // つないでいれば、登録の前でも全員の週を出す
  const listed = !!net && net.no !== undefined && net.no >= 0, half = listed && (net!.phase === "vote" || net!.phase === "close"); // half=締め切りから投票までは、自分の分がまだ届かない。先へは進める
  const wait = !!net && (net.line !== "on" || net.no === undefined || (listed && !started && !half)); // 自分が登録済みか、まだ分からない
  const [, lap = "", calendar = "", month = "", nth = ""] = weekLabel(year, week).match(/^(.*?)(\d+)年 (\d+)月(\d+)週$/) ?? [];
  const graded = gradedOf(week), main = graded[graded.length - 1];
  if (config) return <Settei world={world} net={net} first={config === "hikitsugi" ? config : undefined} close={() => setConfig(false)} />;
  return (
      /* 馬を持つまでは、人と馬が入らない所だけを切り出す */
      <Gamen bg="./gamen/bg_title.jpg" kiri={owned ? undefined : [434, 190, 1254, 579]}>
        <img className="a" src="./gamen/logo.png" alt="ターフクロニクル" style={{ left: 36, top: 30, width: 430, filter: "brightness(1.35) drop-shadow(0 3px 10px rgba(0,0,0,.7))" }} />
        <span className="a n" style={{ left: 52, top: 112, fontSize: 17, letterSpacing: ".52em", textShadow: "0 0 3px #1c0e00, 0 0 8px #1c0e00, 0 0 16px #1c0e00, 0 1px 2px #000" }}>TURF CHRONICLE</span>

        <Ita x={0} y={300} w={330} h={38} cut={16} style={{ paddingLeft: 44 }}>
          {lap && <span className="f12 g" style={{ marginRight: 5 }}>{lap}</span>}
          <b className="n g" style={{ fontSize: 22 }}>{calendar}</b><span className="f12" style={{ margin: "4px 12px 0 2px" }}>年</span>
          <b className="n gin" style={{ fontSize: 28 }}>{month}</b><span className="f12" style={{ margin: "4px 5px 0 2px" }}>月</span>
          <b className="n gin" style={{ fontSize: 28 }}>{nth}</b><span className="f12" style={{ margin: "4px 0 0 2px" }}>週</span>
        </Ita>
        <Ita x={0} y={338} w={420} h={28} line={0} style={{ paddingLeft: 44, gap: 9 }}>
          <span className="f12 g">今週の重賞</span>
          {main ? <><b className="cut">{main.name}</b><Fuda grade={main.grade} />{graded.length > 1 && <span className="f12 g">ほか{graded.length - 1}つ</span>}</> : <span className="f12">なし</span>}
        </Ita>

        {([["友達を招待", listed && started && net!.phase === "prep" ? onInvite : undefined], ["引き継ぎ", () => setConfig(net ? "hikitsugi" : true)], ["設定", () => setConfig(true)]] as const).map(([label, go], i) => (label === "友達を招待" && !go ? null :
          <Ita key={label} x={516 + i * 97} y={338} w={90} h={34} style={{ justifyContent: "center" }} onClick={go ?? (() => {})} disabled={!go}><span className="f12">{label}</span></Ita>
        ))}
        <Aka x={516} y={272} w={328} h={54} disabled={wait} onClick={owned || started || listed ? onContinue : onStart}>{wait ? "つないでいます…" : owned || (half && !started) ? "続きから" : "始める"}</Aka>
      </Gamen>
  );
}
