import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, cv2, sys
S=2048; T=1024; o=LW+'/assets/ground/'; names=['gravel','chalk','shale','silt','soil','litter']
sheet=[]
for n in names:
    a=np.fromfile(f'/tmp/w/g_{n}.a',np.uint8).reshape(S,S,4); m=np.fromfile(f'/tmp/w/g_{n}.n',np.uint8).reshape(S,S,4)
    lin=(a[...,:3]/255.)**2.2; c=cv2.resize(lin,(T,T),interpolation=cv2.INTER_AREA)**(1/2.2); h=cv2.resize(a[...,3],(T,T),interpolation=cv2.INTER_AREA)
    A=np.dstack([(c*255+.5).astype(np.uint8),h]); M=cv2.resize(m,(T,T),interpolation=cv2.INTER_AREA)
    from PIL import Image
    Image.fromarray(A,'RGBA').save(o+n+'.png',compress_level=1); Image.fromarray(M,'RGBA').save(o+n+'_n.png',compress_level=1)
    N=np.dstack([M[...,0]/127.5-1,M[...,1]/127.5-1]); nz=np.sqrt(np.clip(1-N[...,0]**2-N[...,1]**2,0,1)); L=np.array([-.6,.45,.62]); L/=np.linalg.norm(L)
    sh=np.clip(N[...,0]*L[0]+N[...,1]*L[1]+nz*L[2],0,1); lit=(c**2.2)*((sh[...,None]*np.array([1.9,1.55,1.1]))+np.array([.20,.26,.36])*(M[...,3:]/255.)); p=np.clip(lit/(lit+.55)*1.35,0,1)**(1/2.2)
    sheet.append((p*255).astype(np.uint8))
im=np.vstack([np.hstack(sheet[:3]),np.hstack(sheet[3:])]); cv2.imwrite('/tmp/w/ground.jpg',cv2.resize(im,None,fx=.53,fy=.53,interpolation=cv2.INTER_AREA)[...,::-1])
