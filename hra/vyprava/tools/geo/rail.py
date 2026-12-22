"""Offline railway scene. Run with the local.jsonl from subset.py.

Coordinates lie in the same EPSG:32633 frame as map.json. The two main
tracks include off-screen runout for a train. Main bridge approaches are
cut at exactly the endpoints used by src/sala-bridges.js. Vertical profiles
are modelled to clear the flat game terrain and road crossings.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer
import shapely as sh
from shapely.ops import substring


ASSETS = Path(__file__).resolve().parents[2]/'assets/sala'
LOCAL = sh.box(-4096, -5120, 5120, 8704)
RUNOUT = sh.box(-5896, -5120, 6920, 8704)
TRACK = 0.31
WIDTHS = {'secondary': 4.6, 'tertiary': 4.4, 'residential': 3.8, 'unclassified': 3.8,
          'service': 2.7, 'track': 1.95, 'cycleway': 1.8, 'path': 1.45, 'footway': 1.45}
MAIN, ELECTRIC, BRANCH = 2, 1, 4
BRIDGE, CROSSING = 1, 2


def features(source):
    to_utm = Transformer.from_crs(4326, 32633, always_xy=True).transform
    with source.open() as stream:
        for record in stream:
            mode, osm_id, tags, coords = json.loads(record)
            if mode not in ('n', 'w') or not ('railway' in tags or 'highway' in tags or
                    tags.get('building') == 'train_station'):
                continue
            lon, lat = np.asarray(coords).T
            x, y = to_utm(lon, lat)
            points = np.column_stack((x-714000, 5337000-y))
            g = sh.Point(points[0]) if mode == 'n' else sh.LineString(points)
            if RUNOUT.intersects(g):
                yield osm_id, tags, g


def parts(g):
    return [p for p in sh.get_parts(g) if p.geom_type == 'LineString' and p.length > .2]


def flat(points):
    return np.rint(np.asarray(points)*100).astype(int).ravel().tolist()


def tangent(line, s):
    a = line.interpolate(max(0, s-1))
    b = line.interpolate(min(line.length, s+1))
    v = np.asarray(b.coords[0])-a.coords[0]
    return v/np.linalg.norm(v)


def split_bridge(line, side):
    a, b = np.array([1859.1, 126.85]), np.array([2278.1, -75.5])
    d = (b-a)/np.linalg.norm(b-a)
    v = np.array([-d[1], d[0]])*2.044*side
    west, east = a-100*d+v, b+100*d+v
    if max(sh.Point(p).distance(line) for p in (west, east)) > .36:
        raise ValueError('Update connection to railDeck')
    l = substring(line, 0, line.project(sh.Point(west)))
    r = substring(line, line.project(sh.Point(east)), line.length)
    return (sh.LineString([*l.coords[:-1], west]), sh.LineString([east, *r.coords[1:]]))


def road_profile(lines, streets, nodes):
    """Match the road tangent and width at each mapped crossing."""
    road_index = sh.STRtree([g for _, g in streets])
    main_index = sh.STRtree(lines)
    sites, groups = [], defaultdict(list)
    for tags, p in nodes:
        if tags.get('railway') != 'level_crossing':
            continue
        i = road_index.nearest(p)
        road, street = streets[i]
        if street.distance(p) > 1:
            continue
        v = tangent(street, street.project(p))
        half = WIDTHS.get(road.get('highway'), 3.5)
        sites.append((p, v, half))
        if tags.get('crossing:barrier') == 'half' and 'ref' in tags:
            groups[tags['ref']].append((p, v, half))
    crossings = []
    for group in groups.values():
        # Include branch crossings behind the same barrier even where the
        # branch is more than seven metres away from either through track.
        if not any(p.distance(lines[main_index.nearest(p)]) < 7 for p, _, _ in group):
            continue
        ps = np.asarray([p.coords[0] for p, _, _ in group])
        if np.max(np.ptp(ps, axis=0)) > 56:
            raise ValueError('Check repeated crossing references')
        p = ps.mean(axis=0)
        _, v, half = max(group, key=lambda a: a[2])
        axis = np.dot(ps-p, v)
        # Only the locations are mapped. Clear adjacent turnout tracks as
        # well, including the divergence just east of the station.
        crossings.append([*np.round(p, 3), *np.round(v, 6), round(float(max(abs(axis)))+6, 2), half])
    return sites, crossings


def approaches(line, bridges, roads, road_index):
    ranges = []
    for b in bridges:
        if line.distance(b.centroid) > .5:
            continue
        a, c = sorted(line.project(sh.Point(p)) for p in (b.coords[0], b.coords[-1]))
        if c-a < 3:
            continue
        # Local streets and service paths cross underneath at grade. Low
        # culverts over drainage ditches need only a short raised deck.
        x = b.centroid.x
        height = 4.99 if x > 100 else 1.09
        ramp = 325 if x > 4550 else 128 if x > 100 else 64
        ranges.append((a, c, height, ramp, BRIDGE))
    for k in road_index.query(line, predicate='dwithin', distance=.35):
        p, v, width = roads[k]
        s = line.project(p)
        dx, dz = tangent(line, s)
        half = (width+.6)/max(.51, abs(dx*v[1]-dz*v[0]))
        ranges.append((max(0, s-half), min(s+half, line.length), .046, 22, CROSSING))
    return ranges


def embankment(line, flags, crossings):
    """Continue the two long embankments outside the steel main crossing."""
    if not flags & MAIN:
        return []
    if line.bounds[0] > 2000:
        return [(0, 5.7), (485, TRACK)]
    west = sorted((a, b) for a, b, _, _, kind in crossings if
                  kind == BRIDGE and 410 < line.interpolate(a).x < 1500)
    if len(west) != 2:
        raise ValueError('Check the two short overpasses near the Váh')
    (a, b), (d, e) = west
    return [(a-235, TRACK), (a-.1, 4.05), (b+.1, 4.05), (d-.1, 4.99),
            (e+.1, 4.99), (line.length, 5.7)]


def encode(line, flags, bridges, roads, road_index):
    """Encode x, z, y in centimetres. Spans refer to vertex indices."""
    ranges = approaches(line, bridges, roads, road_index)
    xy = np.asarray(line.coords)
    stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
    cuts = list(stations)
    grade = embankment(line, flags, ranges)
    for (a, _), (b, _) in zip(grade, grade[1:]):
        cuts.extend(np.linspace(a, b, max(2, round((b-a)/13))))
    for a, b, _, ramp, _ in ranges:
        n = max(4, round(ramp/8))
        cuts.extend(np.linspace(max(0, a-ramp), a, n+1))
        cuts.extend(np.linspace(b, min(line.length, b+ramp), n+1))
    # Retain exact mapped nodes. Inserting a height control immediately
    # next to one of them would turn a centimetre of quantisation into a
    # false local step.
    extra = np.unique(np.round(cuts[len(stations):], 3))
    if len(extra):
        i = np.clip(np.searchsorted(stations, extra), 1, len(stations)-1)
        extra = extra[np.minimum(stations[i]-extra, extra-stations[i-1]) > .64]
        if len(extra):
            extra = extra[np.r_[True, np.diff(extra) > .64]]
    s = np.sort(np.r_[stations, extra])
    y = np.full(len(s), TRACK)
    spans = []
    for a, b, h, ramp, kind in ranges:
        d = np.maximum(0, np.maximum(a-s, s-b))
        t = 1-np.clip(d/ramp, 0, 1)
        level = TRACK+(h-TRACK)*t*t*(3-2*t)
        if kind == CROSSING:
            zone = d < ramp
            y[zone] = np.minimum(y[zone], level[zone])
        else:
            y = np.maximum(y, level)
        i, j = int(np.argmin(abs(s-a))), int(np.argmin(abs(s-b)))
        if j > i:
            spans.append([i, j, kind])
    for (a, low), (b, high) in zip(grade, grade[1:]):
        mask = (s >= a-.001) & (s <= b+.001)
        t = np.clip((s[mask]-a)/(b-a), 0, 1)
        y[mask] = low+(high-low)*t*t*(3-2*t)
    samples = np.column_stack((np.interp(s, stations, xy[:, 0]), np.interp(s, stations, xy[:, 1]), y))
    # Turnouts run on the same broad embankment at Trnovec as the main
    # pair. Let them share that profile right up to the bridge abutment.
    if line.bounds[2] > 4350:
        d = (samples[:, :2]-[4712, -230]) @ np.array([[.981, -.194], [.194, .981]])
        inside = (np.abs(d[:, 1]) < 51) & (np.abs(d[:, 0]) < 334.6)
        t = 1-np.clip((np.abs(d[inside, 0])-9.6)/325, 0, 1)
        samples[inside, 2] = TRACK+(4.99-TRACK)*t*t*(3-2*t)
    if np.min(np.linalg.norm(np.diff(samples[:, :2], axis=0), axis=1)) < .018:
        raise ValueError('Duplicate points')
    return [flags, flat(samples), spans]


def station(features, official):
    footprint = next(sh.Polygon(g.coords) for i, t, g in features if i == 200896398)
    inside = footprint.centroid
    for height, _, ring, *_ in official['build']:
        first = ring[:2]
        if abs(first[0]*.1-inside.x) > 100 or abs(first[1]*.1-inside.y) > 100:
            continue
        poly = sh.Polygon(np.asarray(ring).reshape((-1, 2))*.1)
        if poly.contains(inside):
            if poly.area < 600 or poly.area > 1000:
                raise ValueError('Station shape has changed, verify roof sections')
            pos = np.round(poly.centroid.coords[0], 3).tolist()
            return dict(replace=[pos], station=[*pos, round(height*.1, 2)], outline=ring)
    raise ValueError('Station not found')


def shared_heights(paths, switches):
    """Keep the adjoining legs of each turnout at the same elevation."""
    index = defaultdict(list)
    for _, values, _ in paths:
        for i in range(0, len(values), 3):
            index[tuple(values[i:i+2])].append((values, i))
    for x, z in switches:
        legs = [q for u in range(-4, 5) for v in range(-4, 5) for q in index.get((x+u, z+v), ())]
        if len(legs) < 2:
            continue
        low = min(data[i+2] for data, i in legs)
        for data, i in legs:
            data[i:i+3] = [x, z, low]
            if low >= 31:
                continue
            for step in (-3, 3):
                j = i+step
                while 0 <= j < len(data):
                    d = np.hypot(data[j]-x, data[j+1]-z)
                    if d > 2200:
                        break
                    data[j+2] = min(data[j+2], round(low+(31-low)*d/2200))
                    j += step


def pack(source):
    rows = list(features(source))
    official = json.loads((ASSETS/'buildings.json').read_text())
    out = station(rows, official)
    out.update(source='© OpenStreetMap contributors · ODbL 1.0 · Geofabrik 2026-12-21 · '
                      'https://www.openstreetmap.org/copyright · '+official['source'],
               horizontal='EPSG:32633, x-714000, 5337000-y', scale=.01,
               paths=[], through=[], platforms=[], walks=[], buffers=[], signals=[], switches=[])
    main, sidings, bridges, nodes, streets = [], [], [], [], []
    for osm_id, t, g in rows:
        klass = t.get('railway')
        if g.geom_type == 'Point':
            if klass == 'stop' or klass == 'level_crossing':
                nodes.append((t, g))
            if not LOCAL.contains(g):
                continue
            if klass == 'buffer_stop':
                out['buffers'].append(flat(g.coords))
            elif klass == 'switch':
                out['switches'].append(flat(g.coords))
            elif klass == 'signal' and t.get('railway:signal:main') == 'yes':
                out['signals'].append([*flat(g.coords), -1 if t.get('railway:signal:direction') == 'backward' else 1])
            continue
        if not LOCAL.intersects(g):
            continue
        if klass == 'rail':
            if t.get('bridge') == 'yes' and g.length < 60:
                bridges.append(g)
            if t.get('usage') == 'main':
                main.append(g)
            else:
                flags = ELECTRIC if t.get('electrified') == 'contact_line' else 0
                if t.get('usage') == 'branch':
                    flags |= BRANCH
                for part in parts(g.intersection(LOCAL)):
                    if part.intersects(sh.box(4340, -420, 5100, 0)):
                        part = part.segmentize(15)
                    sidings.append((part, flags))
        elif klass == 'platform' and not g.is_ring:
            out['platforms'].append(flat(g.coords))
        elif 'highway' in t and g.length > .25:
            streets.append((t, g))
            if osm_id in (1474568393, 1474568394, 1471804387, 1471804388):
                out['walks'].append(flat(g.coords))
    merged = sh.line_merge(sh.MultiLineString(main)).intersection(RUNOUT)
    mains = sorted(parts(merged), key=lambda g: g.coords[0][0])
    if len(mains) != 2 or min(g.length for g in mains) < 9500:
        raise ValueError('Check rail continuity')
    roads, gates = road_profile(mains, streets, nodes)
    road_index = sh.STRtree([p for p, _, _ in roads])
    out['crossings'] = gates
    for g in mains:
        line = sh.reverse(g) if g.coords[0][0] > g.coords[-1][0] else g
        side = 1 if line.distance(sh.Point(1860, 128.7)) < 1 else -1
        stops = [flat(p.coords) for t, p in nodes if t.get('railway') == 'stop' and line.distance(p) < .15]
        assert len(stops) == 2
        indexes = []
        for segment in split_bridge(line, side):
            indexes.append(len(out['paths']))
            out['paths'].append(encode(segment, MAIN | ELECTRIC, bridges, roads, road_index))
        out['through'].append([side, *indexes, sorted(stops)])
    assert {q[0] for q in out['through']} == {-1, 1}
    for path, flags in sidings:
        out['paths'].append(encode(path, flags, bridges, roads, road_index))
    shared_heights(out['paths'], out['switches'])
    return out


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('local', type=Path)
    opt = args.parse_args()
    data = pack(opt.local)
    result = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (ASSETS/'rail.json').write_text(result+'\n')
    print(len(result), {k: len(v) for k, v in data.items() if isinstance(v, list)})
