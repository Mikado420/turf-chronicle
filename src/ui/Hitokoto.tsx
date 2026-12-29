// 友達どうしだけに見える一言（予想とニュース）。自分と友達の言葉を並べ、決まった言葉か自由入力で書く。空で送ると消える
import { useState } from "react";
import { CONFIG } from "../config";
import { online, useStore } from "./store";

const chip = { border: "1px solid #8a939d", borderRadius: 4, background: "#fff", color: "#171c26", font: "inherit", fontSize: 12, padding: "4px 8px" } as const;

export function Hitokoto({ k }: { k: string }) {
  const { net } = useStore(), [open, setOpen] = useState(false), [text, setText] = useState("");
  if (!net?.tomo || net.no === undefined || net.no < 0) return null;
  const list = net.tomo.koto.filter(x => x.k === k), mine = list.find(x => x.no === net.no)?.text;
  const send = (t: string) => { online()?.tomo({ op: "koto", k, text: t }); setOpen(false); setText(""); };
  return (
    <div style={{ fontSize: 12, lineHeight: "18px", marginTop: 6 }}>
      {list.map(x => <div key={x.no}><b>{x.no === net.no ? "自分" : net.names?.[x.no]}</b>　{x.text}</div>)}
      {!open && <button type="button" style={chip} onClick={() => { setOpen(true); setText(mine ?? ""); }}>{mine ? "一言を直す" : "一言を書く"}</button>}
      {open && <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {CONFIG.hitokoto.map(w => <button key={w} type="button" style={chip} onClick={() => send(w)}>{w}</button>)}
        <input aria-label="一言" value={text} maxLength={CONFIG.server.koto} placeholder={`${CONFIG.server.koto}文字まで`} onChange={e => setText(e.target.value)} style={{ ...chip, width: "100%" }} />
        <button type="button" style={chip} disabled={!text.trim()} onClick={() => send(text)}>送る</button>
        {mine && <button type="button" style={chip} onClick={() => send("")}>消す</button>}
        <button type="button" style={chip} onClick={() => setOpen(false)}>やめる</button>
      </div>}
    </div>
  );
}
