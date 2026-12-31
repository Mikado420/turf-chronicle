import json,numpy as np
S=json.load(open('/tmp/res.json'));S=[[x for x in A if x] for A in S];S=[A for A in S if len(A)>=3];X=[x for A in S for x in A]
m=lambda c,Y=X:round(100*float(np.mean([bool(c(x)) for x in Y])),1);f=lambda c:round(100*float(np.mean([bool(c(A)) for A in S])),1)
cnt=lambda q,k:lambda A:sum(bool(q(x)) for x in A)>=k
print('平均着',np.mean([x['o'] for x in X]),'1着',m(lambda x:x['o']==1),'100と200の先頭が違う',sum((x['r100']==1)!=(x['r200']==1) for x in X),'詰まる5秒',m(lambda x:x['box']>=5),'直線先頭',m(lambda x:x['led']))
b=lambda x:x['box']>=5
print('ロケット',{(k,p):f(cnt(lambda x:x['r200']==1 and x['o']<=p,k)) for k in(1,2,3) for p in(1,2,3)})
print('割る',{(k,p):f(cnt(lambda x:b(x) and x['o']<=p,k)) for k in(1,2,3,4) for p in(1,2,3)})
def seq(q,k,cd):
    def g(A):
        n=0
        for x in A:
            if cd(x):
                n=n+1 if q(x) else 0
                if n>=k:return True
    return g
print('苦手',{(k,p):f(cnt(lambda x:b(x) and x['o']>=p,k)) for k in(3,4,5) for p in(8,10,12)},'続けて',{(k,p):f(seq(lambda x:x['o']>=p,k,b)) for k in(2,3,4) for p in(8,10)})
print('物見',{(k,p):f(cnt(lambda x:x['led'] and x['o']>=p,k)) for k in(1,2,3,4) for p in(2,3,4,5)})
print('もたれ',{(k,g):f(cnt(lambda x:x['o']>1 and x['gw']<=g,k)) for k in(2,3) for g in(.05,.08,.1,.12,.15)})
for n,a,c in(('逃げ',2.5,9),('先行',1.6,2.5),('差し',.75,1.6),('追込',-1,.75)):
    Q=[A for A in S if a<=A[0]['p']<c];h=lambda q:round(100*float(np.mean([bool(q(A)) for A in Q])))
    print(n,len(Q),'ロ',h(cnt(lambda x:x['r200']==1 and x['o']==1,2)),'割',h(cnt(lambda x:b(x) and x['o']<=2,2)),'苦',h(seq(lambda x:x['o']>=10,2,b)),'物',h(cnt(lambda x:x['led'] and x['o']>=4,2)),'も',h(cnt(lambda x:x['o']>1 and x['gw']<=.1,2)))
print('---')
o=lambda x:x['led'] and x['rm']>1
print('物見(4角で先頭でない)',{(k,p):f(cnt(lambda x:o(x) and x['o']>=p,k)) for k in(1,2,3,4) for p in(2,3,4)})
print('もたれ3着まで',{(k,g):f(cnt(lambda x:x['o']>1 and x['gw']<=g,k)) for k in(2,) for g in(.06,.07,.09,.1,.11)})
for n,a,c in(('逃げ',2.5,9),('先行',1.6,2.5),('差し',.75,1.6),('追込',-1,.75)):
    Q=[A for A in S if a<=A[0]['p']<c];h=lambda q:round(100*float(np.mean([bool(q(A)) for A in Q])))
    print(n,'苦3-10',h(cnt(lambda x:b(x) and x['o']>=10,3)),'物2-2',h(cnt(lambda x:o(x) and x['o']>=2,2)),'物3-2',h(cnt(lambda x:o(x) and x['o']>=2,3)),'物2-3',h(cnt(lambda x:o(x) and x['o']>=3,2)))
print('===')
B=lambda x:x['bump'] or x['by']
print('接触/走',m(B),'直線',m(lambda x:x['st']),'全部',{(k,p):f(cnt(lambda x:B(x) and x['o']>=p,k)) for k in(1,2) for p in(1,2,6)},'された側',{(k,p):f(cnt(lambda x:x['bump'] and x['o']>=p,k)) for k in(1,2) for p in(1,2,6)},'直線',{(k,p):f(cnt(lambda x:x['st'] and x['o']>=p,k)) for k in(1,2) for p in(1,2,4,6)})
for n,a,c in(('逃げ',2.5,9),('先行',1.6,2.5),('差し',.75,1.6),('追込',-1,.75)):
    Q=[A for A in S if a<=A[0]['p']<c];h=lambda q:round(100*float(np.mean([bool(q(A)) for A in Q])));print(n,'接触2回',h(cnt(B,2)),'直線1回',h(cnt(lambda x:x['st'],1)))
