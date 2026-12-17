from pathlib import Path
import re
from PIL import Image
root=Path(__file__).resolve().parents[1]
paths=re.findall(r"'((?:konsep-lama|terrain)/[^']+\.(?:jpg|webp))'",(root/'src/world/studioSurfacePalette.ts').read_text())
assert len(paths)==len(set(paths))==16
atlas=Image.new('RGB',(1024,1024))
for i,path in enumerate(paths):
 tile=Image.open(root/'public/textures'/path).convert('RGB').resize((248,248),Image.Resampling.LANCZOS)
 x,y=(i%4)*256,(3-i//4)*256
 for a in [-1,0,1]:
  for b in [-1,0,1]:
   box=(max(0,-a*248-4),max(0,-b*248-4),min(248,252-a*248),min(248,252-b*248))
   if box[0]<box[2] and box[1]<box[3]:
    atlas.paste(tile.crop(box),(x+4+a*248+box[0],y+4+b*248+box[1]))
atlas.save(root/'public/textures/terrain/studio-surface-atlas-v1.webp',quality=89)
