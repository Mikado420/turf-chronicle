"""史実の馬のマーキング → src/data/shirushi.json   使い方: python3 tools/shirushi.py
出どころは2つ。KIROKU=Wikipedia日本語版の記事にある公式の特徴（「斑」の欄）か本文の記述、tools/legends/shirushi.tsv=同じ記事の写真（739頭のうち、見えやすい順に282頭）を1頭ずつ見て読んだもの。
値は「顔・左前・右前・左後・右後」の5字。顔 0なし1星2大きな星3細い流星4流星5大流星6三日月、脚 0なし1小白2半白3長白、- は分からない（馬の番号から決まる）"""
import csv, json
D = "src/data/"; names = {m["name"] for m in json.load(open(D + "meiba.json", encoding="utf8"))}; coats = json.load(open(D + "coats.json", encoding="utf8"))
KIROKU = {"シンボリルドルフ": "60020", "テンポイント": "42000", "トウショウボーイ": "-0001", "ミホノブルボン": "40002", "ナリタブライアン": "30000", "マヤノトップガン": "53230", "メイショウサムソン": "50102", "バンブトンコート": "-0020", "メリーナイス": "52222", "ヤエノムテキ": "52222", "ダイナマイトダディ": "52222", "イシノサンデー": "52222", "カツトップエース": "52222",
          "ダイナガリバー": "5----", "ファイトガリバー": "5----", "ヤマノシラギク": "5----", "ビンゴガルー": "2----", "サトノダイヤモンド": "2----", "ハギノトップレディ": "4----", "ベガ": "2----", "サンエイソロン": "10020"}
out = {}
for n, *v, k in csv.reader(open("tools/legends/shirushi.tsv", encoding="utf8"), delimiter="\t"):
    if n in names and coats.get(n) not in ("芦毛", "白毛") and len(v) == 5 and set(v) != {"-"}: out[n] = "".join(v)
for n, v in KIROKU.items():  # 公式の記録を先に、分からない所だけ写真で埋める
    assert n in names, n; old = out.get(n, "-----"); out[n] = "".join(a if a != "-" else b for a, b in zip(v, old))
assert all(len(v) == 5 and v[0] in "-0123456" and set(v[1:]) <= set("-0123") for v in out.values())
json.dump(dict(sorted(out.items())), open(D + "shirushi.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "頭　全部分かる", sum("-" not in v for v in out.values()), "　顔が分かる", sum(v[0] != "-" for v in out.values()))
