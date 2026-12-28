// 設定。音、記録の保存と読み込み、遊んだ結果の書き出し、最初からやり直し
import { useEffect, useRef, useState } from "react";
import { ownerAt } from "../game/owner";
import type { World } from "../game/types";
import { give, pack, unpack } from "./backup";
import { weekLabel } from "./format";
import { setSound, useSound, type Bus } from "./sound/audio";
import { reset, restore } from "./store";
import { BUILT, pauseUpdates } from "./update";

const BUSES: [Bus, string][] = [["voice", "実況"], ["crowd", "歓声"], ["hoof", "足音"]];
const logOf = (world: World): string => JSON.stringify({ seed: world.seed, year: world.year, week: world.week, log: world.log }, null, 2);

/** どの記録かを見分ける1行 */
function About({ world }: { world: World }) {
  const me = ownerAt(world);
  return <b>{me.name}　{weekLabel(world.year, world.week)}<br />手持ち {me.medals.toLocaleString()}枚</b>;
}

export function Settings({ world, close }: { world: World | null; close: () => void }) {
  const [ask, setAsk] = useState(false);
  const [found, setFound] = useState<World | null>(null);
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const started = !!world?.owners.length;
  const button = { height: 36, marginTop: 9 } as const, step = { width: 56, height: 34, fontSize: 14 } as const;
  useEffect(() => { pauseUpdates(true); return () => pauseUpdates(false); }, []); // ファイルを選ぶ間に、読み直さない
  const save = () => {
    setMessage("");
    pack(world!).then(t => give(`turf-chronicle-${weekLabel(world!.year, world!.week).match(/\d+/g)!.join("-")}.txt`, t)).catch(() => setMessage("保存できませんでした"));
  };
  const pick = (f: File | undefined) => {
    setMessage("");
    if (f) f.text().then(unpack).then(setFound).catch((e: Error) => setMessage(e.message));
  };
  const sound = useSound();
  return (
    <div className="over">
      <div className="A" style={{ height: 36, gap: 12 }}><div className="w"><span className="on">設定</span></div></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", padding: "14px var(--R) 0 var(--L)", gap: 34 }}>
        <div>
          <b style={{ fontSize: 15 }}>音</b>
          {BUSES.map(([id, label]) => (
            <div key={id} style={{ display: "flex", alignItems: "center", marginTop: 8, fontSize: 14 }}>
              <span style={{ width: 76 }}>{label}</span>
              {["切", "小", "中", "大"].map((x, n) => <button key={x} aria-pressed={sound[id] === n} className={`btn ${sound[id] === n ? "bl" : "wh"}`} style={{ ...step, borderRadius: n === 0 ? "3px 0 0 3px" : n === 3 ? "0 3px 3px 0" : 0 }} onClick={() => setSound({ [id]: n, mute: false })}>{x}</button>)}
            </div>
          ))}
          <div style={{ display: "flex", alignItems: "center", marginTop: 14, fontSize: 14 }}>
            <span style={{ width: 160 }}>愛馬の名前の声</span>
            {([[false, "作らない"], [true, "作る"]] as const).map(([v, x]) => <button key={x} aria-pressed={sound.names === v} className={`btn ${sound.names === v ? "bl" : "wh"}`} style={{ ...step, width: 78 }} onClick={() => setSound({ names: v })}>{x}</button>)}
          </div>
          <div style={{ fontSize: 12, lineHeight: "18px", color: "#555", marginTop: 6 }}>馬の名前だけを外部のサービス（tts.quest）に送って作ります。作らないときは、1音ずつつないだ声で呼びます。</div>
          <div style={{ fontSize: 12, lineHeight: "18px", color: "#555", marginTop: 12 }}>実況の声　VOICEVOX:玄野武宏</div>
        </div>
        <div>
          <b style={{ fontSize: 15 }}>記録</b>
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button className="btn bl" style={{ height: 36 }} disabled={!started} onClick={save}>記録を保存する</button>
            <button className="btn bl" style={{ height: 36 }} onClick={() => file.current!.click()}>記録を読み込む</button>
          </div>
          <input ref={file} type="file" accept=".txt,text/plain" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          <div style={{ fontSize: 12, lineHeight: "18px", marginTop: 5, color: message ? "#d02a2a" : "#555" }}>{message || "別の端末やホーム画面のアプリへ、続きを移せます"}</div>
          <button className="btn wh" style={button} disabled={!started} onClick={() => void give("turf-chronicle-log.json", logOf(world!))}>遊んだ結果をJSONで書き出す</button>
          <button className="btn rd" style={button} disabled={!started} onClick={() => setAsk(true)}>最初からやり直す</button>
          <button className="btn wh" style={button} onClick={close}>戻る</button>
          <div style={{ fontSize: 12, color: "#555", marginTop: 10 }}>この版：{BUILT}　新しい版は自動で入ります</div>
        </div>
      </div>
      {found && (
        <div className="dialog"><div>
          この記録を読み込みますか。<br /><About world={found} />
          {started && <div style={{ marginTop: 8, borderTop: "1px solid #ddd", paddingTop: 8 }}>今の記録は消えます。<br /><About world={world!} /></div>}
          <div className="two"><button className="btn wh" onClick={() => setFound(null)}>やめる</button><button className="btn rd" onClick={() => void restore(found).then(close)}>読み込む</button></div>
        </div></div>
      )}
      {ask && (
        <div className="dialog"><div>
          今の記録はすべて消えます。やり直しますか。
          <div className="two"><button className="btn wh" onClick={() => setAsk(false)}>やめる</button><button className="btn rd" onClick={() => void reset().then(close)}>やり直す</button></div>
        </div></div>
      )}
    </div>
  );
}
