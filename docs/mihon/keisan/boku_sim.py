# 牧場の若い馬：値段・年齢・1勝済みごとの見込み
import io,contextlib,sys,inspect
from multiprocessing import Pool
with contextlib.redirect_stdout(io.StringIO()):
    import seri,aiba_h
    from seri import *
src=inspect.getsource(aiba_h.career)
def rp(s,a,b):
    assert a in s,a
    return s.replace(a,b)
src=rp(src,'END=None):','END=None,S0=None,W0=0):');src=rp(src,'last=None;A=[];wins=0;','last=None;A=[];wins=W0;wk=S0 if S0 is not None else wk;')
ns=dict(aiba_h.__dict__);exec(src,ns);car=ns['career']
def job(a):
    nm,pr,lo,hi,w0,sd=a;rng=np.random.default_rng(7);R=[];N=6000
    for _ in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
        R.append(car(rng,LV(pr)+sd*rng.standard_normal(),TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]),S0=int(rng.integers(lo,hi)),W0=w0))
    e=np.array([earn(A) for A in R]);f=lambda c:round(100*float(np.mean([bool(c(A)) for A in R])),1)
    return nm,pr,'未勝利で終わる',0 if w0 else f(lambda A:not any(x['wins'] for x in A)),'あと3勝以上',f(lambda A:sum(x['wins'] for x in A)>=3),'重賞',f(lambda A:any(x['js'] and x['wins'] for x in A)),'GⅠ',f(lambda A:any(x['g1'] and x['wins'] for x in A)),'稼ぎ中央',round(float(np.median(e)),-2),'元が取れる',round(100*float(np.mean(e>=pr)))
J=[('2歳',500,22,42,0,4),('2歳',3000,22,42,0,4),('3歳春 未出走',500,50,68,0,4),('3歳春 未出走',3000,50,68,0,4),('3歳春 1勝',1500,50,68,1,3),('3歳秋 1勝',1500,72,94,1,3),('3歳秋 1勝',1000,72,94,1,3),('2歳',1500,22,42,0,4)]
if __name__=='__main__':
    with Pool(2) as p:
        for r in p.imap(job,J):print(*r,flush=True)
