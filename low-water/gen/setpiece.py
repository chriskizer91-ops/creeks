import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, json
from path import path
S,PX,PZ,TX,TZ,K=path(); sn=lambda q,k:(float(PX[int(q*10)]-TZ[int(q*10)]*k),float(PZ[int(q*10)]+TX[int(q*10)]*k))
a=sn(144.6,-4.4); b=sn(146.6,6.2); x,z=(a[0]+b[0])/2,(a[1]+b[1])/2; yaw=float(np.arctan2(-(b[1]-a[1]),b[0]-a[0])); y,tz=2.47,.05
d=np.load(LW+'/assets/trees/log_a_wood_lod0.npz')['pos']; xs=np.arange(-6.25,6.01,.25); top=[]
for q in xs:
    m=d[(np.abs(d[:,0]-q)<.2)&(np.abs(d[:,2]-(.12 if q<2 else .0))<.14)]; top.append(round(float(np.quantile(m[:,1],.97)) if len(m) else 0,3))
stub=[3.64,.96,.05]
json.dump(dict(log=dict(x=round(x,3),z=round(z,3),yaw=round(yaw,4),y=y,tz=tz,x0=-6.25,dx=.25,top=top,stub=stub)),open(LW+'/assets/pack/sets.json','w'))
def raster(fl):  # the log can be walked
    c,s=np.cos(yaw),np.sin(yaw); ct,st=np.cos(tz),np.sin(tz)
    for lx in np.arange(-5.4,5.9,.05):
        t=float(np.interp(lx,xs,top)); t=min(t,.62) if lx>-5 else t
        for lz in np.arange(-.12,.36,.06):
            px=x+c*lx*ct+s*lz; pz=z-s*lx*ct+c*lz; j=int((pz+348)/.2+.5); i=int((px+46)/.2+.5); fl[j,i]=max(fl[j,i],y+t+lx*st)
    return fl
if __name__=='__main__': print(x,z,yaw)
