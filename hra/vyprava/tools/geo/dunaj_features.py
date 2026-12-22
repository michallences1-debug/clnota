"""Features intersecting the game route. Coordinates are always lonE5,latE5."""
from collections import defaultdict

import numpy as np
import shapely as sh
from shapely.geometry import LineString, Point, Polygon

from dunaj_geo import LOCKS, integer_coords, metric, wgs, earth


# One representative OSM way per structure intersecting the axis. Merge
# carriageways and internal rail tracks on the same deck. Retain independent
# bridges alongside one another, including the two Cernavodă structures.
SPANS = [
    (26490814, 'road', 'Most Márie Valérie'),
    (300483674, 'road', 'Megyeri híd'),
    (8107127, 'rail', 'Újpesti vasúti híd'),
    (503803715, 'road', 'Árpád híd'),
    (108520174, 'road', 'Margit híd'),
    (1360894869, 'road', 'Széchenyi lánchíd'),
    (581325727, 'road', 'Erzsébet híd'),
    (54236652, 'road', 'Szabadság híd'),
    (370571474, 'road', 'Petőfi híd'),
    (59552712, 'road', 'Rákóczi híd'),
    (1059980559, 'rail', 'Összekötő vasúti híd'),
    (117068924, 'road', 'Deák Ferenc híd'),
    (25213278, 'road', 'Pentele híd'),
    (547880233, 'road', 'Beszédes József híd'),
    (487636141, 'road', 'Tomori Pál híd'),
    (119154664, 'road', 'Szent László híd'),
    (91662307, 'mixed', 'Türr István híd'),
    (813723216, 'road', 'Mohácsi híd'),
    (81295344, 'road', 'Batinski most'),
    (254563011, 'road', 'Most Erdut – Bogojevo'),
    (1244649473, 'rail', 'Železničný most Erdut – Bogojevo'),
    (251497685, 'road', 'Most Ilok – Bačka Palanka'),
    (385737033, 'road', 'Nový Sad – západ'),
    (145823041, 'road', 'Most slobody'),
    (1271693608, 'road', 'Varadinský most'),
    (365820355, 'mixed', 'Nový Žeželjev most'),
    (366306022, 'road', 'Nový Sad – východ'),
    (180970242, 'road', 'Most pri Beške'),
    (311139077, 'road', 'Pupinov most'),
    (23428571, 'mixed', 'Pančevský most'),
    (42161614, 'road', 'Kovinský most'),
    (34749816, 'road', 'Železné vráta I'),
    (801426804, 'road', 'Servisný most pri Železných vrátach I'),
    (125696297, 'road', 'Železné vráta II'),
    (102679345, 'mixed', 'Most Vidin – Calafat'),
    (120164056, 'mixed', 'Most Giurgiu – Ruse'),
    (223845537, 'mixed', 'Most pri Cernavode'),
    (171375123, 'rail', 'Podul Anghel Saligny'),
    (12896703, 'road', 'Most Giurgeni – Vadu Oii'),
    (680103508, 'road', 'Most pri Brăile'),
]


def network(t):
    if t.get('railway') == 'rail':
        return 'rail'
    mode = t.get('highway')
    if mode in ('primary', 'secondary', 'tertiary', 'trunk', 'motorway', 'unclassified', 'residential'):
        return 'road'
    if mode in ('construction', 'service'):
        return mode


def spans(data, axis):
    # Stitch contiguous ways up to the nearest mapped ends, also through
    # changes of road classification at international borders.
    ways = data['bridge']
    linked = defaultdict(list)
    for way, (tags, points) in ways.items():
        key = network(tags)
        if key and len(points) > 1:
            linked[key, tuple(points[0])].append((way, 1))
            linked[key, tuple(points[-1])].append((way, -1))
    out = []
    for way, kind, name in SPANS:
        tags, original = ways[way]
        points = original[:]
        visited = {way}
        key = network(tags)
        for side in range(2):
            while True:
                options = []
                for neighbour, sign in linked[key, tuple(points[-1])]:
                    if neighbour in visited:
                        continue
                    p = ways[neighbour][1][::sign]
                    a, b = np.diff(np.asarray((points[-2], points[-1], p[1])), axis=0)
                    same = a@b / max(np.linalg.norm(a)*np.linalg.norm(b), 1e-20)
                    if same > .76:
                        options.append((same, neighbour, p))
                if not options:
                    break
                _, neighbour, p = max(options)
                visited.add(neighbour)
                points.extend(p[1:])
            points.reverse()
        deck = metric(LineString(points))
        cross = axis.intersection(deck)
        if cross.geom_type != 'Point' or cross.is_empty:
            raise ValueError(f'No single crossing at OSM way {way}')
        out.append(dict(osm=way, kind=kind, name=name, deck=deck, cross=cross,
                        station=axis.project(cross), construction=key == 'construction'))
    return out


def chambers(data, axis):
    locks = []
    for spec, dam_id in zip(LOCKS, [28270536, 326347999], strict=True):
        points = []
        for way in spec['branch']:
            t, g = data['line'][way]
            if t.get('lock') == 'yes':
                if points and points[-1] != g[0]:
                    raise ValueError('Broken lock chamber')
                points.extend(g[bool(points):])
        line = metric(LineString(points))
        dam = metric(LineString(data['barrier'][dam_id][1]))
        start, end = [axis.project(Point(line.coords[i])) for i in (0, -1)]
        assert start < end
        locks.append(dict(name=spec['name'], line=line, dam=dam, start=start, end=end))
    return locks


def lock_features(chambers, course, patches):
    for item in chambers:
        start, end = item['start'], item['end']
        line = item['line']
        s0, s1 = course.station(start), course.station(end)
        x, y = integer_coords(line.interpolate(.5, normalized=True))
        # Central gate and gate sills use the same positions as the modelled
        # rendering cuts. On lock I use chamber endpoints for outer gates.
        positions = [p.interpolate(.5, normalized=True) for p in patches if p.distance(line) < 1]
        if len(positions) == 1:
            positions = [Point(line.coords[0]), positions[0], Point(line.coords[-1])]
        gates = [coord for p in sorted(positions, key=line.project) for coord in integer_coords(p)]
        yield dict(s=course.station((start+end)/2), s0=s0, s1=s1, x=x, y=y, kind='lock',
                   name=item['name'], line=integer_coords(line), dam=integer_coords(item['dam']), gates=gates)


def towns(data, course):
    # Use Slovak exonyms where available. Keep Komárom distinct from
    # Komárno. Retain diacritics on Romanian local names.
    local = {29637688, 118226794, 118236134, 27511706}
    for osm_id, (tags, coords) in data['place'].items():
        if tags['place'] not in ('city', 'town'):
            continue
        p = metric(Point(coords))
        if p.distance(course.axis) > 3500:
            continue
        name = tags.get('name:sk') or tags.get('name:sr-Latn') or tags.get('name')
        if osm_id in local:
            name = tags['name']
        if name and any('\u0400' <= c <= '\u04ff' for c in name):
            name = tags.get('name:en', name)
        x, y = integer_coords(p)
        yield dict(name=name, s=course.station(p), x=x, y=y, kind=tags['place'])



def capsule(p):
    """Approximate the footprint by a metric capsule in true east/south axes."""
    rect = p.minimum_rotated_rectangle
    coords = np.array(rect.exterior.coords)
    edges = np.diff(coords, axis=0)
    lengths = np.linalg.norm(edges, axis=1)
    i = np.argmax(lengths)
    ends = np.array(wgs(LineString(coords[i:i+2])).coords)
    azimuth, _, length = earth.inv(*ends[0], *ends[1])
    angle = np.deg2rad(azimuth)
    r = length*.5*min(lengths)/max(lengths)
    return [round(10*r), round(10*max(0, length*.5-r)), round(1000*np.sin(angle)), round(-1000*np.cos(angle))]


def bridges(data, spans, course, water):
    # All in-water bridge:support=pier features associated with the selected
    # crossings in this snapshot are closed polygons.
    sh.prepare(water)
    deck = [span['deck'] for span in spans]
    mapped = defaultdict(list)
    for _, coords in data['pier'].values():
        if len(coords) < 4 or coords[0] != coords[-1]:
            continue
        shape = metric(Polygon(coords))
        p = shape.centroid
        if not water.contains(p):
            continue
        distance = sh.distance(deck, p)
        i = int(np.argmin(distance))
        if distance[i] <= 24:
            mapped[i].append((deck[i].project(p), integer_coords(p), capsule(shape)))
    for i, span in enumerate(spans):
        x, y = integer_coords(span['cross'])
        piers, sizes = [], []
        for _, point, size in sorted(mapped[i]):
            piers.extend(point)
            sizes.extend(size)
        extras, dimensions = estimated(span, course.axis, water)
        yield span['construction'], dict(
            osm=span['osm'], name=span['name'], kind=span['kind'], x=x, y=y,
            s=course.station(span['station']), line=integer_coords(span['deck']),
            piers=piers, pierSizes=sizes, modelPiers=extras, modelPierSizes=dimensions)


def modelled(course, adjustment, patches):
    for kind, ends in [('pier-offset', adjustment)] + [
            ('gate', [Point(gap.coords[0]), Point(gap.coords[-1])]) for gap in patches]:
        a, b = sorted(map(course.station, ends))
        yield dict(s0=a, s1=b, kind=kind)



# Illustration only. Distances along the representative OSM ways used to
# support the 3D decks where in-water foundations are absent from this
# snapshot. No position from this table is reported as an OSM support.
SUPPORTS = {
    8107127: [130, 223, 316, 409, 502, 595],
    1360894869: [127, 330],
    54236652: [81, 255],
    59552712: [147, 245, 343],
    117068924: [260, 364, 468],
    25213278: [320, 628, 715],
    547880233: [297, 406, 534, 643],
    487636141: [272, 352, 552, 780],
    119154664: [190, 265, 340, 465, 590],
    81295344: [110, 185, 260, 420, 487],
    254563011: [91, 188, 285, 468, 565],
    1244649473: [74, 168, 351, 445, 539],
    251497685: [307, 367, 523, 609],
    145823041: [589, 940],
    1271693608: [104, 220],
    365820355: [94, 183, 402],
    180970242: [1545, 1650, 1860],
    311139077: [791, 869, 947, 1309, 1387],
    23428571: [381, 489, 597, 705, 813, 921],
    42161614: [202, 285, 370, 602, 684, 932, 1014, 1096, 1178],
    102679345: [884, 964, 1044, 1124, 1204],
    120164056: [289],
    223845537: [412, 602, 716],
    171375123: [1214, 1404, 1544],
    12896703: [520, 600, 760, 920],
}


def estimated(span, axis, water):
    line = span['deck']
    points, sizes = [], []
    for distance in SUPPORTS.get(span['osm'], []):
        p = line.interpolate(distance)
        if not water.contains(p) or p.distance(axis) < 18:
            raise ValueError(f'Check modelled 3D supports for {span["name"]} at {distance} m')
        p1, p2 = (wgs(line.interpolate(distance+d)) for d in (-3, 3))
        yaw = np.deg2rad(earth.inv(p1.x, p1.y, p2.x, p2.y)[0])
        radius, half = (27, 62) if span['kind'] == 'rail' else (30, 94)
        if span['osm'] == 1360894869:
            radius, half = 85, 39
        points.extend(integer_coords(p))
        sizes.extend([radius, half, round(np.cos(yaw)*1000), round(np.sin(yaw)*1000)])
    return points, sizes

