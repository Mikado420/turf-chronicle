from kane2 import *
from multiprocessing import Pool
# 案：(配合の費用の作り方, 育成費, 取り分, セリの強さ[GⅠ%])
BASE=dict(seri={3000:LVs(3000),8000:LVs(8000),15000:LVs(15000),30000:LVs(30000)},cost=[700,1700,3200,9000,12000],iku=0,cut=0)
def mk(**k):d=dict(BASE);d.update(k);return d
UP={3000:inv(10),8000:inv(22),15000:inv(32),30000:inv(42)}
PLAN={'今':mk(),
'A 値上げ':mk(cost=[700,2700,6200,18000,24000]),
'B 育成費5000':mk(iku=5000),
'B 育成費3000':mk(iku=3000),
'C 取り分3割':mk(cut=.3),
'D セリ強く':mk(seri=UP),
'AD':mk(seri=UP,cost=[700,2700,6200,18000,24000]),
'BD3000':mk(seri=UP,iku=3000),
'E 値上げ+育成費3000':mk(cost=[700,2700,6200,14000,20000],iku=3000)}
PG=[inv(h[3]) for h in H]
def slots(js,g1): # 仮：重賞1勝・3勝、GⅠ1勝・3勝・6勝で1頭ずつ増える
    return 1+(js>=1)+(js>=3)+(g1>=1)+(g1>=3)+(g1>=6)
def run(rng,pl,way,Y=20):
    m=3000;act=[];pipe=[];js=g1=0;W=[];G1=[];J=[];first=True
    def buy(y,mu,cost,delay,cut):
        nonlocal m;m-=cost;r=draw(rng,mu);pipe.append((y+delay,r,cut))
    buy(0,LVs(3000)-.7,2500,0,0)
    for y in range(Y):
        m+=2400
        act+= [(s,r,c) for s,r,c in pipe if s<=y];pipe=[p for p in pipe if p[0]>y]
        for s,r,c in act:
            v=r[0].get(y-s,0);m+=v*(1-c)
            yrs=max(1,r[1]+1)
            if y-s<yrs: # 勝ち星は現役の年に均等に置く
                g1+=r[2]/yrs;js+=r[3]/yrs
        act=[a for a in act if y-a[0]<a[1][1]]
        n=slots(js+1e-9,g1+1e-9);delay=1 if way=='セリ' else 2
        soon=sum(1 for a in act if y+delay-a[0]<=a[1][1])+len(pipe)
        k=0
        while soon<n and k<3:
            if way=='セリ':
                q=[p for p in S if p<=m*.8]
                if q:buy(y,pl['seri'][q[-1]],q[-1],1,0)
                elif m>=1000 and not pipe:buy(y,LVs(max(500,min(3000,m*.8)))-.7,min(3000,m*.8),1,0)
                else:break
            else:
                mx=2 if way=='配合' else 4
                ok=[i for i in range(mx+1) if pl['cost'][i]+pl['iku']<=m*.8 and (i<2 or g1>=1 or i>2)]
                if ok:i=ok[-1];buy(y,PG[i],pl['cost'][i]+pl['iku'],2,pl['cut'])
                elif m>=1000 and not pipe and not act:buy(y,LVs(max(500,min(3000,m*.8)))-.7,min(3000,m*.8),1,0)
                else:break
            soon+=1;k+=1
        m=max(m,500);W.append(m);G1.append(g1)
    return W,G1
def job(a):
    nm,way=a;rng=np.random.default_rng(9);R=[run(rng,PLAN[nm],way) for _ in range(1200)]
    W=np.array([r[0] for r in R]);Q=np.array([r[1] for r in R]);return nm,way,[int(np.median(W[:,i])) for i in(4,9,14,19)],[round(float(np.median(Q[:,i])),1) for i in(4,9,19)],round(100*float(np.mean(W[:,9]<3000)))
if __name__=='__main__':
    print('案 道 手持ち5,10,15,20年目 GⅠ勝ち5,10,20年目 10年目に3000枚未満%')
    with Pool(2) as p:
        for r in p.imap(job,[(n,w) for n in PLAN for w in('セリ','配合','最高') if not(w=='セリ' and n not in('今','D セリ強く'))]):print(*r,flush=True)
    for n,p in PLAN.items():
        print(n,[(c+p['iku'],int(life(PG[i],p['cut'])['mean']-c-p['iku'])) for i,c in enumerate(p['cost'])],[(q,int(life(mu)['mean']-q)) for q,mu in p['seri'].items()])
