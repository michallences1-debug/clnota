from meta import *
import struct, sqlite3,sys,collections
from shapely.ops import transform
db=sqlite3.connect('file:data/INSPIRE_BU.gpkg?immutable=1',uri=True)
q='''select geometry,heightAboveGround, currentUse,status,geographicalName from Building where fid in(select id from rtree_Building_geometry where maxx>=17.829 and minx<=17.949 and maxy>=48.075 and miny<=48.197)'''
bb=border.buffer(235)
a=collections.Counter()
with open('inspire.jsonl','w') as f:
 for i,(g,h,kind,status,name) in enumerate(db.execute(q)):
  p=shapely.from_wkb(g[8+[0,32,48,48,64][(g[3]>>1)&7]:])
  p=shapely.transform(p,X.transform,interleaved=False)
  p=shapely.transform(p,lambda x,y:(x-ox,oy-y),interleaved=False)
  if not p.intersects(bb):continue
  kind=kind.split('/')[-1] if kind else 'unknown'
  if border.intersects(p):
   a[kind]+=1
   a['total']+=1
   if h and h>0 and (status or '').endswith('measured'):a['measured']+=1
  print(json.dumps([h,kind,name,shapely.to_geojson(p),status],ensure_ascii=False),file=f)
print(a)
