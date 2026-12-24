// 設定。記録の保存と読み込み、遊んだ結果の書き出し、最初からやり直し
import { useEffect, useRef, useState } from "react";
import type { World } from "../game/types";
import { give, pack, unpack } from "./backup";
import { weekLabel } from "./format";
import { reset, restore } from "./store";
import { BUILT, pauseUpdates } from "./update";

const logOf = (world: World): string => JSON.stringify({ seed: world.seed, year: world.year, week: world.week, log: world.log }, null, 2);

/** どの記録かを見分ける1行 */
function About({ world }: { world: World }) {
  const me = world.owners[0]!;
  return <b>{me.name}　{weekLabel(world.year, world.week)}<br />手持ち {me.medals.toLocaleString()}枚</b>;
}

export function Settings({ world, close }: { world: World | null; close: () => void }) {
  const [ask, setAsk] = useState(false);
  const [found, setFound] = useState<World | null>(null);
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const started = !!world?.owners.length;
  const button = { width: 320, height: 38, margin: "11px auto 0" } as const, half = { flex: 1, height: 38 } as const;
  useEffect(() => { pauseUpdates(true); return () => pauseUpdates(false); }, []); // ファイルを選ぶ間に、読み直さない
  const save = () => {
    setMessage("");
    pack(world!).then(t => give(`turf-chronicle-${weekLabel(world!.year, world!.week).match(/\d+/g)!.join("-")}.txt`, t)).catch(() => setMessage("保存できませんでした"));
  };
  const pick = (f: File | undefined) => {
    setMessage("");
    if (f) f.text().then(unpack).then(setFound).catch((e: Error) => setMessage(e.message));
  };
  return (
    <div className="over">
      <div className="A" style={{ height: 36, gap: 12 }}><div className="w"><span className="on">設定</span></div></div>
      <div style={{ paddingTop: 22 }}>
        <div style={{ ...button, display: "flex", gap: 10 }}>
          <button className="btn bl" style={half} disabled={!started} onClick={save}>記録を保存する</button>
          <button className="btn bl" style={half} onClick={() => file.current!.click()}>記録を読み込む</button>
        </div>
        <input ref={file} type="file" accept=".txt,text/plain" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        <div style={{ textAlign: "center", fontSize: 12, lineHeight: "18px", marginTop: 7, color: message ? "#d02a2a" : "#666" }}>{message || "別の端末やホーム画面のアプリへ、続きを移せます"}</div>
        <button className="btn wh" style={button} disabled={!started} onClick={() => void give("turf-chronicle-log.json", logOf(world!))}>遊んだ結果をJSONで書き出す</button>
        <button className="btn rd" style={button} disabled={!started} onClick={() => setAsk(true)}>最初からやり直す</button>
        <button className="btn wh" style={button} onClick={close}>戻る</button>
        <div style={{ textAlign: "center", fontSize: 12, color: "#666", marginTop: 14 }}>この版：{BUILT}　新しい版は自動で入ります</div>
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
