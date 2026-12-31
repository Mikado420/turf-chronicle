// 予定（次走のあとのレースと休養）：組む、週ごとに進む、出られなくなったら知らせる、路線とおまかせ
import { describe, expect, it } from "vitest";
import { ask, Tapes } from "../server/ask";
import { readAction } from "../server/check";
import { eligible, RACES, raceById } from "../src/core/calendar";
import { CONFIG } from "../src/config";
import { planOf } from "../src/game/koyomi";
import { choices } from "../src/game/next";
import { shutsuba } from "../src/game/shutsuba";
import { apply } from "../src/game/game";
import { ownerAt } from "../src/game/owner";
import { ROSEN } from "../src/game/rosen";
import { absWeek } from "../src/game/seed";
import { needsAnswer } from "../src/game/stable";
import type { World } from "../src/game/types";
import { stableView } from "../src/game/view";
import { isCondition, morenaoshi, omakase, rosenView, susumeYotei, yoteiView } from "../src/game/yotei";
import { openScene } from "../src/ui/scenes";

const start = (): { w: World; id: string } => {
  const w = openScene("愛馬")!.world!, h = Object.values(w.horses).find(x => x.ownerId === ownerAt(w).id && x.kind === "player" && x.records.some(r => r.place === 1))!;
  return { w, id: h.id };
};
/** n週あとから先で、間を gap 週以上あけて count 個の重賞 */
const some = (w: World, id: string, from: number, gap: number, count: number) => {
  const out: { id: string; ahead: number }[] = [];
  for (const c of choices(w, w.horses[id]!).filter(x => !isCondition(x.race.id)).sort((a, b) => a.ahead - b.ahead)) if (c.ahead >= from && (!out.length || c.ahead - out[out.length - 1]!.ahead >= gap) && out.length < count) out.push({ id: c.race.id, ahead: c.ahead });
  return out;
};
const nextWeek = (w: World): World => { let x = apply(w, { type: "close" }); for (let i = 0; x.phase !== "prep" && i < 40; i++) x = apply(x, x.phase === "vote" ? { type: "run" } : x.phase === "race" ? { type: "shown" } : { type: "next" }); return x; };

describe("予定", () => {
  it("組んだとおりに並び、間隔と休養が出る", () => {
    const { w, id } = start(), [a, b, c] = some(w, id, 3, 6, 3);
    const x = apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id, rest: 3 }, { id: c!.id }], mato: c!.id }), v = yoteiView(x, id);
    expect(v.rows.map(r => [r.race.id, r.ahead, r.rest, r.mato])).toEqual([[a!.id, a!.ahead, 0, false], [b!.id, b!.ahead, 3, false], [c!.id, c!.ahead, 0, true]]);
    expect(v.rows[1]!.gap).toBe(b!.ahead - a!.ahead - 1);
    expect(stableView(x).find(h => h.id === id)!.yotei!.map(r => r.id)).toEqual([a!.id, b!.id, c!.id]);
    expect(yoteiView(x, id, { next: b!.id }).rows.map(r => r.race.id)).toEqual([b!.id, c!.id]); // 次走を先へ変えると、その前の予定は外れる
  });
  it("入れられない予定は断る", () => {
    const { w, id } = start(), [a, b] = some(w, id, 3, 4, 2), go = (yotei: { id: string; rest?: number }[], next: string | null = a!.id) => () => apply(w, { type: "answer", horseId: id, next, yotei });
    expect(go([{ id: b!.id, rest: 26 }])).toThrow("休養");
    expect(go([{ id: "c1-t1600" }])).toThrow("入れられません");
    expect(go([{ id: a!.id }])).toThrow("1年先"); // 来年の同じレース
  });
  it("週が進むと、走ったあとに次の予定へ移り、休養が始まる", () => {
    let { w, id } = start();
    const [a, b] = some(w, id, 1, 7, 2);
    w = apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id, rest: 4 }] });
    for (let i = 0; i <= a!.ahead; i++) w = nextWeek(w);
    const h = w.horses[id]!;
    if (h.retired) return;
    if (h.kuzure) { expect(h.kuzure[0]!.id).toBe(b!.id); return; }
    expect(h.nextRace).toBe(b!.id); expect(h.yotei).toBeUndefined();
    expect(h.resting).toBe(true); expect(h.restUntil).toBeGreaterThanOrEqual(absWeek(w) + 4);
    expect(yoteiView(w, id).rows[0]!.rest).toBeGreaterThan(0);
  }, 60000);
  it("休みが明けないレースは外して、馬主に知らせる", () => {
    const { w, id } = start(), [a, b] = some(w, id, 3, 8, 2), x = structuredClone(apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id }] })), h = x.horses[id]!;
    x.answered = []; h.restUntil = absWeek(x) + a!.ahead + 2;
    susumeYotei(x, h);
    expect(h.nextRace).toBe(b!.id);
    expect(stableView(x).find(v => v.id === id)!.kuzure).toEqual([{ name: raceById(a!.id)!.name, why: "休みが明けていません" }]);
    expect(needsAnswer(x, id)).toBe(true);
    const y = apply(x, { type: "answer", horseId: id, next: b!.id });
    expect(y.horses[id]!.kuzure).toBeUndefined(); expect(needsAnswer(y, id)).toBe(false);
  });
  it("休養を入れても、明けたあとのレースは残る", () => {
    const { w, id } = start(), [a, b] = some(w, id, 5, 8, 2), x = apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id }] });
    expect(apply(x, { type: "rest", horseId: id, weeks: 3 }).horses[id]).toMatchObject({ nextRace: a!.id, yotei: [{ id: b!.id }] });
    const y = apply(x, { type: "rest", horseId: id, weeks: a!.ahead + 1 }); // 次走が休みと重なったら、残りの予定が次走になり、外れた分を知らせる
    expect(y.horses[id]!.nextRace).toBe(b!.id); expect(yoteiView(y, id).rows.map(r => r.race.id)).toEqual([b!.id]);
    expect(stableView(y).find(v => v.id === id)!.kuzure).toEqual([{ name: raceById(a!.id)!.name, why: "休養と重なりました" }]);
    expect(nextWeek(y).horses[id]!.kuzure?.some(k => k.why === "kyuyo") ?? false).toBe(false);
    const p = apply(x, { type: "pause", horseId: id }).horses[id]!;
    expect([p.nextRace, p.yotei]).toEqual([undefined, undefined]);
  });
  it("走り終えてから次の週までも、残りの予定は見えている", () => {
    const { w, id } = start(), [a, b, c] = some(w, id, 3, 6, 3), x = structuredClone(apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id }, { id: c!.id }] }));
    delete x.horses[id]!.nextRace;
    expect(yoteiView(x, id).rows.map(r => r.race.id)).toEqual([b!.id, c!.id]);
  });
  it("出走枠に入れなかった重賞は、黙って消さずに知らせて、次の予定へ移る", () => {
    const { w, id } = start(), [a, b] = some(w, id, 1, 6, 2), x = structuredClone(apply(w, { type: "answer", horseId: id, next: a!.id, yotei: [{ id: b!.id }] })), h = x.horses[id]!;
    x.races = [{ ...x.races[0]!, race: raceById(a!.id)!, entries: [] }];
    morenaoshi(x, h);
    expect(h.nextRace).toBe(b!.id); expect(h.kuzure).toEqual([{ id: a!.id, why: "waku" }]);
  });
  it("出走予定馬は、8週先までの名馬と、馬主の予定。隠している先の予定や、取りやめた馬は出ない", () => {
    const { w, id } = start(), abs = absWeek(w), near = [...planOf(w.year).races].filter(([, x]) => x.ids.some(i => w.horses[i] && !w.horses[i]!.retired)).map(([r, x]) => ({ race: raceById(r)!, ids: x.ids })).filter(x => x.race.week > w.week && eligible(w.horses[id]!, x.race, w.year)).sort((a, b) => a.race.week - b.race.week);
    const a = near.find(x => x.race.week - w.week <= CONFIG.yotei.meiba)!, z = near.filter(x => x.race.week - w.week > CONFIG.yotei.meiba).at(-1)!;
    const x = structuredClone(apply(w, { type: "answer", horseId: id, next: a.race.id, yotei: [{ id: z.race.id }] })), p = shutsuba(x, a.race.id, a.race.week - w.week, 0), q = shutsuba(x, z.race.id, z.race.week - w.week, 0);
    expect(p.rows.filter(r => r.kind === "meiba").map(r => r.id).sort()).toEqual(a.ids.filter(i => x.horses[i] && !x.horses[i]!.retired).sort());
    expect(p.rows.find(r => r.id === id)).toMatchObject({ kind: "jibun", ato: z.race.name }); expect([p.kimari, p.tooi]).toEqual([false, false]);
    expect([q.rows.map(r => r.id), q.tooi]).toEqual([[id], true]);
    expect(shutsuba(x, a.race.id, a.race.week - w.week, 1).rows.find(r => r.id === id)!.kind).toBe("hito");
    x.horses[id]!.paused = { from: 0, to: 0 }; expect(shutsuba(x, z.race.id, z.race.week - w.week, 0).rows).toEqual([]);
    const now = shutsuba(w, w.races[0]!.race.id, 0, 0); expect([now.kimari, now.rows.length]).toEqual([true, w.races[0]!.entries.length]);
    expect(p.rows.filter(r => r.kind === "meiba" && r.ato).every(r => { const n = RACES.find(y => y.name === r.ato)!; return ((n.week - w.week + 52) % 52) <= CONFIG.yotei.meiba; })).toBe(true);
    expect(ask({ world: x, no: 0, tapes: new Tapes() }, "shutsuba", [a.race.id, a.race.week - w.week])).toEqual(shutsuba({ ...x }, a.race.id, a.race.week - w.week, 0));
    expect(abs).toBe(absWeek(x));
  });
  it("路線の名前は、全部日程表にある", () => {
    const names = new Set(RACES.map(r => r.name));
    expect(ROSEN.flatMap(r => r.races).filter(n => !names.has(n))).toEqual([]);
  });
  it("路線とおまかせで組んだ予定は、そのまま入れられる", () => {
    const { w, id } = start(), list = rosenView(w, id);
    expect(list.length).toBeGreaterThan(2);
    for (const r of [...list, omakase(w, id)!]) {
      const x = apply(w, { type: "answer", horseId: id, next: r.next, yotei: r.list, rest: r.rest });
      expect(yoteiView(x, id).rows.length).toBe(r.list.length + 1);
      for (const p of yoteiView(x, id).rows) expect(eligible(x.horses[id]!, raceById(p.race.id)!, x.year + (x.week + p.ahead > 52 ? 1 : 0))).toBe(true);
    }
  });
  it("自分の路線を残して消せる", () => {
    const { w } = start(), ids = RACES.slice(0, 3).map(r => r.id), x = apply(w, { type: "rosen", name: "わたしの道", ids });
    expect(ownerAt(x).rosen).toEqual([{ name: "わたしの道", ids }]);
    expect(ownerAt(apply(x, { type: "rosen", drop: 0 })).rosen).toEqual([]);
  });
  it("サーバーに聞いても、同じ見通しが返る。ほかの人の馬は見られない", () => {
    const { w, id } = start(), [a, b] = some(w, id, 3, 6, 2), d = { next: a!.id, list: [{ id: b!.id, rest: 2 }] }, who = { world: w, no: 0, tapes: new Tapes() };
    expect(ask(who, "yotei", [id, d])).toEqual(yoteiView(w, id, d));
    expect(ask(who, "rosen", [id])).toEqual(rosenView(w, id));
    expect(ask(who, "omakase", [id])).toEqual(omakase(w, id));
    expect(() => ask({ ...who, no: 1 }, "yotei", [id])).toThrow();
    expect(() => ask(who, "yotei", [id, { list: "x" }])).toThrow();
  });
  it("端末から来た予定を確かめる", () => {
    expect(readAction({ type: "answer", horseId: "a", next: "r1", yotei: [{ id: "r2", rest: 4, x: 1 }], mato: null })).toEqual({ type: "answer", horseId: "a", next: "r1", yotei: [{ id: "r2", rest: 4 }], mato: null });
    expect(() => readAction({ type: "answer", horseId: "a", next: "r1", yotei: [{ id: 3 }] })).toThrow();
    expect(() => readAction({ type: "answer", horseId: "a", next: "r1", yotei: Array(20).fill({ id: "r2" }) })).toThrow();
  });
});
