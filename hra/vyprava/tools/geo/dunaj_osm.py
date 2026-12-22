"""Reduce Geofabrik extracts to a temporary OSM feature cache on the work drive.

Run with Python + pyosmium. See docs/dunaj.md for the source snapshots.
The cache is an intermediate, not a game asset.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import time

import osmium as osm

WATER = (('natural', 'water'), ('waterway', 'riverbank'), ('water', 'river'),
         ('water', 'canal'), ('water', 'reservoir'), ('landuse', 'reservoir'))
SITES = {'city', 'town', 'village'}
WAYS = {'river', 'canal', 'dam', 'weir', 'lock_gate', 'sluice_gate', 'waterfall',
        'rapids', 'boat_lift', 'lock', 'floodgate', 'boat_ramp'}


def corridor(lon, lat):
    """Generous envelope including upstream and overlapping border extracts."""
    return ((17.65 <= lon <= 19.65 and 45.0 <= lat <= 48.14)
            or (18.35 <= lon <= 22.95 and 44.05 <= lat <= 45.77)
            or (22.0 <= lon <= 27.99 and 43.30 <= lat <= 44.95)
            or (26.95 <= lon <= 30.15 and 43.61 <= lat <= 45.84))


def reduce(source, output):
    start = time.monotonic()
    factory = osm.geom.GeoJSONFactory()
    reader = (osm.FileProcessor(str(source)).with_locations()
              .with_areas(osm.filter.TagFilter(*WATER))
              .with_filter(osm.filter.KeyFilter(
                  'place', 'waterway', 'water', 'natural', 'bridge', 'lock',
                  'landuse', 'man_made', 'seamark:type', 'waterway:lock', 'bridge:support')))
    timestamp = reader.header.get('osmosis_replication_timestamp')
    counts = Counter()
    temp = output.with_suffix('.tmp')
    with temp.open('w', encoding='utf8') as stream:
        def save(kind, osm_id, tags, coords):
            counts[kind] += 1
            stream.write(json.dumps([kind, osm_id, dict(tags), coords],
                                    ensure_ascii=False, separators=(',', ':')) + '\n')

        save('source', 0, dict(file=source.name, timestamp=timestamp), [])
        for obj in reader:
            t = obj.tags
            if obj.is_area():
                if not any(t.get(k) == v for k, v in WATER):
                    continue
                if t.get('water') in ('swimming_pool', 'basin', 'wastewater') or t.get('intermittent') == 'yes':
                    continue
                try:
                    loc = next(iter(next(obj.outer_rings()))).location
                    if not loc.valid() or not corridor(loc.lon, loc.lat):
                        continue
                    coords = json.loads(factory.create_multipolygon(obj))['coordinates']
                except (RuntimeError, ValueError, StopIteration):
                    counts['broken'] += 1
                    continue
                save('water', obj.id, t, coords)
            elif obj.is_node():
                if not obj.location.valid() or not corridor(obj.lon, obj.lat):
                    continue
                if t.get('bridge:support') == 'pier':
                    save('pier_point', obj.id, t, [obj.lon, obj.lat])
                elif t.get('place') in SITES:
                    save('place', obj.id, t, [obj.lon, obj.lat])
                elif t.get('waterway') in WAYS or t.get('lock') == 'yes' or t.get('seamark:type') in ('lock_gate', 'dam', 'weir'):
                    save('node', obj.id, t, [obj.lon, obj.lat])
            elif obj.is_way():
                waterway = t.get('waterway')
                if t.get('bridge') not in (None, 'no') and (t.get('highway') or t.get('railway')):
                    kind = 'bridge'
                elif waterway in WAYS or t.get('lock') == 'yes' or t.get('waterway:lock') == 'yes':
                    kind = 'line' if waterway in ('river', 'canal') else 'barrier'
                elif t.get('natural') == 'coastline':
                    kind = 'coast'
                elif t.get('man_made') == 'bridge':
                    kind = 'deck'
                elif t.get('bridge:support') == 'pier':
                    kind = 'pier'
                else:
                    continue
                points = obj.nodes
                if len(points) < 2:
                    continue
                if not any(points[j].location.valid() and corridor(points[j].lon, points[j].lat)
                           for j in (0, len(points)//2, -1)):
                    continue
                if not all(n.location.valid() for n in points):
                    counts['missing'] += 1
                    continue
                save(kind, obj.id, t, [[n.lon, n.lat] for n in points])
            elif obj.is_relation() and t.get('type') == 'waterway':
                name = t.get('name', '').lower()
                if (t.get('wikidata') == 'Q1653' or t.get('name:en') == 'Danube'
                        or any(s in name for s in ('duna', 'dunaj', 'dunav', 'dunăr', 'дунав', 'sulina'))):
                    save('relation', obj.id, t, [[m.type, m.ref, m.role] for m in obj.members])
    temp.replace(output)
    print(source.name, timestamp, dict(counts), f'{time.monotonic()-start:.1f}s', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pbf', type=Path, nargs='+')
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    for path in args.pbf:
        target = path.with_suffix('').with_suffix('.jsonl')
        if args.force or not target.exists():
            reduce(path, target)

