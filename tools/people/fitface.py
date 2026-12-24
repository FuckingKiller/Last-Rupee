"""Bends each 3D head until its 468 tracked landmarks sit where the portrait's do."""
import sys, pickle, cv2, mediapipe as mp
from scipy.interpolate import RBFInterpolator
from forge import *
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
REYE=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246]; LEYE=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]
fm=mp.solutions.face_mesh.FaceMesh(static_image_mode=True,max_num_faces=1,refine_landmarks=True,min_detection_confidence=.2)
def track(im):
    r=fm.process(im); 
    if not r.multi_face_landmarks: return None
    h,w=im.shape[:2]; return np.array([[p.x*w,p.y*h,p.z*w] for p in r.multi_face_landmarks[0].landmark])
body=[i for i,g in enumerate(BG) if g=='body']; TB,TT=tris([BF[i] for i in body],[BFT[i] for i in body])
def normals(V,T):
    n=np.zeros_like(V); f=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3): np.add.at(n,T[:,k],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def samp(tex,uv): h,w=tex.shape[:2]; return tex[np.clip(((1-uv[...,1])*h).astype(int),0,h-1),np.clip((uv[...,0]*w).astype(int),0,w-1)]
SK={g:cv2.cvtColor(cv2.imread(f'{SYS}skins/young_caucasian_{g}/young_lightskinned_{g}_diffuse.png'),cv2.COLOR_BGR2RGB).astype(np.float32) for g in('female','male')}
EYE=mhclo(SYS+'eyes/high-poly/high-poly.mhclo'); EV,ET,EF,EFT,_=load_obj(EYE['obj']); ETf,ETt=tris(EF,EFT); ETEX=cv2.cvtColor(cv2.imread(SYS+'eyes/materials/brown_eye.png'),cv2.COLOR_BGR2RGB).astype(np.float32)
BRW=mhclo(SYS+'eyebrows/eyebrow002/eyebrow002.mhclo'); BVv,BVt,BVf,BVft,_=load_obj(BRW['obj']); BRf,BRt=tris(BVf,BVft); BTEX=cv2.imread(glob.glob(SYS+'eyebrows/eyebrow002/*.png')[0],cv2.IMREAD_UNCHANGED).astype(np.float32)
def render(V,g,yaw=0,size=512,photo=None,span=2.75,brow=True,tint=(1,1,1)):
    top=V[:13380,1].max(); cy=top-1.22; c,s=np.cos(yaw),np.sin(yaw)
    def cam(P):
        z0=V[:13380][V[:13380,1]>top-2,2].mean()
        X=P[:,0]*c-(P[:,2]-z0)*s; Z=P[:,0]*s+(P[:,2]-z0)*c; k=size/span
        return np.stack([X*k+size/2,(cy-P[:,1])*k+size/2],1),Z
    N=normals(V,TB); keep=(V[TB][:,:,1].min(1)>top-3.2)
    img=np.full((size,size,3),200,np.float32); Tk=TB[keep]; Uk=TT[keep]
    P2,Z=cam(V); tid,bc=raster(P2,Z,Tk,None,(size,size)); m=tid>=0
    uv=(BT[Uk[tid[m]]]*bc[m][:,:,None]).sum(1); col=samp(SK[g],uv)*np.array(tint); n=(N[Tk[tid[m]]]*bc[m][:,:,None]).sum(1)
    if photo is not None:
        ph,mask,uvf=photo; p=(V[Tk[tid[m]]]*bc[m][:,:,None]).sum(1); q=uvf(p); h,w=ph.shape[:2]
        qx=np.clip(q[:,0],0,w-1).astype(int); qy=np.clip(q[:,1],0,h-1).astype(int)
        a=mask[qy,qx]*np.clip((n[:,2]-.18)/.3,0,1); col=col*(1-a[:,None])+ph[qy,qx]*a[:,None]
    L=np.array([.35,.35,.87]); L=np.array([L[0]*c+L[2]*s,L[1],-L[0]*s+L[2]*c]); sh=.62+.45*np.clip(n@L,0,1)
    img[m]=col*sh[:,None]
    zb=np.full((size,size),-1e9); zb[m]=(Z[Tk[tid[m]]]*bc[m]).sum(1)
    Pe=fit(EYE,V); p2,z=cam(Pe); t2,b2=raster(p2,z,ETf,None,(size,size)); m2=t2>=0; ze=np.full((size,size),-1e9); ze[m2]=(z[ETf[t2[m2]]]*b2[m2]).sum(1); m2&=ze>zb
    img[m2]=samp(ETEX,(ET[ETt[t2[m2]]]*b2[m2][:,:,None]).sum(1))[:,:3]
    if brow:
        Pb=fit(BRW,V); p3,z3=cam(Pb); t3,b3=raster(p3,z3+.05,BRf,None,(size,size)); m3=t3>=0; q=samp(BTEX,(BVt[BRt[t3[m3]]]*b3[m3][:,:,None]).sum(1)); a=q[:,3:4]/255 if q.shape[1]>3 else 1
        img[m3]=img[m3]*(1-a)+q[:,2::-1]*.5*a
    return np.clip(img,0,255).astype(np.uint8),tid,bc,Tk,cam
MAP={}
for g in('female','male'):
    V=shape(g,cup=.5,muscle=.5,weight=.5,prop=.7); im,tid,bc,Tk,cam=render(V,g); L=track(im); cv2.imwrite(f'/tmp/mh/base_{g}.png',cv2.cvtColor(im,cv2.COLOR_RGB2BGR))
    if L is None: print('no face on',g); continue
    ys,xs=np.where(tid>=0); from scipy.spatial import cKDTree; kd=cKDTree(np.stack([xs,ys],1)); d,j=kd.query(L[:468,:2])
    MAP[g]=(Tk[tid[ys[j],xs[j]]],bc[ys[j],xs[j]]); print(g,'landmarks mapped; worst gap px',d.max().round(1))
WHO={
 'meher':dict(g='female',race=(.62,.30,.08),cup=.50,muscle=.40,weight=.50,height=0.52,prop=.95),
 'gauri':dict(g='female',race=(.60,.25,.15),cup=.46,muscle=.62,weight=.45,height=0.555,prop=.95),
 'ananya':dict(g='female',race=(.62,.30,.08),cup=.48,muscle=.38,weight=.46,height=0.5,prop=.95),
 'roxy':dict(g='female',race=(.64,.24,.12),cup=.57,muscle=.48,weight=.50,height=0.55,prop=1),
 'tanya':dict(g='female',race=(.70,.24,.06),cup=.57,muscle=.44,weight=.46,height=0.57,prop=1),
 'kiara':dict(g='female',race=(.68,.24,.08),cup=.54,muscle=.44,weight=.42,height=0.585,prop=1),
 'veer':dict(g='male',race=(.65,.25,.10),muscle=.62,weight=.46,height=0.545,prop=.95),
 'rohan':dict(g='male',race=(.75,.20,.05),muscle=.55,weight=.46,height=0.565,prop=.95),
 'bunty':dict(g='male',race=(.60,.28,.12),muscle=.42,weight=.68,height=0.49,prop=.6),
 'dada':dict(g='male',race=(.60,.28,.12),muscle=.5,weight=.86,height=0.52,prop=.4)}
FIG=lambda w,h,b,sh=.45:{'torso/measure-waist-circ-decr':w,'torso/measure-hips-circ-incr':h,'buttocks/buttocks-volume-incr':b,'torso/measure-shoulder-dist-decr':sh,'arms/measure-upperarm-circ-decr':.6,'hip/hip-scale-horiz-incr':h*.5}
DET={'meher':FIG(.5,.25,.25,.6),'gauri':FIG(.45,.15,.3,.25),'ananya':FIG(.5,.2,.2,.6),'roxy':FIG(.7,.32,.42,.6),'tanya':FIG(.75,.28,.32,.6),'kiara':FIG(.7,.22,.3,.6)}
F='/home/user/'; 
def fitone(n,src):
    a=WHO[n]; g=a['g']; V=shape(**{**a,'det':DET.get(n,{})})
    if n=='dada': V=V*.55+shape(**{**a,'age':'old'})*.45
    im=cv2.cvtColor(cv2.imread(src),cv2.COLOR_BGR2RGB); L=track(im)
    if L is None: print('no face',n); return None
    t,b=MAP[g]; P=(V[t]*b[:,:,None]).sum(1); Q=L[:468].copy(); Q[:,1]*=-1; Q[:,2]*=-1
    A=Q[:,:2]; C=P[:,:2]; ma,mc=A.mean(0),C.mean(0); U,S,Vt=np.linalg.svd((C-mc).T@(A-ma)); R=U@np.diag([1,np.sign(np.linalg.det(U@Vt))])@Vt; k=S.sum()/((A-ma)**2).sum()
    Rk=k*R; T=lambda q:(q-ma)@Rk.T+mc; Ti=lambda p:(p-mc)@np.linalg.inv(Rk).T+ma
    D=np.zeros((468,3)); D[:,:2]=T(A)-C; z=Q[:,2]*k; D[:,2]=.45*((z-z.mean())-(P[:,2]-P[:,2].mean()))
    top=V[:13380,1].max(); head=np.where(V[:,1]>top-3.0)[0]; head=head[(head<13380)|(head>=13380)&(head<13606)|(head>=14598)&(head<15128)]
    from scipy.spatial import cKDTree; dist=cKDTree(P).query(V[:13380])[0]; an=np.where((V[:13380,1]>top-3.4)&(dist>.62))[0][::9]
    rb=RBFInterpolator(np.vstack([P,V[an]]),np.vstack([D,np.zeros((len(an),3))]),kernel='linear',smoothing=.004)
    N=V.copy(); N[head]+=rb(V[head])
    for idx,(a0,a1) in ((LEYE,(14598,14670)),(REYE,(14670,14742))):
        c0=P[idx].mean(0); c1=c0+D[idx].mean(0); w0=np.ptp(P[idx][:,0]); w1=np.ptp((P+D)[idx][:,0]); e=V[a0:a1]; ce=e.mean(0); sc=np.clip(w1/w0,.9,1.18)
        N[a0:a1]=(e-ce)*(1+(sc-1)*.6)+ce+(c1-c0)*np.array([1,1,.9])
    h,w=im.shape[:2]; pol=L[OVAL][:,:2]; cen=pol.mean(0); fw=np.ptp(pol[:,0]); mask=np.zeros((h,w),np.float32); cv2.fillPoly(mask,[(cen+(pol-cen)*.95).astype(np.int32)],1.); mask=cv2.GaussianBlur(mask,(0,0),fw*.028)
    uvf=lambda p:Ti(p[:,:2])*np.array([1,-1])
    ring=L[[234,454,132,361,172,397,58,288]][:,:2]; ring=cen+(ring-cen)*.86; pc=np.median([im[int(y)-6:int(y)+7,int(x)-6:int(x)+7].reshape(-1,3).mean(0) for x,y in ring],0)
    rl=[234,454,132,361,172,397,58,288,150,379]; tb,bb=MAP[g]; uvm={}
    for f3,u3 in zip(TB,TT):
        for vv,uu in zip(f3,u3): uvm.setdefault(int(vv),int(uu))
    ub=np.stack([(np.array([BT[uvm[int(x)]] for x in tb[i]])*bb[i][:,None]).sum(0) for i in rl]); sc=np.median(cv2.blur(SK[g],(25,25))[np.clip(((1-ub[:,1])*2048).astype(int),0,2047),np.clip((ub[:,0]*2048).astype(int),0,2047)],0); tint=pc/sc
    return dict(V=N,im=im,L=L,mask=mask,uvf=uvf,g=g,tint=tint,M=(np.linalg.inv(Rk),mc,ma),moved=np.linalg.norm(D[:,:2],axis=1).mean())
if __name__=='__main__':
    PR=sys.argv[1]; rows=[]; OUT={}
    for n in WHO:
        r=fitone(n,f'{PR}/tools/faces/{n}.jpg')
        if not r: continue
        OUT[n]={k:v for k,v in r.items() if k!='uvf'}; ph=(r['im'].astype(np.float32),r['mask'],r['uvf'])
        a=render(r['V'],r['g'],0,300,ph,brow=False,tint=r['tint'])[0]; b=render(r['V'],r['g'],.6,300,ph,brow=False,tint=r['tint'])[0]
        x=r['L'][OVAL][:,:2]; c=x.mean(0); q=np.ptp(x[:,1])*.72; crop=r['im'][max(0,int(c[1]-q)):int(c[1]+q),max(0,int(c[0]-q)):int(c[0]+q)]
        rows.append(np.hstack([cv2.resize(crop,(300,300),interpolation=cv2.INTER_AREA),a,b])); print(n,r['im'].shape,'moved',round(r['moved'],3),'tint',r['tint'].round(2),flush=True)
    pickle.dump(OUT,open('/tmp/mh/fit.pkl','wb'))
    H=(len(rows)+1)//2; rows+=[np.full_like(rows[0],255)]*(2*H-len(rows)); sheet=np.vstack([np.hstack([rows[2*i],rows[2*i+1]]) for i in range(H)])
    cv2.imwrite(PR+'/.shots/fit.jpg',cv2.cvtColor(sheet,cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,88]); print(sheet.shape)
