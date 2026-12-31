import sys,os,io,contextlib
os.chdir('/home/claude/work');sys.path.insert(0,'/home/claude/work')
with contextlib.redirect_stdout(io.StringIO()):
    from seri import *
from multiprocessing import Pool
def f(mu):
    rng=np.random.default_rng(int(mu*10));g=j=0;N=5000
    for _ in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));q='ある' if rng.random()<.3 else 'なし'
        A=career(rng,mu+4*rng.standard_normal(),TP=P5[n,q],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]))
        g+=any(x['g1'] and x['wins'] for x in A);j+=any(x['js'] and x['wins'] for x in A)
    return mu,round(100*g/N,1),round(100*j/N,1)
if __name__=='__main__':
    with Pool(2) as p:
        for r in p.imap(f,[61.5,62.5,63.5,64,64.5,65,65.5,66,66.5,67,67.5,68.5]):print(*r,flush=True)
