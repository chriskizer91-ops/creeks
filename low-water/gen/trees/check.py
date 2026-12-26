"""checks every file against the job's rules"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np,json,glob,os
from PIL import Image
O=LW+'/assets/trees/';J=json.load(open(O+'manifest.json'));bad=0;tot=0;tv=0
B={'trees':{0:32000,1:8000,2:900}}
for grp in('trees','pieces'):
    for n,m in J[grp].items():
        t={}
        for k,f in m['files'].items():
            d=np.load(O+f);P,N,U,E,I=[d[x] for x in('pos','nrm','uv','ext','idx')];l=int(k[-1]);t[l]=t.get(l,0)+len(I);tot+=len(I);tv+=len(P)
            assert P.dtype==np.float32 and N.dtype==np.float32 and U.dtype==np.float32 and E.dtype==np.uint8 and I.dtype==np.uint32 and I.max()<len(P) and np.isfinite(P).all() and np.isfinite(U).all(),f
            e=abs(np.linalg.norm(N,axis=1)-1).max()
            if e>1e-3: print('normal',f,e);bad+=1
            if k.startswith('wood'):
                fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);w=(np.einsum('ij,ij->i',fn,N[I].mean(1))<0).mean()
                vol=np.einsum('ij,ij->i',P[I[:,0]],np.cross(P[I[:,1]],P[I[:,2]])).sum()/6
                if w>.01 or vol<0: print('winding',f,round(w,3),vol);bad+=1
                if grp=='trees' and l==0: r=E[P[:,1]<-.2][:,0].max();assert r<20,(f,r)
        lim=B['trees'] if grp=='trees' else {0:14000,1:3000} if n=='log_a' else {0:3000,1:1500} if n=='driftlog_a' else {0:7000,1:1500}
        for l,c in t.items():
            if c>lim[l]: print('OVER',n,l,c,lim[l]);bad+=1
for f,s,md in(('leaves.png',(4096,2048),'RGBA'),('leaves_n.png',(4096,2048),'RGB'))+tuple((f'bark_{b}{x}.png',(1024,1024),'RGB') for b in('sycamore','pecan','elm','cedar','dead') for x in('','_n')):
    im=Image.open(O+f);assert im.size==s and im.mode==md,f
    if b'bark' in f.encode() and '_n' not in f:
        a=np.asarray(im,float);e=max(abs(a[0]-a[-1]).mean()/abs(a[1:]-a[:-1]).mean(),abs(a[:,0]-a[:,-1]).mean()/abs(a[:,1:]-a[:,:-1]).mean());print(f,'seam/inner step ratio %.2f'%e)
A=np.asarray(Image.open(O+'leaves.png'))[...,3]
for i in range(32):
    t=A[(i//8)*512:(i//8)*512+512,(i%8)*512:(i%8)*512+512];m=min(np.nonzero(t.max(1)>8)[0][0],511-np.nonzero(t.max(1)>8)[0][-1],np.nonzero(t.max(0)>8)[0][0],511-np.nonzero(t.max(0)>8)[0][-1])
    if m<6: print('margin tile',i,m);bad+=1
print('problems',bad,'triangles',tot,'vertices',tv,'npz MB %.1f'%(sum(os.path.getsize(x) for x in glob.glob(O+'*.npz'))/1e6))
