from meta import *
import requests,os,time
from PIL import Image
from io import BytesIO
s=requests.Session()
def image(x,z,size,n,name):
 if not os.path.exists(name+'.jpg'):
  url='https://zbgisws.skgeodesy.sk/zbgis_ortofoto_wms/service.svc/get'
  box=','.join(str(v) for v in [ox+x,oy-z-size,ox+x+size,oy-z])
  for i in range(4):
   try:
    r=s.get(url,params=dict(service='WMS',request='GetMap',version='1.3.0',layers=1,styles='',crs='EPSG:32633',bbox=box,width=n,height=n,format='image/jpeg'),timeout=85)
    r.raise_for_status()
    im=Image.open(BytesIO(r.content))
    assert im.size==(n,n)
    open(name+'.jpg','wb').write(r.content)
    break
   except Exception as e:
    if i==3: raise
    print(e)
    time.sleep(2**i)
  time.sleep(0.7)
 print(name,os.path.getsize(name+'.jpg'))
def tasks():
 for j in range(3):
  for i in range(2):
   yield -4096+i*4608,-5120+j*4608,4608,3072,'base'+str(j)+str(i)
 for j in range(2):
  for i in range(2):
   yield -2048+i*2048,-3072+j*2048,2048,4096,'town'+str(j)+str(i)
if __name__=='__main__':
 for t in tasks():image(*t)
