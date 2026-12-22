"""Supplementary OSM quay, bank road and rail lines for the 3D river corridor."""
import argparse
import base64
from collections import defaultdict
import json
from pathlib import Path
import struct
import time

import numpy as np
import osmium as osm
import shapely as sh
from shapely.geometry import LineString, Point
from scipy.spatial import cKDTree

from dunaj import save
from dunaj_cover import ASSETS, hydro_tiles
from dunaj_geo import COUNTRIES, SOURCE, SNAPSHOT, metric, wgs
from dunaj_land import axis_heights, SCALE

TAGS = {
    ('highway', 'motorway'): 1, ('highway', 'trunk'): 1, ('highway', 'primary'): 1,
    ('highway', 'secondary'): 2, ('highway', 'tertiary'): 2, ('highway', 'unclassified'): 3,
    ('highway', 'residential'): 3, ('railway', 'rail'): 4,
    ('man_made', 'quay'): 5, ('waterway', 'quay'): 5, ('barrier', 'retaining_wall'): 5,
    ('man_made', 'groyne'): 6, ('man_made', 'breakwater'): 6,
    ('man_made', 'pier'): 7, ('man_made', 'jetty'): 7,
    ('highway', 'promenade'): 8, ('highway', 'cycleway'): 8,
}
KEYS = tuple(dict(TAGS).keys())
MASK = np.array([400., 600.])


def samples():
    # 1/24 of a tile. The prefilter only cuts down the number of ways that
    # need processing; the actual clip uses distances to mapped banks.
    banks = []
    for (i, j), (scale, polygons) in hydro_tiles().items():
        for poly in polygons:
            for ring in poly:
                xy = np.asarray(ring).reshape((-1, 2))*scale
                x, y = xy.T
                for a, b in zip(xy, np.roll(xy, -1, axis=0)):
                    if ((a[0] == b[0] and abs(a[0]/.06-round(a[0]/.06)) < 1e-8)
                        or (a[1] == b[1] and abs(a[1]/.04-round(a[1]/.04)) < 1e-8)):
                        continue
                    length = np.linalg.norm((b-a)*SCALE)
                    n = int(length/48)+1
                    if n > 1:
                        for k in range(n):
                            banks.append(a+(b-a)*k/n)
                    else:
                        banks.append(a)
    return np.asarray(banks)


def extract(work, country, cells):
    start = time.monotonic()
    source = work/f'{country}.osm.pbf'
    output = work/f'{country}.quay'
    temp = output.with_suffix('.quay-tmp')
    if output.exists():
        return
    reader = (osm.FileProcessor(str(source)).with_locations()
              .with_filter(osm.filter.EntityFilter(osm.osm.WAY))
              .with_filter(osm.filter.TagFilter(*TAGS)))
    if reader.header.get('osmosis_replication_timestamp') != SNAPSHOT:
        raise ValueError(f'Unexpected snapshot {country}')
    count = 0
    with temp.open('w') as stream:
        for obj in reader:
            ns = obj.nodes
            if len(ns) < 2:
                continue
            if not any(n.location.valid() and (int(n.lon*400), int(n.lat*600)) in cells
                       for n in (ns[0], ns[-1], ns[len(ns)//2])):
                continue
            t = obj.tags
            typ = max(TAGS.get((k, t.get(k)), 0) for k in ('highway', 'railway', 'man_made', 'waterway', 'barrier'))
            if not typ or t.get('bridge') not in (None, 'no') or t.get('tunnel') not in (None, 'no') or t.get('area') == 'yes':
                continue
            try:
                points = [[n.lon, n.lat] for n in ns]
            except RuntimeError:
                continue
            stream.write(json.dumps([obj.id, typ, points], separators=(',', ':'))+'\n')
            count += 1
    temp.replace(output)
    print(country, count, round(time.monotonic()-start, 1), flush=True)


def scan(work):
    points = samples()
    np.save(work/'shore-points.npy', points)
    rough = {tuple(p) for p in (points*MASK).astype(int)}
    cells = {(i+u, j+v) for i, j in rough for u in (-2, -1, 0, 1, 2) for v in (-2, -1, 0, 1, 2)}
    for country in COUNTRIES:
        extract(work, country, cells)



def pack(work):
    from pyproj import Transformer
    shore = cKDTree(np.load(work/'shore-points.npy')*SCALE)
    track, _ = axis_heights(work)
    to_geo = Transformer.from_crs('EPSG:32633', 'EPSG:4326', always_xy=True).transform
    local = sh.Polygon([to_geo(x+714000, 5337000-z) for x, z in
                        [(-4096, -5120), (5120, -5120), (5120, 8704), (-4096, 8704)]])
    sh.prepare(local)
    limits = {1:370, 2:260, 3:140, 4:410, 5:54, 8:85}
    tiles = defaultdict(bytearray)
    counts = defaultdict(int)
    seen = set()
    for country in COUNTRIES:
        with (work/f'{country}.quay').open() as stream:
            for row in stream:
                osm_id, typ, ll = json.loads(row)
                if osm_id in seen or typ not in limits:
                    continue
                seen.add(osm_id)
                line = LineString(ll)
                if line.is_empty or line.length == 0:
                    continue
                if local.contains(line):
                    continue
                if local.intersects(line):
                    line = line.difference(local)
                for section in sh.get_parts(line):
                    if section.geom_type != 'LineString' or section.is_empty:
                        continue
                    # Add probes on long straightways to clip the scenery
                    # reach without discarding curves in the source line.
                    coords = sh.get_coordinates(section.segmentize(.00064))
                    near = shore.query(coords*SCALE)[0] < limits[typ]
                    near &= track.query(coords*SCALE)[0] < 1480
                    active = near[1:] | near[:-1]
                    spans = np.flatnonzero(np.diff(np.r_[False, active, False])).reshape((-1, 2))
                    for lo, hi in spans:
                        path = LineString(coords[lo:hi+1]).simplify(.000018)
                        a, b, c, d = path.bounds
                        for i in range(int(a/.06), int(c/.06)+1):
                            for j in range(int(b/.04), int(d/.04)+1):
                                box = sh.box(i*.06, j*.04, (i+1)*.06, (j+1)*.04)
                                for piece in sh.get_parts(path.intersection(box)):
                                    if piece.geom_type != 'LineString' or piece.length < .00004:
                                        continue
                                    points = sh.get_coordinates(piece)
                                    uv = np.rint(((points-[i*.06, (j+1)*.04])/[.06, -.04])*65535).astype('<u2')
                                    for k in range(0, len(uv)-1, 254):
                                        cut = uv[k:k+255]
                                        payload = tiles[f'{i},{j}']
                                        payload.extend((typ, len(cut)))
                                        payload.extend(cut.tobytes())
                                        counts[typ] += 1
    print(dict(counts))
    out = {k: base64.b64encode(v).decode('ascii') for k, v in tiles.items()}
    save(ASSETS/'dunaj', 'lines', dict(source=SOURCE, tiles=out))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--reuse', action='store_true')
    args = parser.parse_args()
    if not args.reuse:
        scan(args.work)
    pack(args.work)

