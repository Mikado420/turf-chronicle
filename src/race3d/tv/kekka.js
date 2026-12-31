// 愛馬の結果の画面の背景：そのレースの競馬場・天気・時間帯で、勝った愛馬が駆け抜ける1枚（2026-12-28 午後。圧縮後のコードから書き戻した）
import { setMonth } from "./kisetsu.js"; import { hidePost } from "./naoshi.js"; import { weather } from "./tenki.js"; import { still, kyaku } from "./mae.js";
const { st } = window.CK;
/** o:{race,month,going,horse,px,v,ph,w}。返すのは空の名前 */
export function kekka(o) {
  setMonth(o.month); st.setRace({ race: o.race, month: o.month, going: o.going, horses: [o.horse], sel: 0 }); const name = weather(st, o.race, o.month, o.going);
  st.lv = 0; st.px = 0; st.setPixels(o.px ?? 2); hidePost(st); st.goalN.place(o.race); st.boardN?.place(); kyaku();
  const s = 26, d = 6; still({ mob: true, tuft: .55, horses: [{ i: 0, s, d, v: o.v ?? 12.5, ph: o.ph ?? .3 }], cam: [s + 7.2, d - 6.4, 1.45], at: [s + .1, d, 1.62], shift: st.tk.c.dir > 0 ? 1.5 : 1.12, w: o.w ?? 5.8, dof: "win", near: 3 }); return name;
}
