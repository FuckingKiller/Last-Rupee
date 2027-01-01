"""Compile UrbanPlan OSM centrelines and DataMeet land outline. See SOURCES.md for attribution.
Usage: python tools/mumbai.py directory-containing-roads-and-wards-json
"""
import math,sys,json,os,random
import shapely as s,networkx as nx
from shapely.geometry import shape,LineString,box,Point
from shapely.ops import transform
from itertools import pairwise
from collections import defaultdict
from pathlib import Path
rng=random.Random(702)
root=Path(sys.argv[1])
def features(file):return json.load((root/file).open())['features']
def xy(x,y):return round((x-72.835)*21000,1),round((19.015-y)*22200,1)
def geom(g):return transform(xy,s.force_2d(g))
bounds=box(72.78,18.89,72.895,19.14)
land=geom(s.union_all([s.make_valid(s.force_2d(shape(q['geometry']))) for q in features('wards.json')]).intersection(bounds)).buffer(2).simplify(3)
polys=[list(map(lambda p:[round(t) for t in p],g.exterior.coords)) for g in s.get_parts(land) if g.area>2500]
s.prepare(land)
grid=defaultdict(list)
def snap(p):
 x,z=p
 a,b=math.floor(x/7),math.floor(z/7)
 spots=[q for i in range(a-1,a+2) for j in range(b-1,b+2) for q in grid[i,j] if math.dist(p,q)<7]
 if spots:return min(spots,key=lambda q:math.dist(p,q))
 grid[a,b].append(p)
 return p
graph=nx.Graph()
for f in features('roads.json'):
 g=shape(f['geometry'])
 if not bounds.intersects(g):continue
 props=f['properties']
 w={'motorway':10,'trunk':9,'primary':8,'secondary':7}.get(props['highway'],6)
 for line in s.get_parts(g.intersection(bounds)):
  if line.geom_type!='LineString':continue
  pts=list(map(snap,geom(line).simplify(1.65).coords))
  for u,v in pairwise(pts):
   if u==v:continue
   n=math.ceil(math.dist(u,v)/45)
   part=[u]+[snap(tuple(round(a+(b-a)*i/n,1) for a,b in zip(u,v))) for i in range(1,n)]+[v]
   for a,b in pairwise(part):
    if a!=b:graph.add_edge(a,b,w=w,name=props['name'] or '',bridge=int('Sea Link' in (props['name'] or '') or not land.covers(Point(a))))
largest=max(nx.connected_components(graph),key=len)
print(len(graph),len(largest))
gr=graph.subgraph(largest)
idx={p:i for i,p in enumerate(gr)}
names=list(dict.fromkeys(attr['name'] for a,b,attr in gr.edges(data=True)))
edges=[[idx[a],idx[b],d['w'],names.index(d['name']),d['bridge']] for a,b,d in gr.edges(data=True)]
lines=[LineString([a,b]) for a,b in gr.edges]
tree=s.STRtree(lines)
def road(p):
 i=tree.nearest(p)
 return p.distance(lines[i])-edges[i][2]
buildings=[]
cells=defaultdict(list)
for x in range(-1140,1270,22):
 for z in range(-2760,2690,22):
  x1,z1=x+rng.randrange(5),z+rng.randrange(5)
  p=Point(x1,z1)
  if not land.contains(p):continue
  w=rng.randint(10,18)
  d=rng.randint(9,17)
  dd=road(p)
  if not 12<dd<115 or dd<math.hypot(w,d)/2+3:continue
  if rng.random()<0.13:continue
  high=(abs(x1)<350 and -925<z<700) or (0<x1<950 and -1400<z<-980) or (abs(x1)<340 and 990<z<1550)
  h=round(4+rng.random()**1.9*(72 if high else 26))
  buildings.append([x1,z1,w,d,h,rng.randrange(1000)])
print('area, land masses, street segments, towers',land.area,len(polys),len(edges),len(buildings))
out=Path('src/drive')
for name,o in [('shore',polys),('streets',dict(n=list(gr),e=edges,t=names)),('buildings',buildings)]:
 (out/(name+'.json')).write_text(json.dumps(o,separators=(',',':'),ensure_ascii=False))
