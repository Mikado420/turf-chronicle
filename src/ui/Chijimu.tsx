// 長い名前を、欄に入るまで字を横に縮めて1行で見せる（切らない）。欄に入る名前はそのまま
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import "./chijimu.css";

/** 名前。className・style は外の箱に付く */
export function Chijimu({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const e = box.current!, s = e.firstElementChild as HTMLElement;
    const f = () => { const a = e.clientWidth, w = s.offsetWidth; s.style.transform = a && w > a + 0.5 ? `scaleX(${(a / w).toFixed(4)})` : ""; };
    f();
    const ro = new ResizeObserver(f); ro.observe(e); ro.observe(s); // 書体があとから届いて、字の幅が変わることもある
    return () => ro.disconnect();
  }, [typeof children === "string" ? children : ""]); // 部品のときは、大きさの変化だけを見る
  return <span className={`chijimu ${className}`} style={style} ref={box}><span>{children}</span></span>;
}

/** よく知られた短い言い方のあるレース。せまい所で使う */
const MIJIKA: Record<string, string> = {
  ヴィクトリアマイル: "ヴィクトリアM", ジャパンダートクラシック: "ジャパンDC", JBCレディスクラシック: "JBCレディスC", マイルチャンピオンシップ: "マイルCS", 朝日杯フューチュリティS: "朝日杯FS", 阪神ジュベナイルF: "阪神JF",
  スパーキングレディーC: "スパーキングLC", アイビスサマーダッシュ: "アイビスSD", 兵庫チャンピオンシップ: "兵庫CS", 兵庫ジュニアグランプリ: "兵庫JG", 兵庫ゴールドトロフィー: "兵庫GT", ブリーダーズゴールドC: "ブリーダーズGC", サウジアラビアロイヤルC: "サウジアラビアRC",
  東京スポーツ杯2歳S: "東スポ杯2歳S", 北海道スプリントC: "北海道SC", アルゼンチン共和国杯: "アルゼンチン杯", 名古屋グランプリ: "名古屋GP", ダービー卿チャレンジT: "ダービー卿CT", レディスプレリュード: "レディスP", サマーチャンピオン: "サマーCh",
};
export const mijika = (name: string): string => MIJIKA[name] ?? name;
