# お金の見直し：厩舎を20年動かして、手持ちとGⅠ勝ちを比べる
import pickle,json,numpy as np,sys
D=pickle.load(open('kane1.pkl','rb'));C=json.load(open('gaikoku/curve.json'));X=[c[0] for c in C];G=[c[1] for c in C]
inv=lambda p:float(np.interp(p,[4.2*2**-3,4.2*2**-1.5]+G,[56,59]+X)) # GⅠを勝つ割合→素質の平均
LVs=lambda p:float(np.interp(np.log(p),np.log([500,1000,3000,8000,15000,30000]),[57.5,59.5,63,65.3,66.4,67.6]))
def draw(rng,mu):
    k=int(np.clip(round(mu+4*rng.standard_normal()),46,83));L=D[k];return L[int(rng.integers(len(L)))]
def life(mu,cut=0,N=8000):
    rng=np.random.default_rng(1);R=[draw(rng,mu) for _ in range(N)];s=np.array([sum(r[0].values()) for r in R])*(1-cut)
    return dict(g1=100*np.mean([r[2]>0 for r in R]),mean=s.mean(),med=float(np.median(s)),s=s)
# 配合の4段：名前、種付け料、借り賃（牧場の牝馬は1頭あたりの買値の負担200）、子がGⅠを勝つ割合
H=[('手ごろな配合',500,200,12),('ふつうの配合',1500,200,18),('良い配合',3000,200,27),('名牝＋良い配合',3000,6000,36),('最高の配合',4000,8000,52)]
S=[3000,8000,15000,30000]
if __name__=='__main__':
    print('道 費用 GⅠ% 平均 中央 元が取れる 平均の利益')
    for p in [500]+S:l=life(LVs(p));print('セリ' if p>500 else '牧場',p,round(l['g1']),int(l['mean']),int(l['med']),round(100*np.mean(l['s']>=p)),int(l['mean']-p))
    for n,a,b,g in H:l=life(inv(g));c=a+b;print(n,c,round(l['g1']),int(l['mean']),int(l['med']),round(100*np.mean(l['s']>=c)),int(l['mean']-c))
