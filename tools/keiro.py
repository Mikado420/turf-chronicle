"""史実の馬の毛色を、Wikipedia日本語版の「競走馬」の表の「色」から作る → src/data/coats.json
使い方: python3 tools/keiro.py pages.json ko.json --kaku   （ko.json は {pages:{記事名:全文}}。記事のない名牝は、子の記事の血統表の「|m = 名前 年 毛色」から拾う。pages.json は {馬の名前:{title,text}}。取るときは間をあけ、断られたら retry-after を守る）
同じ名前の別の馬を拾わないよう、生まれ年が meiba.json・hinba.json と合うもの、記事名が馬の名前と同じもの（転送で子の記事を拾わないため）だけを使う"""
import json, re, sys
D = "src/data/"
J = lambda f: json.load(open(D + f, encoding="utf8"))
P = json.load(open(sys.argv[1], encoding="utf8")); M, H, S, OLD = J("meiba.json"), J("hinba.json"), J("shuboba.json"), J("coats.json")
born = {h["name"]: h.get("born") for h in H}; born.update({m["name"]: m["born"] for m in M})
for x in S["kaigai"] + S["nihon"]: born.setdefault(x["name"], None)
KO = json.load(open(sys.argv[2], encoding="utf8"))["pages"].values() if len(sys.argv) > 2 and sys.argv[2].endswith(".json") else []
KE = re.compile("青鹿毛|黒鹿毛|栃栗毛|鹿毛|栗毛|青毛|芦毛|白毛")
out, nashi, chigau, kawari = {}, [], [], []
for n, b in born.items():
    t = (P.get(n) or {}).get("text") or ""; k = re.search(r"\{\{\s*競走馬", t)
    if not k or re.sub(r"\s*\(.*", "", P[n]["title"]).replace("ユ", "ュ") != n.replace("ユ", "ュ"):
        c = {KE.search(x)[0] for t in KO for x in re.findall(r"\n\|\s*m\s*=[^\n]*" + re.escape(n) + r"[^\n]*", t) if KE.search(x)}
        if len(c) == 1: out[n] = c.pop()
        else: nashi.append((n, c) if c else n)
        continue
    t = t[k.start():]; c = re.search(r"\|\s*(?:毛)?色\s*=([^\n]*)", t); c = c and KE.search(c[1]); y = re.search(r"\|\s*生(?:年月日)?\s*=([^\n]*)", t); y = y and re.search(r"(1[89]\d\d|20\d\d)", y[1])
    if not c: nashi.append(n); continue
    if b and y and int(y[1]) != b: chigau.append((n, b, int(y[1]), c[0], P[n]["title"])); continue
    out[n] = c[0]
for n, c in OLD.items():
    if n not in out: out[n] = c
    elif out[n] != c: kawari.append((n, c, out[n]))
print("馬", len(born), "分かった", len(out), "分からない", len(nashi), "生まれ年が違う", len(chigau)); print("前の表と違う", kawari); print("生まれ年が違う", chigau)
print("名馬で分からない", [m["name"] for m in M if m["name"] not in out]); print("ほかで分からない", [n for n in nashi if n not in {m["name"] for m in M}])
if "--kaku" in sys.argv: json.dump(dict(sorted(out.items())), open(D + "coats.json", "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
