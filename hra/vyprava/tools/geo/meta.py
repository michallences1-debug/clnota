import pyproj,json,shapely
from shapely.ops import polygonize,unary_union
X=pyproj.Transformer.from_crs(4326,32633,always_xy=True)
ox,oy=714000,5337000
def world(x,y):
 a,b=X.transform(x,y)
 return (round(a-ox,2),round(oy-b,2))
d=json.load(open('area.json'))['elements']
nd={o['id']:world(o['lon'],o['lat']) for o in d if o['type']=='node'}
ww={o['id']:shapely.LineString([nd[i] for i in o['nodes']]) for o in d if o['type']=='way'}
m=next(o['members'] for o in d if o['type']=='relation' and o['id']==2210558)
border=unary_union(list(polygonize(ww[o['ref']] for o in m if o['type']=='way' and o['role']=='outer')))
if __name__=='__main__':print(border.geom_type, border.bounds,border.area,world(17.8748587,48.1513790))
