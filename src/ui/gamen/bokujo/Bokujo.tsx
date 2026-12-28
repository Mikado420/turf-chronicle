// 牧場の入口と、画面の切り替え
import { useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, nameOfHorse, retiredView, waitingView } from "../../../game/bokujo-gamen";
import { mareView, coltView } from "../../../game/bokujo-view";
import { monthAt } from "../../../game/koyomi";
import { mareCount } from "../../../game/seisan";
import { FACILITIES, type World } from "../../../game/types";
import { Ita, Kirikae, Wa } from "../../bu";
import type { EName } from "../../bu/e";
import { faceOf } from "../../bu/keiro";
import { Sub } from "../aiba-bu";
import { Haigo } from "./Haigo";
import { Hinba } from "./Hinba";
import { Intai, Shisetsu } from "./Hoka";
import { Kau } from "./Kau";
import { Nyukyu } from "./Nyukyu";
import { owner, Screen, Telop, useBasho, type BokuView, type BP } from "./parts";
import { Seri, Shitami } from "./Seri";
import { Waka } from "./Waka";

const B = CONFIG.bokujo;

function Top({ world, left, go, onBack }: BP & { onBack: () => void }) {
  const me = owner(world), offers = me.market, colts = coltView(world), mares = mareView(world);
  const age = (list: { age: number }[], n: number) => list.filter(c => c.age === n).length;
  const offerAge = (n: number) => offers.filter(x => world.year - x.horse.birthYear === n).length;
  const ready = colts.filter(c => c.ready && !c.name).length, built = FACILITIES.filter(f => me.facilities[f] > 0).length;
  const rows: [BokuView, string, string, EName, boolean][] = [
    ["kau", "馬を買う", `1歳${offerAge(1)}頭、2歳${offerAge(2)}頭`, "coin", false],
    ["waka", "若駒", ready ? `入厩を待つ馬 ${ready}頭` : `1歳${age(colts, 1)}頭、当歳${age(colts, 0)}頭`, "ko", false],
    ["hinba", "繁殖牝馬", `${mareCount(me)}頭まで　いま${mares.length}頭`, "ko", false],
    ["haigo", "配合", monthAt(world.week) === B.breedMonth ? "今が種付けの時期" : `次は${B.breedMonth}月`, "wa", false],
    ["shitami", "セリ", world.seri ? "今週が開催" : `次は${B.seri.month}月${B.seri.weekNo}週`, "tsuchi", !world.seri],
    ["shisetsu", "施設", `${FACILITIES.length}つのうち${built}つ`, "koya", false],
  ];
  const young = waitingView(world).find(c => c.age === 0) ?? waitingView(world)[0];
  const dam = young && nameOfHorse(world, world.owners[0]?.colts?.[young.index]?.horse.damId);
  const mare = mares.find(m => m.name === dam) ?? mares[0];
  const face = young ? faceOf(young.coatName) : undefined;
  const bg = useBasho("./gamen/bg_boku.jpg", world, "boku", mare ? coatOf(world, mare.id) : "鹿毛", young?.coatName ?? "栗毛");
  return (
    <Screen bg={bg} title="牧場" titleW={168} onBack={onBack} medals={me.medals} left={left}>
      <Sub x={222} y={16} w={130} h={32} disabled={!retiredView(world).length} onClick={() => go("intai")}>引退した愛馬</Sub>
      {rows.map(([v, label, state, d, off], i) => (
        <Ita key={v} x={490} y={62 + i * 53} w={310} h={40} className="go krow" disabled={off} onClick={() => go(v)}><b className="t">{label}</b><span className="f12 g">{state}</span></Ita>
      ))}
      {rows.map(([v, , , d], i) => <Wa key={v} x={468} y={58 + i * 53} r={48} d={d} />)}
      {(young || mare) && <Telop name={mare?.name ?? young!.label} right={mare ? `繁殖牝馬　${mare.age}歳` : young!.sex}
        under={young && `${young.age === 0 ? "今年の仔" : "牧場の若駒"}　${young.sex}　父 ${young.sire}`} im={face?.im} src={face?.src} />}
    </Screen>
  );
}

export function Bokujo({ world, left, page, onBack, aiba }: { world: World; left: number; page?: BokuView; onBack: () => void; aiba: (horseId: string) => void }) {
  const [view, setView] = useState<BokuView>(() => page ?? (waitingView(world).some(c => !c.name && world.year >= c.year && monthAt(world.week) >= 6) ? "nyukyu" : "top"));
  const [dam, setDam] = useState<string>();
  const p: BP = { world, left, go: (v, id) => { setDam(id); setView(v); }, aiba };
  const body = view === "kau" ? <Kau {...p} />
    : view === "waka" ? <Waka {...p} />
    : view === "nyukyu" ? <Nyukyu {...p} />
    : view === "hinba" || view === "ranch" || view === "meihin" ? <Hinba {...p} tab={view} />
    : view === "haigo" ? <Haigo {...p} dam={dam} />
    : view === "shitami" ? <Shitami {...p} />
    : view === "seri" ? <Seri {...p} />
    : view === "shisetsu" ? <Shisetsu {...p} />
    : view === "intai" ? <Intai {...p} />
    : <Top {...p} onBack={onBack} />;
  return <Kirikae id={view === "ranch" || view === "meihin" ? "hinba" : view}>{body}</Kirikae>;
}
