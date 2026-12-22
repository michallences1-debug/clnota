"""Clip Šaľa orthophotos at the actual wet banks all the way to their edges."""
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer
import shapely as sh
from shapely.geometry import LineString, Polygon

from dunaj import save
from dunaj_water import polygons

ASSETS = Path(__file__).resolve().parents[2]/'assets'


def load(relative):
    return json.loads((ASSETS/relative).read_text(encoding='utf8'))


def ring(coords):
    return np.rint(np.asarray(coords[:-1])*10).astype(int).ravel().tolist()


def build():
    local = load('sala/ground.json')
    city = load('sala/map.json')
    river = load('vah/map.json')
    water = load('vah/water.json')
    utm = Transformer.from_crs('EPSG:4326', river['zone'], always_xy=True).transform
    ox, oy = river['origin']
    bbox = sh.box(-4096, -5120, 5120, 8704)
    around = bbox.buffer(26, quad_segs=1)
    parts = []

    def world(ring):
        x, y = utm(*(np.asarray(ring).reshape((-1, 2))*water['scale']).T)
        return np.column_stack((x-ox, oy-y))

    for item in city['water']:
        rings = [np.asarray(r).reshape((-1, 2))*.1 for r in item]
        parts.append(Polygon(rings[0], rings[1:]))
    for shapes in water['tiles'].values():
        for item in shapes:
            rings = [world(r) for r in item]
            p = Polygon(rings[0], rings[1:])
            if around.intersects(p):
                parts.append(p.intersection(around))

    # Gate sills in the mapped channel are dry. Model a continuous water
    # surface underneath both working 3D gates, including the 9 m dry lip.
    lock = next(l for l in river['locks'] if l['id'] == 'kralova')
    chamber = LineString([(g['x'], g['z']) for g in lock['gates']])
    parts.append(chamber.buffer(11.6, quad_segs=6))
    wet = sh.union_all(parts, grid_size=.05)
    outer = wet.buffer(4, quad_segs=2).simplify(.23)
    inner = wet.buffer(-1, quad_segs=2).simplify(.13)
    terrain = bbox.difference(outer)
    assert inner.covers(chamber)
    assert terrain.intersection(chamber).is_empty
    inset = sh.box(-2048, -3072, 2048, 1024)
    tiles = []
    for name, x, z, size, _ in local['tiles']:
        box = sh.box(x, z, x+size, z+size)
        if name.startswith('base'):
            box = box.difference(inset)
        shapes = []
        for p in polygons(sh.set_precision(terrain.intersection(box), .1)):
            if p.area <= .6:
                continue
            shape = [ring(p.exterior.coords)]
            for hole in p.interiors:
                if Polygon(hole).area > 1:
                    shape.append(ring(hole.coords))
            shapes.append(shape)
        tiles.append([name, x, z, size, shapes])

    beach = outer.difference(inner).intersection(bbox)
    mesh = sh.constrained_delaunay_triangles(beach)
    vertices, indices = [], []
    ids = {}
    sh.prepare(inner)
    for triangle in sh.get_parts(mesh):
        for x, z in triangle.exterior.coords[:3]:
            key = round(x*10), round(z*10)
            if key not in ids:
                ids[key] = len(vertices)//3
                y = -23 if inner.distance(sh.Point(x, z)) < .84 else 0
                vertices.extend((key[0], y, key[1]))
            indices.append(ids[key])
    return dict(source=local['source'], modelled=['kralova'], tiles=tiles, bank=vertices, indices=indices)


if __name__ == '__main__':
    save(ASSETS/'dunaj', 'join', build())

