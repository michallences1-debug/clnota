"""Terrain, land use, and riverfront building envelopes for the 3D world.

All terrain is relative to the local game water plane. Do not interpret the
height field as a survey of water levels or the building boxes as collision
geometry. Actual source references and approximations are in docs/dunaj.md.
"""
import argparse
import base64
from collections import defaultdict
from functools import lru_cache
import gzip
import json
from pathlib import Path
import struct
import time

import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
import requests
from scipy.ndimage import binary_dilation, gaussian_filter, median_filter
from scipy.spatial import cKDTree
import shapely as sh
from shapely.geometry import Polygon
from pyproj import Transformer

from dunaj import save
from dunaj_cover import ASSETS, hydro_tiles
from dunaj_geo import COUNTRIES, SOURCE

DEM = ('Terrain Tiles (Mapzen) · https://registry.opendata.aws/terrain-tiles/ · '
       'Europe terrain data produced using Copernicus data and information funded by '
       'the European Union - EU-DEM layers. Global GMTED2010 and SRTM terrain data '
       'courtesy of the U.S. Geological Survey.')
N = 64
SIZE = N+1
SCALE = np.array([77000., 111200.])


def encode(data):
    return base64.b64encode(data).decode('ascii')


def runs(grid, dtype):
    values = np.asarray(grid).ravel()
    if not values.any():
        return ''
    edges = np.r_[0, np.flatnonzero(values[1:] != values[:-1])+1, len(values)]
    out = bytearray()
    for lo, hi in zip(edges, edges[1:]):
        v = int(values[lo])
        for a in range(lo, hi, 256):
            out.extend(struct.pack(dtype, min(hi-a, 256)-1, v))
    return encode(out)


def hydro(key, record):
    """Reuse the actual water vertex array. The asset only stores triangles."""
    i, j = key
    scale, polys = record
    x, y = i*60000, j*40000
    corners = [(x, y+40000), (x+60000, y+40000), (x+60000, y), (x, y)]
    points = list(corners)
    water = []
    for rings in polys:
        coords = [np.asarray(r).reshape((-1, 2))*round(scale*1e6) for r in rings]
        water.append(Polygon(coords[0], coords[1:]))
        for ring in coords:
            points.extend(map(tuple, ring))
    ids = {p: index for index, p in enumerate(points)}
    wet = sh.union_all(water)
    dry = Polygon(corners).difference(wet)
    mesh = sh.constrained_delaunay_triangles(dry)
    assert abs(mesh.area-dry.area) < .01
    tris = sh.get_coordinates(mesh).reshape((-1, 4, 2))[:, :3].reshape((-1, 2))
    indices = np.fromiter((ids[tuple(p)] for p in tris), dtype='<u2')
    return encode(indices.tobytes()), sh.transform(wet, lambda p: p/1e6)


@lru_cache(maxsize=6)
def hgt(work, x, y):
    folder = work/'dem'
    folder.mkdir(exist_ok=True)
    name = f'N{y:02d}E{x:03d}.hgt.gz'
    path = folder/name
    if not path.exists():
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N{y:02d}/{name}'
        response = requests.get(url, timeout=60)
        response.raise_for_status()
        path.write_bytes(response.content)
    with gzip.open(path) as stream:
        return np.frombuffer(stream.read(), dtype='>i2').reshape((3601, 3601))


def elevations(work, lon, lat):
    cells = np.floor(lon).astype(int)*100+np.floor(lat).astype(int)
    out = np.zeros(lon.shape, dtype=np.float32)
    for code in np.unique(cells):
        x, y = divmod(int(code), 100)
        patch = hgt(work, x, y)
        where = cells == code
        i = np.rint((lon[where]-x)*3600).astype(int)
        j = np.rint((1+y-lat[where])*3600).astype(int)
        out[where] = patch[j, i]
    return np.clip(out, -5, 2000)


def axis_heights(work):
    d = json.loads((ASSETS/'dunaj'/'route.json').read_text(encoding='utf8'))
    v = json.loads((ASSETS/'vah'/'map.json').read_text(encoding='utf8'))
    x, z = np.asarray(v['center']).reshape((-1, 2)).T*v['scale']
    to_geo = Transformer.from_crs(v['zone'], 'EPSG:4326', always_xy=True).transform
    local = np.column_stack(to_geo(x+v['origin'][0], v['origin'][1]-z))
    points = np.vstack((local[::7], np.asarray(d['center']).reshape((-1, 3))[:, :2]*d['scale']))
    z = elevations(work, *points.T)
    z = median_filter(z, size=17)
    return cKDTree(points*SCALE), z


def neighbours(key):
    return ((key[0]+a, key[1]+b) for a in (-1, 0, 1) for b in (-1, 0, 1))


def raster_transform(i, j, pad=0):
    return from_origin(.06*(i-(.5+pad)/N), .04*(j+1+(.5+pad)/N), .06/N, .04/N)


def relief(work, key, water, track, reference):
    # Use a halo so adjacent tiles have bit-identical shared heights.
    i, j = key
    if i >= 492:  # level terrain in the outer delta
        return ''
    pad = 3
    r = np.arange(-pad, SIZE+pad)
    lon, lat = np.meshgrid((i*N+r)*(.06/N), ((j+1)*N-r)*(.04/N))
    h = elevations(work, lon, lat)
    coords = np.stack((lon, lat), axis=-1)*SCALE
    dist, ix = track.query(coords)
    h = gaussian_filter(h-reference[ix], .64, radius=2)
    # Omit canopy and levee noise in the low floodplain. Keep hills, cliffs
    # and the shape of the high banks. Nothing can rise through the river.
    h = np.clip(h-9, 0, 1500)
    h *= np.clip((7200-dist)/1700, 0, 1)
    if h.max() < 3:
        return ''
    wet = rasterize([water[k] for k in neighbours(key) if k in water],
                    out_shape=h.shape, transform=raster_transform(i, j, pad), all_touched=True)
    h[binary_dilation(wet != 0, structure=np.ones((3, 3), bool))] = 0
    h[h < 2] = 0
    # Coarsen only the vertical samples of distant relief.
    h = np.rint(h[pad:-pad, pad:-pad]/2).astype('uint16')
    return pack_height(h)


def terrain(work, cells, track, reference):
    records, water = {}, {}
    for key, cell in cells.items():
        triangles, poly = hydro(key, cell)
        water[key] = poly
        records[key] = ['', '', '', triangles]
    # The first ring of neighbouring land is also visible from the river.
    around = {p for k in cells for p in neighbours(k)}
    for key in sorted(around):
        heights = relief(work, key, water, track, reference)
        if heights:
            records.setdefault(key, ['', '', '', ''])[1] = heights
    return records, water


def key_text(key):
    return f'{key[0]},{key[1]}'


def checkpoint(work):
    cells = hydro_tiles()
    track, reference = axis_heights(work)
    records, _ = terrain(work, cells, track, reference)
    data = {key_text(k): v for k, v in records.items()}
    (work/'relief.tmp').write_text(json.dumps(data, separators=(',', ':')), encoding='utf8')
    print(f'{len(records)} cells / {sum(len(v[1]) for v in records.values()):,} relief bytes', flush=True)



def pack_height(height):
    """Vertical delta in steps of 2 m. Reserve 127 for absolute values."""
    previous = 0
    out = bytearray()
    arr = height.ravel()
    changes = np.r_[0, np.flatnonzero(arr[1:] != arr[:-1])+1, len(arr)]
    for lo, hi in zip(changes, changes[1:]):
        value = int(arr[lo])
        count = int(hi-lo)
        if value != previous:
            difference = value-previous
            if abs(difference) < 64:
                out.append(difference+63)
            else:
                out.extend(struct.pack('<BH', 127, value))
            previous = value
            count -= 1
        while count:
            take = min(count, 128)
            out.append(127+take)
            count -= take
    return encode(out) if arr.any() else ''


def house_box(points, kind, height, levels, key):
    # Rotate to the long roof axis, using metre units and positive Y south.
    ctr = np.mean(points, axis=0)
    scale = np.array([111420*np.cos(np.deg2rad(ctr[1])), -111150])
    footprint = Polygon((points-ctr)*scale)
    if footprint.area < 24:
        return
    rect = footprint.minimum_rotated_rectangle
    coords = np.asarray(rect.exterior.coords)
    edges = np.diff(coords, axis=0)
    lengths = np.linalg.norm(edges, axis=1)
    w, d = max(lengths), min(lengths)
    if d < 2 or d > 180 or w > 248:
        return
    direction = edges[int(np.argmax(lengths))]
    angle = np.arctan2(direction[1], direction[0]) % np.pi
    x, y = np.mean(coords[:-1], axis=0)/scale+ctr
    u = round((x/.06-key[0])*65535)
    v = round((key[1]+1-y/.04)*65535)
    if not 0 <= u <= 65535 or not 0 <= v <= 65535:
        return
    if kind in ('church', 'cathedral', 'chapel', 'mosque', 'synagogue', 'religious'):
        style = 3
    elif kind in ('castle', 'palace', 'fortress', 'manor', 'civic'):
        style = 4
    elif kind in ('commercial', 'warehouse', 'factory', 'industrial', 'hangar', 'barn', 'farm_auxiliary'):
        style = 2
    elif kind in ('apartments', 'office', 'hotel', 'dormitory', 'school', 'hospital', 'public'):
        style = 1
    else:
        style = 2 if w > 48 and d > 23 else 1 if w > 34 else 0
    try:
        h = float((height or '').lower().replace('m', '').strip())
    except ValueError:
        try:
            h = float(levels)*3.1+1.6
        except (ValueError, TypeError):
            h = [6 if d < 11 else 8, 15, 9, 15, 17][style]
        style |= 128
    if not 2 <= h < 256:
        return
    return struct.pack('<HHBBBBB', u, v, round(w), round(d), round(h), round(angle*256/np.pi) % 256, style)


def neighborhood(track, water):
    # Prioritise the front rows seen from the boat, plus taller landmarks.
    mask = {}
    r = np.arange(SIZE)
    for (i, j), poly in water.items():
        lon, lat = np.meshgrid((i*N+r)*(.06/N), ((j+1)*N-r)*(.04/N))
        distance, _ = track.query(np.stack((lon, lat), axis=-1)*SCALE)
        wet = rasterize([water[k] for k in neighbours((i, j)) if k in water],
                        out_shape=distance.shape, transform=raster_transform(i, j), all_touched=True)
        priority = ((distance < 1350) & binary_dilation(wet != 0, iterations=4))
        skyline = ((distance < 1800) & binary_dilation(wet != 0, iterations=10))
        mask[i, j] = priority.astype('uint8')*2+skyline.astype('uint8')
    return mask


def collect_cover(work, water, track):
    mask = neighborhood(track, water)
    areas, codes = [], []
    houses = defaultdict(bytearray)
    seen = set()
    for country in COUNTRIES:
        filename = work/f'{country}.cover.jsonl'
        with filename.open(encoding='utf8') as stream:
            for row in stream:
                item = json.loads(row)
                typ, osm_id = item[:2]
                if typ:
                    if ('area', osm_id) in seen:
                        continue
                    seen.add(('area', osm_id))
                    for rings in item[2]:
                        shape = Polygon(rings[0], rings[1:])
                        if shape.area > 1e-7:
                            areas.append(shape)
                            codes.append(typ)
                    continue
                _, _, kind, height, levels, points = item
                x, y = points[0]
                u, v = x/.06, y/.04
                key = int(u), int(v)
                if key not in mask or osm_id in seen:
                    continue
                priority = mask[key][round((key[1]+1-v)*N), round((u-key[0])*N)]
                if not priority or (priority == 1 and not (height or levels or kind in (
                        'castle', 'church', 'cathedral', 'palace', 'apartments', 'hotel'))):
                    continue
                data = house_box(np.asarray(points), kind, height, levels, key)
                if data and (priority > 1 or data[6] >= 16):
                    houses[key].extend(data)
                    seen.add(osm_id)
    return areas, codes, houses


def landuse(work, records):
    cells = hydro_tiles()
    track, _ = axis_heights(work)
    water = {key: hydro(key, cell)[1] for key, cell in cells.items()}
    polygons, codes, houses = collect_cover(work, water, track)
    print(f'{len(polygons)} land areas / {sum(map(len, houses.values()))//9} buildings', flush=True)
    index = sh.STRtree(polygons)
    for key in sorted({p for k in cells for p in neighbours(k)}):
        i, j = key
        region = sh.box(i*.06-.001, j*.04-.001, (i+1)*.06+.001, (j+1)*.04+.001)
        hits = sorted(index.query(region), key=lambda k: (codes[k], k))
        cover = ''
        if hits:
            raster = rasterize([(polygons[k], codes[k]) for k in hits], out_shape=(SIZE, SIZE),
                               transform=raster_transform(i, j), dtype=np.uint8)
            cover = runs(raster, '<BB')
        boxes = encode(houses.get(key, b''))
        if cover or boxes:
            rec = records.setdefault(key_text(key), ['', '', '', ''])
            rec[0], rec[2] = cover, boxes
    return records


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--reuse-relief', action='store_true', help='Only with unchanged water assets and grid')
    args = parser.parse_args()
    start = time.monotonic()
    if not args.reuse_relief:
        checkpoint(args.work)
    records = json.loads((args.work/'relief.tmp').read_text(encoding='utf8'))
    records = landuse(args.work, records)
    for index, key in enumerate(('cover', 'relief', 'houses', 'land triangles')):
        print(f'{key} {sum(len(v[index]) for v in records.values()):,} bytes')
    save(ASSETS/'dunaj', 'land', dict(source=SOURCE, relief=DEM, n=N, tiles=records))
    print(f'{time.monotonic()-start:.1f} s')

