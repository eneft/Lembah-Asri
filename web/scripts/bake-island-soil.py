"""Bake the original seamless, matte, fine sandy-loam soil Base Color."""
import argparse
import numpy as np
from PIL import Image
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('output')
args=parser.parse_args()
n=384
yy,xx=np.mgrid[0:n,0:n]/n
rng=np.random.default_rng(29)
def noise(k):
    values=rng.normal(0,1,(k,k))
    x=xx*k;y=yy*k
    ix=x.astype(int);iy=y.astype(int)
    rx=x-ix;ry=y-iy
    rx=rx*rx*(3-2*rx);ry=ry*ry*(3-2*ry)
    a=values[iy,ix]*(1-rx)+values[iy,(ix+1)%k]*rx
    b=values[(iy+1)%k,ix]*(1-rx)+values[(iy+1)%k,(ix+1)%k]*rx
    return a*(1-ry)+b*ry
base=np.array([153.,117.,77.])
f=5*noise(6)+3.1*noise(14)+2.4*noise(29)+1.85*noise(63)+1.1*noise(113)
st=2.7*noise(11)+1.2*noise(32)
rgb=base+f[:,:,None]*np.array([1,.90,.76])+st[:,:,None]*np.array([.80,.35,-.19])
for _ in range(340):
    x,y=rng.random(2)
    dx=(xx-x+.5)%1-.5;dy=(yy-y+.5)%1-.5
    d=rng.uniform(.0009,.0047)
    r=np.sqrt(dx*dx+dy*dy*rng.uniform(.8,1.65))/d
    opacity=np.clip(1.6-r*1.4,0,1)*rng.uniform(.12,.69)
    pigment=np.array([103,84,64] if rng.random()<.58 else [182,157,116])
    rgb+=(pigment-rgb)*opacity[:,:,None]
Image.fromarray(np.uint8(np.clip(np.round(rgb),0,255))).save(args.output,quality=83,method=6)
