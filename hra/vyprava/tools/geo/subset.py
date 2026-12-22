import osmium as os, json, time, collections,sys
def extract():
 start=time.time()
 # The pyosmium reader hands all nodes to the location index in C++.
 src=os.FileProcessor('slovakia.osm.pbf').with_locations().with_filter(os.filter.KeyFilter('highway','waterway','landuse','bridge','man_made','leisure','amenity','natural','building','building:part','water','place','tourism','railway','sport','historic','shop','power','aeroway','barrier','boundary','name','amenity:sk','area:highway','public_transport'))
 def ok(loc):return 17.81<loc.lon<17.97 and 48.055<loc.lat<48.22
 counts=collections.Counter()
 keep=set()
 with open('local.jsonl','w') as f:
  for obj in src:
   if obj.is_node():
    if not ok(obj.location):continue
    pts=[(obj.lon,obj.lat)]
   elif obj.is_way():
    if len(obj.nodes)<2 or not (ok(obj.nodes[0].location) or ok(obj.nodes[-1].location) or ok(obj.nodes[len(obj.nodes)//2].location)):continue
    pts=[(n.lon,n.lat) for n in obj.nodes]
    keep.add(obj.id)
   else:
    if obj.tags.get('type') not in ('multipolygon','boundary') or not any(m.type=='w' and m.ref in keep for m in obj.members):continue
    pts=[(m.ref,m.role) for m in obj.members if m.type=='w']
   counts[obj.type_str()]+=1
   print(json.dumps([obj.type_str(),obj.id,dict(obj.tags),pts],separators=(',',':'),ensure_ascii=False),file=f)
 print(counts,time.time()-start)
if __name__=='__main__':extract()
