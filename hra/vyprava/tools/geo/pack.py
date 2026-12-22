"""Compile an offline city pack. Run from the raw data directory, see docs/sala.md."""
import json, math, sys, re, collections
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter
from shapely import Point, Polygon, LineString, STRtree, box
from shapely.geometry import shape
from meta import X, ox, oy, world, border, shapely
from ortho import tasks

OUT = Path(sys.argv[1] if len(sys.argv)>1 else 'out')
OUT.mkdir(exist_ok=True,parents=True)
def write(name,obj):
    data=json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    (OUT/(name+'.json')).write_text(data)
    print(name,len(data))
def rows(name):
    with open(name+'.jsonl') as f:
        for l in f: yield json.loads(l)
def ring(coords,closed=True):
    points=list(coords)
    if closed and points[0]==points[-1]: points.pop()
    a=[]
    for x,z in points:
        q=[round(x*10),round(z*10)]
        if len(a)<2 or a[-2:]!=q: a+=q
    return a
def polys(p):
    if p.geom_type=='Polygon':
        if not p.is_empty and p.area>0.6:yield p
    elif hasattr(p,'geoms'):
        for g in p.geoms:yield from polys(g)
def poly(p):
    return [ring(p.exterior.coords)]+[ring(h.coords) for h in p.interiors if Polygon(h).area>1]
def utm(p):
    return shapely.transform(shapely.transform(p,X.transform,interleaved=False),lambda x,y:(x-ox,oy-y),interleaved=False)
bounds=box(-4056,-5080,5080,8660)
margin=border.buffer(220).intersection(bounds)
shapely.prepare(margin)
shapely.prepare(border)
surface=[]; river=[]
for id,t,obj in rows('waters'):
    p=utm(shape(obj)).intersection(bounds)
    if not p.intersects(margin) or p.area<150:continue
    surface.append(p)
    if t.get('water')=='river':river.append(p)
water=shapely.unary_union(surface).buffer(0).simplify(.35)
rivers=shapely.unary_union(river).buffer(0).simplify(.25)
print('water',int(rivers.area),len(list(polys(water))))
def lines(p):
    if p.geom_type=='LineString' and p.length>0.6:yield p
    elif hasattr(p,'geoms'):
        for g in p.geoms:yield from lines(g)
# All official buildings, using the original geometry incl. courtyards. Do not duplicate
# the point and polygon representations found in some cadastral records.
uses=['unknown','individualResidence','residential','ancillary','industrial','agriculture','trade','publicServices','office','commerceAndServices','residenceForCommunities']
footprints=[]; homes=[]; metres=[]; records=0; measured=0
def add(p,h,k,n=0):
    p=p.simplify(.075)
    if p.area<=1 or len(ring(p.exterior.coords))<6:return
    footprints.append(p)
    homes.append([max(5,round(h*10)),uses.index(k) if k in uses else 0,*poly(p)])
for h,k,n,g,status in rows('inspire'):
    source=shapely.from_geojson(g)
    if source.is_empty or not source.intersects(margin):continue
    if source.intersects(border):
        records+=1
        if h and (status or '').endswith('measured') and source.geom_type=='Polygon':measured+=1
    for p in polys(shapely.make_valid(source)):add(p,h or 5,k)
official=len(homes)
print('Official',official,'in town',records,measured)
ref=STRtree(footprints)
write('buildings',dict(source='INSPIRE Buildings © GKÚ Bratislava, CC BY 4.0, October 2026. Projected to EPSG:32633, quantised to 0.1 m.',records=records,measured=measured,build=homes))
homes=[]
roadstyles={'motorway':0,'trunk':0,'primary':0,'trunk_link':1,'primary_link':1,'secondary':1,'secondary_link':1,'tertiary':2,'tertiary_link':2,'residential':3,'living_street':3,'unclassified':3,'road':3,'service':4,'pedestrian':5,'track':6,'cycleway':7,'path':8,'footway':8,'steps':8,'bridleway':8}
roads=[]; paths=[]; sizes=[]; names=['']; tracks=[]; osm_count=0; more=[]; centers=[]; nodes=[]; landmarks=[]
for kind,id,t,pts in rows('local'):
    if kind=='r':continue
    if kind=='n':
        loc=world(*pts[0])
        if not margin.contains(Point(loc)):continue
        if t.get('highway') in ('crossing','traffic_signals','bus_stop','street_lamp'):
            nodes.append([round(loc[0]*10),round(loc[1]*10),['crossing','traffic_signals','bus_stop','street_lamp'].index(t['highway'])])
        continue
    pts=[world(*v) for v in pts]
    ln=LineString(pts)
    if t.get('name')=='Váh' and t.get('waterway')=='river':
        for line in lines(ln.intersection(bounds)):centers.append(line)
    if not margin.intersects(ln):continue
    if 'building' in t and ln.is_closed and len(pts)>=4 and t['building'] not in ['no','ruins','construction','roof','collapsed']:
        new=shapely.make_valid(Polygon(pts))
        for p in polys(new):
            if p.area<3 or p.area>17000:continue
            neighbors=ref.query(p)
            overlaps=sum(footprints[i].intersection(p).area for i in neighbors)
            if overlaps>p.area*.12 or any(footprints[i].covers(p.representative_point()) for i in neighbors):continue
            name=t.get('building')
            key={'garage':'ancillary','garages':'ancillary','shed':'ancillary','house':'individualResidence','detached':'individualResidence','apartments':'residential','school':'publicServices','industrial':'industrial','hotel':'commerceAndServices','office':'office','retail':'trade','supermarket':'trade'}.get(name,'unknown')
            def number(s):return float((re.findall(r'[0-9]+[.]?[0-9]*',s or '') or [0])[0])
            h=number(t.get('height')) or (number(t.get('building:levels'))*3.1)
            if not h:h=(3.1 if p.area<50 or key=='ancillary' else 6.7 if p.area<165 else 8.6)
            if p.intersects(border):osm_count+=1
            add(p,h,key)
    elif 'highway' in t or t.get('railway') in ('rail','light_rail'):
        rail=t.get('railway') in ('rail','light_rail')
        typ=9 if rail else roadstyles.get(t.get('highway'))
        if typ is None or t.get('area')=='yes':continue
        n=t.get('name','')
        if n not in names:names.append(n)
        flags=(1 if t.get('bridge','no')!='no' else 0)+(2 if t.get('tunnel')=='yes' else 0)
        for seg in lines(ln.intersection(margin)):
            a=ring(seg.simplify(.15).coords,False)
            if len(a)<4:continue
            roads.append([typ,names.index(n),flags,a])
            paths.append(seg);sizes.append([5.4,4.6,4.4,3.8,2.7,3.3,1.95,1.8,1.45,3.1][typ])
    if t.get('name') and any(a in t for a in ('shop','leisure','amenity','office','historic','tourism','railway')):
        p=ln.centroid
        if border.contains(p):landmarks.append([round(p.x),round(p.y),t['name']])
line=shapely.line_merge(shapely.unary_union(centers))
line=max(lines(line),key=lambda l:l.length)
if line.coords[0][1]>line.coords[-1][1]:line=LineString(list(line.coords)[::-1])
print('centre',line.coords[0],line.coords[-1],line.length,'roads',len(roads),len(names),'extra buildings',len(homes),osm_count)
meta=dict(source='© OpenStreetMap contributors, ODbL 1.0, 2026-12-21. https://www.openstreetmap.org/copyright',zone='EPSG:32633',origin=[ox,oy],scale=.1,area=round(border.area),extra=osm_count)
write('map',dict(**meta,boundary=poly(border),center=ring(line.coords,False),rivers=[poly(p) for p in polys(rivers)],water=[poly(p) for p in polys(water)],build=homes,roads=roads,names=names,nodes=nodes,poi=landmarks))
# Cut the plane along the rivers and lakes. Each tile uses a georeferenced orthophoto.
inset=box(-2048,-3072,2048,1024)
land=box(-4096,-5120,5120,8704).difference(water.buffer(4.0,quad_segs=2).simplify(.25))
tiles=[]
for x,z,s,n,name in tasks():
    cell=box(x,z,x+s,z+s)
    if name.startswith('base'):cell=cell.difference(inset)
    tiles.append([name,x,z,s,[poly(p) for p in polys(cell.intersection(land))]])
# Build shoreline strips by constrained triangulation, respecting islands.
strips=[];vertices=[];idx={}
a=water.buffer(-1,quad_segs=2).simplify(.15)
b=water.buffer(4.0,quad_segs=2).simplify(.25)
bank=b.difference(a)
for p in polys(shapely.constrained_delaunay_triangles(bank)):
    row=[]
    for xy in list(p.exterior.coords)[:3]:
        if xy not in idx:
            idx[xy]=len(vertices)//3
            vertices.extend([round(xy[0]*10),-23 if a.distance(Point(*xy))<1 else 0,round(xy[1]*10)])
        row.append(idx[xy])
    strips+=row
write('ground',dict(source='Ortofotomozaika SR © GKÚ Bratislava, NLC, CC BY 4.0. Water boundaries © OpenStreetMap contributors, ODbL 1.0.',tiles=tiles,bank=vertices,indices=strips))
if '--skip-trees' in sys.argv:sys.exit(0)
# Classify likely tree canopy from texture and colour. Individual trees are stylised.
trees=[]
base=STRtree(footprints)
streets=STRtree(paths)
rng=np.random.default_rng(501)
wet=water.buffer(1)
shapely.prepare(wet)
for x,z,s,n,name in tasks():
    a=np.asarray(Image.open(name+'.jpg'),dtype='float32')
    r,g,b=a[:,:,0],a[:,:,1],a[:,:,2]
    rad=3 if 'base' in name else 10
    mean=uniform_filter(g,rad*2+1)
    var=uniform_filter(g*g,rad*2+1)-mean*mean
    canopy=(g>r*1.10)&(g>b*.98)&(b>r*.70)&(r<80)&(g<112)&(g>33)&(var>86)
    q=uniform_filter(canopy.astype('float32'),rad*2+1)
    dist=9 if 'base' in name else 6
    gx,gz=np.mgrid[x:x+s:dist,z:z+s:dist]
    px=gx.ravel()+rng.uniform(0,dist,gx.size)
    pz=gz.ravel()+rng.uniform(0,dist,gx.size)
    cx=np.clip(((px-x)*n/s).astype(int),0,n-1)
    cz=np.clip(((pz-z)*n/s).astype(int),0,n-1)
    valid=(q[cz,cx]>(.57 if 'base' in name else .48)) & shapely.contains_xy(margin,px,pz) & ~shapely.contains_xy(wet,px,pz)
    if 'base' in name:valid &= ~shapely.contains_xy(inset,px,pz)
    locs=shapely.points(px[valid],pz[valid])
    if len(locs):
        bi,bd=base.query_nearest(locs,return_distance=True,all_matches=False)
        si,sd=streets.query_nearest(locs,return_distance=True,all_matches=False)
        keep=np.ones(len(locs),dtype=bool)
        keep[bi[0,bd<2.6]]=False
        keep[si[0,sd<np.array(sizes)[si[1]]+.7]]=False
        for p in locs[keep]:
            trees+=[round(p.x*10),round(p.y*10),int(rng.integers(60,144))]
    del a,r,g,b,mean,var,canopy,q
    print(name,len(trees)//3)
write('trees',dict(source='Estimate using Ortofotomozaika SR © GKÚ Bratislava, NLC and vector features © OpenStreetMap contributors.',trees=trees))

