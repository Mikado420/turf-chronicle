import numpy as np
rng=np.random.default_rng(5);N=60000
# 1走あたりの率（ふつうの疲れ）、休養週(最短,最長)、引退の割合
K=[('筋肉痛・コズミ',.020,(2,4),0,99),('熱発',.012,(1,3),0,99),('ソエ',.030,(4,8),0,3.5),('裂蹄・挫跖',.012,(3,6),0,99),('骨折',.0145,(13,30),.18,99),('屈腱炎',.0090,(36,52),.57,99),('繋靭帯炎',.0015,(26,44),.5,99)]
def life(mul,gap): # gap=ふつうの間隔(週)
    age=np.full(N,2.6);runs=np.zeros(N);alive=np.ones(N,bool);cnt=np.zeros((N,len(K)),int);ret=np.zeros(N,int)-1;ten=np.zeros(N,bool);end=6.0
    for _ in range(60):
        a=alive&(age<end)
        if not a.any(): break
        runs+=a;wk=gap*rng.uniform(.6,1.4,N);hit=np.zeros(N,bool)
        for i,(n,p,(lo,hi),r,mx) in enumerate(K):
            q=p*mul*np.where(ten&(n=='屈腱炎'),3,1)*(age<mx);h=a&~hit&(rng.random(N)<q);hit|=h;cnt[:,i]+=h;wk=np.where(h,rng.uniform(lo,hi,N)+3,wk)
            x=h&(rng.random(N)<r);alive&=~x;ret[x]=i
            if n=='屈腱炎': ten|=h
        age=age+wk/52
    return runs.mean(),(cnt>0).mean(0),(ret>=0).mean(),cnt[:,4:].sum(1)
for nm,m,g in(('大事に使う',.5,9.5),('ふつう',1,8.5),('無理をさせる',2.2,6)):
    r,c,t,big=life(m,g);print(nm,'走数%.0f'%r,{k[0]:round(100*v) for k,v in zip(K,c)},'ケガで引退%.0f%%'%(100*t),'大きなケガを1度でも%.0f%%'%(100*np.mean(big>0)))
