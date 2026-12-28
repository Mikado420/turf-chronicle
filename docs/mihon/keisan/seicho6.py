from aiba_h import *
P5={}
for n,t,a,b in(('早熟',3.3,(.3,3.0),(1.3,1.7)),('早め',3.8,(.6,2.4),(1.8,1.4)),('普通',4.3,(.9,2.0),(2.2,1.2)),('遅め',5.1,(.8,1.9),(2.2,1.1)),('晩成',6.0,(.8,1.7),(2.0,1.0))):P5[n,'なし']=(t,)+a;P5[n,'ある']=(t,)+b
if __name__=='__main__':
    from seicho5 import go2,PRM
    W=dict(zip(['早熟','早め','普通','遅め','晩成'],[.1,.2,.45,.17,.08]));G={'なし':.7,'ある':.3};tot=0
    for n in W:
        v=sum(G[l]*go2(P5[n,l],1.5,6000) for l in G);tot+=W[n]*v;print(n,v.round(1))
    print('全体',tot.round(1))
    import io,contextlib
    with contextlib.redirect_stdout(io.StringIO()):
        from seicho2 import M,pl,H,hs,loss
    M2={'5つだけ':M['5つ(今)'],'3つ＋成長力':[pl(a,a+L,d) for a,L,d in PRM.values()],'5つ＋成長力':[pl(a,a+L,d) for a,L,d in P5.values()]}
    res=collections.defaultdict(list);rng=np.random.default_rng(0)
    for h in hs:
        a=np.array([z[0] for z in H[h]]);P=np.array([z[1] for z in H[h]]);R={m:[P-np.array([f(q) for q in a]) for f in L] for m,L in M2.items()}
        for _ in range(6):
            k=rng.random(len(a))<.5
            if k.sum()<5 or (~k).sum()<5:continue
            for m,L in R.items():
                b=min(L,key=lambda r:loss(r[k],np.median(r[k])));res[m].append(loss(b[~k],np.median(b[k])))
    print({m:round(float(np.mean(v)),4) for m,v in res.items()})
