"""Reduce land cover and building footprints for the banks visible in game."""
import argparse
import json
from pathlib import Path
import time

import osmium as osm

from dunaj_geo import COUNTRIES, SNAPSHOT

ASSETS = Path(__file__).resolve().parents[2]/'assets'
# The order also sets the priority when mapped land uses overlap.
GROUPS = [
    dict(landuse='farmland orchard vineyard'),
    dict(landuse='meadow grass village_green recreation_ground', natural='grassland heath',
         leisure='park garden golf_course'),
    dict(natural='scrub shrubbery'),
    dict(natural='wetland reedbed'),
    dict(landuse='forest', natural='wood'),
    dict(natural='beach sand bare_rock scree shingle cliff'),
    dict(landuse='residential retail commercial'),
    dict(landuse='industrial port railway quarry construction'),
]
COVER = {(key, val): i+1 for i, group in enumerate(GROUPS)
         for key, words in group.items() for val in words.split()}


def hydro_tiles():
    cells = {}
    for branch in ['dunaj', 'vah']:
        data = json.loads((ASSETS/branch/'water.json').read_text(encoding='utf8'))
        for key, polygons in data['tiles'].items():
            col, row = map(int, key.split(','))
            cells[col, row] = data['scale'], polygons
    return cells


def scan(source, cells, out):
    start = time.monotonic()
    around = {(i+dx, j+dy) for i, j in cells for dx in (-1, 0, 1) for dy in (-1, 0, 1)}
    factory = osm.geom.GeoJSONFactory()
    reader = (osm.FileProcessor(str(source)).with_locations()
              .with_areas(osm.filter.TagFilter(*COVER))
              .with_filter(osm.filter.KeyFilter('building', 'landuse', 'leisure', 'natural')))
    assert reader.header.get('osmosis_replication_timestamp') == SNAPSHOT
    temporary = out.with_suffix('.tmp')
    shapes = houses = 0
    with temporary.open('w', encoding='utf8') as stream:
        for obj in reader:
            if obj.is_area():
                tags = obj.tags
                kind = max(COVER.get((k, tags.get(k)), 0) for k in ('landuse', 'natural', 'leisure'))
                if not kind:
                    continue
                try:
                    loc = next(iter(next(obj.outer_rings()))).location
                    if not loc.valid() or (int(loc.lon/.06), int(loc.lat/.04)) not in around:
                        continue
                    rings = json.loads(factory.create_multipolygon(obj))['coordinates']
                except (RuntimeError, ValueError, StopIteration):
                    continue
                stream.write(json.dumps([kind, obj.id, rings], separators=(',', ':'))+'\n')
                shapes += 1
            elif obj.is_way() and 'building' in obj.tags:
                ns = obj.nodes
                if len(ns) < 4 or len(ns) > 400:
                    continue
                p = ns[0].location
                if not p.valid() or (int(p.lon/.06), int(p.lat/.04)) not in cells:
                    continue
                if ns[0].ref != ns[-1].ref:
                    continue
                t = obj.tags
                if t['building'] in ('no', 'roof', 'garage', 'shed', 'garages', 'carport', 'hut', 'construction'):
                    continue
                try:
                    geometry = [[n.lon, n.lat] for n in ns][:-1]
                except RuntimeError:
                    continue
                record = [0, obj.id, t['building'], t.get('height'), t.get('building:levels'), geometry]
                stream.write(json.dumps(record, separators=(',', ':'))+'\n')
                houses += 1
    temporary.replace(out)
    print(f'{source.name} {shapes} land use areas / {houses} buildings / {time.monotonic()-start:.1f} s', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path)
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    cells = hydro_tiles()
    for country in COUNTRIES:
        out = args.work/f'{country}.cover.jsonl'
        if not out.exists() or args.force:
            scan(args.work/f'{country}.osm.pbf', cells, out)

