# 曲（オメガ・ケンタウリⅠ、1拍0.75秒）の拍にカットを合わせた版。5頭固定版：案3の声、せりふの間を実際の実況の続きで埋める。字幕と最後の一言も付け直す
import sys,os,subprocess,numpy as np
KOTO='ありがとうと、さよならと。';src=open('comp9.py').read().split("if __name__")[0];a="nm('これが、最後のレース。'";assert src.count(a)==1
exec(src.replace(a,"nm(KOTO"));import soundfile as sf
AT={'S':[(.12,'s1','並ばない！並ばない！あっという間にかわした！'),(2.60,'s3','スペシャル先頭に立った！'),(3.95,'s2','やはり日本総大将！スペシャルウィーク！')],
'G':[(.12,'g1','2頭の一騎打ちか！グラスワンダーかわした！'),(2.63,'g3','的場だ！的場だ！'),(3.95,'g2','やっぱり、強いのは強い！')],
'O':[(.35,'o4','外からテイエム！外からテイエム！')],'N':[(.15,'n1','ナリタトップロード先頭だ！'),(1.76,'n3','ついにやった！渡辺やった！渡辺やった！')],
'T':[(.15,'t3','内へ入ったツルマルツヨシ！内からツルマルツヨシ！'),(3.24,'t2','先頭はツルマルツヨシ！')]}
DU=lambda k:len(sf.read(f'voice6/{k}.wav')[0])/24000
CT={'S':(2.25,1.875,2.625),'G':(1.875,1.5,2.625),'O':(2.25,3.0),'N':(2.25,3.0),'T':(2.25,3.0)}      # カットの長さ（0.75秒の倍数か、その半分）
PL=[('d1',0,3.0,None)];t=3.0;VO=[];SU=[]            # VO=声、SU=字幕（始まり、終わり、文）
for h in 'SGONT':
    q=[(t+a,t+a+DU(k),k,s) for a,k,s in AT[h]];VO+=[(a,k,s) for a,b,k,s in q];SU+=[(a,b,s) for a,b,k,s in q]
    if h=='O':a,b,s=SU.pop();SU+=[(a,a+2.08,s),(a+2.08,b,'外からテイエムオペラオー！')]
    for (k,_,r),s in zip(S1[h][2],CT[h]):PL.append((k,round(t,3),round(t+s,3),(h,r)));t+=s
for k,s in(('bk',.5),('h_d9',4.2),('h_g14',5.2)):PL.append((k,round(t,3),round(t+s,3),None));t+=s
D=round(t,2);VO.append((PL[-1][1]+.22,'a1',''));SU=[(a,min(b+.10,(SU[i+1][0] if i+1<len(SU) else 99)),s) for i,(a,b,s) in enumerate(SU)]
def fr(t):
    im=fr9(PL,[],t)
    for a,b,s in SU:
        if a<=t<b:im=im.copy();sub(im,s,t-a,b-a)
    return im
if __name__=='__main__':
    print(D,[(round(a,2),round(b,2),s) for a,b,s in SU])
    if sys.argv[1]=='sheet':
        I=[cv2.resize(fr(x),(640,296),interpolation=cv2.INTER_AREA) for x in map(float,sys.argv[2].split(','))]
        while len(I)%3:I.append(I[0]*0)
        cv2.imwrite('/tmp/s10.jpg',np.vstack([np.hstack(I[i:i+3]) for i in range(0,len(I),3)]))
    else:
        z=open('snd9.py').read().split("    m=np.convolve(np.abs(vo)")[0].replace('voice2/','voice6/')+'    return o,vo\n';g={};exec(z,g);o,vo=g['snd'](5,PL,D,VO);np.savez('bgm/oto11.npz',o=o,vo=vo)
        p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','v11.mp4'],stdin=subprocess.PIPE)
        for i in range(round(D*30)):p.stdin.write(cv2.cvtColor(fr(i/30),cv2.COLOR_BGR2RGB).tobytes())
        p.stdin.close();assert p.wait()==0
