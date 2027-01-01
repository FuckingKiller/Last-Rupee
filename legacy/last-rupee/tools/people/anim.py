"""Turns motion capture into small world-space clips that any body can wear."""
import json,struct,numpy as np,os,sys,urllib.request,zlib
from scipy.spatial.transform import Rotation as R, Slerp
BN=['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase']
CHILD={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head','LeftShoulder':'LeftArm','LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','RightShoulder':'RightArm','RightArm':'RightForeArm','RightForeArm':'RightHand','LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','LeftFoot':'LeftToeBase','RightUpLeg':'RightLeg','RightLeg':'RightFoot','RightFoot':'RightToeBase'}
FPS=20; clips={}; RESTDIR={}
def save(name,G,P,H,loop,pos,rest,extra={}):
    """G [f,22] rotations, P hips offset / hip height"""
    Q=np.stack([g.as_quat() for g in G],0).reshape(len(G),22,4)
    for f in range(1,len(Q)): s=np.sign((Q[f]*Q[f-1]).sum(-1,keepdims=True)); s[s==0]=1; Q[f]*=s
    if loop: # close the loop over the last few frames
        n=min(6,len(Q)//4); s=np.sign((Q[0]*Q[-1]).sum(-1,keepdims=True))
        for k in range(n): a=(k+1)/(n+1)*.5+.0; i=len(Q)-n+k; q=Q[i]*(1-a)+Q[0]*s*a; Q[i]=q/np.linalg.norm(q,axis=-1,keepdims=True); P[i]=P[i]*(1-a)+P[0]*a
    clips[name]=dict(Q=(Q*32767).round().astype('<i2'),P=np.clip(P*8192,-32767,32767).round().astype('<i2'),loop=loop,**extra)
    print(name,len(Q),'frames',extra)
def glb(p):
    b=open(p,'rb').read(); jl=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+jl]); B=b[20+jl+8:]
    def acc(i):
        a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); n={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        t={5126:'<f4',5122:'<i2',5120:'i1'}[a['componentType']]; x=np.frombuffer(B,t,a['count']*n,o).reshape(-1,n).astype(float)
        return x/{'<f4':1,'<i2':32767.,'i1':127.}[t]
    N=J['nodes']; par={c:i for i,n in enumerate(N) for c in n.get('children',[])}; nm=lambda s:s.replace('mixamorig:','').replace('mixamorig','')
    idx={nm(n.get('name','')):i for i,n in enumerate(N)}
    def world(tr):
        W={}
        def go(i):
            if i in W: return W[i]
            t=np.array(tr.get((i,'translation'),N[i].get('translation',[0,0,0])));q=R.from_quat(tr.get((i,'rotation'),N[i].get('rotation',[0,0,0,1])));s=np.array(tr.get((i,'scale'),N[i].get('scale',[1,1,1])))
            if 'matrix' in N[i]: m=np.array(N[i]['matrix']).reshape(4,4).T; s=np.linalg.norm(m[:3,:3],axis=0); q=R.from_matrix(m[:3,:3]/s); t=m[:3,3]
            if i in par: pt,pq,ps=go(par[i]); W[i]=(pt+pq.apply(ps*t),pq*q,ps*s)
            else: W[i]=(t,q,s)
            return W[i]
        return {b:go(idx[b]) for b in BN}
    rest=world({})
    # some files rest in a pose; use their own T-pose clip when they have one
    A={a['name']:a for a in J['animations']}
    def at(an,t):
        tr={}
        for c in an['channels']:
            s=an['samplers'][c['sampler']]; ti=acc(s['input'])[:,0] if ('i',s['input']) not in cache else cache[('i',s['input'])]; cache[('i',s['input'])]=ti
            v=acc(s['output']) if ('o',s['output']) not in cache else cache[('o',s['output'])]; cache[('o',s['output'])]=v
            k=int(np.clip(np.searchsorted(ti,t,side='right')-1,0,len(ti)-1)); k2=min(k+1,len(ti)-1); u=0 if k2==k else np.clip((t-ti[k])/(ti[k2]-ti[k]),0,1)
            p=c['target']['path']; a,b2=v[k],v[k2]
            if p=='rotation':
                if a@b2<0: b2=-b2
                q=a*(1-u)+b2*u; tr[(c['target']['node'],p)]=q/np.linalg.norm(q)
            else: tr[(c['target']['node'],p)]=a*(1-u)+b2*u
        return world(tr)
    cache={}
    if 'TPose' in A: rest=at(A['TPose'],0)
    def dur(an): return max(acc(an['samplers'][c['sampler']]['input']).max() for c in an['channels'])
    return A,at,rest,dur
def dirs(rest): return {b:(rest[c][0]-rest[b][0])/np.linalg.norm(rest[c][0]-rest[b][0]) for b,c in CHILD.items()}
def fromglb(p,want):
    A,at,rest,dur=glb(p); D=dirs(rest); key=os.path.basename(p)[:-4]; RESTDIR[key]={b:d.tolist() for b,d in D.items()}; H=rest['Hips'][0][1]-min(rest['LeftToeBase'][0][1],rest['LeftFoot'][0][1])*.5
    print(key,list(A),'arm rest',D['LeftArm'].round(2),'hip',round(H,2))
    for src,(name,loop,t0,t1) in want.items():
        an=A[src]; T=dur(an); t1=min(t1 or T,T); n=max(2,int(round((t1-t0)*FPS))); G=[];P=[];foot=[]
        for f in range(n):
            w=at(an,t0+(t1-t0)*f/(n if loop else n-1)); G.append(R.concatenate([w[b][1]*rest[b][1].inv() for b in BN])); P.append((w['Hips'][0]-rest['Hips'][0])/H); foot.append([w['LeftFoot'][0]/H,w['RightFoot'][0]/H])
        P=np.array(P); P[:,[0,2]]-=np.linspace(0,1,n)[:,None]*(P[-1]-P[0])[[0,2]] if not loop else 0; foot=np.array(foot); v=-np.gradient(foot[:,:,2],(t1-t0)/n,axis=0); low=foot[:,:,1]<np.percentile(foot[:,:,1],35)
        save(name,G,P,H,loop,None,rest,dict(speed=round(float(np.median(v[low])),3),rest=key))
def bvh(url):
    p='/tmp/anim/'+url.split('/')[-1]
    if not os.path.exists(p): urllib.request.urlretrieve('https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/'+url,p)
    L=open(p).read().split('MOTION'); st=[];J=[];cur=None
    for l in L[0].splitlines():
        a=l.split()
        if not a: continue
        if a[0] in('ROOT','JOINT'): J.append(dict(n=a[1],p=st[-1] if st else -1,o=None,c=[])); cur=len(J)-1
        elif a[0]=='End': cur=-9
        elif a[0]=='{': st.append(cur)
        elif a[0]=='}': st.pop()
        elif a[0]=='OFFSET' and st[-1]!=-9: J[st[-1]]['o']=np.array([float(x) for x in a[1:]])
        elif a[0]=='CHANNELS': J[st[-1]]['c']=a[2:]
    m=L[1].split('\n'); dt=float(m[2].split(':')[1]); M=np.array([[float(x) for x in l.split()] for l in m[3:] if l.strip()])
    MAPN={'LowerBack':'Spine','Spine':'Spine1','Spine1':'Spine2'}
    def pose(f):
        k=0;W={}
        for i,j in enumerate(J):
            t=j['o'].copy();q=R.identity()
            for c in j['c']:
                x=M[f,k];k+=1
                if c.endswith('position'): t['XYZ'.index(c[0])]=x
                else: q=q*R.from_euler(c[0].upper(),x,degrees=True)
            W[i]=(t,q) if j['p']<0 else (W[j['p']][0]+W[j['p']][1].apply(t),W[j['p']][1]*q)
        o={}
        for i,j in enumerate(J):
            n=MAPN.get(j['n'],j['n'])
            if n in BN and n not in o: o[n]=W[i]
        return o
    return pose,len(M),dt
def frombvh(url,name,loop,pick):
    pose,n,dt=bvh(url); rest=pose(0); D=dirs(rest); key='cmu'; RESTDIR[key]={b:d.tolist() for b,d in D.items()}
    st=int(round(1/FPS/dt)); fr=list(range(st,n,st)); W=[pose(f) for f in fr]; H=rest['Hips'][0][1]-min(rest['LeftToeBase'][0][1],rest['LeftFoot'][0][1])
    for nm,a,b in pick(W,H,name):
        S=W[a:b]; h=S[0]['Hips'][1]*rest['Hips'][1].inv(); fw=h.apply([0,0,1]); yaw=R.from_euler('y',-np.arctan2(fw[0],fw[2])); p0=S[0]['Hips'][0]
        G=[R.concatenate([yaw*w[x][1]*rest[x][1].inv() for x in BN]) for w in S]; P=np.array([yaw.apply((w['Hips'][0]-p0)*[1,0,1])/H+np.array([0,(w['Hips'][0][1]-rest['Hips'][0][1])/H,0]) for w in S])
        save(nm,G,P,H,loop,None,rest,dict(rest=key))
def still(W,H,name,secs=9,k=1):
    n=secs*FPS; hp=np.array([w['Hips'][0] for w in W]); hd=np.array([np.r_[w['LeftHand'][0]-w['Hips'][0],w['RightHand'][0]-w['Hips'][0]] for w in W]); best=[]
    for a in range(0,len(W)-n,10): best.append((np.abs(np.diff(hd[a:a+n],axis=0)).sum()/H-6*np.ptp(hp[a:a+n][:,[0,2]],axis=0).sum()/H,a))
    best.sort(reverse=True); out=[]
    for s,a in best:
        if all(abs(a-x)>n for x in out): out.append(a)
        if len(out)==k: break
    return [(name+('' if k==1 else str(i+1)),a,a+n) for i,a in enumerate(out)]
def punches(W,H,name):
    out=[]
    for s in('Left','Right'):
        e=np.array([np.linalg.norm((w[s+'Hand'][0]-w[s+'Arm'][0])*[1,.3,1])/H for w in W]); a=[i for i in range(8,len(e)-9) if e[i]==e[i-6:i+7].max()]; i=max(a,key=lambda i:e[i]-e[i-5]+.3*e[i]); out.append((f'punch{s[0]}',i-6,i+8)); print(s,'reach',e[i].round(2),'at',i)
    return out
def getup(W,H,name):
    y=np.array([w['Hips'][0][1] for w in W])/H; lo=np.where(y<.32)[0]; a=lo[-1] if len(lo) else 0; b=a+int(np.argmax(y[a:]>.93*y.max())); print('hips',y[::20].round(2)); return [(name,max(0,a-4),min(len(W),b+6))]
if __name__=='__main__':
    fromglb('/tmp/anim/Xbot.glb',{'idle':('idle',True,0,None),'walk':('walk',True,0,None),'run':('run',True,0,None),'agree':('nod',False,0,None),'headShake':('no',False,0,None),'sad_pose':('sad',False,0,None)})
    fromglb('/tmp/anim/Michelle.glb',{'SambaDance':('dance',True,0,9)})
    fromglb('/tmp/anim/Soldier.glb',{'Walk':('walkm',True,0,None)})
    for u,n,l,f in [('018/18_08.bvh','talk',True,lambda W,H,n:still(W,H,n,8,2)),('014/14_01.bvh','box',False,punches),('140/140_02.bvh','getup',False,getup),('094/94_04.bvh','bhangra',True,lambda W,H,n:still(W,H,n,8,1))]:
        try: frombvh(u,n,l,f)
        except Exception as e: print('FAIL',u,repr(e)[:200])
    b=b'';H={}
    for n,c in clips.items():
        H[n]=dict(f=len(c['Q']),o=len(b),loop=int(c['loop']),speed=c.get('speed',0),rest=c['rest']); q=c['Q'].tobytes()+c['P'].tobytes(); b+=q
    import pickle; pickle.dump((H,b,RESTDIR,BN,FPS),open('/tmp/mh/anim.pkl','wb')); print(len(b),len(zlib.compress(b,9)))
