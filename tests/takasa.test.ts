// 画面の大きさと向き：縦に持っても横長のまま。同じ端末なら、縦でも横でも同じ大きさ
import { expect, test } from "vitest";
import { kimeru } from "../src/ui/takasa";

test("縦に持ったスマホでは、90度回して、横に持ったときと同じ大きさにする", () => {
  const yoko = kimeru({ w: 844, h: 390, coarse: true, left: 47, right: 47, angle: 90 }), tate = kimeru({ w: 390, h: 844, coarse: true, top: 47, bottom: 34 });
  expect([yoko.turn, tate.turn]).toEqual([false, true]);
  expect([tate.scale, tate.tall]).toEqual([yoko.scale, yoko.tall]);
  expect([yoko.l, yoko.r, tate.l, tate.r]).toEqual([47, 0, 47, 34]); // カメラのある端に字を置かない
  expect(kimeru({ w: 360, h: 640, coarse: true })).toMatchObject({ turn: true, tall: 474 }); // 9:16
});
test("PCの縦長の窓では回さない。幅に合わせる", () => {
  expect(kimeru({ w: 700, h: 900, coarse: false })).toMatchObject({ turn: false, scale: 700 / 844, tall: 600 });
  expect(kimeru({ w: 1280, h: 720, coarse: false }).scale).toBeCloseTo(1280 / 844);
});
