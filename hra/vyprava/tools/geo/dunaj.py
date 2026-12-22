"""Build the compact WGS84 Danube game assets. See docs/dunaj.md."""
import argparse
import json
from pathlib import Path
import time

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Polygon

import dunaj_features as features
from dunaj_geo import Course, E5, SOURCE, clear_bridge_pier, geodesic_distances, read, river_axis
from dunaj_water import collect, cross_sections, gate_seams, quantize, tile, unpack


def check_tiles(cells, course):
    """Check the actual exported integer rings, including grid intersections."""
    polygons = []
    for key, parts in cells.items():
        for poly in parts:
            rings = [np.asarray(r).reshape((-1, 2)) for r in poly]
            p = Polygon(rings[0], rings[1:])
            if not p.is_valid:
                raise ValueError(f'Bad tile {key}, {sh.is_valid_reason(p)}')
            polygons.append(p)
    assembled = sh.union_all(polygons)
    if not assembled.is_valid:
        raise ValueError('Bad water geometry after joining tiles')
    if not assembled.covers(LineString(course.coords)):
        raise ValueError('Gap in the exported game water corridor')
    return unpack(assembled)


def build(work):
    data = read(work)
    axis, adjustment = clear_bridge_pier(river_axis(data), data)
    spans = features.spans(data, axis)
    locks = features.chambers(data, axis)
    course = Course(axis, [b['station'] for b in spans], [(r['start'], r['end']) for r in locks])
    print(f'{course.length:,} m / {len(course.coords):,} center samples', flush=True)
    source, patches = gate_seams(collect(data, axis), axis, data)
    hydro = dict(source=SOURCE, **tile(quantize(source)))
    water = check_tiles(hydro['tiles'], course)
    widths = course.widths(cross_sections(water, course.xy))
    bridges, construction = [], []
    for future, item in features.bridges(data, spans, course, water):
        (construction if future else bridges).append(item)
    route = dict(
        source=SOURCE, scale=1/E5, length=course.length, center=course.center(), widths=widths,
        cities=sorted(features.towns(data, course), key=lambda o: o['s']),
        bridges=bridges, construction=construction,
        barriers=list(features.lock_features(locks, course, patches)),
        modelled=list(features.modelled(course, adjustment, patches)))
    stations = np.asarray(route['center'])[2::3]
    assert stations[0] == 0 and stations[-1] == course.length
    assert min(np.diff(stations)) > 0 and max(np.diff(stations)) <= 123
    assert min(widths) > 0 and len(widths) == 2*len(course.coords)
    assert all(0 <= b['s0'] < b['s'] < b['s1'] <= course.length for b in route['barriers'])
    measured = geodesic_distances(course.coords/E5)[-1]
    assert abs(measured-course.length) < .0001*course.length
    print(f'{len(hydro["tiles"])} tiles / {len(bridges)} bridges / {len(construction)} under construction')
    print(f'{len(route["cities"])} towns / {len(route["barriers"])} locks / '
          f'{sum(len(b["piers"])//2 for b in bridges)} mapped supports')
    print(f'Quantised length {measured:,.1f} m / minimum side width {min(widths)} m')
    return route, hydro


def save(output, key, obj):
    path = output / f'{key}.json'
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(',', ':'))+'\n', encoding='utf8')
    temp.replace(path)
    print(f'{path} {path.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('work', type=Path, help='Directory with regional .jsonl files from dunaj_osm.py')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2]/'assets'/'dunaj')
    args = parser.parse_args()
    start = time.monotonic()
    route, hydro = build(args.work)
    args.out.mkdir(parents=True, exist_ok=True)
    save(args.out, 'route', route)
    save(args.out, 'water', hydro)
    print(f'{time.monotonic()-start:.1f} s')

