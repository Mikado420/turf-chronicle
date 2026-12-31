import { describe, expect, it } from "vitest";
import { kinOf, MEIBA } from "../src/game/data";
import { crossesOf } from "../src/game/kettou";

const id = (name: string) => MEIBA.find(m => m.name === name)!.id;
const nameOf = (x?: string) => (x ? kinOf(x)?.name : undefined);

describe("史実の血統", () => {
  it("種牡馬になる名馬は、みな父が分かる。父は牡、母は牝", () => {
    for (const m of MEIBA) {
      const k = kinOf(m.id)!, sire = MEIBA.find(x => x.id === k.sireId), dam = MEIBA.find(x => x.id === k.damId);
      if (m.breed) expect(k.sireId, m.name).toBeTruthy();
      if (sire) expect([sire.sex, sire.born < m.born - 3], m.name).toEqual(["male", true]);
      if (dam) expect([dam.sex, dam.born < m.born - 3], m.name).toEqual(["female", true]);
    }
  });
  it("オルフェーヴルの父母と、父母の間のクロスはノーザンテースト 4×3", () => {
    const o = kinOf(id("オルフェーヴル"))!;
    expect([nameOf(o.sireId), nameOf(o.damId)]).toEqual(["ステイゴールド", "オリエンタルアート"]);
    expect(crossesOf(o.sireId!, o.damId!, kinOf)[0]).toMatchObject({ name: "ノーザンテースト", sire: 4, dam: 3, kind: "奇跡の血量" });
  });
  it("先祖をたどっても、自分には戻らない", () => {
    const go = (x: string | undefined, seen: string[]): void => { if (!x || seen.length > 9) return; expect(seen).not.toContain(x); const k = kinOf(x); go(k?.sireId, [...seen, x]); go(k?.damId, [...seen, x]); };
    for (const m of MEIBA) if (m.breed) go(m.id, []);
  });
});
