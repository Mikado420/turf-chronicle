// 設定。記録の書き出しと、最初からやり直し
import { useState } from "react";
import type { World } from "../game/types";
import { reset } from "./store";
import { BUILT } from "./update";

function download(world: World): void {
  const data = { seed: world.seed, year: world.year, week: world.week, log: world.log };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "turf-chronicle-log.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Settings({ world, close }: { world: World | null; close: () => void }) {
  const [ask, setAsk] = useState(false);
  const started = !!world?.owners.length;
  const button = { width: 320, height: 40, margin: "14px auto 0" } as const;
  return (
    <div className="over">
      <div className="A" style={{ height: 36, gap: 12 }}><div className="w"><span className="on">設定</span></div></div>
      <div style={{ paddingTop: 30 }}>
        <button className="btn bl" style={button} disabled={!started} onClick={() => download(world!)}>記録をJSONで書き出す</button>
        <button className="btn rd" style={button} disabled={!started} onClick={() => setAsk(true)}>最初からやり直す</button>
        <button className="btn wh" style={button} onClick={close}>戻る</button>
        <div style={{ textAlign: "center", fontSize: 12, color: "#666", marginTop: 18 }}>この版：{BUILT}　新しい版は自動で入ります</div>
      </div>
      {ask && (
        <div className="dialog"><div>
          今の記録はすべて消えます。やり直しますか。
          <div className="two"><button className="btn wh" onClick={() => setAsk(false)}>やめる</button><button className="btn rd" onClick={() => void reset().then(close)}>やり直す</button></div>
        </div></div>
      )}
    </div>
  );
}
