from kane3 import *
import kane3
SD={3000:inv(10),8000:inv(22),15000:inv(31),30000:inv(40)}
P4={'今':mk(),'A':mk(cost=[700,2700,6200,18000,24000]),'B':mk(iku=5000),'C':mk(cut=.3),'D':mk(cost=[700,1700,5200,15000,20000],seri=SD)}
kane3.PLAN.update(P4)
def sell(p,g): # 子がGⅠを勝つ割合→セリの同じ強さの値段の6割
    q=sorted(p['seri']);return .6*float(np.exp(np.interp(inv(g),[p['seri'][a] for a in q],np.log(q))))
if __name__=='__main__':
    O={}
    with Pool(2) as pool:
        for nm,w,W,Q,z in pool.imap(job,[(n,w) for n in P4 for w in('セリ','配合','最高')]):O.setdefault(nm,{})[w]=(W,Q,z)
    for n,p in P4.items():
        a=[(c+p['iku'],int(life(PG[i],p['cut'])['mean']-c-p['iku'])) for i,c in enumerate(p['cost'])];b=[(q,round(life(mu)['g1']),int(life(mu)['mean']-q)) for q,mu in p['seri'].items()]
        print(n,'\n 配合',a,'\n セリ',b,'\n 売ると',[int(sell(p,h[3])-p['cost'][i]) for i,h in enumerate(H)],'\n',O[n]);O[n].update(hai=a,seri=b)
    json.dump(O,open('img/kane.json','w'),ensure_ascii=False)
