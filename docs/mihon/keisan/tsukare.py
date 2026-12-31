import json,datetime,collections,numpy as np
R=json.load(open('dump/runs3.json'))
D=[]
for h,v in R.items():
    v=[r for r in v if r.get('m') and r.get('d') and r.get('n') and r.get('o')]
    v=sorted(v,key=lambda r:(r['y'],r['m'],r['d']))
    s=[]
    for r in v:
        try: s.append(1-(float(r['o'])-1)/max(1,float(r['n'])-1))
        except: s.append(np.nan)
    d=[datetime.date(r['y'],r['m'],r['d']) for r in v]
    for i in range(2,len(v)):
        # 前後4走の平均との差
        w=[s[j] for j in range(max(0,i-3),min(len(v),i+4)) if j!=i]
        g=(d[i]-d[i-1]).days/7
        n12=sum((d[i]-x).days<=84 for x in d[:i]);D.append((s[i]-np.nanmean(w),g,v[i-1].get('ds') or 0,s[i-1],n12,(v[i-1].get('go') or ''),v[i-1].get('mg') if isinstance(v[i-1].get('mg'),(int,float)) else np.nan,v[i].get('ds') or 0,v[i].get('wt') or 0))
A=np.array([[x[0],x[1],x[2],x[3],x[4],x[6]] for x in D],float);go=np.array([x[5] for x in D]);y=100*A[:,0];ok=~np.isnan(y);print('走数',ok.sum())
def show(n,m):
    m=m&ok;print(' ',n,m.sum(),'%.1f ±%.1f'%(np.nanmean(y[m]),np.nanstd(y[m])/max(1,m.sum())**.5))
g=A[:,1]
print('間隔');[show(n,(g>=a)&(g<b)) for n,a,b in(('中0〜1週',0,2.5),('中2週',2.5,3.5),('中3週',3.5,4.5),('中4〜5週',4.5,6.5),('7〜10週',6.5,10.5),('11〜20週',10.5,20.5),('21〜30週',20.5,30.5),('31週〜',30.5,999))]
print('直近12週の出走数（今回を除く）');[show(str(k),A[:,4]==k) for k in range(0,7)]
print('前走の距離（次が10週以内）');[show(n,(A[:,2]>=a)&(A[:,2]<b)&(g<10)) for n,a,b in(('〜1400',1,1401),('〜1800',1401,1801),('〜2200',1801,2201),('〜2600',2201,2601),('2601〜',2601,9999))]
print('前走の馬場（次が10週以内）');[show(k,(go==k)&(g<10)) for k in ("良","稍","重","不")]

print('前走の着差（激走=0.1秒以内の接戦か勝ち, 次が10週以内, 前走1〜3着）')
mg=np.abs(A[:,5]);top=(A[:,3]>.85)&(g<10);[show(n,top&(mg>=a)&(mg<b)) for n,a,b in(('0.0〜0.1秒',0,.15),('0.2〜0.4',.15,.45),('0.5〜',.45,9))]
wk=np.array([x[8] or np.nan for x in D],float)
# 夏 6〜8月、暑さ
