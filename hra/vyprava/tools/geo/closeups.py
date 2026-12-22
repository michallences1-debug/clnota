"""Terrain close-up layer. Input area.json is the Šaľa OSM boundary including relation 2210558.

Run from the raw data directory, with its path as the current directory and with
a separate directory for the cache. The normal offline build is self-contained.
Use Python with requests, shapely, pyproj and Pillow, plus the cwebp converter.
"""
import argparse, json, os, subprocess, sys, time
from pathlib import Path
import shapely
from PIL import Image, ImageStat
from meta import border
from ortho import image

ROOT = Path(__file__).resolve().parents[2]
LAND = ROOT/'assets/dunaj/join.json'
INDEX = ROOT/'assets/sala/detail.json'
BLOCK = 600
SIZE = 150
SAMPLES = 4000

def polygon(raw):
    rings = [list(zip(r[::2], r[1::2])) for r in raw]
    return shapely.make_valid(shapely.Polygon(rings[0],rings[1:]))

def encode(g):
    if g.geom_type=='Polygon' and g.area>.5:
        yield [[round(v) for pair in list(r.coords)[:-1] for v in pair] for r in [g.exterior,*g.interiors]]
    elif hasattr(g,'geoms'):
        for part in g.geoms:
            yield from encode(part)

def compile_index():
    ground=json.loads(LAND.read_text())
    dry=shapely.union_all([polygon(poly) for *_,polys in ground['tiles'] for poly in polys])
    district=border.buffer(36)
    shapely.prepare(dry)
    shapely.prepare(district)
    areas={}
    blocks={}
    for j in range(-32,53):
        for i in range(-20,33):
            x,z=i*SIZE,j*SIZE
            square=shapely.box(x,z,x+SIZE,z+SIZE)
            if not shapely.intersects(district,square):continue
            q=shapely.box(10*x,10*z,10*(x+SIZE),10*(z+SIZE))
            name=f'{i}_{j}'
            if dry.covers(q):areas[name]=1
            elif dry.intersects(q):
                v=list(encode(dry.intersection(q)))
                if not v:continue
                areas[name]=v
            else:continue
            blocks.setdefault((i//4,j//4),[]).append((i,j))
    contents={'cell':SIZE,'source':'Ortofotomozaika SR © GKÚ Bratislava, NLC · CC BY 4.0','tiles':areas}
    INDEX.write_text(json.dumps(contents,separators=(',',':'),ensure_ascii=False)+'\n')
    print(len(blocks),'blocks',len(areas),'cells',INDEX.stat().st_size,'B')
    return blocks

def acquire(where,blocks,limit):
    where.mkdir(parents=True,exist_ok=True)
    raw=where/'source'; raw.mkdir(exist_ok=True)
    targets=where/'sala'; targets.mkdir(exist_ok=True)
    def score(p):
        x,z=BLOCK*p[0]+300,BLOCK*p[1]+300
        return min((x-140)**2+(z+1225)**2,(x-1450)**2+(z+660)**2+790000,
                   (x-140)**2+(z+423)**2+500000)
    os.chdir(raw)
    for n,(i,j) in enumerate(sorted(blocks,key=score),1):
        if limit and n>limit:return
        pending=[(u,v) for u,v in blocks[i,j] if not (targets/f'{u}_{v}.webp').exists()]
        if not pending:continue
        name=f'ortho_{i}_{j}'
        image(BLOCK*i,BLOCK*j,BLOCK,SAMPLES,name)
        with Image.open(name+'.jpg') as photo:
            photo.load()
            if max(ImageStat.Stat(photo).stddev)<2: raise ValueError('Uniform response '+name)
        for u,v in pending:
            dest=targets/f'{u}_{v}.webp'
            temp=dest.with_suffix('.tmp')
            xx,zz=(u%4)*1000,(v%4)*1000
            subprocess.run(['cwebp','-quiet','-q','81','-m','3','-crop',str(xx),str(zz),'1000','1000',
                            name+'.jpg','-o',str(temp)],check=True)
            temp.replace(dest)
        print(f'{n}/{len(blocks)} · {name}, {len(pending)} tiles')
        time.sleep(1)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('destination',type=Path)
    args.add_argument('--index-only',action='store_true')
    args.add_argument('--limit',type=int,default=0)
    opt=args.parse_args()
    blocks=compile_index()
    if not opt.index_only:acquire(opt.destination.resolve(),blocks,opt.limit)
