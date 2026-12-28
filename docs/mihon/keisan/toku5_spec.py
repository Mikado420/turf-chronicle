# 残り5特性：愛馬の一生のレースを書き出す（走りは toku5_run.mjs の本物の計算で）
from boku_sim import *
import inspect,json
s=inspect.getsource(aiba_h.career);s=rp(s,'END=None):','END=None):\n    SP=[]') ;s=rp(s,'A.append(dict(','SP.append([round(x,2),float(mu),n,sf,G or t+str(CD),int(g)]);A.append(dict(');s=rp(s,'t=q[0];L=q','t=q[0];CD=q[1];L=q');s=rp(s,'    return A','    return A,SP')
D=dict(aiba_h.__dict__);exec(s,D);cr=D['career'];rng=np.random.default_rng(31);RN={r['name']:r for r in RC};o=[]
while len(o)<2400:
    m=rng.choice([63,66,65],p=[.55,.2,.25]);n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
    A,SP=cr(rng,m+4*rng.standard_normal(),TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]))
    if len(A)<3:continue
    z=[]
    for x,mu,k,sf,G,g in SP:
        r=RN.get(G)
        if r:c=[r['course'],r.get('track'),r['distance']]
        else:c=[G[:2],{'中山2000':'inner','中山1200':'outer'}.get(G) if sf=='turf' else None,int(G[2:])]
        z.append([x,mu,k,sf,*c,g])
    o.append(z)
json.dump(o,open('/tmp/spec.json','w'),ensure_ascii=False);print(len(o),sum(map(len,o)))
