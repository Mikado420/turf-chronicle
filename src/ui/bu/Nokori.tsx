// 右上の残り時間。つないでいるときは押せる札になり、押すと「準備OK」、もう一度押すと取り消し。全員がOKなら、0になる前に始まる
import { canClose } from "../miru";
import { clock } from "../format";
import { dispatch, online, useStore } from "../store";

/** 札にできるか（つないでいて、準備の間で、今週は見るだけでない人） */
export const useFuda = (left?: number): boolean => { const { net } = useStore(); return left !== undefined && left < Infinity && !!net && net.phase === "prep" && !net.kansen; };
export const okText = (done: boolean): string => (done ? "✓ OK" : "OK？");

export function Nokori({ left }: { left: number }) {
  const { world, net } = useStore(), fuda = useFuda(left), me = world?.owners[0];
  if (!fuda) return <><span className="f12 g sp">残り</span><b className="n kin" style={{ fontSize: 24, marginLeft: 8 }}>{clock(left)}</b></>;
  const done = net!.done, all = [done, ...(net!.others ?? []).filter(o => !o.miru).map(o => o.ok)], n = all.filter(Boolean).length;
  return (
    <button type="button" className={`okfuda osu${done ? " on" : ""}`} aria-pressed={done} aria-label={`準備OK　残り${clock(left)}　${all.length}人のうち${n}人がOK`} data-oto={done ? "modoru" : "none"}
      disabled={!done && !(world && me && canClose(world, me))} onClick={() => (done ? online()?.ready(false) : dispatch({ type: "close" }))}>
      <i>{okText(done)}</i><b>{clock(left)}</b>
      {all.length > 5 ? <span className="nin">{n}/{all.length}</span> : <span className="ten">{all.map((ok, i) => <u key={i} className={ok ? "y" : ""} />)}</span>}
    </button>
  );
}
