import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# Rocks as numbers the game can place: which shape, where, how turned, how high the water stands against it, how much sky it sees
import numpy as np, json
J=json.load(open('/tmp/w/rocks.json')); W,D=451,1876
lev=np.fromfile('/tmp/w/level.f32',np.float32).reshape(D,W); m=open(LW+'/assets/world/maps.bin','rb').read(); ao=np.frombuffer(m,np.uint8)[-W*D:].reshape(D,W)
S=np.fromfile('/tmp/w/s.f32',np.float32).reshape(3751,901)[::2,::2]
out=[]
for q,(k,x,y,z,a,b,c,yaw,tx,tz) in enumerate(J['rocks']):
    i=int(np.clip((x+46)/.2+.5,1,W-2)); j=int(np.clip((z+348)/.2+.5,1,D-2)); o=ao[j-1:j+2,i-1:i+2]; o=o[o>0]
    out.append([k,round(x,3),round(y,3),round(z,3),round(a,3),round(b,3),round(c,3),round(yaw,3),round(tx,3),round(tz,3),round(float(lev[j,i]),3),int(o.max()) if len(o) else 160,int(q<J['big']),round(float(S[j,i]),1)])
from path import path
S_,PX,PZ,TX,TZ,K=path(); i=38; yaw=float(np.arctan2(-TX[i],-TZ[i])) # the bridge, square across the creek
out.append([12,round(float(PX[i]),3),.05,round(float(PZ[i]),3),7.4783,7.4783,7.4783,round(yaw,3),0,0,-9,255,1,3.8])
json.dump(out,open(LW+'/assets/world/stones.json','w'),separators=(',',':')); print(len(out))
