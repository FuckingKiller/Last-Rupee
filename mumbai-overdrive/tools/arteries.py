"""Make playable centre lines from the scaled OSM network emitted by mumbai.py."""
import json,math,random
from pathlib import Path
import networkx as nx
from shapely.geometry import LineString,Polygon,Point,box
from shapely import unary_union, STRtree
from itertools import pairwise
root=Path('src/drive')
D=json.loads(Path('tools/data/roads.json').read_text());N=list(map(tuple,D['n']))
g=nx.Graph()
for i,j,w,t,bridge in D['e']:
    g.add_edge(i,j,w=w,t=t,b=bridge,cost=math.dist(N[i],N[j])*(1.05 if w<7 else 1))
pins=[2814,2727,2732,2743,1932,2513,4825,906,927,281,3413,2696,2705,4044,4489,5037,4813,1601,6378,6453,6729,6699,4143,6722,4631,368,2441,2573,6629,6409,2095,5098,3674,6710,6421,6515,5630]
G=nx.Graph()
for i in pins:
    paths=nx.single_source_dijkstra_path(g,i,weight='cost')
    for j in [*sorted(pins,key=lambda j:math.dist(N[i],N[j]))[1:8],3413,2513]:
        for a,b in pairwise(paths[j]):G.add_edge(N[a],N[b],**g[a][b])
landmarks=set(N[i] for i in pins)
# The route sample used to terminate at six landmarks. Restore OSM loops
# where the original network includes a return route. Four cut-off fragments
# get explicitly authored local service lanes instead of a forced U-turn.
for start in [(20.5,1697.5),(-138.9,2146.6)]:
    i=N.index(start)
    walk=g.copy()
    walk.remove_edges_from(list((i,N.index(q)) for q in G[start]))
    dist,paths=nx.single_source_dijkstra(walk,i,cutoff=400,weight='cost')
    j=min((j for j in dist if N[j] in G and math.dist(N[j],start)>53),key=dist.get)
    for a,b in pairwise(paths[j]):
        G.add_edge(N[a],N[b],**g[a][b])
for title,pts in [
    ('Hill Road Extension',[(-50.3,-902.0),(-19.5,-908.4)]),
    ('Depot Relief Road',[(961.6,-1111),(949,-1151),(928,-1182),(910,-1201),(896.9,-1230.2)]),
    ('Juhu Market Lane',[(44.8,-1535.7),(0,-1540),(-28,-1547),(-59.4,-1550.3)]),
    ('Beach Service Road',[(-172,-1838.6),(-194,-1824),(-219,-1821),(-240,-1836),(-241,-1869),(-227,-1902),(-196,-1932),(-152,-1964),(-107.7,-1979.4)])
]:
    assert pts[0] in G and pts[-1] in G
    D['t'].append(title)
    for a,b in pairwise(pts):G.add_edge(a,b,w=6,t=len(D['t'])-1,b=False,cost=math.dist(a,b))
def merge(u,v):
    for x in list(G[v]):
        if x!=u and not G.has_edge(u,x):G.add_edge(u,x,**G[v][x])
    G.remove_node(v)
def simplify():
    for _ in range(4):
        for a,b in list(G.edges):
            if not G.has_edge(a,b):continue
            if math.dist(a,b)<(17 if G.degree[a]>2 or G.degree[b]>2 else 11):
                if b in landmarks or (G.degree[b]>G.degree[a] and a not in landmarks):a,b=b,a
                if b not in landmarks: merge(a,b)
        for p in list(G.nodes):
            if p in landmarks:continue
            if G.degree[p]<2:G.remove_node(p)
            elif G.degree[p]==2:
                a,b=list(G[p])
                if math.dist(a,b)<47 and LineString([a,b]).distance(Point(p))<1.8:
                    G.add_edge(a,b,**G[p][b]);G.remove_node(p)
        for p in list(G.nodes):
            if p not in G or G.degree[p]<3:continue
            arr=sorted(G[p],key=lambda x:math.dist(x,p))
            for i,a in enumerate(arr):
                for b in arr[i+1:]:
                    if not G.has_edge(p,b) or not G.has_edge(p,a):continue
                    if LineString([p,b]).distance(Point(a))<10.7:
                        G.add_edge(a,b,**G[p][b]);G.remove_edge(p,b)
def node():
    global G
    paths=list(G.edges(data=True));lines=[LineString([a,b]) for a,b,_ in paths];store=STRtree(lines)
    G=nx.Graph()
    for l in unary_union(lines).geoms:
        a,b=tuple(l.coords[0]),tuple(l.coords[-1])
        if a==b:continue
        G.add_edge(a,b,**paths[store.nearest(l.interpolate(.5,normalized=True))][2])
simplify();node();simplify();node()
assert nx.is_connected(G)
print('street ends',[(p,G.degree(p)) for p in G if G.degree(p)<2])
# Soften bends with shared tangent points. Retain marked stops and
# multi-arm junctions at their original surveyed positions.
for p in list(G):
    if p in landmarks or G.degree(p)!=2:continue
    a,b=list(G[p])
    if G[p][a]['b'] or G[p][b]['b']:continue
    A,B=math.dist(p,a),math.dist(p,b)
    v=((a[0]-p[0])*(b[0]-p[0])+(a[1]-p[1])*(b[1]-p[1]))/(A*B)
    if min(A,B)<22 or v<-.92 or v>.22:continue
    cut=min(12,.32*A,.32*B)
    def toward(q):return tuple(round(p[j]+(q[j]-p[j])*cut/math.dist(p,q),3) for j in (0,1))
    u,w=toward(a),toward(b)
    ap,bp=G[p][a].copy(),G[p][b].copy()
    G.remove_node(p)
    G.add_edge(a,u,**ap);G.add_edge(u,w,**ap);G.add_edge(w,b,**bp)
node()
assert nx.is_connected(G)
assert all(G.degree(p)>=2 for p in G)
# Straighten unnecessary chicanes on through streets. Never move a junction,
# stop or elevated stretch. Bounded displacements preserve the Mumbai trace.
def relax(lines):
    positions={p:p for p in lines}
    flexible=[p for p in lines if p not in landmarks and lines.degree(p)==2
              and all(not edge["b"] for edge in lines[p].values())]
    def bend(p):
        a,b=[positions[q] for q in lines[p]]
        v=positions[p]
        la,lb=math.dist(v,a),math.dist(v,b)
        return math.degrees(math.acos(max(-1,min(1,sum((v[k]-a[k])*(b[k]-v[k]) for k in [0,1])/(la*lb)))))
    before=sum(bend(p)>18 for p in flexible)
    # A shared road name on both sides is usually the same corridor.
    # A larger radius there removes kinks without rounding real turn-offs.
    continuous = {p for p in flexible if len({e['t'] for e in lines[p].values()}) == 1}
    for step in range(12):
        after=positions.copy()
        for p in flexible:
            a,b=[positions[q] for q in lines[p]]
            v=positions[p]
            la,lb=math.dist(v,a),math.dist(v,b)
            if (step>=5 and p not in continuous) or bend(p)>112 or min(la,lb)<6.3:continue
            goal=tuple((lb*a[k]+la*b[k])/(la+lb) for k in (0,1))
            q=tuple(v[k]+.43*(goal[k]-v[k]) for k in (0,1))
            ratio=min(1,(7.4 if p in continuous else 3.75)/max(.001,math.dist(q,p)))
            after[p]=tuple(round(p[k]+(q[k]-p[k])*ratio,3) for k in (0,1))
        positions=after
    moved=sum(math.dist(p,positions[p])>.25 for p in flexible)
    print("Through-street controls adjusted",moved,"bends above 18 degrees",before,"->",sum(bend(p)>18 for p in flexible))
    return nx.relabel_nodes(lines,positions,copy=True)
prior=len(G)
G=relax(G)
assert len(G)==prior and nx.is_connected(G)
# Node any genuine new intersections and reject new dangling roads.
node()
assert nx.is_connected(G) and all(G.degree(p)>=2 for p in G)
# Resample long segments for traffic, camera, route and proximity queries.
mapping={};E=[];shapes=[];length=0;names=D['t']
def key(p):return mapping.setdefault(p,len(mapping))
for a,b,c in G.edges(data=True):
    l=math.dist(a,b);length+=l
    count=math.ceil(l/38);w=9.6 if c['b'] else 6.6 if c['w']>=8 else 5.6
    p=a
    for j in range(1,count+1):
        q=b if j==count else tuple(a[i]+(b[i]-a[i])*j/count for i in (0,1))
        E.append([key(p),key(q),w,c['t'],c['b']])
        shapes.append(LineString([p,q]).buffer(w+3.25));p=q
roads=unary_union(shapes)
island=unary_union([Polygon(r).buffer(0) for r in json.loads((root/'shore.json').read_text())])
rng=random.Random(210)
blocks=[];used={}
def add(x,z,w,d,h,k):
    shape=box(x-w/2-.55,z-d/2-.55,x+w/2+.55,z+d/2+.55)
    if roads.intersects(shape) or not island.contains(shape):return
    i,j=math.floor(x/38),math.floor(z/38)
    if any(other.intersects(shape) for a in range(i-1,i+2) for b in range(j-1,j+2) for other in used.get((a,b),[])):return
    blocks.append([x,z,w,d,h,k]);used.setdefault((i,j),[]).append(shape)
points=list(mapping)
for a,b,w,t,br in E:
    if br:continue
    x,z=points[a];u,v=points[b];angle=math.atan2(v-z,u-x)
    for side in (-1,1):
        for frac in [.45,0,.85]:
            for f in [11,15]:
                a1=angle+side*math.pi/2
                r=w+4.1+f/2*(abs(math.sin(angle))+abs(math.cos(angle)))
                X,Z=round(x+(u-x)*frac+math.cos(a1)*r),round(z+(v-z)*frac+math.sin(a1)*r)
                add(X,Z,f,f,rng.choice([10,14,17,20,24,27,31,41 if Z>1200 else 53]),rng.randrange(999))
for b in json.loads(Path('tools/data/blocks.json').read_text()):add(*b)
# Skyline profile follows the quarter. Preserve the registered footprint for physics.
for b in blocks:
    x,z,w,d,h,k=b
    if x>435 and -1380<z<-650: h=17+4*(k%11)
    elif 1340<z and x< -145:h=10+3*(k%5)
    elif z>=1460: h=9+3*(k%5)
    elif z<-1500 and x<25:h=6+3*(k%4)
    elif x>395 and 60<z<850:h=7+3*(k%3)
    elif -1170<z<30 and x<420:h=7+3*(k%5) if k%11 else 34
    elif 40<z<720 and x<160:h=(48+6*(k%11)) if k%4==0 else 9+4*(k%5)
    b[4]=h
print(len(points),len(E),round(length),len(blocks),'min',min(math.dist(points[a],points[b]) for a,b,*_ in E))
for fn,data in [('streets',dict(n=points,e=E,t=names)),('buildings',blocks)]: (root/(fn+'.json')).write_text(json.dumps(data,separators=(',',':')))
