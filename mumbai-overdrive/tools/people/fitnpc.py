import fitface as F, cv2, pickle, numpy as np, sys
PR=sys.argv[1]; N={'f1':'tara','f2':'naina','f3':'ishani','f4':'zoya','f5':'rhea','aaji':'pawar','m1':'arjun','m2':'imran','guard':'sethia','koli':'bhau'}
f=dict(g='female',race=(.62,.28,.10),prop=.85); m=dict(g='male',race=(.62,.28,.10),prop=.8)
F.WHO.update(f1={**f,'cup':.5,'muscle':.45,'weight':.5,'height':.5},f2={**f,'cup':.6,'muscle':.5,'weight':.46,'height':.56},f3={**f,'cup':.55,'muscle':.45,'weight':.6,'height':.5},f4={**f,'cup':.62,'muscle':.5,'weight':.5,'height':.57},f5={**f,'cup':.52,'muscle':.55,'weight':.48,'height':.55},aaji={**f,'cup':.6,'muscle':.35,'weight':.72,'height':.42,'prop':.3,'firm':.2},m1={**m,'muscle':.55,'weight':.48,'height':.55},m2={**m,'muscle':.45,'weight':.55,'height':.48},guard={**m,'muscle':.75,'weight':.62,'height':.64},koli={**m,'muscle':.5,'weight':.42,'height':.5})
for _n in('f1','f2','f3','f4','f5'): F.DET[_n]=F.FIG(.45,.3,.3)
O={};rows=[]
for n,src in N.items():
    r=F.fitone(n,f'{PR}/src/assets/cast/{src}.webp')
    if not r: continue
    O[n]={k:v for k,v in r.items() if k!='uvf'}; ph=(r['im'].astype(np.float32),r['mask'],r['uvf']); a=F.render(r['V'],r['g'],0,220,ph,brow=False,tint=r['tint'])[0]; b=F.render(r['V'],r['g'],.6,220,ph,brow=False,tint=r['tint'])[0]; h,w=r['im'].shape[:2]; rows.append(np.hstack([cv2.resize(r['im'][:min(h,w)],(220,220),interpolation=cv2.INTER_AREA),a,b])); print(n,r['im'].shape,r['tint'].round(2))
pickle.dump(O,open('/tmp/mh/fitnpc.pkl','wb')); H=(len(rows)+1)//2; rows+=[np.full_like(rows[0],255)]*(2*H-len(rows)); cv2.imwrite(PR+'/.shots/npc.jpg',cv2.cvtColor(np.vstack([np.hstack([rows[2*i],rows[2*i+1]]) for i in range(H)]),cv2.COLOR_RGB2BGR))
