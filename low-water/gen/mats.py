# What the ground is made of at every point: gravel, chalk, shale, silt, soil, leaf litter. Plus height above the water.
import numpy as np, json
from scipy.ndimage import distance_transform_edt, gaussian_filter
from noise import vnoise
NX,NZ=901,3751; C=.1; X0,Z0=-46.,-348.; W,D=451,1876
r=lambda n:np.fromfile(f'/tmp/w/{n}.f32',np.float32)
P=r('mesh') if False else np.fromfile('/tmp/w/mesh.pos',np.float32).reshape(-1,3); N=np.fromfile('/tmp/w/mesh.nrm',np.float32).reshape(-1,3)
def bil(A,x,z):
    fx=np.clip((x-X0)/C,0,NX-1.001);fz=np.clip((z-Z0)/C,0,NZ-1.001);i=fx.astype(int);j=fz.astype(int);fx=fx-i;fz=fz-j;A=A.reshape(NZ,NX)
    return ((A[j,i]*(1-fx)+A[j,i+1]*fx)*(1-fz)+(A[j+1,i]*(1-fx)+A[j+1,i+1]*fx)*fz).astype(np.float32)
x,y,z=P.T
# the water level everywhere near the creek: each dry spot takes the level of the nearest running water
h=r('w_h').reshape(D,W);eta=r('w_eta').reshape(D,W);nn=r('n').reshape(NZ,NX)[::2,::2]
from scipy.ndimage import label
wet=(h>.012); lab,_=label(wet); big=np.bincount(lab.ravel()); big[0]=0; wet=lab==big.argmax() if big.max()>.5*big.sum() else wet&(np.abs(nn)<7)
main=np.isin(lab,np.flatnonzero(big>400)); wet=main
d,(jj,ii)=distance_transform_edt(~wet,return_indices=True); lev=eta[jj,ii]; lev=np.where(wet,eta,gaussian_filter(lev,1.0)).astype(np.float32)
lev.tofile('/tmp/w/level.f32'); wet.astype(np.uint8).tofile('/tmp/w/wet.u8')
def bl2(A,x,z):
    i=np.clip(((x-X0)/.2+.5).astype(int),0,W-1);j=np.clip(((z-Z0)/.2+.5).astype(int),0,D-1);return A[j,i]
lv=bl2(lev,x,z); hw=y-lv
s=bil(r('s'),x,z) if False else r('s').reshape(NZ,NX)[np.clip(((z-Z0)/C+.5).astype(int),0,NZ-1),np.clip(((x-X0)/C+.5).astype(int),0,NX-1)]
g=lambda nm:r(nm).reshape(NZ,NX)[np.clip(((z-Z0)/C+.5).astype(int),0,NZ-1),np.clip(((x-X0)/C+.5).astype(int),0,NX-1)]
n=g('n');w0=g('w0');wb=g('wb');rt=bil(r('rockTop'),x,z);ct=bil(r('contact'),x,z);a=np.abs(n)
ny=N[:,1]
sm=lambda a,b,v:np.clip((v-a)/(b-a),0,1)**2*(3-2*np.clip((v-a)/(b-a),0,1))
q1=vnoise(x,z,2.2,61,3);q2=vnoise(x,z,.55,62,3);q3=vnoise(x,z,6,63,3)
rock=sm(.10,-.10,y-rt+.12*q2)
rock=rock*np.where(ny>.55,sm(24,34,s),1)               # start of the walk: gravel and sand by the bridge, not bare chalk
shale=rock*sm(.05,-.05,y-ct+.03*q2); chalk=rock-shale
rest=1-rock
steep=sm(.80,.58,ny+.06*q2)
up=sm(0,1.2,a-(w0+wb+.6)+.8*q1)                       # up the bank: leaves
bank=rest*np.maximum(steep,0)
flat=rest-bank
litter=flat*up
low=flat-litter
silt=low*np.clip(sm(.35,1.2,q1+.5*q2+ .9*sm(.35,.9,-hw)+.5*sm(.25,.6,hw)-.15),0,.92)
gravel=low-silt
# gravel and grit lying in the hollows of the bare chalk, leaves and silt on dry flats of rock, gravel at the foot of the shale
flatrock=chalk*sm(.86,.97,ny)
gv=flatrock*sm(.10,.75,q1+.6*q2+.25*sm(.05,-.25,hw)+.30*sm(.12,.45,hw))*.95; lt=(flatrock-gv)*sm(.35,1.1,q1*-1+.5*q3+.8*sm(.25,.9,hw))
chalk=chalk-gv-lt; gravel=gravel+gv; litter=litter+lt
fs=shale*np.maximum(sm(.8,.95,ny)*sm(-.2,.6,q1+.4),sm(.35,.75,ny)); shale=shale-fs; gravel=gravel+fs
M=np.stack([gravel,chalk,shale,silt,bank,litter],1); M=np.clip(M,0,1); M/=M.sum(1,keepdims=True)
ao=np.fromfile('/tmp/w/mesh.ao',np.uint8) if __import__('os').path.exists('/tmp/w/mesh.ao') and __import__('os').path.getsize('/tmp/w/mesh.ao')==len(x) else np.full(len(x),200,np.uint8)
e=np.sign(hw)*np.sqrt(np.clip(np.abs(hw),0,4)/4)       # finer near the waterline
aux=np.empty((len(x),8),np.uint8); aux[:,:5]=(M[:,:5]*255+.5); aux[:,5]=ao; aux[:,6]=np.clip(e*127+128,0,255); aux[:,7]=np.clip(128+60*q3,0,255)
aux.tofile('/tmp/w/mesh.aux'); s.astype(np.float32).tofile('/tmp/w/mesh.s')
print('mix',M.mean(0).round(3),'level',lev.min(),lev.max())
