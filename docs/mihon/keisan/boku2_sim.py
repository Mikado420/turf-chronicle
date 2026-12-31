# 牧場の1歳・2歳。1歳はセリと同じ強さ、2歳はすぐ走れる分だけ素質−0.7
from boku_sim import *
import json
def j(a):
    age,pr,d=a;rng=np.random.default_rng(11);R=[]
    for _ in range(10000):
        n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
        R.append(car(rng,LV(pr)+d+4*rng.standard_normal(),TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]),S0=int(rng.integers(22,46 if age==2 else 42))))
    e=np.array([earn(A) for A in R]);m=lambda c:100*float(np.mean([bool(c(A)) for A in R]))
    return age,pr,m(lambda A:any(x['g1'] and x['wins'] for x in A)),m(lambda A:any(x['js'] and x['wins'] for x in A)),float(np.median(e)),100*float(np.mean(e>=pr))
if __name__=='__main__':
    with Pool(2) as p:R=p.map(j,[(a,q,d) for q in(500,1000,3000) for a,d in((2,-.7),(1,0))])
    for r in R:print(*[round(x,1) for x in r])
    f=lambda g:'約%d%%'%round(g) if g>=1.5 else '1%ほど' if g>=.5 else '1%未満'
    json.dump([[f'{q:,}枚']+[f(next(r[2] for r in R if r[:2]==(a,q))) for a in(2,1)]+['%s枚'%format(int(round(next(r[4] for r in R if r[:2]==(2,q)),-2)),',')] for q in(500,1000,3000)],open('img/boku.json','w'),ensure_ascii=False)
