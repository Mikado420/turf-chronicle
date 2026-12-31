def before(gap,n,add=33,start=5):
    f=start;o=[]
    for i in range(n):
        o.append(round(f));f=min(100,f+add)
        for w in range(gap): f=max(0,f-(4 if w<2 else 8))
    return o
if __name__=='__main__':
    for g in (2,3,4,5,6,8): print('中%d週'%(g-1),before(g,6))
    print('GⅠ3連戦(中3,中3週) 激走つき',before(4,3,add=43)); print('秋古馬三冠 天皇賞→JC4週→有馬4週, 楽に',before(4,3,add=36))
