"""Small visible shoreline details from the Šaľa OSM and INSPIRE extracts."""
import argparse
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer
import shapely as sh
from shapely.geometry import Point, Polygon, LineString

from dunaj import save
from dunaj_geo import SOURCE
from dunaj_join import load, ASSETS
from dunaj_water import polygons


def frame(shape):
    v = np.asarray(shape.minimum_rotated_rectangle.exterior.coords)
    edges = np.diff(v, axis=0)
    lengths = np.linalg.norm(edges, axis=1)
    dx, dz = edges[np.argmax(lengths)]
    u, v = np.mean(v[:-1], axis=0)
    return [round(float(q), 3) for q in (u, v, max(lengths), min(lengths), -np.arctan2(dz, dx))]


def local_rows(source):
    utm = Transformer.from_crs('EPSG:4326', 'EPSG:32633', always_xy=True).transform
    with source.open(encoding='utf8') as stream:
        for line in stream:
            mode, osm_id, tags, coords = json.loads(line)
            if mode not in ('n', 'w') or not (
                    tags.get('man_made') in ('storage_tank', 'chimney', 'crane', 'water_tower')
                    or tags.get('natural') == 'beach' or tags.get('leisure') in ('slipway', 'pitch')
                    or tags.get('building') == 'grandstand' or osm_id in (402377618, 402377657, 402377800)):
                continue
            lon, lat = np.asarray(coords).T
            x, y = utm(lon, lat)
            p = np.column_stack((x-714000, 5337000-y))
            if mode == 'n':
                g = Point(p[0])
            elif len(p) >= 4 and coords[0] == coords[-1]:
                g = Polygon(p)
            else:
                g = LineString(p)
            x, z = g.centroid.coords[0]
            if -4096 < x < 5120 and -5120 < z < 8704:
                yield osm_id, tags, g


def beach_mesh(shape, shore, surface):
    """Match the existing gravel triangles, right down to the wet sand."""
    vertices, uvw = shore
    faces = []
    level = shape.intersection(surface)
    if not level.is_empty:
        for p in polygons(sh.constrained_delaunay_triangles(level)):
            faces.extend((x, .024, z) for x, z in p.exterior.coords[:3])
    for index in vertices.query(shape, predicate='intersects'):
        face = vertices.geometries[index]
        column = np.asarray(face.exterior.coords[:3])
        area = np.column_stack((column, np.ones(3)))
        coeff = np.linalg.solve(area, uvw[index])
        intersection = shape.intersection(face)
        for section in polygons(intersection):
            if section.area < .004:
                continue
            for t in polygons(sh.constrained_delaunay_triangles(section)):
                for x, z in t.exterior.coords[:3]:
                    h = x*coeff[0]+z*coeff[1]+coeff[2]
                    faces.append((x, h+.024, z))
    return np.rint(np.asarray(faces)*[100, 1000, 100]).astype(int).ravel().tolist() if faces else []


def compile_shore(source):
    local = load('sala/map.json')
    official = load('sala/buildings.json')
    ground = load('dunaj/join.json')
    footprints = official['build']+local['build']
    by_building = sh.STRtree([Polygon(np.asarray(r[2]).reshape((-1, 2))*.1) for r in footprints])
    water = sh.union_all([Polygon(np.asarray(r[0]).reshape((-1, 2))*.1) for r in local['rivers']])
    def poly(rings):
        parts = [np.asarray(p).reshape((-1, 2))*.1 for p in rings]
        return Polygon(parts[0], parts[1:])
    level = sh.union_all([poly(r) for tile in ground['tiles'] for r in tile[4]])
    xyz = np.asarray(ground['bank']).reshape((-1, 3))*.1
    faces = xyz[np.asarray(ground['indices']).reshape((-1, 3))]
    shore = sh.STRtree([Polygon(face[:, [0, 2]]) for face in faces]), faces[:, :, 1]

    exclude, tanks, stacks, basins, rigs, beaches, slides = [], [], [], [], [], [], []
    stands, fields = [], []
    blocked = []
    for osm_id, t, g in local_rows(source):
        p = g.centroid
        x, z = round(p.x, 2), round(p.y, 2)
        kind = t.get('man_made')
        if kind == 'storage_tank' and g.geom_type == 'Polygon':
            a, b, d, width, yaw = frame(g)
            if d/width > 1.13 or d < 4:
                continue
            ids = by_building.query(p, predicate='intersects')
            measured = False
            if len(ids):
                item = footprints[ids[0]]
                exclude.append([x, z])
                height = item[0]*.1
                measured = int(ids[0]) < len(official['build'])
            else:
                height = float(t.get('height') or min(22, max(5, d*.72)))
            tanks.append([x, z, round((d+width)/4, 2), round(height, 1), int(measured)])
        elif kind == 'chimney':
            height = float(t.get('height') or 33)
            radius = round(frame(g)[3]/2, 2) if g.geom_type == 'Polygon' else 1.19
            stacks.append([x, z, radius, height, int('height' in t)])
        elif kind == 'crane' and g.geom_type == 'LineString':
            rigs.append(np.round(g.coords, 2).ravel().tolist())
        elif osm_id in (402377618, 402377657, 402377800):
            basins.append(frame(g))
        elif t.get('natural') == 'beach':
            beaches.append(beach_mesh(g, shore, level))
        elif t.get('leisure') == 'slipway':
            if g.geom_type == 'Point':
                closest = sh.shortest_line(p, water.boundary)
                vector = np.diff(np.asarray(closest.coords), axis=0)[0]
                vector /= max(np.linalg.norm(vector), 1e-8)
                if water.contains(p):
                    vector *= -1
                g = LineString([np.array([x, z])+k*vector for k in (-8, 1)])
            slides.append(beach_mesh(g.buffer(1.7, cap_style='flat'), shore, level))
        elif osm_id in (61526266, 61526608):
            ref = by_building.query(p, predicate='intersects')
            if not len(ref):
                raise ValueError(f'No grandstand footprint {osm_id}')
            record = footprints[ref[0]]
            shape = by_building.geometries[ref[0]]
            exclude.append(list(np.round(shape.centroid.coords[0], 2)))
            stands.append([*frame(shape), round(record[0]*.1, 1)])
        elif t.get('leisure') == 'pitch' and g.geom_type == 'Polygon':
            if not ((-40 < x < 308 and -1710 < z < -1390) or (1270 < x < 1420 and -914 < z < -795)):
                continue
            if t.get('sport') in ('soccer', 'tennis', 'basketball'):
                fields.append([t['sport'], *frame(g)])
                blocked.append(g)
    trees = np.asarray(load('sala/trees.json')['trees']).reshape((-1, 3))
    mask = sh.contains_xy(sh.union_all(blocked), trees[:, 0]*.1, trees[:, 1]*.1)
    return dict(source=SOURCE+' · '+official['source'], replace=exclude, tanks=tanks, stacks=stacks,
                basins=basins, rigs=rigs, beaches=beaches, slides=slides, stands=stands, fields=fields,
                treeless=trees[mask, :2].tolist())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('local', type=Path, help='local.jsonl from tools/geo/subset.py')
    args = parser.parse_args()
    output = compile_shore(args.local)
    print({k: len(v) for k, v in output.items() if isinstance(v, list)})
    save(ASSETS/'dunaj', 'nabrezie', output)

