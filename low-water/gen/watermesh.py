import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# The water's surface as a mesh with its currents, and the maps the walker needs (floor, water level, what is underfoot)
import numpy as np, json, gzip
from scipy.ndimage import gaussian_filter, distance_transform_edt, binary_dilation, label, maximum_filter
W,D=451,1876; X0,Z0=-46.,-348.; O=LW+'/assets/world/'
r=lambda n:np.fromfile(f'/tmp/w/{n}.f32',np.float32)
h=r('w_h').reshape(D,W);eta=r('w_eta').reshape(D,W);u=r('w_u').reshape(D,W);v=r('w_v').reshape(D,W);zb=r('w_zb').reshape(D,W)
wet=np.fromfile('/tmp/w/wet.u8',np.uint8).reshape(D,W)>0; lev=r('level').reshape(D,W); s=r('s').reshape(3751,901)[::2,::2]; n=r('n').reshape(3751,901)[::2,::2]
def nblur(a,m,k): return gaussian_filter(np.where(m,a,0).astype(np.float32),k)/np.maximum(gaussian_filter(m.astype(np.float32),k),1e-4)
sm=nblur(eta,wet,.8); step=maximum_filter(eta*wet,3)-(-maximum_filter(-np.where(wet,eta,99),3)); Y=np.where(wet,np.where(step>.25,eta,sm),lev)
f=np.clip(h/.05,0,1); U=nblur(u*f,wet,1.0); V=nblur(v*f,wet,1.0); sp=np.hypot(U,V)
gy,gx=np.gradient(np.where(wet,Y,lev),.2); slope=np.clip(np.hypot(gx,gy),0,3)*wet; slope=gaussian_filter(slope,.7)
fr=sp/np.sqrt(9.81*np.maximum(h,.03))
foam=np.clip((fr-.55)*.55,0,1)*np.clip(sp/.8,0,1)+np.clip(slope*2.2-.10,0,1); 
# foam is carried on down the current for a while
i=np.clip(np.arange(W)[None,:]-np.clip(U,-1.5,1.5)*1.5/.2*.4,0,W-1); j=np.clip(np.arange(D)[:,None]-np.clip(V,-1.5,1.5)*1.5/.2*.4,0,D-1)
from scipy.ndimage import map_coordinates
F=foam.copy()
for k in range(14): F=np.maximum(foam,map_coordinates(F,[j,i],order=1)*.90)
F=np.clip(gaussian_filter(F,.6),0,1)*wet; turb=np.clip(slope*1.5,0,1)
fallz=(s>387)&(s<396)&(np.abs(n)<9)
gX,gZ=np.meshgrid(np.arange(W)*.2+X0,np.arange(D)*.2+Z0); lx_,lz_=gX-.55,gZ+301.5; ca,sa=.957,-.29; al=lx_*ca-lz_*sa*-1; al=lx_*.957+lz_*-.0; ac=lz_*.957+lx_*.289; al=lx_*.957-lz_*.289
low=fallz&(eta<8.5); F=np.where(low,np.clip(F*.3+1.25*np.exp(-(ac/.85)**2)*np.exp(-(al/2.3)**4)+.35*np.exp(-(ac/2.4)**2)*np.exp(-(al/3.4)**2),0,1),F); turb=np.where(low,np.clip(np.exp(-(np.hypot(ac,al*.7)/2.8)**2),0,1),turb)
use=binary_dilation(wet,iterations=2); idx=-np.ones((D,W),int)
q=use[:-1,:-1]&use[1:,:-1]&use[:-1,1:]&use[1:,1:]; ys=np.stack([Y[:-1,:-1],Y[1:,:-1],Y[:-1,1:],Y[1:,1:]]); q&=(ys.max(0)-ys.min(0))<1.2
anyw=wet[:-1,:-1]|wet[1:,:-1]|wet[:-1,1:]|wet[1:,1:]; q&=binary_dilation(anyw,iterations=1)
q&=np.abs(n[:-1,:-1])<13
zone=(s[:-1,:-1]>380)&(s[:-1,:-1]<397); q&=~(zone&((ys.max(0)-ys.min(0))>.16))
q&=~(zone&(ys.max(0)>7.75)&(ys.max(0)<11.6))
jj,ii=np.nonzero(q); cs=np.floor(s[jj,ii]/15).astype(int); chunks=[];blob=b''
for c in range(cs.max()+1):
    m=cs==c
    if not m.any(): continue
    J,I=jj[m],ii[m]; a=J*W+I; quad=np.stack([a,a+W,a+W+1,a+1],1); uq,inv=np.unique(quad,return_inverse=True); inv=inv.reshape(-1,4)
    P=np.stack([X0+(uq%W)*.2,Y.ravel()[uq],Z0+(uq//W)*.2],1); mn,mx=P.min(0),P.max(0); mx=np.maximum(mx,mn+.01); Q=np.round((P-mn)/(mx-mn)*65535).astype('<u2')
    rec=np.zeros(len(uq),dtype=[('p','<u2',3),('pad','<u2'),('f','i1',2),('k','u1',2)]); rec['p']=Q; rec['f'][:,0]=np.clip(U.ravel()[uq]/2.4*127,-127,127); rec['f'][:,1]=np.clip(V.ravel()[uq]/2.4*127,-127,127); rec['k'][:,0]=F.ravel()[uq]*255; rec['k'][:,1]=turb.ravel()[uq]*255
    T=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]).astype('<u2' if len(uq)<65536 else '<u4'); assert len(uq)<65536
    chunks.append(dict(s=c*15,mn=mn.round(4).tolist(),mx=mx.round(4).tolist(),n=len(uq),v=[len(blob),len(uq)*12],i=[len(blob)+len(uq)*12,T.size])); b=rec.tobytes()+T.tobytes(); blob+=b+b'\0'*(-len(b)%4)
open(O+'water.bin','wb').write(blob); json.dump(chunks,open(O+'water.json','w')); print('water tris',2*len(jj),'bytes',len(blob),'gz',len(gzip.compress(blob)))
# walker's maps at 0.2 m, only near the creek
top=r('top').reshape(3751,901); fl=np.maximum(top[::2,::2],np.minimum(top[1::2,1::2][:D,:W] if 0 else top[::2,::2],top[::2,::2])); fl=__import__('setpiece').raster(fl.copy()); near=np.abs(n)<17
def enc(a,lo,hi): return np.where(near,np.clip(np.round((a-lo)/(hi-lo)*65535),0,65535),0).astype('<u2')
A=enc(fl,-3,19); B=enc(lev,-3,19)
def delta(a): d=np.diff(a.astype(np.int32),axis=1,prepend=0).astype(np.int64)&0xffff; return np.concatenate([(d&255).astype(np.uint8).ravel(),(d>>8).astype(np.uint8).ravel()]).tobytes()
P=np.fromfile('/tmp/w/mesh.pos',np.float32).reshape(-1,3); aux=np.fromfile('/tmp/w/mesh.aux',np.uint8).reshape(-1,8)
# underfoot: 0 gravel 1 chalk 2 shale 3 silt 4 soil 5 leaves, from the topmost low points
kind=np.zeros((D,W),np.uint8); ao=np.full((D,W),200,np.uint8); gx=np.clip(((P[:,0]-X0)/.2+.5).astype(int),0,W-1); gz=np.clip(((P[:,2]-Z0)/.2+.5).astype(int),0,D-1); fy=r('floor').reshape(3751,901)[::2,::2][gz,gx]; ok=np.abs(P[:,1]-fy)<.22
w6=np.concatenate([aux[:,:5].astype(int),255-aux[:,:5].astype(int).sum(1,keepdims=True)],1); kind[gz[ok],gx[ok]]=w6[ok].argmax(1); ao[gz[ok],gx[ok]]=aux[ok,5]
fu=np.clip(U/2.4*127,-127,127).astype(np.int8); fv=np.clip(V/2.4*127,-127,127).astype(np.int8); fu[~near]=0; fv[~near]=0; kind[~near]=0; ao[~near]=0
b=delta(A)+delta(B)+kind.tobytes()+fu.tobytes()+fv.tobytes()+wet.astype(np.uint8).tobytes()+ao.tobytes(); open(O+'maps.bin','wb').write(b); print('maps gz',len(gzip.compress(b)))
json.dump(dict(W=W,D=D,X0=X0,Z0=Z0,C=.2,lo=-3,hi=19),open(O+'maps.json','w'))
from path import path
S,PX,PZ,TX,TZ,K=path(); json.dump(dict(step=1,p=[[round(float(PX[i]),2),round(float(PZ[i]),2)] for i in range(0,len(S),10)]),open(O+'path.json','w'))
# the lip of the falls: where the water leaves the rock, from the rock itself
Hh=np.fromfile('/tmp/w/H.f32',np.float32).reshape(3751,901); ht=lambda x,z:float(Hh[int(np.clip((z-Z0)*10+.5,0,3750)),int(np.clip((x-X0)*10+.5,0,900))]); et=lambda x,z:float(eta[int((z-Z0)/.2+.5),int((x-X0)/.2+.5)]); hq=lambda x,z:float(h[int((z-Z0)/.2+.5),int((x-X0)/.2+.5)])
F_=[]; _r=np.random.default_rng(5); from noise import vnoise
O_=np.linspace(-2.7,2.7,44); nz=vnoise(O_[None,:]*1.0+3.3,O_[None,:]*0+1.7,1.25,17,3)[0]
for o,zz_ in zip(O_,nz):
    q=398.; lip=None
    while q>384:
        i=int(q*10); x_,z_=PX[i]-TZ[i]*o,PZ[i]+TX[i]*o
        if ht(x_,z_)<11.3: break
        lip=(x_,z_,q); q-=.04
    i=int((lip[2]+1.0)*10); bx,bz=PX[i]-TZ[i]*o,PZ[i]+TX[i]*o; i=int(lip[2]*10); th=float(np.clip(.82+.42*zz_-.6*max(0,abs(o)-1.6),0.08,1)); F_.append([bx,ht(bx,bz)+.03,bz,lip[0],11.97,lip[1],th,-TX[i],-TZ[i]])
F_=np.array(F_); from scipy.ndimage import gaussian_filter1d
F_[:,:6]=gaussian_filter1d(F_[:,:6],1.6,axis=0); F_=F_.round(3).tolist()
p_=LW+'/assets/pack/sets.json'; J_=json.load(open(p_)); J_['fall']=F_; json.dump(J_,open(p_,'w')); print('lip',F_[8],F_[20],F_[32])
# the creek carries on below the bridge
Zf=np.load('/tmp/w/farw.npz'); fx,fz,fa,f0=Zf['x'],Zf['z'],Zf['a'],Zf['w0']; k_=(fz>23)&(fa<f0+3.5); q=k_[:-1,:-1]&k_[1:,:-1]&k_[:-1,1:]&k_[1:,1:]; jj,ii=np.nonzero(q); Wf=fx.shape[1]; a_=jj*Wf+ii; quad=np.stack([a_,a_+Wf,a_+Wf+1,a_+1],1); uq,inv=np.unique(quad,return_inverse=True); inv=inv.reshape(-1,4); P_=np.stack([fx.ravel()[uq],np.full(len(uq),.325),fz.ravel()[uq]],1); mn,mx=P_.min(0),P_.max(0); mx=np.maximum(mx,mn+.01); rec=np.zeros(len(uq),dtype=[('p','<u2',3),('pad','<u2'),('f','i1',2),('k','u1',2)]); rec['p']=np.round((P_-mn)/(mx-mn)*65535); rec['f'][:,1]=9; T=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]).astype('<u2')
chunks.append(dict(s=-15,mn=mn.round(4).tolist(),mx=mx.round(4).tolist(),n=len(uq),v=[len(blob),len(uq)*12],i=[len(blob)+len(uq)*12,T.size])); b_=rec.tobytes()+T.tobytes(); blob+=b_+b'\0'*(-len(b_)%4); open(O+'water.bin','wb').write(blob); json.dump(chunks,open(O+'water.json','w')); print('below the bridge',2*len(jj))
