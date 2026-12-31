// 2人を自動で動かす。画面に届いた物だけを見て、画面でできる操作を一通り送る（tests/futari.test.ts が使う）
import { monthAt } from "../src/game/koyomi";
import type { Tel } from "./heya";

const KANA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモ";
const NAME_NG = /名前|使え/;
/** 1人の遊び方。断られた理由は no に数える */
export class Hito {
  no: Record<string, number> = {};
  did: Record<string, number> = {};
  private named = 0;
  constructor(public tel: Tel, private head: string) {}
  private get p() { return this.tel.parts; }
  private async act(action: { type: string } & Record<string, unknown>): Promise<boolean> {
    const why = await this.tel.act(action);
    if (why) this.no[`${action.type}：${why}`] = (this.no[`${action.type}：${why}`] ?? 0) + 1; else this.did[action.type] = (this.did[action.type] ?? 0) + 1;
    return !why;
  }
  private name(): string { const n = this.named++; return `${this.head}${KANA[n % 35]}${KANA[Math.floor(n / 35) % 35]}`; }
  private ask = <T>(name: string, ...args: unknown[]) => this.tel.ask(name, ...args) as Promise<T>;

  /** 準備の間にすること */
  async junbi(): Promise<void> {
    const { state } = this.p, week = state!.week, first = week === 1 || monthAt(week) !== monthAt(week - 1), free = () => this.p.me!.free;
    for (const c of this.p.farm!.waiting.filter(x => !x.name)) await this.act({ type: "name", id: c.id, name: this.name() });
    if (this.p.stable!.length + this.p.farm!.waiting.filter(c => c.name).length < this.p.me!.slots) {
      const list = this.p.market!.offers.filter(x => x.age === 2 && !x.iru).map(x => ({ i: x.index, price: x.price })).filter(x => x.price <= free()).sort((a, b) => a.price - b.price);
      if (list[0]) await this.act({ type: "buy", offer: list[0].i, name: this.name() });
    }
    for (const h of [...this.p.stable!]) await this.sewa(h.id, first);
    if (first) await this.bokujo(state!.week);
    if (this.p.seri) await this.seri();
    for (const id of this.p.me!.cmLeft) { await this.ask("cm", id); await this.act({ type: "cmSeen", raceId: id }); }
    await this.kau();
  }
  private async sewa(id: string, first: boolean): Promise<void> {
    const h = () => this.p.stable!.find(x => x.id === id);
    if (h()!.paused) return void await this.act({ type: "resume", horseId: id });
    if (h()!.ask) await this.act({ type: "rest", horseId: id, weeks: h()!.ask!.weeks[0]! });
    if (!h() || h()!.resting) return;
    if (this.p.me!.needs.includes(id) || first) {
      const best = (await this.ask<{ race: { id: string } }[]>("recommend", id))[0];
      await this.act({ type: "answer", horseId: id, next: best?.race.id ?? null, ...(first && { policy: "aim" }) });
    }
    if (first) {
      const plan = await this.ask<{ race: { id: string } } | null>("planned", id), rows = (await this.ask<{ rows: { id: string; main: boolean }[] } | null>("riders", id, plan?.race.id))?.rows ?? [];
      if (rows[0] && !rows[0].main) await this.act({ type: "jockey", horseId: id, jockeyId: rows[0].id });
      if (!h()!.gear && h()!.starts > 2) await this.act({ type: "gear", horseId: id, gear: "シャドーロール" });
      for (const name of ["nextRows", "picks", "outlook", "titles", "trainers", "schedule", "horse"]) await this.ask(name, id);
    }
    for (const s of this.p.me!.skills) if (!(await this.ask<string>("skill", id, s))) { await this.act({ type: "skill", horseId: id, skill: s }); break; }
    if (this.p.state!.week === 51 && h()!.age >= 5 && h()!.roads?.[0]) await this.act({ type: "retire", horseId: id, road: h()!.roads![0]! });
  }
  private async bokujo(week: number): Promise<void> {
    const me = () => this.p.me!, colt = this.p.market!.offers.find(o => o.age === 1 && !o.iru && o.price * 3 <= me().free), mare = this.p.farm!.ranchMares.find(m => !m.iru);
    if (colt) await this.act({ type: "buy", offer: colt.index, name: "" });
    if (mare && this.p.farm!.mares.length < 2 && mare.price * 3 <= me().free) await this.act({ type: "buyMare", id: mare.id });
    const least = Object.entries(me().facilities).sort((a, b) => a[1] - b[1])[0]!;
    if (me().free > 6000) await this.act({ type: "build", facility: least[0] });
    await this.ask("boku");
    if (week === 17 || week === 18 || week === 21) for (const dam of this.p.farm!.mares.slice(0, 1)) {
      const book = await this.ask<Record<string, { fee?: number }>>("haigo", dam.id), studs = await this.ask<{ id: string; fee: number }[]>("stallions");
      const stud = studs.filter(s => book[s.id] && s.fee <= me().free / 4).sort((a, b) => b.fee - a.fee)[0];
      if (stud) await this.act({ type: "breed", sire: stud.id, dam: dam.id });
    }
    for (const name of ["dendo", "riderGoods"]) await this.ask(name);
    await this.ask("seiha", 1); await this.ask("yoso", this.p.state!.year); await this.ask("year", this.p.state!.year);
  }
  private async seri(): Promise<void> {
    const at = this.p.seri!.at, lot = this.p.seri!.lots[at];
    if (lot && !lot.own && !lot.done && lot.start * 3 <= this.p.me!.free) await this.act({ type: "bid", up: 500 });
  }
  /** 印と馬券。買い方は週ごとに変える */
  private async kau(): Promise<void> {
    const v = this.p.week!.filter(r => r.table && r.entries.length >= 8).at(-1), week = this.p.state!.week;
    if (!v) return;
    const top = [...v.entries].sort((a, b) => (a.odds?.pop || 99) - (b.odds?.pop || 99)).map(e => e.n - 1);
    await this.act({ type: "mark", raceId: v.race.id, n: top[0]!, mark: "◎" });
    await this.act({ type: "mark", raceId: v.race.id, n: top[1]!, mark: "○" });
    const [type, size] = ([["win", 1], ["place", 1], ["quinella", 2], ["exacta", 2], ["trio", 3], ["trifecta", 3]] as const)[week % 6]!;
    if (type === "trifecta") await this.ask("trifecta", v.race.id, [top.slice(0, 3)]);
    if (this.p.me!.free > 100) await this.act({ type: "bet", raceId: v.race.id, bets: [{ type, horses: top.slice(0, size), amount: 100 }] });
  }
  /** 結果のあと */
  async kekka(): Promise<void> {
    for (const g of (this.p.ledger as { got?: { horseId: string; titles: string[] }[] } | null)?.got ?? []) if (g.titles[0]) await this.act({ type: "title", horseId: g.horseId, name: g.titles[0] });
  }
  /** 思わぬ断り（名前の重なりなど、起きてよい物は除く） */
  get odd(): string[] { return Object.keys(this.no).filter(x => !NAME_NG.test(x)); }
}
