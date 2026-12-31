import { expect, test } from "vitest";
import { CONFIG } from "../src/config";
import names from "../src/data/names.json";
import { newName } from "../src/game/namae";
import { UNITS, allLines, hasVoice, partId, splitName, unitsOf } from "../src/game/voices";
import { RATE, faster, overlap, trim } from "../src/ui/sound/wave";
import list from "../voice/list.json";

// 声を止めている間は休み（ユーザーの指示）。voice/list.json は、声を入れるときに作り直す
test.skipIf(!CONFIG.koe)("声の一覧が、今の文と馬名に合っている（違うときは tools/voices.ts で作り直す）", () => {
  expect(list.units).toEqual(UNITS);
  expect(list.lines.map(l => l[0])).toEqual(allLines().map(l => l.id));
  expect(new Set(list.lines.map(l => l[0])).size).toBe(list.lines.length);
});
test("名前を1音ずつに分ける", () => {
  expect(unitsOf("ドウロヒョウシキ")).toEqual(["ド", "ウ", "ロ", "ヒョ", "ウ", "シ", "キ"]);
  expect(unitsOf("ヴィッキーァ")).toEqual(["ヴィ", "", "キ", "イ", "ア"]);
  for (let c = 0x30a1; c <= 0x30f4; c++) for (const u of unitsOf("ア" + String.fromCharCode(c))) expect(u === "" || UNITS.includes(u)).toBe(true);
});
test("速くしても高さが変わらず、長さだけ縮む", () => {
  const hz = (a: Float32Array) => { let n = 0; for (let i = 3001; i < a.length - 3000; i++) if (a[i - 1]! < 0 && a[i]! >= 0) n++; return (n * RATE) / (a.length - 6000); };
  const a = Float32Array.from({ length: RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 200 * i) / RATE)), b = faster(a, 1.35);
  expect(b.length / a.length).toBeCloseTo(1 / 1.35, 1);
  expect(Math.abs(hz(b) - 200)).toBeLessThan(6);
  expect(overlap([a, a], 100).length).toBe(a.length * 2 - 100);
  expect(trim(new Float32Array([...new Array(5000).fill(0), ...a, ...new Array(5000).fill(0)])).length).toBeLessThan(a.length + 1500);
});
test("架空馬の名前は、先に作った声だけで呼べる（前半と後半に分かれるか、1語で一覧にある）", () => {
  const ids = new Set(list.lines.map(l => l[0])), used = new Set<string>(); let k = 1; const r = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const n = newName(i % 2 === 0, used, r), two = splitName(n);
    expect(hasVoice(n), n).toBe(true);
    if (two) { expect(two.join("")).toBe(n); for (const hot of [false, true]) { expect(ids.has(partId("head", two[0], hot))).toBe(true); expect(ids.has(partId("tail", two[1], hot))).toBe(true); } }
  }
  expect(hasVoice("ドウロヒョウシキ")).toBe(false); // 人が付けた名前は、名付けのあとに作る
  expect(names.kata.length).toBeGreaterThan(0);
});
