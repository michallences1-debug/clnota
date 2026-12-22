"""Projection, OSM object inventory, and the connected river axis."""
from collections import defaultdict
import json
from pathlib import Path

import numpy as np
from pyproj import Geod, Transformer
import shapely as sh
from shapely.geometry import LineString, Point

COUNTRIES = ('slovakia', 'hungary', 'croatia', 'serbia', 'romania', 'bulgaria', 'moldova')
SNAPSHOT = '2026-12-21T21:22:51Z'
E5 = 100000
DX, DY = 6000, 4000
SOURCE = '© OpenStreetMap contributors · ODbL 1.0 · Geofabrik 2026-12-21 · https://www.openstreetmap.org/copyright'

# Metric workspace for the predicates and local cross sections. The two
# standard parallels keep the scale near one over three UTM zones. Playback
# distance is measured separately on the WGS84 ellipsoid.
CRS = '+proj=lcc +lat_1=44 +lat_2=47 +lat_0=45.4 +lon_0=24 +ellps=WGS84 +units=m +type=crs'
metres = Transformer.from_crs('EPSG:4326', CRS, always_xy=True).transform
degrees = Transformer.from_crs(CRS, 'EPSG:4326', always_xy=True).transform
earth = Geod(ellps='WGS84')


def metric(geometry):
    return sh.transform(geometry, metres, interleaved=False)


def wgs(geometry):
    return sh.transform(geometry, degrees, interleaved=False)


def lonlat(xy):
    return np.column_stack(degrees(*np.asarray(xy).T))


def integer_coords(geom):
    return np.rint(lonlat(sh.get_coordinates(geom))*E5).astype('int64').ravel().tolist()


def geodesic_distances(points):
    v = np.asarray(points)
    _, _, distance = earth.inv(v[:-1, 0], v[:-1, 1], v[1:, 0], v[1:, 1])
    return np.r_[0, np.cumsum(distance)]


def read(work):
    """Merge neighbouring extracts by object type and ID, not coordinates."""
    result = defaultdict(dict)
    for country in COUNTRIES:
        filename = Path(work) / (country + '.jsonl')
        with filename.open(encoding='utf8') as stream:
            for row in stream:
                kind, osm_id, tags, geometry = json.loads(row)
                if kind == 'source':
                    if tags['timestamp'] != SNAPSHOT:
                        raise ValueError(f'Unexpected snapshot: {filename} {tags}')
                elif kind != 'structure':
                    result[kind].setdefault(osm_id, (tags, geometry))
    return result


# The OSM main stream continues to the northern delta. The game's endpoint
# is on the Sulina arm. At the two dams the virtual boat uses connected
# mapped lock centrelines instead of the centre of the hydropower plant.
LOCKS = [
    dict(name='Železné vráta I', start=1223620382, end=1223606444,
         branch=[745391016, 111513599, 877890859, 877890858, 1180567400]),
    dict(name='Železné vráta II', start=745391023, end=874045373,
         branch=[1206104556, 1206104557, 745391025])
]


def river_axis(data):
    members = data['relation'][89652][1]
    ids = [way for kind, way, role in members if kind == 'w' and role == 'main_stream']
    ids = ids[ids.index(30453748):ids.index(403787372)+1] + [13789935, 13790509]
    for lock in LOCKS:
        left, right = ids.index(lock['start']), ids.index(lock['end'])
        ids[left:right+1] = lock['branch']
    previous = data['line'][140445042][1][-1]  # last vertex of the Váh
    points = [previous]
    for way in ids:
        line = data['line'][way][1]
        if line[0] != previous:
            raise ValueError(f'OSM river break before {way}, {previous} != {line[0]}')
        points.extend(line[1:])
        previous = line[-1]
    return metric(LineString(points))



def clear_bridge_pier(axis, data):
    """The OSM axis intersects an actual pier in Budapest.

    Keep both pier footprints fixed and ease the *game* axis onto the
    midpoint between adjacent supports. The changed interval is exported.
    """
    centers = [metric(sh.Polygon(data['pier'][i][1])).centroid for i in (911018472, 911018471)]
    target = np.mean([p.coords[0] for p in centers], axis=0)
    s = axis.project(Point(target))
    offset = target - np.asarray(axis.interpolate(s).coords[0])
    radius = 265
    positions = np.r_[0, np.cumsum(np.linalg.norm(np.diff(sh.get_coordinates(axis), axis=0), axis=1))]
    a, b = s-radius, s+radius
    span = np.linspace(a, b, 27)
    anchors = np.vstack([axis.interpolate(d).coords[0] for d in span])
    anchors += (.5+.5*np.cos((span-s)*np.pi/radius))[:, None]*offset
    original = sh.get_coordinates(axis)
    result = LineString(np.vstack((original[positions<a], anchors, original[positions>b])))
    return result, [Point(anchors[0]), Point(anchors[-1])]


class Course:
    def __init__(self, axis, spans, locks):
        self.axis = axis
        # Preserve every surveyed bend. Add samples on long reaches and
        # denser samples near spans and lock chambers.
        segments = np.linalg.norm(np.diff(sh.get_coordinates(axis), axis=0), axis=1)
        knots = np.r_[0, np.cumsum(segments)]
        grid = []
        for start, distance in zip(knots, segments):
            grid.extend(np.linspace(start, start + distance, max(1, int(np.ceil(distance/120))), endpoint=False))
        for s in spans:
            grid.extend(np.arange(s-160, s+161, 20))
        for start, end in locks:
            grid.extend(np.arange(start-190, end+191, 10))
        grid = np.unique(np.r_[grid, knots, axis.length])
        original = sh.get_coordinates(axis)
        x = np.interp(grid, knots, original[:, 0])
        y = np.interp(grid, knots, original[:, 1])
        ll = lonlat(np.column_stack((x, y)))
        # Retain exact ellipsoid chainage even across quantisation of the map.
        distance = geodesic_distances(ll)
        coords = np.rint(ll*E5).astype('int64')
        keep = [0]
        for j in range(1, len(coords)):
            if distance[j]-distance[keep[-1]] >= 2.0 and (coords[j] != coords[keep[-1]]).any():
                keep.append(j)
        if keep[-1] != len(coords)-1:
            keep[-1] = len(coords)-1
        self.grid = grid[keep]
        self.distance = distance[keep]
        self.coords = coords[keep]
        self.xy = np.column_stack(metres(*(self.coords/E5).T))
        self.length = round(float(distance[-1]))

    def station(self, t):
        p = self.axis.project(t) if isinstance(t, Point) else t
        return round(float(np.interp(p, self.grid, self.distance)))

    def center(self):
        return np.column_stack((self.coords, np.rint(self.distance).astype('int64'))).ravel().tolist()

    def widths(self, banks):
        sides = []
        lon, lat = (self.coords/E5).T
        for positions in banks:
            target_lon, target_lat = lonlat(positions).T
            _, _, d = earth.inv(lon, lat, target_lon, target_lat)
            sides.append(np.rint(d).astype('int64'))
        return np.column_stack(sides).ravel().tolist()

