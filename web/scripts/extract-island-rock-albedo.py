"""Export the Map Baru plain rock 02 UV swatch without bundling its model.
Usage: python extract-island-rock-albedo.py original-rock-library.glb output.webp
Uses the same pixel-centre mask and padded-square selection as masterplanRockPaint.ts.
"""
import argparse
import io
import json
import struct
import numpy as np
from PIL import Image

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('glb')
parser.add_argument('output')
args=parser.parse_args()
raw=open(args.glb,'rb').read()
json_len=struct.unpack_from('<I',raw,12)[0]
j=json.loads(raw[20:20+json_len])
data=raw[28+json_len:]
prim=j['meshes'][next(n['mesh'] for n in j['nodes'] if n.get('name')=='LA Rock 02')]['primitives'][0]
def accessor(idx):
    a=j['accessors'][idx];v=j['bufferViews'][a['bufferView']]
    channels=2 if a['type']=='VEC2' else 1
    dtype=np.dtype({5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
    return np.ndarray((a['count'],channels),dtype,buffer=data,
        offset=v.get('byteOffset',0)+a.get('byteOffset',0),
        strides=(v.get('byteStride',channels*dtype.itemsize),dtype.itemsize))
N=512
uv=accessor(prim['attributes']['TEXCOORD_0'])*N
tri=accessor(prim['indices']).reshape(-1,3)
mask=np.zeros((N,N),dtype=bool)
for a,b,c in uv[tri]:
    ua=b-a;va=c-a;det=ua[0]*va[1]-ua[1]*va[0]
    if abs(det)<1e-10:continue
    lo=np.maximum(0,np.floor(np.minimum(np.minimum(a,b),c))).astype(int)
    hi=np.minimum(N,np.ceil(np.maximum(np.maximum(a,b),c))).astype(int)
    yy,xx=np.mgrid[lo[1]:hi[1],lo[0]:hi[0]]
    dx=xx+.5-a[0];dy=yy+.5-a[1]
    p=(dx*va[1]-dy*va[0])/det;q=(ua[0]*dy-ua[1]*dx)/det
    mask[lo[1]:hi[1],lo[0]:hi[0]]|=(p>=-1e-8)&(q>=-1e-8)&(p+q<=1+1e-8)
dp=[0]*(N+1);win=0;bx=by=0
for y,row in enumerate(mask):
    diag=0
    for x,visible in enumerate(row):
        above=dp[x+1]
        dp[x+1]=1+min(dp[x],above,diag) if visible else 0
        diag=above
        if dp[x+1]>win:
            win=dp[x+1];bx=x-win+1;by=y-win+1
if win<12:raise ValueError('No safe paint tile in original UV rock')
b=j['materials'][prim['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
v=j['bufferViews'][j['images'][j['textures'][b]['source']]['bufferView']]
im=Image.open(io.BytesIO(data[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')
box=((bx+2)*im.width/N,(by+2)*im.height/N,(bx+win-2)*im.width/N,(by+win-2)*im.height/N)
im.resize((256,256),Image.Resampling.LANCZOS,box).save(args.output,quality=93,method=6)
print('original variant 02 swatch:',bx,by,win)
