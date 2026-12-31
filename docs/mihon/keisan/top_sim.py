import sys,os
sys.path.insert(0,'/home/claude/work/gaikoku')
from kd_sim import *
def h(mu):
    rng=np.random.default_rng(int(mu*100));g=j=m=0;N=6000;P=mu+4*rng.standard_normal(N)
    for i in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));q='ある' if rng.random()<.3 else 'なし'
        A=career(rng,P[i],TP=P5[n,q],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]))
        k=sum(x['g1'] and x['wins'] for x in A);g+=k>0;m+=k>=3;j+=any(x['js'] and x['wins'] for x in A)
    return mu,100*g/N,100*m/N,100*j/N,100*float(np.mean(P>=77))
if __name__=='__main__':
    X=[61,62,63,64,65,66,67,68,69,70,71]
    with Pool(2) as p:R=p.map(h,X)
    for r in R:print(*[round(float(v),1) for v in r])
    import json;json.dump([[float(v) for v in r] for r in R],open('/home/claude/work/gaikoku/curve.json','w'))
    G=np.array([r[1] for r in R]);inv=lambda p:float(np.interp(p,G,X));f=lambda mu:float(np.interp(mu,X,G))
    print('逆算',{p:round(inv(p),2) for p in(11,12,14,17,18,22,25,27,30)});print('セリ',{p:(round(LV(p),1),round(f(LV(p)),1)) for p in(1000,3000,5000,8000,15000,30000)})
