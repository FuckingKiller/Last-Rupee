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
print(len(points),len(E),round(length),len(blocks),'min',min(math.dist(points[a],points[b]) for a,b,*_ in E))
for fn,data in [('streets',dict(n=points,e=E,t=names)),('buildings',blocks)]: (root/(fn+'.json')).write_text(json.dumps(data,separators=(',',':')))
