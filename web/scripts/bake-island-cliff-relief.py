"""Original tileable cliff surface: red relief, green pigment, blue crevice light."""
import argparse
import numpy as np
from PIL import Image

cli=argparse.ArgumentParser(description=__doc__)
cli.add_argument('output')
args=cli.parse_args()
n=384
yy,xx=np.mgrid[0:n,0:n]/n
rng=np.random.default_rng(65)
def smooth(a,b,x):
    q=np.clip((x-a)/(b-a),0,1)
    return q*q*(3-2*q)
def wave(fx,fy,phase=0):
    return np.sin(2*np.pi*(fx*xx+fy*yy)+phase)
xp=xx*6+.19*wave(2,-1)+.12*wave(4,2,2)+.05*wave(9,-4,1)
yp=yy*3+.30*wave(1,1,2)+.12*wave(3,-2)+.05*wave(-7,5)
pts=[(i+rng.uniform(.12,.88),j+rng.uniform(.10,.90),rng.uniform(.25,.82),
      rng.uniform(-.46,.46),rng.uniform(-.27,.27)) for j in range(3) for i in range(6)]
dist=[]; faces=[]
for x,y,tone,sx,sy in pts:
    dx=(xp-x+3)%6-3
    dy=(yp-y+1.5)%3-1.5
    dist.append(np.sqrt(dx**2+dy**2))
    faces.append(np.clip(tone+sx*dx+sy*dy,0,1))
dist=np.array(dist); faces=np.array(faces)
index=np.argsort(dist,axis=0)[:2]
d0,d1=np.take_along_axis(dist,index,axis=0)
f0,f1=np.take_along_axis(faces,index,axis=0)
wall=d1-d0
seam=smooth(.015,.32,wall)
transition=smooth(0,.39,wall)
face=(f0+f1)*.5+(f0-f1)*.5*transition
mineral=.05*wave(3,2)+.05*wave(6,3,1)+.03*wave(-8,7,1.4)+.018*wave(13,-11)+.014*wave(17,12,3)
step=wave(3,-4,1.15*wave(2,1))
weather=smooth(-.4,.7,wave(2,2,1)+.42*wave(5,-4,2))
height=.2+.23*seam+.37*face+mineral+.018*step
pigment=.19+.63*face+1.75*mineral+.05*step
occlusion=.50+.45*seam+.05*weather
im=Image.fromarray(np.round(255*np.clip(np.stack([height,pigment,occlusion],axis=-1),0,1)).astype('uint8'))
im.save(args.output,lossless=True,method=6)
