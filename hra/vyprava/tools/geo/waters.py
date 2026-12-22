import osmium as os, json
from meta import *
g=os.geom.GeoJSONFactory()
with open('waters.jsonl','w') as f:
 for a in os.FileProcessor('slovakia.osm.pbf').with_locations().with_areas().with_filter(os.filter.EntityFilter(os.osm.AREA)).with_filter(os.filter.TagFilter(('natural','water'),('waterway','riverbank'))):
  p=next(iter(next(a.outer_rings()))).location
  if 17.60<p.lon<18.10 and 47.96<p.lat<48.36:
   print(json.dumps([a.id,dict(a.tags),json.loads(g.create_multipolygon(a))],ensure_ascii=False),file=f)
