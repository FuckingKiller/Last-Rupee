import pickle, cv2, shutil, sys, os
from PIL import Image
def webp(f,bgr,q,aq=80):
    a=bgr[:,:,::-1] if bgr.shape[2]==3 else bgr[:,:,[2,1,0,3]]; Image.fromarray(a.astype(np.uint8)).save(f,'WEBP',quality=q,alpha_quality=aq,method=6)
from forge import *
PR=sys.argv[1]; OUT=PR+'/src/assets/people/'; TX=OUT+'tex/'; shutil.rmtree(OUT,ignore_errors=True); os.makedirs(TX); RAW='/tmp/mh/raw/'; shutil.rmtree(RAW,ignore_errors=True); os.makedirs(RAW)
blob=bytearray(); M={'shapes':{},'items':{},'morphs':{}}
def put(a,t):
    a=np.asarray(a).astype({'i16':'<i2','u16':'<u2','u8':'u1','f32':'<f4'}[t]).ravel()
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,int(a.size),t]
paths={os.path.basename(p)[:-6]:p for p in [l.strip() for l in open('/tmp/mh/items.txt')]+glob.glob(SYS+'*/*/*.mhclo')}
# --- skeleton
vg=json.load(open(B+'mesh_metadata/basemesh_vertex_groups.json')); rig=json.load(open(B+'rigs/standard/rig.mixamo.json')); rb=rig.get('bones',rig); nm=lambda s:s.replace('mixamorig:','')
def ids(h):
    s=h['strategy']
    if s=='CUBE': return [i for a,b in vg[h['cube_name']] for i in range(a,b+1)]
    if s=='VERTEX': return [h['vertex_index']]
    if s=='MEAN': return h['vertex_indices']
    raise Exception(s)
order=[]
def walk(p):
    for k,v in rb.items():
        if (v.get('parent') or '')==p: order.append(k); walk(k)
walk(''); M['bones']=[dict(n=nm(k),p=order.index(rb[k]['parent']) if rb[k].get('parent') else -1,j=ids(rb[k]['head'])) for k in order]
W=np.zeros((len(BV),len(order)),np.float32)
for k,l in json.load(open(B+'rigs/standard/weights.mixamo.json'))['weights'].items():
    if k in order:
        for i,w in l: W[int(i),order.index(k)]=w
none=W.sum(1)==0; hd=order.index('mixamorig:Head'); hp=order.index('mixamorig:Hips'); W[none&(BV[:,1]>6),hd]=1; W[none&(BV[:,1]<=6),hp]=1; print('unweighted',none.sum())
def top4(w): ix=np.argsort(-w,1)[:,:4]; v=np.take_along_axis(w,ix,1); v/=v.sum(1,keepdims=True)+1e-9; return ix,(v*255).round()
i4,w4=top4(W); M['wi']=put(i4,'u8'); M['ww']=put(w4,'u8')
# --- meshes
def mesh(F,FT,VT):
    t,u=tris(F,FT); key={}; rv=[]; uv=[]; idx=[]
    for a,b in zip(t,u):
        for v,x in zip(a,b):
            k=(int(v),int(x)) if len(VT) else (int(v),0)
            if k not in key: key[k]=len(rv); rv.append(k[0]); uv.append(VT[k[1]] if len(VT) else [0,0])
            idx.append(key[k])
    return np.array(rv),np.clip(np.array(uv),0,1),np.array(idx)
body=[i for i,g in enumerate(BG) if g=='body']; rv,uv,idx=mesh([BF[i] for i in body],[BFT[i] for i in body],BT); print('body verts',len(rv),'tris',len(idx)//3)
M['body']=dict(rv=put(rv,'u16'),uv=put(uv*65535,'u16'),idx=put(idx,'u16'))
# --- expressions
E='expression/units/caucasian/'; MO={'blink':['eye-left-closure','eye-right-closure'],'open':['mouth-open'],'smile':['mouth-corner-puller'],'sad':['mouth-depression'],'pucker':['mouth-protusion'],'wide':['mouth-retraction'],'browUp':['eyebrows-left-up','eyebrows-right-up'],'browDown':['eyebrows-left-down','eyebrows-right-down'],'innerUp':['eyebrows-left-inner-up','eyebrows-right-inner-up'],'squint':['eye-left-slit','eye-right-slit'],'press':['mouth-compression']}
for n,l in MO.items():
    d=np.zeros_like(BV)
    for t in l: i,x=target(E+t); d[i]+=x
    i=np.where(np.abs(d).max(1)>.0008)[0]; s=max(.0008,np.abs(d).max()/32000); M['morphs'][n]=dict(i=put(i,'u16'),d=put((d[i]/s).round(),'i16'),s=s)
# --- people
FIT={**pickle.load(open('/tmp/mh/fit.pkl','rb')),**pickle.load(open('/tmp/mh/fitnpc.pkl','rb'))}
mean={g:np.mean([r['V'] for r in FIT.values() if r['g']==g],0) for g in('female','male')}
for g,v in mean.items(): s=.0015; M['mean_'+g]=dict(d=put((v/s).round(),'i16'),s=s)
LIPO=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185]; LIPI=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191]
OV=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
def makeup(im,L,lv):
    im=im.astype(np.float32); p=L[:,:2]; fw=np.ptp(p[OV][:,0]); H,W_=im.shape[:2]
    def blot(polys,sig,lines=None,th=1):
        m=np.zeros((H,W_),np.float32)
        for q in polys: cv2.fillPoly(m,[np.round(q*16).astype(np.int32)],1.,cv2.LINE_AA,4)
        for q in lines or []: cv2.polylines(m,[np.round(q*16).astype(np.int32)],False,1.,max(1,int(round(th))),cv2.LINE_AA,4)
        return cv2.GaussianBlur(m,(0,0),max(.5,sig))[:,:,None]
    lum=im.mean(2,keepdims=True)
    def paint(im,m,col,a): c=np.array(col,np.float32)*(lum/np.maximum(20,(lum*m).sum()/(m.sum()+1e-6))); return im*(1-m*a)+np.clip(c,0,255)*m*a
    lips=np.clip(blot([p[LIPO]],fw*.006)-blot([p[LIPI]],fw*.003)*.6,0,1)
    im=paint(im,lips,[(188,92,92),(172,26,40)][lv-1],[.5,.82][lv-1])
    for up,lo,br,ck,sg in (([33,246,161,160,159,158,157,173,133],[33,7,163,144,145,153,154,155,133],[70,63,105,66,107],50,-1),([263,466,388,387,386,385,384,398,362],[263,249,390,373,374,380,381,382,362],[300,293,334,296,336],280,1)):
        u=p[up]; l=p[lo]; b=p[br]; ew=np.linalg.norm(u[0]-u[-1]); bi=np.stack([np.interp(np.linspace(0,1,9),np.linspace(0,1,5),b[:,k]) for k in(0,1)],1)
        sh=np.vstack([u-[0,ew*.02],(u*.38+bi*.62)[::-1]]); sh[0]+=[sg*ew*.12*lv,-ew*.06]; im=paint(im,blot([sh],ew*.09),[(120,72,62),(58,34,40)][lv-1],[.28,.62][lv-1])
        wing=np.vstack([u[0]+[sg*ew*(.06+.13*(lv-1)),-ew*(.03+.08*(lv-1))],u]); im=im*(1-blot([],ew*.012,[wing],ew*[.045,.075][lv-1])*[.72,.9][lv-1])+np.array([22,14,16])*blot([],ew*.012,[wing],ew*[.045,.075][lv-1])*[.72,.9][lv-1]
        k=blot([],ew*.014,[l[:-1]],ew*[.028,.04][lv-1])*[.5,.7][lv-1]; im=im*(1-k)+np.array([26,18,20])*k
        c=p[ck]; m=np.zeros((H,W_),np.float32); cv2.ellipse(m,(int(c[0]+sg*fw*.03),int(c[1]+fw*.02)),(int(fw*.10),int(fw*.055)),-sg*24,0,360,1.,-1); m=cv2.GaussianBlur(m,(0,0),fw*.045)[:,:,None]; im=im*(1-m*.20)+np.array([214,96,92])*m*.20
        im=im*(1-blot([np.vstack([bi+[0,-ew*.03],(bi+[0,ew*.09])[::-1]])],ew*.03)*[.12,.24][lv-1])
    return np.clip(im,0,255)
import fitface as FF
MAPS=FF.MAP; LEYE_=FF.LEYE; REYE_=FF.REYE; VN={g:(lambda V:FF.normals(V,FF.TB)) for g in('female','male')}
STAR=('meher','gauri','ananya')
for n,r in FIT.items():
    V=r['V']; dV=V-(mean[r['g']]/.0015).round()*.0015; s=.0015; L=r['L']; im=r['im']; big=im.shape[0]>1000
    p=L[OV][:,:2]; lo=p.min(0); hi=p.max(0); m=(hi-lo)*.1; lo=np.maximum(0,lo-m).astype(int); hi=np.minimum([im.shape[1],im.shape[0]],hi+m).astype(int); th=(832 if big else 384); k=th/(hi[1]-lo[1]); tw=int(round((hi[0]-lo[0])*k))
    def cut(a): return cv2.resize(a[lo[1]:hi[1],lo[0]:hi[0]],(tw,th),interpolation=cv2.INTER_AREA)
    al=np.clip(cut(r['mask'])*255,0,255).astype(np.uint8)
    def write(a,f): a=cut(np.clip(a,0,255).astype(np.uint8)); webp(TX+f+'.webp',np.dstack([a[:,:,::-1],al]),84 if big else 78,60)
    write(im,'face_'+n)
    if n in STAR:
        for lv in(1,2): write(makeup(im,L,lv),f'face_{n}_{lv}')
    A,mc,ma=r['M'] # photo px = (A(p-mc)+ma)*[1,-1]
    a=A*np.array([[1],[-1]]); c=(ma-A@mc)*np.array([1,-1]); a=a*k; c=(c-lo)*k; sz=np.array([tw,th]); a=a/sz[:,None]; c=c/sz
    e=[]
    t3,b3=MAPS[r['g']]
    for (a0,a1),con in(((14598,14670),LEYE_),((14670,14742),REYE_)):
        q=V[a0:a1]; C=np.stack([(V[t3[i]]*b3[i][:,None]).sum(0) for i in con]); cx,cy=(C[:,0].min()+C[:,0].max())/2,q[:,1].mean()*.5+C[:,1].mean()*.5; R=max(np.ptp(C[:,0])*.52,.118)
        near=np.where((np.hypot(V[:13380,0]-cx,V[:13380,1]-cy)<R*.93)&(V[:13380,2]>C[:,2].mean()-.05)&(VN[r['g']](V)[:13380,2]>.05))[0]; A=np.vstack([C,V[near]]); d2=np.clip(R*R-(A[:,0]-cx)**2-(A[:,1]-cy)**2,0,None); cz=(A[:,2]-np.sqrt(d2))[d2>0].min()-.0035
        e.append([round(float(cx),4),round(float(cy),4),round(float(cz),4),round(float(R),4)])
    b2,bb=None,None; M['shapes'][n]=dict(g=r['g'],d=put((dV/s).round(),'i16'),s=s,tint=np.array(r['tint']).round(4).tolist(),fm=[*a.ravel().tolist(),*c.tolist()],eye=e)
# --- things to wear
G='gray'
IT={ # id: (file, kind, texture size, mode, target tris)
 'braid':('braid01','hair',512,G),'pony':('ponytail01','hair',512,G),'bun':('rehmanpolanski_hair_bun_brown','hair',512,G),'long':('long01','hair',512,G),'wavy':('cortu_strawberry_cloud_hair','hair',640,G),'straight':('culturalibre_hair_01','hair',512,G),'layers':('o4saken_long01','hair',640,G),'bob':('toigo_inverted_bob','hair',512,G),'shag':('cortu_shaggy_green_hair','hair',512,G),
 'crop':('short01','hair',512,G),'mess':('short02','hair',512,G),'swept':('short04','hair',512,G),'curl':('afro01','hair',512,G),'short':('culturalibre_hair_02','hair',512,G),
 'kurta':('wdg_mycenaean_tunic','cloth',512,G),'harem':('toigo_harem_pants','cloth',512,G),'sweater':('toigo_fisherman_sweater','cloth',512,G),'wool':('toigo_wool_pants','cloth',512,G),'longskirt':('toigo_long_full_skirt','cloth',512,G),'tuck':('toigo_basic_tucked_t-shirt','cloth',512,G),
 'halter':('toigo_turtleneck_halter_top','cloth',512,G),'shorts':('cortu_jeans_shorts','cloth',512,'keep'),'bodice':('toigo_bodice-style_top','cloth',512,G),'keytank':('toigo_keyhole_tank_top','cloth',512,'keep'),'cami':('toigo_camisole_top','cloth',512,G),
 'gown':('toigo_halter_dress_with_fluted_skirt','cloth',512,G),'midi':('toigo_halter_dress_midi','cloth',512,G),'knee':('toigo_halter_dress_knee_length','cloth',512,G),'bodycon':('toigo_cut_out_dress','cloth',512,G),'shift':('toigo_shift_dress','cloth',512,G),'sport':('wolgade_female_top_01','cloth',512,G),'robe':('mindfront_kimono','cloth',512,G),'fishnet':('v0rt3x_stockings_black_fishnet_medium','cloth',512,'keep'),
 'jeansF':('female_casualsuit01','cloth',768,'suit'),'office':('female_elegantsuit01','cloth',512,'keep'),'track':('female_sportsuit01','cloth',512,'suit'),
 'shirtM':('male_casualsuit03','cloth',768,'suit'),'denimM':('male_casualsuit01','cloth',768,'suit'),'jacketM':('male_casualsuit05','cloth',768,'suit'),'teeM':('male_casualsuit04','cloth',768,'suit'),'suitM':('toigo_male_suit_tie_and_jacket','cloth',768,'keep'),'dinner':('toigo_suit_with_dinner_jacket','cloth',768,'keep'),'bowtie':('toigo_suit_with_jacket_and_bowtie','cloth',768,'keep'),
 'sneak':('shoes06','shoe',256,G),'derby':('shoes03','shoe',256,'keep'),'flats':('toigo_ballet_flats','shoe',256,G),'stiletto':('toigo_stiletto_booties','shoe',256,G),'ankle':('toigo_ankle_boots_female','shoe',256,G),'overknee':('cortu_floppy_overknee_shoes','shoe',512,G),
 'hoops':('ews_hoop_earrings','metal',64,G),'septum':('ews_septum_ring','metal',64,G),'pearls':('toigo_pearl_necklace','metal',64,G),'drops':('toigo_pearl_earrings','metal',64,G),'choker':('punkduck_lace-choker','cloth',256,'keep'),
 'lash':('eyelashes02','lash',256,'keep'),'teeth':('teeth_base','teeth',256,'keep'),'tongue':(None,'teeth',128,'keep')}
def mat(p):
    o={}
    for l in open(p,errors='ignore'):
        a=l.split()
        if len(a)>1 and a[0] in('diffuseTexture','normalmapTexture'): 
            q=os.path.join(os.path.dirname(p),' '.join(a[1:])); q=q if os.path.exists(q) else next(iter(glob.glob(os.path.dirname(p)+'/'+os.path.basename(q))),None); o[a[0]]=q
    return o
for _k in('layers','shag','cami','track','denimM','keytank','fishnet','bodice','shift'): IT.pop(_k,None)
Vf=mean['female']; tot=0
for n,(f,kind,ts,mode) in IT.items():
    p=paths.get(f) if f else next(iter(glob.glob(SYS+'tongue/*/*.mhclo')),None)
    if not p: print('MISSING',n,f); continue
    o=mhclo(p); ov,ot,of,oft,_=load_obj(o['obj']); r2,u2,ix=mesh(of,oft,ot); b=o['v']
    if len(b)!=len(ov): print('len',n,len(b),len(ov)); continue
    ds=max(.0015,np.abs(b[:,6:9]).max()/32000); ws=max(1/2048,np.abs(b[:,3:6]).max()/32000)
    dl=sorted(set(x for x in o['del'] if x<13380)); rr=[]
    for x in dl:
        if rr and x==rr[-1][1]+1: rr[-1][1]=x
        else: rr.append([x,x])
    it=dict(k=kind,i=put(b[:,:3],'u16'),w=put((b[:,3:6]/ws).round(),'i16'),ws=ws,d=put((b[:,6:9]/ds).round(),'i16'),ds=ds,sc=[list(o['scale'][k]) if k in o['scale'] else None for k in 'xyz'],rv=put(r2,'u16'),uv=put((np.mod(np.where(u2==1,.99999,u2),1)*4095).round()*16,'u16'),idx=put(ix,'u16'),dl=rr)
    mt=mat(o['mat']) if 'mat' in o and os.path.exists(o['mat']) else {}
    if mode=='suit': # shirt and trousers share a mesh: split them so each can be dyed
        import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
        t=r2[ix].reshape(-1,3); g=sp.coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),(len(ov),len(ov))); nc,lab=connected_components(g,False); P=fit(o,Vf if 'emale' in f and 'female' in f else mean['male']); hipy=(Vf if 'female' in f else mean['male'])[M['bones'][0]['j'],1].mean()
        low=np.array([P[lab==c][:,1].min()<hipy-1.6 for c in range(nc)]); z=low[lab]; it['z']=put(z[r2],'u8'); it['zv']=int(z.sum())
    if mt.get('diffuseTexture'):
        im=cv2.imread(mt['diffuseTexture'],cv2.IMREAD_UNCHANGED); 
        if im.ndim==2: im=cv2.cvtColor(im,cv2.COLOR_GRAY2BGR)
        im=cv2.resize(im,(ts,ts),interpolation=cv2.INTER_AREA); al=im[:,:,3] if im.shape[2]==4 else None; c=im[:,:,:3].astype(np.float32); a=al is not None and (al<250).mean()>.02
        used=np.zeros((ts,ts),np.uint8); zz=np.zeros((ts,ts),np.uint8)
        tuv=u2[ix].reshape(-1,3,2)*[ts,ts]; tuv[:,:,1]=ts-tuv[:,:,1]; tz=z[r2[ix]].reshape(-1,3).any(1) if mode=='suit' else np.zeros(len(tuv),bool)
        for q,k2 in zip(tuv.round().astype(np.int32),tz): cv2.fillConvexPoly(used,q,1); k2 and cv2.fillConvexPoly(zz,q,1)
        used=cv2.dilate(used,np.ones((5,5),np.uint8)); zz=cv2.dilate(zz,np.ones((5,5),np.uint8)); um=used>0
        if mode=='suit':
            sh=um&(zz==0); med=np.median(c[sh],0) if sh.any() else np.array([128,128,128.]); lab_=cv2.cvtColor(im[:,:,:3],cv2.COLOR_BGR2LAB).astype(np.float32); ml=np.median(lab_[sh],0); odd=(np.abs(lab_[:,:,1:]-ml[1:]).max(2)>16)&sh
            if n in('teeM','jeansF','track'): c=cv2.inpaint(c.astype(np.uint8),cv2.dilate(odd.astype(np.uint8),np.ones((7,7),np.uint8)),7,cv2.INPAINT_TELEA).astype(np.float32)
            l=c.mean(2); l=l/max(8,np.median(l[sh]))*165; c=np.where(sh[:,:,None],np.clip(l,0,255)[:,:,None],c)
        elif mode==G:
            sel=um&((al>128) if a else True); l=c.mean(2); l=l/max(6,np.median(l[sel]) if sel.any() else 128)*(150 if kind=='hair' else 178); c=np.repeat(np.clip(l,0,255)[:,:,None],3,2)
            if kind=='hair' and a: # bleed colour under the transparent edges so there is no halo
                k3=(al>40).astype(np.float32)[:,:,None]; num=cv2.GaussianBlur(c*k3,(0,0),6); den=cv2.GaussianBlur(k3,(0,0),6)[:,:,None]; c=np.where(k3>0,c,num/np.maximum(den,.02))
        im2=np.clip(c,0,255).astype(np.uint8); im2=np.dstack([im2,al]) if a else im2; webp(TX+n+'.webp',im2,76 if kind!='hair' else 70,80 if kind!='hair' else 45); it['t']=1; it['a']=int(a)
        if mt.get('normalmapTexture') and kind in('cloth','shoe') and ts>=512: q=cv2.imread(mt['normalmapTexture']); webp(TX+n+'_n.webp',cv2.resize(q,(512,512),interpolation=cv2.INTER_AREA),76); it['n']=1
    M['items'][n]=it; tot+=len(r2); print(n,f,len(ov),len(r2),len(ix)//3,'alpha' if it.get('a') else '','del',len(dl),it.get('zv',''))
for g in('female','male'): im=cv2.imread(f'{SYS}skins/young_caucasian_{g}/young_lightskinned_{g}_diffuse.png'); webp(TX+f'skin_{g}.webp',cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA),80)
AH,ab,RD,BN,FPS=pickle.load(open('/tmp/mh/anim.pkl','rb')); AH.pop('walkm',None); M['anim']=dict(clips=AH,rest=RD,bn=BN,fps=FPS,data=put(np.frombuffer(ab,'<i2'),'i16'))
open(RAW+'blob','wb').write(bytes(blob)); json.dump(json.loads(json.dumps(M),parse_constant=lambda x:0),open(RAW+'meta.json','w')); print('verts',tot,'blob',len(blob)); os.system(f'du -sh {TX}; ls -S {TX} | head -5')
