# 一覧（hito.json）にいない史実の騎手の、乗れる年と、地方の騎手の印を、saigen から作る。使い方：python3 tools/kishu.py
import collections, glob, json, os
V = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."); JRA = set("東京 中山 京都 阪神 中京 新潟 福島 小倉 札幌 函館".split())
key = lambda s: s.replace(" ", "").replace("　", "")
LIST = {key(k["name"]): k["id"] for k in json.load(open(f"{V}/src/data/hito.json"))["kishu"]}
years = collections.defaultdict(set); all_ = collections.Counter(); local = collections.Counter()
for f in glob.glob(f"{V}/public/data/saigen/*.json"):
    for s in json.load(open(f)):
        for h in s["H"]:
            if h.get("j"): j = h["j"]; years[j].add(int(f[-9:-5])); all_[j] += 1; local[j] += s["R"]["course"] not in JRA
ex = {}
for j, y in sorted(years.items()):
    if key(j) in LIST: continue
    a, b = min(y), max(y); foreign = "・" in j or "." in j or "．" in j
    ex[j] = [sorted(y) if foreign else [a - 2, b + 2], 1 if local[j] / all_[j] > .5 else 0, 1 if foreign else 0]
chiho = sorted(LIST[key(j)] for j in years if key(j) in LIST and local[j] / all_[j] > .5)
json.dump({"hoka": ex, "chiho": chiho}, open(f"{V}/src/data/kishu-hoka.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(ex), len(chiho))
