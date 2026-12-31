// ニュース：話題12種類、1週の本数、文のくずれ、同じ文のくり返し、見出しと本文、引退の理由
import { expect, test } from "vitest";
import "../tools/files";
import { playWeek, start } from "../tools/player";
import { fudeOf } from "../src/game/fude";
import { noticeItem } from "../src/game/kiji";
import type { NewsArticle, World } from "../src/game/types";

const KIND = ["結果", "展望", "愛馬", "引退", "対決", "馬主", "馬券", "番付", "記録", "血統", "名勝負", "海外"];
const bodyOf = (a: NewsArticle) => (typeof a.body === "string" ? [a.body] : a.body);

test("1年分のニュースを読んで、本数・話題・文がくずれない", () => {
  let w: World = start(3); const cats = new Set<string>(), all: string[] = [];
  for (let i = 0; i < 60; i++) {
    w = playWeek(w, "上手");
    const x = w.news!.at(-1)!, n = x.articles.length;
    expect(n, `${x.year}-${x.week}`).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(12);
    const said = new Set<string>();
    for (const a of x.articles) {
      cats.add(a.cat); expect(KIND, a.title).toContain(a.cat);
      const t = bodyOf(a).join("");
      all.push(a.title, t);
      expect(t.length, a.title).toBeGreaterThan(40);
      for (const s of t.split("。").filter(s => s.length > 24)) { expect(said.has(s) ? `${a.title}：${s}` : "", "同じ号で同じ文").toBe(""); said.add(s); }
      // 展望の見出しに出る馬は、本文にも出る
      if (a.cat === "展望") for (const r of (a.rows ?? [])) if (a.title.includes(r[3])) expect(t, a.title).toContain(r[3]);
    }
  }
  const text = all.join("\n");
  expect(text).not.toMatch(/undefined|NaN|null|。。|、。|。、|さんのさん|差差|はは|をを|（）|\[object/);
  for (const k of ["結果", "展望", "愛馬", "番付", "名勝負"]) expect([...cats]).toContain(k);
}, 200000);

test("ケガで引退した愛馬は、理由も書く", () => {
  let w: World = start(3);
  for (let i = 0; i < 12; i++) w = playWeek(w, "上手");
  const h = Object.values(w.horses).find(x => x.kind === "player" && x.records.length) ?? Object.values(w.horses).find(x => x.records.length)!;
  const a = noticeItem(w, { horseId: h.id, kind: "retire", name: "骨折" }, fudeOf(w))!;
  expect(a.cat).toBe("引退"); expect(a.title).toContain("骨折"); expect(bodyOf(a)[0]).toContain("骨折のため現役を引退する");
  expect(bodyOf(noticeItem(w, { horseId: h.id, kind: "retire" }, fudeOf(w))!)[0]).toContain("現役を引退した");
});
