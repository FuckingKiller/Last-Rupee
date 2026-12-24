"""Reads MakeHuman (CC0) data and shapes people from it."""
import numpy as np, gzip, json, glob, os, re
B='/tmp/mh/mpfb2/src/mpfb/data/'; SYS='/tmp/mh/sys/'
def load_obj(p, flat=False):
    v=[];vt=[];f=[];ft=[];g=[];cur=''
    for l in open(p,errors='ignore'):
        a=l.split()
        if not a: continue
        if a[0]=='v': v.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': vt.append([float(x) for x in a[1:3]])
        elif a[0]=='g': cur=a[1] if len(a)>1 else ''
        elif a[0]=='f':
            q=[x.split('/') for x in a[1:]]
            f.append([int(x[0])-1 for x in q]); ft.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in q]); g.append(cur)
    return np.array(v,np.float64),np.array(vt,np.float64),f,ft,g
_t={}
def target(n):
    if n in _t: return _t[n]
    p=B+'targets/'+n+'.target.gz'
    ix=[];d=[]
    for l in gzip.open(p,'rt'):
        if l[0]=='#': continue
        a=l.split()
        if len(a)==4: ix.append(int(a[0])); d.append([float(x) for x in a[1:]])
    _t[n]=(np.array(ix,int),np.array(d).reshape(-1,3)); return _t[n]
BV,BT,BF,BFT,BG=load_obj(B+'3dobjs/base.obj')
def tri3(x): return {'min':max(0,1-2*x),'max':max(0,2*x-1),'average':1-abs(2*x-1)}
def shape(g='female',race=(.55,.35,.10),muscle=.5,weight=.5,height=.5,prop=.8,cup=.5,firm=.6,age='young',det={}):
    V=BV.copy()
    def add(n,w):
        if abs(w)<1e-4: return
        try: i,d=target(n)
        except FileNotFoundError: print('missing',n); return
        V[i]+=d*w
    for r,w in zip(('caucasian','asian','african'),race): add(f'macrodetails/{r}-{g}-{age}',w)
    M=tri3(muscle);W=tri3(weight)
    for m,mw in M.items():
        for k,kw in W.items():
            c=f'{g}-{age}-{m}muscle-{k}weight'; x=mw*kw
            if x<1e-4: continue
            add('macrodetails/universal-'+c,x)
            h=2*height-1; add(f"macrodetails/height/{c}-{'max' if h>0 else 'min'}height",x*abs(h))
            q=2*prop-1; add(f"macrodetails/proportions/{c}-{'ideal' if q>0 else 'uncommon'}proportions",x*abs(q))
            if g=='female':
                C=tri3(cup);F=tri3(firm)
                for a,aw in C.items():
                    for b,bw in F.items():
                        if a=='average' and b=='average': continue
                        if aw*bw>1e-4: add(f'breast/{c}-{a}cup-{b}firmness',x*aw*bw)
    for n,w in det.items():
        for s in (('l-','r-') if '/*' in n else ('',)): add(n.replace('/*','/'+s),w)
    return V
def mhclo(p):
    """binding of a garment, hair piece or eye to the body"""
    d=os.path.dirname(p); o={'scale':{},'del':[],'v':[]}; mode=''
    for l in open(p,errors='ignore'):
        a=l.split()
        if not a or a[0]=='#': continue
        if a[0]=='obj_file': o['obj']=os.path.join(d,a[1]); mode=''
        elif a[0] in('x_scale','y_scale','z_scale'): o['scale'][a[0][0]]=(int(a[1]),int(a[2]),float(a[3])); mode=''
        elif a[0]=='z_depth': o['z']=int(a[1])
        elif a[0]=='material': o['mat']=os.path.join(d,a[1])
        elif a[0]=='verts': mode='v'; o['v']=[]
        elif a[0]=='delete_verts': mode='d'
        elif mode=='v' and re.match(r'^-?[\d.]',a[0]):
            if len(a)==1: i=int(a[0]); o['v'].append([i,i,i,1,0,0,0,0,0])
            elif len(a)>=6: o['v'].append([int(x) for x in a[:3]]+[float(x) for x in a[3:9]]+[0]*(9-len(a)))
        elif mode=='d' and re.match(r'^\d',a[0]):
            t=l.replace('-',' - ').split(); i=0
            while i<len(t):
                if i+2<len(t) and t[i+1]=='-': o['del']+=range(int(t[i]),int(t[i+2])+1); i+=3
                else: o['del'].append(int(t[i])); i+=1

    o['v']=np.array(o['v'],np.float64); return o
def fit(o,V):
    b=o['v']; i=b[:,:3].astype(int); w=b[:,3:6]; d=b[:,6:9]
    s=np.array([abs(V[o['scale'][k][0]][n]-V[o['scale'][k][1]][n])/o['scale'][k][2] if k in o['scale'] else 1 for n,k in enumerate('xyz')])
    return (V[i]*w[:,:,None]).sum(1)+d*s
def tris(F,T):
    a=[];b=[]
    for f,t in zip(F,T):
        for k in range(1,len(f)-1): a.append([f[0],f[k],f[k+1]]); b.append([t[0],t[k],t[k+1]])
    return np.array(a,int),np.array(b,int)
def raster(P2,Z,T,A,size,img=None,uv=None,uvT=None):
    """tiny z-buffer. P2 in pixels. Returns triangle id and barycentrics per pixel."""
    H,W=size; zb=np.full((H,W),-1e9); tid=np.full((H,W),-1,int); bc=np.zeros((H,W,3),np.float32)
    for n,t in enumerate(T):
        p=P2[t]; x0,y0=np.floor(p.min(0)).astype(int); x1,y1=np.ceil(p.max(0)).astype(int)
        x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x1<x0 or y1<y0: continue
        D=(p[1,1]-p[2,1])*(p[0,0]-p[2,0])+(p[2,0]-p[1,0])*(p[0,1]-p[2,1])
        if abs(D)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5)
        a=((p[1,1]-p[2,1])*(X-p[2,0])+(p[2,0]-p[1,0])*(Y-p[2,1]))/D; b=((p[2,1]-p[0,1])*(X-p[2,0])+(p[0,0]-p[2,0])*(Y-p[2,1]))/D; c=1-a-b
        m=(a>=-1e-4)&(b>=-1e-4)&(c>=-1e-4)
        if not m.any(): continue
        z=a*Z[t[0]]+b*Z[t[1]]+c*Z[t[2]]; S=np.s_[y0:y1+1,x0:x1+1]; m&=z>zb[S]
        zb[S][m]=z[m]; tid[S][m]=n; bc[S][m]=np.stack([a,b,c],-1)[m]
    return tid,bc
