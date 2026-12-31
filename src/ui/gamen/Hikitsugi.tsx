// 引き継ぎ：コードを見る・入れる。設定と最初の画面から開く
import { useState } from "react";
import { Gin, Ita } from "../bu";
import { online } from "../store";
import type { Net } from "../tsunagu";
import { Note, Red, Sub } from "./aiba-bu";

/** 「AB23-…」の16文字。ほかの字と長さはサーバーが確かめる */
const LONG = 24;

export function Hikitsugi({ net, onMoved }: { net: Net; onMoved: () => void }) {
  const mine = (net.no ?? -1) >= 0;
  const [open, setOpen] = useState(false), [again, setAgain] = useState(false), [code, setCode] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const send = (job: Promise<void> | undefined, then: () => void) => {
    if (!job) return;
    setBusy(true); setMessage("");
    job.then(then, (e: Error) => setMessage(e.message)).finally(() => setBusy(false));
  };
  const renew = () => send(online()?.newCode(), () => { setAgain(false); setOpen(true); });
  return (
    <>
      <Ita x={44} y={62} w={376} h={30} style={{ padding: "0 16px" }}><b>この端末のコード</b></Ita>
      <Gin x={44} y={100} w={376} h={56} style={{ justifyContent: "center", padding: 0 }}>
        {!mine ? <span className="f12">馬主になると、コードが出ます</span> : !net.code ? <span className="f12">この端末に残っていません。作り直してください</span>
          : <b className="n" style={{ fontSize: 26, letterSpacing: ".04em", userSelect: open ? "text" : "none" }}>{open ? net.code : "●●●●-●●●●-●●●●-●●●●"}</b>}
      </Gin>
      <Note x={44} y={164} w={376} h={66}><div style={{ whiteSpace: "normal" }}><b className="kin">コードは、人に見せないでください。</b><br /><span className="f12">知っている人は、あなたの馬主をそのまま使えます。画面の写真にも写さないでください。</span></div></Note>
      {again ? <>
        <Note x={44} y={238} w={376} h={36}><span className="f12">作り直すと、前のコードは使えなくなります。</span></Note>
        <Sub x={44} y={284} w={184} onClick={() => setAgain(false)}>やめる</Sub>
        <Sub x={236} y={284} w={184} disabled={busy} onClick={renew}>作り直す</Sub>
      </> : <>
        <Sub x={44} y={284} w={184} disabled={!mine || busy} onClick={() => (net.code ? setAgain(true) : renew())}>コードを作り直す</Sub>
        <Sub x={236} y={284} w={184} disabled={!net.code} onClick={() => setOpen(!open)}>{open ? "隠す" : "コードを見る"}</Sub>
      </>}

      <Ita x={440} y={62} w={360} h={30} style={{ padding: "0 16px" }}><b>前の端末のコードを入れる</b></Ita>
      {mine ? <Note x={440} y={100} w={360} h={66}><span className="f12">この端末は、もう馬主を登録しています。コードは、新しく使う端末の「引き継ぎ」で入れてください。</span></Note> : <>
        <Gin x={440} y={100} w={360} h={56} style={{ padding: "0 14px" }}>
          <input className="f20 n" aria-label="引き継ぎコード" value={code} maxLength={LONG} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="16文字のコード" onChange={e => setCode(e.target.value)} />
        </Gin>
        <Note x={440} y={164} w={360} h={66}><span className="f12">引き継ぐと、前の端末では遊べなくなります。自分のコードだけを入れてください。</span></Note>
        <Red x={440} y={282} w={404} disabled={busy || !code.trim()} onClick={() => send(online()?.move(code.trim()), onMoved)}>{busy ? "確かめています…" : "この端末へ引き継ぐ"}</Red>
      </>}
      {message && <Ita x={222} y={340} w={400} h={32} style={{ justifyContent: "center" }}><span className="f12">{message}</span></Ita>}
    </>
  );
}
