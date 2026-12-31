// public/data のファイルを、いる年だけ取り寄せる
import { yearLoader } from "../game/data";

export const years = yearLoader(async path => {
  const res = await fetch(`./data/${path}`);
  if (!res.ok) throw new Error("データを読み込めませんでした");
  return res.json();
});
