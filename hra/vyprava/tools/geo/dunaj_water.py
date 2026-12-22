"""Assemble the shoreshapes and build a seamless integer WGS84 tile grid."""
from collections import defaultdict

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Point, Polygon

from dunaj_geo import DX, DY, E5, metric, wgs


def sea(data):
    # OSM draws the coastline of the Black Sea as directed lines rather
    # than a closed water polygon. Keep the seaward face of that linework.
    envelope = sh.box(29.52, 45.018, 29.995, 45.228)
    pieces = [envelope.boundary]
    for _, coords in data['coast'].values():
        shore = LineString(coords)
        if shore.intersects(envelope):
            pieces.append(shore.intersection(envelope))
    faces = sh.polygonize(sh.get_parts(sh.union_all(pieces)))
    offshore = Point(29.84, 45.15)
    out = next(p for p in faces.geoms if p.contains(offshore))
    if out.contains(Point(29.66, 45.15)):
        raise ValueError('The Sulina coastline did not close')
    return metric(out)


def polygons(shape):
    if shape.is_empty:
        return
    if shape.geom_type == 'Polygon':
        yield shape
    elif hasattr(shape, 'geoms'):
        for part in shape.geoms:
            yield from polygons(part)


def collect(data, axis):
    # Work in a corridor around the route. Keep intersecting anabranches,
    # islands, channels and side lakes, but not an entire national water map.
    window = axis.simplify(50).buffer(3100, quad_segs=5)
    region = wgs(window)
    sh.prepare(window)
    sh.prepare(region)
    selected = [sea(data)]
    for osm_id, (tags, groups) in data['water'].items():
        for rings in groups:
            lonlat = Polygon(rings[0], rings[1:])
            if not region.intersects(lonlat):
                continue
            p = metric(lonlat)
            if not p.is_valid:
                p = sh.make_valid(p)
            if p.area < 250 and not tags.get('lock'):
                continue
            if not window.contains(p):
                p = p.intersection(window)
            selected.extend(polygons(p))
    return sh.union_all(selected, grid_size=.05)



def gate_seams(water, axis, data):
    """Model the dry gate sills in the virtual water mesh only.

    Treat these as modelled patches, not an inference about real passage.
    Any other uncovered part of the axis is an input error, not filled.
    """
    # The reservoir polygon overlaps the plant outline at Iron Gate I.
    # Respect the footprint, with a modelled cut at the central sill.
    dam = metric(Polygon(data['barrier'][28270536][1]))
    cut = metric(LineString(data['line'][877890859][1]))
    channel = cut.buffer(13.5, quad_segs=5)
    water = sh.difference(water, dam.difference(channel), grid_size=.05)
    gate = metric(LineString(data['line'][1206104557][1]))
    gaps = list(sh.get_parts(axis.difference(water)))
    patches = []
    for gap in gaps:
        if gap.length > 10 or gap.distance(gate) > .3:
            raise ValueError(f'Uncovered river {wgs(gap).wkt}')
        patches.append(gap.buffer(14, quad_segs=5))
    return sh.union_all([water, *patches], grid_size=.05), [cut, *gaps]


def quantize(water):
    """Simplify in metres, then snap all shared vertices before clipping."""
    simplified = sh.simplify(water, 1.2, preserve_topology=True)
    scaled = sh.transform(wgs(simplified), lambda p: p * E5)
    return sh.orient_polygons(sh.set_precision(scaled, 1))


def unpack(scaled):
    return metric(sh.transform(scaled, lambda a: a/E5))


def component(out, ring):
    xy = np.asarray(ring.coords[:-1], dtype='int64')
    if len(xy) < 3:
        raise ValueError('Degenerate river ring')
    out.append(xy.ravel().tolist())


def tile(scaled):
    """Split at exact meridians and parallels. Drop duplicate closing vertices."""
    cells = defaultdict(list)
    for p in polygons(scaled):
        lo, south, hi, north = p.bounds
        for i in range(int(lo//DX), int(hi//DX)+1):
            if lo >= i*DX and hi <= (i+1)*DX:
                col = p
            else:
                col = sh.intersection(p, sh.box(i*DX, south-1, (i+1)*DX, north+1), grid_size=1)
            for column in polygons(col):
                _, bottom, _, top = column.bounds
                for j in range(int(bottom//DY), int(top//DY)+1):
                    if bottom >= j*DY and top <= (j+1)*DY:
                        cell = column
                    else:
                        rect = sh.box(i*DX, j*DY, (i+1)*DX, (j+1)*DY)
                        cell = sh.intersection(column, rect, grid_size=1)
                    for shape in polygons(cell):
                        poly = []
                        component(poly, shape.exterior)
                        for hole in shape.interiors:
                            component(poly, hole)
                        cells[i, j].append(poly)
    return dict(scale=1/E5, dx=DX, dy=DY,
                tiles={f'{i},{j}': pieces for (i, j), pieces in sorted(cells.items())})


def cross_sections(water, xy):
    """Nearest crossing on either side of the axis, respecting every island.

    Work on the actual geometry visible in the game. A global R-tree of
    shoreline segments avoids thousands of whole-river boolean operations.
    """
    rings = sh.get_rings(sh.get_parts(water))
    coords, index = sh.get_coordinates(rings, return_index=True)
    same_ring = index[:-1] == index[1:]
    a, b = coords[:-1][same_ring], coords[1:][same_ring]
    edges = sh.linestrings(np.stack((a, b), axis=1))
    tree = sh.STRtree(edges)
    leg = np.diff(xy, axis=0)
    leg /= np.linalg.norm(leg, axis=1)[:, None]
    tangent = np.vstack((leg[0], leg[1:] + leg[:-1], leg[-1]))
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    normal = np.column_stack((-tangent[:, 1], tangent[:, 0]))
    distance = np.full((len(xy), 1), 6500.)
    distance[-190:] = 28000.  # include the open Black Sea at the mouth
    samples = sh.linestrings(np.stack((xy-normal*distance, xy+normal*distance), axis=1))
    i, j = tree.query(samples, predicate='intersects')
    cross = lambda x, y: x[:, 0]*y[:, 1] - x[:, 1]*y[:, 0]
    vector = b[j]-a[j]
    den = cross(normal[i], vector)
    good = abs(den) > 1e-10
    dist = cross(a[j]-xy[i], vector)[good]/den[good]
    width = np.full((len(xy), 2), np.inf)
    np.minimum.at(width, (i[good], (dist < 0).astype(int)), abs(dist))
    if not np.all(np.isfinite(width)):
        raise ValueError(f'Missing bank at {np.where(~np.isfinite(width))}')
    left, right = xy+normal*width[:, :1], xy-normal*width[:, 1:]
    return left, right

