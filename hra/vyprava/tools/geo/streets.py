"""Additional street detail for the Šaľa map, generated from offline source files.

Run after pack.py. The source directory contains local.jsonl and the orthophoto
tiles. Output records refer to existing footprint and road indices.
"""
import argparse
from collections import defaultdict
import heapq
import json
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from pyproj import Transformer
import shapely as sh
import shapely.affinity

ROOT = Path(__file__).resolve().parents[2]
PROJECT = Transformer.from_crs(4326, 32633, always_xy=True)
HALF = [5.4, 4.6, 4.4, 3.8, 2.7, 3.3, 1.95, 1.8, 1.45, 3.1]
STORES = {
    'supermarket': 'Potraviny', 'convenience': 'Potraviny', 'grocery': 'Potraviny',
    'florist': 'Kvety', 'chemist': 'Drogéria', 'drugstore': 'Drogéria',
    'hairdresser': 'Kaderníctvo', 'optician': 'Optika', 'bakery': 'Pekáreň',
    'bicycle': 'Bicykle', 'car_repair': 'Autoservis', 'car_parts': 'Autodiely',
    'clothes': 'Móda', 'boutique': 'Móda', 'shoes': 'Obuv', 'books': 'Knihy',
    'beauty': 'Kozmetika', 'electronics': 'Elektro', 'mobile_phone': 'Mobily',
    'butcher': 'Mäso', 'pet': 'Chovateľstvo', 'paint': 'Farby a laky',
    'pharmacy': 'Lekáreň', 'cafe': 'Kaviareň', 'pub': 'Piváreň', 'bank': 'Banka',
    'post_office': 'Pošta', 'restaurant': 'Reštaurácia', 'fast_food': 'Bistro',
    'fuel': 'Palivá', 'ice_cream': 'Zmrzlina', 'confectionery': 'Cukráreň',
    'car_wash': 'Autoumyváreň', 'bar': 'Bar',
}
OBJECTS = ['bench', 'waste_basket', 'parcel_locker', 'bicycle_parking',
           'recycling', 'charging_station', 'bollard', 'give_way', 'stop', 'bus_stop']
ROOFS = {'gabled': 1, 'hipped': 2, 'flat': 3, 'pyramidal': 4, 'mansard': 5}


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
                    + '\n', encoding='utf8')
    print(path.name, path.stat().st_size, {k: len(v) for k, v in data.items() if isinstance(v, list)})


def world(point):
    x, y = PROJECT.transform(*point)
    return (round(x-714000, 2), round(5337000-y, 2))


def coords(raw):
    return [(x/10, z/10) for x, z in zip(raw[::2], raw[1::2])]


def packed(g):
    return [round(10*v) for xy in g.coords for v in xy]


def polygon(rings):
    return sh.Polygon(coords(rings[0]), [coords(h) for h in rings[1:]]).buffer(0)


def pieces(g):
    if g.is_empty:
        return
    if hasattr(g, 'geoms'):
        for sub in g.geoms:
            yield from pieces(sub)
    else:
        yield g


def roof_colours(source, buildings):
    """Sample roof pixels inside each surveyed footprint, avoiding green crowns.

    Hue and contrast inform the material palette. No orthophoto fragments
    or window details are embedded in the resulting building mesh.
    """
    cells = []
    for j in range(2):
        for i in range(2):
            cells.append((-2048+i*2048, -3072+j*2048, 2048, f'town{j}{i}'))
    for j in range(3):
        for i in range(2):
            cells.append((-4096+i*4608, -5120+j*4608, 4608, f'base{j}{i}'))
    out = [0]*len(buildings)
    done = set()
    index = sh.STRtree(buildings)
    for x, z, size, name in cells:
        tile = sh.box(x, z, x+size, z+size)
        photo = np.asarray(Image.open(source/(name+'.jpg')).convert('RGB'))
        scale = len(photo)/size
        for i in index.query(tile):
            if i in done:
                continue
            block = buildings[i]
            if block.area < 12:
                continue
            visible = block.intersection(tile)
            if visible.area < .42*block.area:
                continue
            inside = max((p for p in pieces(visible) if p.geom_type=='Polygon'), key=lambda p:p.area)
            if inside.area > 48:
                inset = inside.buffer(-.85, quad_segs=1)
                if inset.area > .22*inside.area:
                    inside = max(pieces(inset), key=lambda p:p.area)
            pts = lambda ring: [(round((u-x)*scale),round((v-z)*scale)) for u,v in ring.coords]
            left, top, right, bottom = inside.bounds
            l,r = max(0,math.floor((left-x)*scale)),min(len(photo),math.ceil((right-x)*scale)+1)
            t,b = max(0,math.floor((top-z)*scale)),min(len(photo),math.ceil((bottom-z)*scale)+1)
            mask = Image.new('1',(r-l,b-t))
            draw = ImageDraw.Draw(mask)
            def paint(ring, color):
                draw.polygon([(u-l,v-t) for u,v in pts(ring)], fill=color)
            paint(inside.exterior, 1)
            for hole in inside.interiors:
                paint(hole, 0)
            rgb = photo[t:b,l:r][np.asarray(mask)].astype(float)
            red,green,blue = rgb.T
            lum = .25*red+.55*green+.2*blue
            good = (lum>29)&(green<red*1.1+2)&(green<blue*1.26+5)
            if np.count_nonzero(good)<max(5,len(rgb)*.21):
                continue
            rgb = rgb[good]
            y = np.mean(rgb,axis=1)
            main = rgb[y>=np.percentile(y,32)]
            col = np.median(main,axis=0)
            # Map the unlit, partly shaded aerial colour into a restrained
            # daylight albedo. Keep warm tile and cooler sheet metal distinct.
            col = col*.87+34
            col = col.mean()+(col-col.mean())*1.16
            u,v,w = np.rint(np.clip(col,43,223)).astype(int)
            out[i] = int((u<<16)+(v<<8)+w)
            done.add(i)
    return out


def osm_rows(source, boundary):
    for line in (source/'local.jsonl').open(encoding='utf8'):
        tag, _, tags, points = json.loads(line)
        if tag=='r':
            continue
        if not any(k in tags for k in ('shop','amenity','barrier','highway','building')):
            continue
        xy = [world(q) for q in points]
        if tag=='n':
            obj = sh.Point(xy[0])
        else:
            obj = sh.LineString(xy)
        if not boundary.intersects(obj):
            continue
        yield tags, obj


def number(text):
    return int(text) if str(text).isdecimal() else 0


def classify(rows, blocks, roads, record):
    by_house = sh.STRtree(blocks)
    by_road = sh.STRtree(roads)
    tags_at = {}
    storefront = {}
    details = {}
    parking = []
    props, fences, zebras = [], [], []
    names = []

    for tags, obj in rows:
        street = tags.get('highway')
        amenity = tags.get('amenity')
        barrier = tags.get('barrier')
        shape = obj.geom_type=='LineString' and obj.is_ring
        poly = sh.Polygon(obj) if shape else None
        pos = poly.representative_point() if shape else obj.centroid
        x,z = pos.coords[0]

        if shape and 'building' in tags:
            floors = min(40, number(tags.get('building:levels')))
            roof = ROOFS.get(tags.get('roof:shape'),0)
            if floors or roof:
                for i in by_house.query(poly):
                    house = blocks[i]
                    if house.area<=1 or poly.area<=1:
                        continue
                    overlap = house.intersection(poly).area
                    if overlap<.54*house.area or overlap<.38*poly.area:
                        continue
                    h = record[int(i)][0]/10
                    valid = floors if floors and 2.1<=h/floors<=5.4 else 0
                    if valid or roof:
                        tags_at[int(i)] = [valid,roof]
        label = STORES.get(tags.get('shop'),STORES.get(amenity))
        if label:
            nearest = int(by_house.nearest(pos))
            if blocks[nearest].distance(pos)<2 and blocks[nearest].area>24:
                offset = pos.distance(blocks[nearest].centroid)
                if nearest not in storefront or offset<storefront[nearest][0]:
                    storefront[nearest] = (offset,label,round(x*10),round(z*10))

        if amenity=='parking' and shape and tags.get('parking','surface') in ('surface','street_side'):
            if poly.area>20:
                parking.append(poly)

        detail = next((t for t in (street,amenity,barrier) if t in OBJECTS),None)
        if detail and (shape or obj.geom_type=='Point'):
            field = tags.get('direction','')
            direction = {'backward':-1,'forward':-2}.get(field,number(field) if field else -3)
            name = ''
            if detail=='bus_stop':
                name = (tags.get('name') or '').replace('Šaľa,','').strip(', ').replace('hospod.','hosp.')
                if name=='AS':
                    name='Autobusová stanica'
                if name and name not in names:
                    names.append(name)
            props.append([round(x*10),round(z*10),OBJECTS.index(detail),direction,
                          names.index(name) if name else -1])
        if street=='crossing' and tags.get('crossing:markings')=='no':
            zebras.append([round(x*10),round(z*10)])
        if obj.geom_type!='LineString':
            continue
        if barrier in ('fence','wall','guard_rail','hedge') and obj.length>1.5:
            fences.append([('fence','wall','guard_rail','hedge').index(barrier),packed(obj.simplify(.18))])
        if street:
            # One source way can be split when clipping it to the city.
            for j in by_road.query(obj):
                road=roads[j]
                if road.length>obj.length+.8:
                    continue
                if road.interpolate(.5, normalized=True).distance(obj)>.31:
                    continue
                if sh.Point(road.coords[0]).distance(obj)>.24 or sh.Point(road.coords[-1]).distance(obj)>.24:
                    continue
                flags=(1 if tags.get('oneway')=='yes' else 0)+(2 if tags.get('junction')=='roundabout' else 0)
                speed=number(tags.get('maxspeed'))
                lanes=number(tags.get('lanes'))
                if flags or speed or lanes:
                    details[int(j)]=[flags,min(120,speed),min(5,lanes)]
    labels=sorted(set(s[1] for s in storefront.values()))
    shops=[[i,labels.index(s[1]),s[2],s[3]] for i,s in sorted(storefront.items())]
    return dict(levels=[[i,*val] for i,val in sorted(tags_at.items())],shops=shops,labels=labels,
                stops=names,props=props,fences=fences,unmarked=zebras,
                links=[[i,*val] for i,val in sorted(details.items())]),parking,details


def lots(areas, blocks, roads, types):
    """Fit parking stalls inside mapped car parks, keeping the aisles clear."""
    cars = []
    lines = []
    by_road = sh.STRtree(roads)
    by_house = sh.STRtree(blocks)
    for p in areas:
        if p.area<23 or p.minimum_clearance<.02:
            continue
        coords = list(p.minimum_rotated_rectangle.exterior.coords)
        x,z = coords[0]
        u,v = coords[1]
        l = math.hypot(u-x,v-z)
        w = math.dist(coords[2],coords[1])
        if w>l:
            x,z = coords[1]
            u,v = coords[2]
            l,w = w,l
        dx,dz = (u-x)/l,(v-z)/l
        ox,oz = coords[2] if (x,z)==coords[0] else coords[3]
        normal = 1 if dx*(oz-z)>dz*(ox-x) else -1
        def at(a,b):
            return x+dx*a-dz*b*normal,z+dz*a+dx*b*normal
        lines.append(packed(p.exterior))
        sh.prepare(p)
        parallel=w<4.6
        if w<1.92:
            continue
        nl=max(1,int(l/(5.9 if parallel else 2.64)))
        nr=1 if w<10 else max(2,2*int((w+1)/14))
        for row in range(nr):
            offset=w/2 if nr==1 else 2.28+row*(w-4.56)/(nr-1)
            for i in range(nl):
                mid=(i+.5)*l/nl
                a,b=(2.18,.89) if parallel else (.91,2.18)
                q=sh.Polygon([at(mid+j*a,offset+k*b) for j,k in ((-1,-1),(-1,1),(1,1),(1,-1))])
                if not p.covers(q) or len(by_house.query(q,predicate='intersects')):
                    continue
                blocked=False
                for road in by_road.query(q,predicate='dwithin',distance=5.5):
                    if types[road]<=4 and roads[road].distance(q)<HALF[types[road]]+.09:
                        blocked=True
                        break
                if blocked:
                    continue
                X,Z=at(mid,offset)
                angle=math.atan2(dz,dx)+(0 if parallel else math.pi/2)
                cars.append([round(X*10),round(Z*10),round(angle*1000),int(parallel)])
    return cars,lines


def corridors(m, details):
    """Directed paths through the real OSM graph. Retain the source indices."""
    graph=defaultdict(list)
    for i,(kind,_,_,raw) in enumerate(m['roads']):
        if kind>3:
            continue
        flags,v,_=details.get(i,(0,0,0))
        speed=min(52,v or [50,45,43,32][kind])
        xy=list(zip(raw[::2],raw[1::2]))
        for j,(a,b) in enumerate(zip(xy,xy[1:])):
            cost=math.dist(a,b)/speed
            graph[a].append((b,i,j,j+1,cost))
            if not flags&3:
                graph[b].append((a,i,j+1,j,cost))
    def path(goals):
        source=(goals[0],goals[0],1)
        distances={source:0}
        queue=[(0,source)]
        reached={}
        while queue:
            cost,here=heapq.heappop(queue)
            prev,start,stage=here
            if stage==len(goals):
                break
            if distances[here]<cost:
                continue
            for b,i,j,k,d in graph[start]:
                # Avoid turning the car around on the spot at a waypoint.
                turn=0
                if prev!=start:
                    u=math.dist(prev,start)*math.dist(start,b)
                    dot=sum((s-a)*(c-s) for a,s,c in zip(prev,start,b))/u
                    if dot<-.62:
                        continue
                    turn=1.35*(1-dot)
                end=(start,b,stage+int(b==goals[stage]))
                new=cost+d+turn
                if distances.get(end,float('inf'))<=new:
                    continue
                reached[end]=(here,i,j,k)
                distances[end]=new
                heapq.heappush(queue,(new,end))
        else:
            raise ValueError(f'No road connection {goals}')
        sequence=[]
        while here!=source:
            here,i,j,k=reached[here]
            sequence.append([i,j,k])
        return sequence[::-1]
    points=[
      (-2704,-1437), (2698,-714), (-1624,1081), (-492,-1978),
      (2636,6851), (3364,-3980), (2273,2931), (-955,-603),
      (-125,-131), (870,-1390), (-1049,115), (618,-1664),
      (-341,100), (85,-420), (111,95), (-456,-346),
    ]
    nodes=[min(graph,key=lambda pt:math.dist(pt,(x*10,z*10))) for x,z in points]
    out=[]
    # Town crossings, suburban approaches and two local routes with stops.
    for chain in [(0,1),(2,8,1),(0,4),(3,2),(4,6),(0,5),(3,14,4),(2,10,7,0),(0,15,3),(4,8,2),(1,9,5),(3,13,8,4)]:
        for ids in [chain,chain[::-1]]:
            links=[]
            itinerary=path([nodes[a] for a in ids])
            for i,j,k in itinerary:
                if links and links[-1][0]==i and links[-1][2]==j and (k-j)*(j-links[-1][1])>0:
                    links[-1][2]=k
                else:
                    links.append([i,j,k])
            out.append(links)
    return out


def pavements(m,roads,parking):
    # Derive a continuous kerb around junctions, dropping it where a parking
    # entrance or a driveway is present in the OSM road graph.
    def merge(items):
        return sh.unary_union(items, grid_size=.02)
    def oval(x,z,a,b):
        return sh.affinity.scale(sh.Point(x,z).buffer(1),a,b)
    urban = oval(-366,-38,1350,1320).union(oval(1025,-1788,727,961))
    asphalt=[]
    foot=[]
    for r,(kind,_,flag,_) in zip(roads,m['roads']):
        if flag&2 or kind>4:
            continue
        asphalt.append(r.buffer(HALF[kind], quad_segs=3))
        if kind<4 and not flag&1:
            w = 1.68 if kind<3 else 1.28
            foot.append(r.buffer(HALF[kind]+w,quad_segs=3))
    streets=merge(asphalt)
    paved=streets.buffer(1.86,quad_segs=3).buffer(-1.86,quad_segs=3)
    margin=merge(foot).intersection(urban)
    obstacles=merge(parking+[r.buffer(3.12) for r,(k,*_) in zip(roads,m['roads']) if k==9])
    walks=margin.difference(paved).difference(obstacles)
    walks=walks.buffer(-.26,quad_segs=2).buffer(.26,quad_segs=1)
    def polygons(geom,small):
        result=[]
        for poly in pieces(sh.set_precision(geom.simplify(.113),.1)):
            if poly.geom_type!='Polygon' or poly.area<small:
                continue
            result.append([packed(ring) for ring in [poly.exterior,*poly.interiors]])
        return result
    return polygons(walks,2.1),polygons(paved.difference(streets),.22)


def street_life(assets,m,data,blocks,roads,parking):
    # Keep walkers and cyclists on the mapped path, with room for their
    # shoulders. Split at every change of surface instead of crossing lanes.
    kinds=[r[0] for r in m['roads']]
    hard=[r.buffer(HALF[t]+.72,quad_segs=2) for r,t in zip(roads,kinds) if t<=4 or t==9]
    hard.extend(poly.buffer(1.05,quad_segs=1) for poly in blocks)
    hard.extend(poly.buffer(.6,quad_segs=2) for poly in parking)
    hard.extend(sh.LineString(coords(p)).buffer(.5,quad_segs=2) for _,p in data['fences'])
    hard.extend(sh.Point(x*.1,z*.1).buffer(1.42 if kind in (0,2,9) else .83)
                for x,z,kind,*_ in data['props'])
    hard.extend(sh.Point(x*.1,z*.1).buffer(.68) for x,z,k in m['nodes'] if k==3)
    # The independent sculptures of the pedestrian mall have no cadastral
    # footprint. Keep both walking directions clear of each stone pedestal.
    for x,z,r in [(-109.78,-117.47,5.25),(-89.88,-127.81,1.55),(-96.92,-135.54,1.55),
                  (-150.4,-123.94,1.27),(-146.03,-128.55,1.27),(-141.87,-132.93,1.27)]:
        hard.append(sh.Point(x,z).buffer(r,quad_segs=5))
    obstacle=sh.STRtree(hard)
    places=json.loads((assets.parent/'dunaj/join.json').read_text(encoding='utf8'))
    ground=sh.unary_union([polygon(raw) for name,x,z,size,polys in places['tiles']
                             if name.startswith('town') for raw in polys])
    safe=ground.buffer(-.63,quad_segs=1)
    bike_safe=ground.buffer(-1.32,quad_segs=1)
    sh.prepare(safe)
    trees=json.loads((assets/'trees.json').read_text(encoding='utf8'))['trees']
    crowns=sh.STRtree(sh.points(np.asarray(trees).reshape(-1,3)[:,:2]*.1))
    footways=[polygon(rings) for rings in data['walks']]
    on_kerb=sh.STRtree(footways)
    paths=[]
    selected=[]

    def add_route(kind,h,curve):
        minimum=46 if kind==7 else 17
        for line in pieces(curve):
            if line.geom_type!='LineString' or line.length<minimum:
                continue
            if line.is_ring:
                continue
            mid=line.interpolate(.5,normalized=True)
            in_centre=mid.distance(sh.Point(-133,-117))<192
            # One person on the shorter paths, more on the pedestrian mall.
            if not in_centre and kind==8 and line.length<48:
                continue
            if any(line.distance(q)<.71 for q in selected):
                continue
            selected.append(line)
            paths.append([int(kind==7),h,packed(line)])

    for k in (7,5,8):
        candidates=sorted([r for r,(kind,_,flag,_) in zip(roads,m['roads'])
                           if k==kind and not flag and r.length>17],key=lambda q:q.length,reverse=True)
        for r in candidates:
            if k==8 and not (-1600<r.centroid.x<1580 and -2350<r.centroid.y<1140):
                continue
            lane=r.offset_curve(.47,quad_segs=2) if k==5 else r
            if not safe.intersects(lane):
                continue
            lane=lane.intersection(bike_safe if k==7 else safe)
            extra=.69 if k==7 else 0
            obstacles=[hard[i] for i in obstacle.query(lane,predicate='dwithin',distance=extra)]
            obstacles.extend(crowns.geometries[i].buffer(.93,quad_segs=2)
                             for i in crowns.query(lane,predicate='dwithin',distance=.97+extra))
            if obstacles:
                lane=lane.difference(sh.unary_union(obstacles).buffer(extra,quad_segs=2))
            if lane.length<16:
                continue
            kerbs=sh.unary_union([footways[i] for i in on_kerb.query(lane,predicate='intersects')])
            add_route(k,[12,11,10][(5,7,8).index(k)],lane.difference(kerbs.buffer(.36+extra)))
            if k!=7:
                add_route(k,108,lane.intersection(kerbs.buffer(-.31)))
    # Fishing places are on level ground beside a sloping bank. The line
    # finishes well outside the gravel shelf and away from the swimming area.
    river=polygon(m['rivers'][0])
    for seed in [(-406,-1348), (-277,-1282), (-149,-1228), (2,-1163),
                 (-120,-1364), (23,-1378), (369,-1147), (302,-967),
                 (992,-650), (1136,-499)]:
        pick=sh.Point(*seed)
        best=None
        for q in range(0,84):
            a=math.tau*q/84
            origin=sh.Point(seed[0]+math.cos(a)*38,seed[1]+math.sin(a)*38)
            coast=sh.shortest_line(origin,ground.boundary)
            if coast.length<.05:
                continue
            x,z=coast.coords[-1]
            dx,dz=(origin.x-x)/coast.length,(origin.y-z)/coast.length
            if ground.covers(origin):
                dx,dz=-dx,-dz
            start=sh.Point(x-dx*1.03,z-dz*1.03)
            target=sh.Point(x+dx*11.83,z+dz*11.83)
            if not safe.contains(start) or not river.contains(target) or ground.covers(target):
                continue
            if len(obstacle.query(start,predicate='dwithin',distance=1.4)):
                continue
            if len(crowns.query(start,predicate='dwithin',distance=2.48)):
                continue
            if any(q.distance(start)<1.9 for q in selected):
                continue
            if not best or start.distance(pick)<best[0]:
                best=(start.distance(pick),start,target)
        if best and best[0]<50:
            _,start,target=best
            selected.append(start)
            paths.append([2,0,packed(sh.LineString([start,target]))])
    return paths


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path,help='Raw local data directory')
    parser.add_argument('--assets',type=Path,default=ROOT/'assets/sala')
    parser.add_argument('--out',type=Path,default=ROOT/'assets/sala')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    m=json.loads((args.assets/'map.json').read_text(encoding='utf8'))
    b=json.loads((args.assets/'buildings.json').read_text(encoding='utf8'))
    record=b['build']+m['build']
    blocks=[polygon(r[2:]) for r in record]
    roads=[sh.LineString(coords(r[3])) for r in m['roads']]
    boundary=polygon(m['boundary']).buffer(220)
    sh.prepare(boundary)
    data,parking,details=classify(osm_rows(args.source,boundary),blocks,roads,record)
    data['routes']=corridors(m,details)
    data['stalls'],data['lots']=lots(parking,blocks,roads,[r[0] for r in m['roads']])
    data['walks'],data['turns']=pavements(m,roads,parking)
    data['paths']=street_life(args.assets,m,data,blocks,roads,parking)
    source=m['source']+' Exclusions use INSPIRE buildings © GKÚ Bratislava and Ortofotomozaika SR © GKÚ Bratislava, NLC, CC BY 4.0.'
    write(args.out/'streets.json',dict(source=source,scale=.1,**data))
    roofs=roof_colours(args.source,blocks)
    source='Ortofotomozaika SR © GKÚ Bratislava, NLC, CC BY 4.0. Roof material colour estimates from local aerial samples.'
    write(args.out/'roofs.json',dict(source=source,colour=roofs))
    print(sum(bool(c) for c in roofs),'roof estimates')


if __name__=='__main__':
    main()

