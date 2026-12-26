"""fk.py - python side of the finds kit: compile a sculpt, preview it, turn it into baked light meshes."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, ctypes as C, subprocess, os, sys, hashlib, json
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); TMP='/tmp/finds'; OUT=os.environ.get('FINDS_OUT',LW+'/assets/finds')
os.makedirs(TMP+'/so',exist_ok=True)
f32=np.float32
def fp(a): return a.ctypes.data_as(C.c_void_p)
class Sculpt:
    def __init__(s,src,lo,hi,prm=None):
        path=os.path.join(HERE,src)
        h=hashlib.md5(b''.join(open(os.path.join(HERE,f),'rb').read() for f in [src,'fk.h','fk_run.h']+[x for x in ['sharktooth.c','horn.c'] if os.path.exists(os.path.join(HERE,x))])).hexdigest()[:10]
        so=f'{TMP}/so/{os.path.basename(src)[:-2]}_{h}.so'
        if not os.path.exists(so):
            r=subprocess.run(['gcc','-O3','-march=native','-ffast-math','-fopenmp','-shared','-fPIC','-w','-o',so,path,'-lm'],capture_output=True,text=True)
            if r.returncode: print(r.stderr[:4000]); raise SystemExit(1)
        s.L=C.CDLL(so); s.lo=np.array(lo,float); s.hi=np.array(hi,float); s.ao=None
        if prm is not None: s.prm(prm)
    def prm(s,p): p=np.array(p,f32); s.L.k_prm(fp(p),len(p)); s.ao=None
    def eval(s,p): p=np.ascontiguousarray(p,f32); o=np.empty(len(p),f32); s.L.k_eval(fp(p),len(p),fp(o)); return o
    def grid(s,n):
        pad=.03*(s.hi-s.lo).max(); lo=s.lo-pad; hi=s.hi+pad; h=float((hi-lo).max()/n); d=np.maximum(np.ceil((hi-lo)/h).astype(int)+1,8)
        g=np.empty((d[2],d[1],d[0]),f32); s.L.k_grid(fp(g),int(d[0]),int(d[1]),int(d[2]),*[C.c_float(v) for v in lo],C.c_float(h)); return g,d,lo,h
    def prep_ao(s,n=150):
        if s.ao is None: s.ao=s.grid(n)
        g,d,lo,h=s.ao; s.L.k_aogrid(fp(g),int(d[0]),int(d[1]),int(d[2]),*[C.c_float(v) for v in lo],C.c_float(h))
    def render(s,W=700,H=700,yaw=0,pitch=0,zoom=1,sun=(-.65,.55,.55),center=None,aon=150):
        s.prep_ao(aon); c=(s.lo+s.hi)/2 if center is None else np.array(center,float); r=np.linalg.norm(s.hi-s.lo)/2
        a,b=np.radians(yaw),np.radians(pitch); f=-np.array([np.sin(a)*np.cos(b),np.sin(b),np.cos(a)*np.cos(b)]); R=np.cross(f,[0,1,0]); R/=np.linalg.norm(R); U=np.cross(R,f)
        th=.2; dist=max((s.hi-s.lo)[1],(s.hi-s.lo)[0]*H/W)/2/th/zoom*1.12 ; E=c-f*dist
        cam=np.array([*E,*R,*U,*f,th,*sun],f32); o=np.empty((H,W,3),np.uint8); bc=(s.lo+s.hi)/2
        s.L.k_render(fp(o),W,H,fp(cam),*[C.c_float(v) for v in bc],C.c_float(r*1.02)); return o
    def mesh(s,n=220,it=3):
        g,d,lo,h=s.grid(n); mv=4_000_000; V=np.empty((mv,3),f32); F=np.empty((2*mv,3),np.uint32); nf=C.c_int(0)
        k=s.L.k_nets(fp(g),int(d[0]),int(d[1]),int(d[2]),*[C.c_float(v) for v in lo],C.c_float(h),fp(V),mv,fp(F),2*mv,C.byref(nf))
        if k<0: raise RuntimeError('mesh too big')
        V=V[:k].copy(); F=F[:nf.value].copy(); s.L.k_project(fp(V),k,it,C.c_float(h*.45),C.c_float(h*.3)); s.h=h; return V,F
    def normals(s,P,e): P=np.ascontiguousarray(P,f32); o=np.empty_like(P); s.L.k_normals(fp(P),len(P),C.c_float(e),fp(o)); return o
def sheet(s,name,views=((0,0),(35,25),(180,0),(90,0)),W=700,H=700,zoom=1,cols=2,**k):
    ims=[s.render(W,H,yaw=v[0],pitch=v[1],zoom=(v[2] if len(v)>2 else zoom),**k) for v in views]
    rows=[np.concatenate(ims[i:i+cols]+[np.zeros_like(ims[0])]*(cols-len(ims[i:i+cols])),1) for i in range(0,len(ims),cols)]
    Image.fromarray(np.concatenate(rows,0)).save(f'{TMP}/{name}.jpg',quality=90)
