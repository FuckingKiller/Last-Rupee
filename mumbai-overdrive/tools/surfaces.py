"""Build one paved surface, with shared boundary lines for rails and collision.
Requires Shapely >=2.1. Run after arteries.py in the project root."""
import json, math
from pathlib import Path
from itertools import pairwise
import shapely as sh
from shapely.geometry import LineString, Point

root = Path("src/drive")
data = json.loads((root/"streets.json").read_text())
nodes, edges = data["n"],data["e"]
lines = [LineString([nodes[a],nodes[b]]) for a,b,*_ in edges]
road = sh.unary_union([l.buffer(w,quad_segs=6) for l,(_,_,w,*_) in zip(lines,edges)])
# Round inner corners without shrinking any ramp. Eliminate small traffic islands.
def simplify(poly):
    poly = poly.buffer(1.6,quad_segs=3).buffer(-1.6,quad_segs=3)
    return sh.Polygon(poly.exterior, [r for r in poly.interiors if sh.Polygon(r).area>55]).simplify(.11)
road=simplify(road)
assert road.is_valid and road.geom_type=='Polygon'
walk=simplify(road.buffer(1.68,quad_segs=3))
def triangulate(poly):
    poly=sh.segmentize(poly,32)
    ts=sh.constrained_delaunay_triangles(poly).geoms
    assert abs(sum(t.area for t in ts)-poly.area)<.01
    pts=[];index={};ids=[]
    for tri in ts:
        coords=list(tri.exterior.coords)[:3]
        if tri.exterior.is_ccw:coords.reverse()
        for point in coords:
            if point not in index:
                index[point]=len(pts)
                pts.append([round(n,3) for n in point])
            ids.append(index[point])
    return [pts,ids]
def segments(geom):
    for part in sh.get_parts(geom):
        for a,b in pairwise(sh.segmentize(part,25).coords):
            if math.dist(a,b)>.05:yield [round(v,3) for v in (*a,*b)]
bridges=sh.unary_union([l.buffer(w+.3,quad_segs=8) for l,(_,_,w,_,br) in zip(lines,edges) if br])
# The outer deck edge survives the union. No interior divider can block a branch.
rails=list(segments(road.boundary.intersection(bridges)))
marks=list(segments(road.buffer(-.46,quad_segs=3).simplify(.09).boundary))
laneIndex=sh.STRtree(lines)
for r in rails:
    geom=LineString([r[:2],r[2:]])
    for i in laneIndex.query(geom.buffer(10)):
        assert geom.distance(lines[i])>edges[i][2]-.35,(i,r)
# Trim the double centre lines at any multi-arm intersection and shallow merge.
degrees=[0]*len(nodes)
for a,b,*_ in edges:degrees[a]+=1;degrees[b]+=1
trims=[]
for i,(a,b,w,_,br) in enumerate(edges):
    l=lines[i];d=l.length
    trim=[0,0]
    for j in laneIndex.query(l.buffer(12)):
        if i==j: continue
        u,v,other,_,_=edges[j]
        if a in (u,v) and degrees[a]<=2:continue
        if b in (u,v) and degrees[b]<=2:continue
        cut=l.intersection(lines[j].buffer(other+.65))
        if cut.is_empty:continue
        t0,t1=sorted(l.project(Point(p)) for p in (cut.coords[0],cut.coords[-1]))
        if t0<d-t1:trim[0]=max(trim[0],t1)
        else:trim[1]=max(trim[1],d-t0)
    trims.append([round(x,2) for x in trim])
out=dict(paving=triangulate(road),walk=triangulate(walk),rails=rails,marks=marks,trims=trims)
(root/'surfaces.json').write_text(json.dumps(out,separators=(',',':')))
print('Connected paving,',len(out['paving'][1])//3,'triangles,',len(rails),'barrier segments. All centrelines unobstructed.')
