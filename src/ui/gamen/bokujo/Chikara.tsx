// 得意な力と気性のマーク：色の丸に、白い形。大きさをそろえ、光沢なし、細い縁

const kaku = (n: number, a: number, b: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, t = ((-90 + (180 / n) * i) * Math.PI) / 180; return `${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`; }).join("L")}Z`;
const OKORI = "M9.4 2.8C9.4 7 7 9.4 2.8 9.4M14.6 2.8C14.6 7 17 9.4 21.2 9.4M9.4 21.2C9.4 17 7 14.6 2.8 14.6M14.6 21.2C14.6 17 17 14.6 21.2 14.6";
/** 名前：形、丸の色、縁の色 */
const E: Record<string, [string, string, string]> = {
  スピード: ["M14 1.6 4.6 13.4H10.6L8.6 22.4 19.6 9.8H13.2L16.4 1.6Z", "#eba900", "#7d5200"], // 稲妻
  スタミナ: ["M12 21.2C4.4 15.6 1.9 11.7 1.9 8.1 1.9 5 4.2 2.9 7 2.9 9.1 2.9 10.9 4 12 5.9 13.1 4 14.9 2.9 17 2.9 19.8 2.9 22.1 5 22.1 8.1 22.1 11.7 19.6 15.6 12 21.2Z", "#23a35a", "#0b4f28"], // ハート
  瞬発力: [kaku(8, 11, 5.6), "#1c86d8", "#0b3d69"], // はじける
  根性: ["M12.6 1.4C13 5.6 19.4 8.3 19.4 14.4 19.4 19 16.2 22.5 12 22.5 7.8 22.5 4.6 19.1 4.6 14.8 4.6 11.7 6.2 9.6 7.8 7.9 8 9.9 8.8 11.2 10 11.9 9.6 8 10.4 4.2 12.6 1.4Z", "#e8501c", "#7c1f05"], // 炎
  パワー: ["M1.8 8.6H4.6V5.2H9V10.2H15V5.2H19.4V8.6H22.2V15.4H19.4V18.8H15V13.8H9V18.8H4.6V15.4H1.8Z", "#8a4bc0", "#3f1a63"], // ダンベル
};
/** 力の色と縁の色（ゲージもこの色にそろえる） */
export const chikaraIro = (x: string): [string, string] => [E[x]![1], E[x]![2]];
export function Chikara({ x, s = 22 }: { x: string; s?: number }) {
  const e = E[x], [d, c, f] = e ?? [OKORI, "#c4141f", "#5c0309"];
  return (
    <svg className="k-ch" viewBox="-5 -5 34 34" width={s} height={s} role="img" aria-label={e ? x : "気性が荒い"}>
      <circle cx="12" cy="12" r="15.6" fill={c} stroke={f} strokeWidth="1.4" />
      {e ? <path d={d} fill="#fff" /> : <path d={d} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
    </svg>
  );
}
