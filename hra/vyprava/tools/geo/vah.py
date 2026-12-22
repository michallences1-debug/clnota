"""Build the offline Kráľová–Komárno reach from a Geofabrik Slovakia extract.

Run with Python 3.11+ and pyosmium, shapely 2.1+, pyproj and numpy.
The packed geometry shares the UTM origin and units of assets/sala/map.json.
See docs/vah.md for the schema, source date, assumptions and checks.
"""
from __future__ import annotations

import argparse
import json
import math
import re
from collections import Counter
from pathlib import Path

import numpy as np
import osmium as osm
import pyproj
import shapely as sh
from shapely import LineString, Point, Polygon
from shapely.ops import substring


ORIGIN = (714000, 5337000)
PROJECT = pyproj.Transformer.from_crs(4326, 32633, always_xy=True)
KEYS = (
    "waterway", "water", "lock", "bridge", "man_made", "embankment",
    "natural", "highway", "leisure", "landuse", "railway", "building",
    "place", "seamark:type", "route", "ford", "boat",
)
KEEP = set(KEYS) | {
    "name", "ref", "area", "height", "building:levels", "tunnel", "construction",
    "intermittent", "bridge:structure", "bridge:movable", "access", "layer",
}


def local(geometry):
    """WGS84 to local east/south metres, retaining sub-decimetre precision."""
    utm = sh.transform(geometry, PROJECT.transform, interleaved=False)
    return sh.transform(utm, lambda x, y: (x - ORIGIN[0], ORIGIN[1] - y), interleaved=False)


def extract(pbf):
    # A generous first pass around the entire corridor. Location indexing and
    # stitching multipolygon relations are both handled by libosmium.
    def near(p):
        return p.valid() and 17.68 < p.lon < 18.29 and 47.67 < p.lat < 48.32

    fmt = osm.geom.GeoJSONFactory()
    src = osm.FileProcessor(pbf).with_locations().with_areas().with_filter(osm.filter.KeyFilter(*KEYS))
    for obj in src:
        if obj.is_node():
            if not near(obj.location):
                continue
            t = obj.tags
            if not (t.get("waterway") in ("lock_gate", "weir", "dam", "sluice_gate")
                    or t.get("place") in ("city", "town", "village", "hamlet", "suburb")
                    or t.get("leisure") in ("marina", "slipway")
                    or t.get("seamark:type") in ("gate", "notice", "distance_mark")):
                continue
            key, ident = "n", obj.id
            geo = fmt.create_point(obj)
        elif obj.is_way():
            nodes = obj.nodes
            if len(nodes) < 2 or not (near(nodes[0].location) or near(nodes[-1].location)
                                     or near(nodes[len(nodes) // 2].location)):
                continue
            t = obj.tags
            if not any(k in t for k in ("highway", "railway", "waterway", "man_made",
                                         "embankment", "route", "leisure", "bridge", "ford")):
                continue
            key, ident = "w", obj.id
            try:
                geo = fmt.create_linestring(obj)
            except RuntimeError:
                # Degenerate OSM ways can consist only of coincident nodes.
                continue
        elif obj.is_area():
            # Large water polygons can span the national border. Check these
            # even if the first ring starts outside the coarse bounding box.
            ring = next(obj.outer_rings(), None)
            if not ring:
                continue
            start = next(iter(ring)).location
            if not near(start) and obj.tags.get("water") not in ("river", "reservoir"):
                continue
            t = obj.tags
            if not any(k in t for k in ("building", "water", "waterway", "leisure",
                                         "natural", "landuse", "man_made")):
                continue
            key, ident = ("a" if obj.from_way() else "r"), obj.orig_id()
            geo = fmt.create_multipolygon(obj)
        else:
            continue
        tags = {k: v for k, v in t if k in KEEP and (k != "name" or "building" not in t)}
        yield key, ident, tags, geo


def records(pbf, cache):
    # Optionally cache only geometry and an allowlist of map tags for local
    # iteration. Discard a stale cache whenever the input snapshot changes.
    with osm.io.Reader(str(pbf)) as reader:
        stamp = reader.header().get("osmosis_replication_timestamp")
    info = [stamp, pbf.stat().st_size]
    if cache:
        if cache.exists():
            with cache.open() as f:
                if json.loads(f.readline()) == info:
                    return stamp[:10], [json.loads(row) for row in f]
        tmp = cache.with_suffix(".partial")
        with tmp.open("w") as f:
            print(json.dumps(info), file=f)
            for record in extract(pbf):
                print(json.dumps(record, ensure_ascii=False, separators=(",", ":")), file=f)
        tmp.replace(cache)
        return records(pbf, cache)
    return stamp[:10], list(extract(pbf))


# OSM relation 3509398 branches at both weirs. Use the channel through
# the hydraulic structures as the river axis and keep the lock lanes apart.
AXIS = (788109651, 304721054, 788109652, 789201132, 789201131, 914866614, 140445042)
LOCKS = (
    ("kralova", "Kráľová", (68883210, 169090622, 169090623), ("w", 304229485, 304229487)),
    ("selice", "Selice", (789202606,), ("n", 7379190605, 7379190604)),
)


def join(parts):
    result = []
    for line in parts:
        points = list(line.coords)
        if result:
            if math.dist(result[-1], points[0]) > .02:
                raise ValueError(f"Disconnected OSM ways at {result[-1]} and {points[0]}")
            points = points[1:]
        result.extend(points)
    return LineString(result)


def lines(g):
    if g.geom_type == "LineString":
        if not g.is_empty and g.length > .1:
            yield g
    elif hasattr(g, "geoms"):
        for member in g.geoms:
            yield from lines(member)


def polygons(g):
    if g.geom_type == "Polygon":
        if not g.is_empty and g.area > .2:
            yield g
    elif hasattr(g, "geoms"):
        for member in g.geoms:
            yield from polygons(member)


def clean(g):
    return g if g.is_valid else sh.make_valid(g)


def surface(tags):
    return (tags.get("natural") == "water" or tags.get("waterway") == "riverbank"
            or tags.get("landuse") == "reservoir" or "water" in tags)


def geo(rows, corridor, batch=4000):
    """Project in batches so an entire regional extract need not fit in GEOS."""
    sh.prepare(corridor)
    for begin in range(0, len(rows), batch):
        pack = rows[begin:begin + batch]
        geoms = local(sh.from_geojson([r[3] for r in pack]))
        for i in np.flatnonzero(sh.intersects(corridor, geoms)):
            k, ident, tags, _ = pack[i]
            yield k, ident, tags, clean(geoms[i])


def water_map(features, axis):
    # Buffer relative to the OSM axis, then gather both the main river and
    # secondary surfaces such as cut-off meanders and ponds by the banks.
    envelope = axis.buffer(1050, quad_segs=8)
    water, river = [], []
    for k, ident, t, g in features:
        if k not in ("r", "a") or not surface(t):
            continue
        wet = list(polygons(g.intersection(envelope)))
        water.extend(wet)
        if t.get("water") in ("river", "canal", "reservoir") or t.get("waterway") == "riverbank":
            river.extend(wet)
    return sh.union_all(water), sh.union_all(river)


def quantize(coords, closed=False):
    """Town JSON packs flattened coordinate pairs in decimetres."""
    points = np.rint(np.asarray(coords) * 10).astype(np.int32)
    keep = np.r_[True, (np.diff(points, axis=0) != 0).any(axis=1)]
    points = points[keep]
    if closed and np.array_equal(points[0], points[-1]):
        points = points[:-1]
    return points.reshape(-1).tolist()


def rings(p):
    # Precision reduction resolves tiny slivers before writing. Retain all
    # surviving connected components and the holes in each, including islands.
    for q in polygons(sh.set_precision(p, .1)):
        outer = quantize(q.exterior.coords, True)
        holes = [quantize(h.coords, True) for h in q.interiors]
        if len(outer) >= 6:
            yield [outer, *(h for h in holes if len(h) >= 6)]


def cross_sections(points, left, water, reach=1400):
    """Each interval is [right, left] in signed metres along the left normal."""
    rays = sh.linestrings(np.stack((points - left * reach, points + left * reach), axis=1))
    sections = sh.intersection(rays, water)
    for origin, normal, section in zip(points, left, sections):
        wet = []
        for l in lines(section):
            a = (np.array(l.coords[0]) - origin) @ normal
            b = (np.array(l.coords[-1]) - origin) @ normal
            wet.append((min(a, b), max(a, b)))
        yield wet


def sample(axis, stations, tangent=45):
    # Smooth the tangent only, leaving the measured axis coordinates intact.
    def at(s):
        return sh.get_coordinates(sh.line_interpolate_point(axis, np.clip(s, 0, axis.length)))

    p = at(stations)
    direction = at(stations + tangent) - at(stations - tangent)
    direction /= np.linalg.norm(direction, axis=1)[:, None]
    left = direction[:, ::-1] * [1, -1]
    return p, left


# Kept numerically identical to the classes used in tools/geo/pack.py.
ROADS = {
    "motorway": 0, "trunk": 0, "primary": 0, "trunk_link": 1, "primary_link": 1,
    "secondary": 1, "secondary_link": 1, "tertiary": 2, "tertiary_link": 2,
    "residential": 3, "living_street": 3, "unclassified": 3, "road": 3,
    "service": 4, "pedestrian": 5, "track": 6, "cycleway": 7,
    "path": 8, "footway": 8, "steps": 8, "bridleway": 8,
}
BUILDINGS = {
    "house": 1, "detached": 1, "residential": 2, "apartments": 2,
    "garage": 3, "garages": 3, "shed": 3, "hut": 3, "outbuilding": 3,
    "industrial": 4, "warehouse": 4, "factory": 4, "agricultural": 5,
    "barn": 5, "farm": 5, "farm_auxiliary": 5, "retail": 6,
    "supermarket": 6, "school": 7, "church": 7, "hospital": 7, "civic": 7,
    "office": 8, "commercial": 9, "hotel": 10, "dormitory": 10,
}
GREEN = {
    "natural": {"wood": 0, "scrub": 1, "heath": 1, "grassland": 2, "wetland": 5},
    "landuse": {"forest": 0, "meadow": 2, "grass": 2, "farmland": 3,
                "village_green": 4, "recreation_ground": 4, "cemetery": 4,
                "orchard": 6, "vineyard": 6, "allotments": 6},
    "leisure": {"park": 4, "garden": 4, "pitch": 2},
}


def green_kind(t):
    for key, active in GREEN.items():
        if t.get(key) in active:
            return active[t[key]]
    return None


def number(s):
    m = re.match(r"[0-9]+(?:[.,][0-9]+)?", str(s or "").strip())
    return float(m[0].replace(",", ".")) if m else 0


def building_height(tags, p, k):
    metres = number(tags.get("height"))
    if 1 <= metres <= 250:
        return round(metres * 10), "height"
    levels = number(tags.get("building:levels"))
    if 0 < levels < 60:
        return round(levels * 31), "levels"
    return (31 if p.area < 50 or k == 3 else 67 if p.area < 165 else 86), "estimate"


def offsets(axis, river, s):
    p, left = sample(axis, s)
    dx = np.zeros(len(s))
    for j, wet in enumerate(cross_sections(p, left, river)):
        interval = next(((a, b) for a, b in wet if a <= 0 <= b), None)
        if interval is None:
            continue
        a, b = interval
        # A normal across a tributary mouth is not a reliable estimate of a
        # channel centre. Fade to the stream way at broad confluences.
        width = b - a
        confidence = min(1., max(0., (240 - width) / 58))
        dx[j] = np.clip((a + b) / 2, -28, 28) * confidence
    return p, left, dx


def smooth(vals):
    weights = np.array([1., 2., 3., 4., 5., 4., 3., 2., 1.])
    return np.convolve(np.pad(vals, 4, mode="edge"), weights / weights.sum(), "valid")


def refined(axis, river, lookup):
    # The long lower-reach ways have a few vertices a kilometre apart.
    # Densify on the original course, then refine within the same contiguous
    # wet interval. A short symmetric filter avoids hunting from bank to bank.
    s = np.linspace(0, axis.length, 1 + math.ceil(axis.length / 15))
    tunnel = lookup["w", 304721054]
    above = axis.project(Point(tunnel.coords[0])) - 3
    below = axis.project(Point(tunnel.coords[-1])) + 6
    # No water mapped through the dam itself. Keep both lips and one segment
    # across the structure, and never fabricate a bank width inside concrete.
    s = np.sort(np.r_[s[(s < above - 8) | (s > below + 8)], above, below])
    p, left, shift = offsets(axis, river, s)
    targets = p + left * smooth(shift)[:, None]
    candidate = np.column_stack([smooth(col) for col in targets.T])
    # Preserve the precise OSM approaches at lock entrances and the exact
    # shared endpoint with the Danube. Keep the existing live chart unchanged
    # where the more detailed town pack supplies its own velocity field.
    entrance = axis.project(Point(lookup["w", 789201131].coords[0]))
    exit_ = axis.project(Point(lookup["w", 789201131].coords[-1]))
    weight = np.minimum.reduce([
        np.clip((s - 11300) / 300, 0, 1),
        np.clip((axis.length - s - 820) / 280, 0, 1),
        np.clip(np.maximum(entrance - s, s - exit_) / 170, 0, 1),
    ])
    corrected = p + (candidate - p) * weight[:, None]
    return LineString(np.rint(corrected * 10) / 10)


def width_pairs(center, river):
    points = sh.get_coordinates(center)
    d = np.gradient(points, axis=0)
    left = d[:, ::-1] * [1, -1] / np.linalg.norm(d, axis=1)[:, None]
    values = []
    for p, wet in zip(points, cross_sections(points, left, river)):
        interval = next(((a, b) for a, b in wet if a < 0 < b), None)
        if not interval:
            raise ValueError(f"Axis outside river at {p}")
        r, l = interval
        values.extend([round(float(l), 1), round(float(-r), 1)])
    return values


# The two Šaľa crossings have multiple OSM ways for parallel tracks or
# sidewalks. Each physical crossing appears once. Do not construct the
# proposed Komárno bypass or silently treat an unfinished bridge as open.
CROSSINGS = (
    ("kralova", "dam", "Vodné dielo Kráľová", 304229479),
    ("obchvat", "work", "Most obchvatu Šale", 1321583643),
    ("sala", "road", "Šaľa – Veča · I/75", 4350781),
    ("sala-rail", "rail", "Železničný most Šaľa", 172211188),
    ("selice", "dam", "Vodné dielo Selice", 173628403),
    ("vlcany", "ferry", "Kompa Vlčany", 173628407),
    ("kolarovo", "road", "Most Kolárovo · II/563", 4598776),
    ("komarno-rail", "rail", "Železničný most Komárno", 4351796),
    ("komarno", "road", "Komárno · Novozámocká cesta", 237996151),
)


def location(p, center):
    return dict(x=round(p.x, 1), z=round(p.y, 1), s=round(center.project(p), 1))


def crossing_map(lookup, center):
    result = []
    for key, kind, name, ident in CROSSINGS:
        line = lookup["w", ident]
        point = line.intersection(center)
        if point.geom_type != "Point" or point.is_empty:
            raise ValueError(f"{name} must intersect the river axis once")
        item = dict(id=key, kind=kind, name=name, way=ident, **location(point, center),
                    line=quantize(line.coords))
        if key == "selice":
            item["wall"] = quantize(lookup["w", 173628404].coords)
        if key == "sala-rail":
            item["track"] = quantize(lookup["w", 482447369].coords)
        result.append(item)
    return result


def lock_lanes(lookup, axis):
    for key, name, ids, (kind, upper, lower) in LOCKS:
        lane = join(lookup["w", i] for i in ids)
        if key == "kralova":
            # Clip the upstream approach at the same shared OSM vertex as
            # the river axis, not at the end of the upstream reservoir.
            lane = substring(lane, lane.project(Point(axis.coords[0])), lane.length)
        yield key, name, lane, [lookup[kind, upper], lookup[kind, lower]]


def lock_map(lanes, center):
    result = []
    for key, name, lane, gates in lanes:
        marks = []
        for gate in gates:
            mark = location(gate.centroid, center)
            if gate.geom_type == "LineString":
                mark["line"] = quantize(gate.coords)
            marks.append(mark)
        mid = Point(np.mean([g.centroid.coords[0] for g in gates], axis=0))
        result.append(dict(id=key, name="Plavebná komora " + name,
                           **location(mid, center), line=quantize(lane.coords), gates=marks))
    return result


def shoreline(features, margin, water, center):
    data = dict(build=[], roads=[], names=[""], green=[], levees=[], groynes=[], piers=[], cities=[])
    names, heights = {"": 0}, Counter()
    seen = set()
    dry = margin.difference(water)
    sh.prepare(margin)

    def cut(g, out):
        for part in lines(g.intersection(margin)):
            coords = quantize(part.simplify(.12).coords)
            if len(coords) >= 4:
                out.append(coords)

    for k, ident, tags, g in features:
        if k == "n" and tags.get("place") and tags.get("name"):
            data["cities"].append(dict(name=tags["name"], **location(g, center)))
            continue
        if not margin.intersects(g):
            continue
        if k in ("a", "r"):
            building = tags.get("building")
            if building and building not in ("no", "ruins", "construction", "roof", "collapsed"):
                use = BUILDINGS.get(building, 0)
                for p in polygons(g):
                    if p.area < 3 or not p.intersects(margin):
                        continue
                    signature = sh.normalize(p).wkb
                    if signature in seen:
                        continue
                    seen.add(signature)
                    height, source = building_height(tags, p, use)
                    for shape in rings(p.simplify(.075)):
                        data["build"].append([height, use, *shape])
                        heights[source] += 1
            elif (kind := green_kind(tags)) is not None:
                for p in polygons(g.intersection(dry)):
                    if p.area >= 8:
                        for shape in rings(p.simplify(.35)):
                            data["green"].append([kind, *shape])
        elif k == "w":
            structure = tags.get("man_made")
            if structure in ("dyke", "embankment") or tags.get("embankment") == "yes":
                cut(g, data["levees"])
            elif structure in ("groyne", "breakwater"):
                cut(g, data["groynes"])
            elif structure == "pier":
                cut(g, data["piers"])
            rail = tags.get("railway") in ("rail", "light_rail")
            kind = 9 if rail else ROADS.get(tags.get("highway"))
            if kind is None or tags.get("area") == "yes":
                continue
            flags = int(tags.get("bridge", "no") != "no") | (2 if tags.get("tunnel") == "yes" else 0)
            name = tags.get("name", "")
            if name not in names:
                names[name] = len(data["names"])
                data["names"].append(name)
            segments = []
            cut(g, segments)
            data["roads"].extend([kind, names[name], flags, part] for part in segments)
    data["cities"].sort(key=lambda item: item["s"])
    data["heightSource"] = dict(heights)
    return data


def compile_map(pbf, cache):
    date, rows = records(pbf, cache)
    ids = set(AXIS)
    ids.update(i for *_, i in CROSSINGS)
    ids.update((173628404, 482447369))
    for _, _, ways, (_, a, b) in LOCKS:
        ids.update((*ways, a, b))
    lookup = {(k, ident): local(sh.from_geojson(geojson))
              for k, ident, _, geojson in rows if ident in ids}
    axis = join(lookup["w", i] for i in AXIS)
    lanes = list(lock_lanes(lookup, axis))
    features = list(geo(rows, axis.buffer(1300, quad_segs=8)))
    del rows

    water, river = water_map(features, axis)
    network = sh.MultiLineString([axis, *(lane for _, _, lane, _ in lanes)])
    # Keep side ponds and disconnected oxbows in the water layer, without
    # ever returning one of them as the boat's nearest launch point.
    river = sh.union_all([p for p in polygons(river) if p.intersects(network)])
    river = sh.set_precision(river, .1)
    water = sh.set_precision(water, .1)
    center = refined(axis, river, lookup)
    stations = np.r_[0, np.cumsum(np.linalg.norm(np.diff(sh.get_coordinates(center), axis=0), axis=1))]
    crossings = crossing_map(lookup, center)
    locks = lock_map(lanes, center)
    widths = width_pairs(center, river)
    margin = river.buffer(380, quad_segs=5).intersection(axis.buffer(1030, quad_segs=8))
    bank = shoreline(features, margin, water, center)

    if not center.is_simple:
        raise ValueError("Self-intersecting river axis")
    # The only dry portion is the 15 m structure at Kráľová. This also
    # catches missing boundary relations in a truncated input snapshot.
    gap = center.difference(river)
    if gap.length > 16 or not lookup["w", 304721054].buffer(2).covers(gap):
        raise ValueError(f"Unexpected break in mapped river ({gap.length:.2f} m)")
    if len(widths) != 2 * len(stations) or min(widths) <= 0:
        raise ValueError("Incomplete bank widths")
    if math.dist(center.coords[-1], (22385.1, 44024.8)) > .2:
        raise ValueError("Danube junction has moved, check the downstream dataset")
    source = f"© OpenStreetMap contributors, ODbL 1.0, {date}. https://www.openstreetmap.org/copyright"
    return dict(
        source=source, zone="EPSG:32633", origin=ORIGIN, scale=.1, length=round(center.length, 1),
        center=quantize(center.coords), stations=np.round(stations, 1).tolist(), widths=widths,
        osmCenter=quantize(axis.coords), rivers=list(rings(river)), water=list(rings(water)),
        crossings=crossings, locks=locks, **bank,
    )


def water_tiles(data):
    """Split the bank mesh on the same geographic grid as the Danube.

    At 47.76 N, north of the confluence, the two datasets meet on a
    single tile edge. Keep an extra decimal here for nearby shore detail.
    """
    dx, dy, scale = 60000, 40000, 1_000_000
    north = 47_760_000
    tiles = {}

    def convert(points):
        x, z = np.asarray(points, dtype=float).reshape(-1, 2).T / 10
        lon, lat = PROJECT.transform(x + ORIGIN[0], ORIGIN[1] - z, direction="INVERSE")
        return np.rint(np.column_stack((lon, lat)) * scale)

    def encode(ring):
        xy = np.rint(np.asarray(ring.coords)[:-1]).astype(int)
        # Match the exact E5 vertices of the south-side tile at the seam.
        for pair in xy:
            if pair[1] == north:
                for longitude in (18_142_280, 18_143_930):
                    if abs(pair[0] - longitude) < 30:
                        pair[0] = longitude
        return xy.reshape(-1).tolist()

    for poly in data["water"]:
        g = clean(Polygon(convert(poly[0]), [convert(h) for h in poly[1:]]))
        x0, y0, x1, y1 = map(int, g.bounds)
        for i in range(x0 // dx, x1 // dx + 1):
            for j in range(max(north, y0) // dy, y1 // dy + 1):
                cell = sh.box(i * dx, j * dy, (i + 1) * dx, (j + 1) * dy)
                for p in polygons(sh.intersection(g, cell, grid_size=1)):
                    rings = [encode(p.exterior), *(encode(h) for h in p.interiors)]
                    tiles.setdefault(f"{i},{j}", []).append(rings)
    return dict(source=data["source"], scale=1 / scale, dx=dx, dy=dy, tiles=tiles)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path, help="Local slovakia.osm.pbf file")
    parser.add_argument("--out", type=Path,
                        default=Path(__file__).resolve().parents[2] / "assets/vah/map.json")
    parser.add_argument("--cache", type=Path, help="Optional intermediate file outside the repository")
    args = parser.parse_args()
    data = compile_map(args.pbf, args.cache)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    args.out.write_text(text + "\n", encoding="utf-8")
    tiles = json.dumps(water_tiles(data), ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    args.out.with_name("water.json").write_text(tiles + "\n", encoding="utf-8")
    print(f"{data['length']} m, {len(data['stations'])} samples, {len(data['crossings'])} crossings")
    print(" ".join(f"{key}={len(val)}" for key, val in data.items() if isinstance(val, list)))
    print("heights", data["heightSource"], "bytes", args.out.stat().st_size)


if __name__ == "__main__":
    main()

