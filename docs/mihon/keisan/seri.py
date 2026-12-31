from aiba_h import *
from seicho6 import P5
import math
W5=dict(zip(['早熟','早め','普通','遅め','晩成'],[.1,.2,.45,.17,.08]))
PT=[(500,57.5),(1000,59.5),(3000,63),(8000,65.3),(15000,66.4),(30000,67.6)]
LV=lambda p:float(np.interp(math.log(p),[math.log(a) for a,_ in PT],[b for _,b in PT]))
PZ={r['name']:r['prize1'] for r in RC};CP=[600,800,1200,1800];SH=[1,.4,.25,.15,.1]
def earn(A):
    s=0;k=0;due=0
    for x in A:
        p=PZ[x['G']] if x['G'] else CP[min(k,3)]
        due+=70*(x['gap'] or 28)/28
        if x['o']<=5:s+=max(0,p*SH[x['o']-1]*.8-due);due=0
        k+=x['o']==1
    return s
def one(rng,pr,sd=4):
    n=rng.choice(list(W5),p=list(W5.values()));g='ある' if rng.random()<.3 else 'なし'
    return career(rng,LV(pr)+sd*rng.standard_normal(),TP=P5[n,g],END=rng.choice([6,7,8,9],p=[.2,.3,.3,.2]))
if __name__=='__main__':
    rng=np.random.default_rng(3);print('値段 素質 GⅠ 重賞 稼ぎ真ん中 平均 元が取れる')
    for p in(500,1000,2000,3000,5000,8000,15000,30000):
        R=[one(rng,p) for _ in range(5000)];e=np.array([earn(A) for A in R])
        print(p,round(LV(p),1),round(100*np.mean([any(x['g1'] and x['wins'] for x in A) for A in R]),1),round(100*np.mean([any(x['js'] and x['wins'] for x in A) for A in R])),round(np.median(e),-2),round(e.mean(),-2),round(100*np.mean(e>=p)))
    f=lambda a,b:.5*math.erfc((LV(b)-LV(a))/(4*math.sqrt(2))/math.sqrt(2))
    print('逆転',[(a,b,round(100*f(a,b))) for a,b in((2000,5000),(3000,10000),(2000,10000),(3000,15000),(5000,20000))])
