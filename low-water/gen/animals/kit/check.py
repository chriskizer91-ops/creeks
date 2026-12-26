"""numbers for walking clips: how far planted feet slide and sink. slip(name,clip,feet bones,speed,ground_y,tmp)"""
import json,numpy as np
from kit import *
def tracks(name,clip,tmp=False):
    d=json.load(open(f'{TMP+"/out" if tmp else OUT}/{name}_rig.json'));s=Skel()
    s.names=[b['name'] for b in d['bones']];s.par=[b['parent'] for b in d['bones']];s.off=np.array([b['pos'] for b in d['bones']],float);c=d['clips'][clip]
    return s,c,np.array([s.fk(np.array(r),np.array(t))[1] for r,t in zip(c['rot'],c['root'])])
def slip(name,clip,feet,speed,tmp=False,tol=.12):
    s,c,P=tracks(name,clip,tmp);o={}
    for f in feet:
        p=P[:,s.i(f)];y=p[:,1];lo=y.min();st=y<lo+tol*(y.max()-lo)+1e-5;v=(np.roll(p,-1,0)-p)*c['fps'];k=st&np.roll(st,-1)
        o[f]=dict(stance_frames=int(st.sum()),of=len(y),min_y=round(float(lo),4),speed_mean=round(float(v[k,2].mean()),4) if k.any() else None,worst_err=round(float(np.abs(v[k,2]-speed).max()),4) if k.any() else None,side=round(float(np.abs(v[k,0]).max()),4) if k.any() else None)
    return o
