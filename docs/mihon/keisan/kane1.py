# お金の見直し：素質ごとの一生の稼ぎ（年ごと）を貯めておく
import io,contextlib,pickle,time
from multiprocessing import Pool
with contextlib.redirect_stdout(io.StringIO()):
    from boku_sim import *
def yr(A):
    Y={};k=0;due=0;hist=[]
    for x in A:
        p=PZ[x['G']] if x['G'] else CP[min(k,3)];due+=70*(x['gap'] or 28)/28;v=0
        if x['o']<=5:v=max(0,p*SH[x['o']-1]*.8-due);due=0
        k+=x['o']==1;Y[x['y']]=Y.get(x['y'],0)+v
    return Y
def j(a):
    pk,N=a;rng=np.random.default_rng(int(pk*100));R=[]
    for _ in range(N):
        n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
        A=car(rng,pk+rng.random()-.5,TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]),S0=int(rng.integers(22,42)))
        R.append((yr(A),max([x['y'] for x in A],default=0),sum(x['g1'] and x['wins'] for x in A),sum(x['js'] and x['wins'] for x in A),len(A),sum(x['wins'] for x in A)))
    return pk,R
if __name__=='__main__':
    t=time.time()
    with Pool(2) as p:D=dict(p.map(j,[(k,2000) for k in range(46,84)],chunksize=1))
    pickle.dump(D,open('kane1.pkl','wb'));print(round(time.time()-t))
    for k in range(54,80,3):
        s=np.array([sum(r[0].values()) for r in D[k]]);print(k,'平均',int(s.mean()),'中央',int(np.median(s)),'GⅠ%',round(100*np.mean([r[2]>0 for r in D[k]])),'年数',round(np.mean([r[1]+1 for r in D[k]]),1))
