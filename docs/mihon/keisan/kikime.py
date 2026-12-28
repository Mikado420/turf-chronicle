# 騎手と調教師の効き目。d＝レースの日に足す強さ（騎手）、t＝調教で伸びる分に足す強さ（調教師）、g＝GⅠの日だけ足す
import io,contextlib,json,time
from multiprocessing import Pool
with contextlib.redirect_stdout(io.StringIO()):
    from kane4 import SD,PG
    from boku_sim import *
s=inspect.getsource(aiba_h.career)
s=rp(s,'END=None):','END=None,D=0,DG=0):')
s=rp(s,'perf=x+7.84*rng.standard_normal()','perf=x+D+(DG if g==1 else 0)+7.84*rng.standard_normal()')
ns2=dict(aiba_h.__dict__);exec(s,ns2);cr=ns2['career']
def one2(a):
    mu,D,DG,T,N,sd=a;rng=np.random.default_rng(5);R=[]
    for _ in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
        R.append(cr(rng,mu+sd*rng.standard_normal(),train=3+T,TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]),D=D,DG=DG))
    m=lambda c:100*float(np.mean([bool(c(A)) for A in R]))
    e=np.array([earn(A) for A in R]);X=[x for A in R for x in A];gx=[x for x in X if x['g1']]
    return a,dict(g1=m(lambda A:any(x['g1'] and x['wins'] for x in A)),js=m(lambda A:any(x['js'] and x['wins'] for x in A)),win=100*np.mean([x['wins'] for x in X]),g1w=100*np.mean([x['wins'] for x in gx]) if gx else 0,e=float(e.mean()))
if __name__=='__main__':
    print('セリの素質',SD);t=time.time()
    L=[('3,000枚',SD[3000]),('15,000枚',SD[15000]),('最高の配合',PG[4])]
    J=[(mu,d,0,0,4000,4) for _,mu in L for d in(-.5,0,.5,1,1.5,2,3)]
    with Pool(2) as p:
        for a,r in p.imap(one2,J):print([n for n,m in L if m==a[0]][0],'+%.1f'%a[1],{k:round(v,1) for k,v in r.items()},flush=True)
    print(round(time.time()-t))
