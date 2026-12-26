# The lay of the land: creek bed, bars, banks, chalk and shale, as 10 cm maps for world.c
import numpy as np, json, os
FAR=bool(os.environ.get('FAR'))
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
from path import path
CELL,X0,X1,Z0,Z1=(1.25,-75.,75.,-400.,95.) if FAR else (0.1,-46.,44.,-348.,27.)
NX=int(round((X1-X0)/CELL))+1; NZ=int(round((Z1-Z0)/CELL))+1
rng=np.random.default_rng(7)
def vnoise(x,z,scale,seed,oct=4,gain=.5):
    r=np.random.default_rng(seed); o=np.zeros_like(x); a=1.;tot=0
    for k in range(oct):
        g=r.standard_normal((256,256)).astype(np.float32); f=2**k/scale
        o+=a*map_coordinates(g,[(z*f+37.1*k)%256,(x*f+11.7*k)%256],order=3 if k<2 else 1,mode='grid-wrap'); tot+=a*a; a*=gain
    return o/np.sqrt(tot)*.95
S,PX,PZ,TX,TZ,K=path()
L=S[-1]
if FAR: # carry the valley on past both ends
    from scipy.interpolate import CubicSpline
    def ext(P0,s0,sg):
        P0=np.array(P0,float); t=np.r_[0,np.cumsum(np.hypot(*np.diff(P0,axis=0).T))]; u=np.arange(0.5,t[-1],.5); x,z=CubicSpline(t,P0[:,0])(u),CubicSpline(t,P0[:,1])(u); return x,z,s0+sg*u
    bx,bz,bs=ext([(0,24),(-3,38),(-14,52),(-34,60),(-60,62),(-90,62)],0,-1); ux_,uz_,us=ext([(PX[-1],PZ[-1]),(9,-362),(6,-385),(-6,-410)],S[-1],1)
    PX=np.r_[bx[::-1],PX,ux_];PZ=np.r_[bz[::-1],PZ,uz_];S=np.r_[bs[::-1],S,us]; TX=np.gradient(PX);TZ=np.gradient(PZ);l_=np.hypot(TX,TZ);TX/=l_;TZ/=l_;K=np.r_[np.zeros(len(bx)),K,np.zeros(len(ux_))]
# side tables: s, w0 half bed, wb bar width, hb bar height, wr bank run, rock height
R=np.array([(0,3,1,.3,4,1.2),(25,3,2,.5,5,0),(45,3.2,2,.4,4,0),(70,3.5,1,.3,2.5,1.),(85,4,.6,.3,1.6,2.2),(100,5,1.5,.35,1.6,2.2),(120,4,1.5,.4,3,1.6),(135,4,4,.6,6,0),(160,4,5.5,.7,6,0),(175,2.6,2,.7,3,.8),(200,2.6,1,.5,2.5,1),(214,3,1,.4,1.8,4),(225,3,1.3,.4,1.,9),(250,3,1.2,.35,.9,9.5),(275,3,1.2,.4,1.1,9),(290,3,1.5,.4,3,2),(310,3.2,5,.7,5,0),(340,3,7,.8,6,0),(365,3.5,3,.9,4,3),(380,6,2,.8,2.5,6),(391,6.8,1,.5,1.,6),(392.2,2.6,.6,.3,1.5,.4),(400,2.6,1,.3,3,.4),(436,3,1,.3,4,.4)])
Lf=np.array([(0,3,1,.3,4,1.2),(25,3,5,.6,5,0),(45,3.4,7,.8,6,0),(70,3,6,.7,6,0),(85,3,4,.5,5,.8),(100,4,2,.3,3,1.6),(120,4,1,.3,2.5,1.6),(130,5,.4,.2,1.3,0),(160,5,.3,.2,1.2,0),(175,2.6,.8,.4,2.5,.8),(200,2.6,1,.5,2.5,1),(214,3,3,.6,4,0),(225,3,6,.8,7,0),(250,3.2,7.5,.9,7,0),(275,3,6,.8,6,0),(290,3,2,.5,4,0),(310,3,.8,.3,1.6,1.5),(340,3,.6,.3,1.5,1.5),(365,3.5,1.5,.7,2.5,3),(380,6,2,.8,2.,6),(391,6.8,1,.5,1.,6),(392.2,2.6,.6,.3,1.5,.4),(400,2.6,1,.3,3,.4),(436,3,1,.3,4,.4)])
BED=np.array([(0,0),(25,.12),(70,.8),(76,.85),(87.8,.95),(88.2,1.28),(96.8,1.34),(97.2,1.62),(105.8,1.7),(106.2,2.12),(115.8,2.2),(116.2,2.52),(124,2.6),(160,2.62),(168,2.95),(178,3.05),(178.6,3.35),(188,3.42),(188.6,3.75),(199,3.8),(199.6,4.12),(208,4.2),(208.6,4.45),(216,4.5),(282,5.3),(300,5.75),(340,6.4),(352,6.8),(366,7.1),(380,7.3),(391.6,7.3),(392.0,12.0),(436,12.5)])
POOL=np.array([(0,.35),(14,.45),(28,.1),(66,.08),(78,.5),(86,.25),(90,.02),(122,.02),(128,.5),(136,1.15),(150,1.25),(158,.7),(165,.1),(170,.35),(177,.4),(179,.1),(184,.4),(187,.4),(190,.12),(195,.45),(198,.45),(201,.12),(205,.4),(207,.4),(210,.12),(222,.35),(240,.55),(262,.5),(278,.2),(300,.08),(318,.5),(330,.45),(344,.08),(360,.25),(372,.3),(380,1.0),(387,1.7),(391.6,1.5),(392.1,.03),(436,.05)])
gx=np.arange(NX)*CELL+X0; gz=np.arange(NZ)*CELL+Z0
xx,zz=np.meshgrid(gx,gz); xx=xx.astype(np.float32); zz=zz.astype(np.float32)
# creek coordinates, with the banks wandering a little so nothing is a ruled line
tree=cKDTree(np.c_[PX,PZ])
wx=.55*vnoise(xx,zz,7,1,4)+.18*vnoise(xx,zz,1.6,2,3); wz=.55*vnoise(xx,zz,7,3,4)+.18*vnoise(xx,zz,1.6,4,3)
_q=np.clip((np.hypot(xx-1.3,zz+303.)-7.5)/6,0,1); calm=(.06+.94*_q*_q*(3-2*_q)).astype(np.float32)
d,i=tree.query(np.c_[(xx+wx*calm).ravel(),(zz+wz*calm).ravel()],workers=2)
s=S[i].reshape(xx.shape).astype(np.float32)
n=((xx+wx-PX[i].reshape(xx.shape))*(-TZ[i].reshape(xx.shape))+(zz+wz-PZ[i].reshape(xx.shape))*(TX[i].reshape(xx.shape))).astype(np.float32)
a=np.abs(n); right=n>0
def col(T,c): return np.interp(s,T[:,0],T[:,c]).astype(np.float32)
def side(c): return np.where(right,col(R,c),col(Lf,c))
w0,wb,hb,wr,rockH=[side(c) for c in range(1,6)]
# ledge lines jump between joints in the rock: shift s by a blocky offset where the bed is bare chalk
ang=.5; u=(xx*np.cos(ang)+zz*np.sin(ang))/1.35; v=(-xx*np.sin(ang)+zz*np.cos(ang))/1.0
r1=np.random.default_rng(5).random((512,512)); iu=np.floor(u+.12*vnoise(xx,zz,1.5,9,2)).astype(int)%512; iv=np.floor(v+.12*vnoise(xx,zz,1.5,10,2)).astype(int)%512
block=r1[iv,iu].astype(np.float32); block2=np.random.default_rng(6).random((512,512))[iv,iu].astype(np.float32)
shelf=np.interp(s,[82,87,119,124],[0,1,1,0]).astype(np.float32)
sb=s+shelf*((block-.5)*5.0+.9*np.sin(n*.5))
fall=np.interp(s,[384,390,396,400],[0,1,1,0]).astype(np.float32)
arc=.055*np.minimum(a,6)**2                       # the lip of the fall is an arc, open toward the walker
sb=np.where(s>380,s+arc*-1+ (block-.5)*.04*fall,sb)
bed=np.interp(sb,BED[:,0],BED[:,1]).astype(np.float32)
pool=np.interp(sb,POOL[:,0],POOL[:,1]).astype(np.float32)
# the side tables too must turn at the arc of the fall
def upl(x,z):
    U=np.interp(-z,[-27,60,95,150,175,215,250,290,345],[3.9,4.9,6.3,7.7,9.0,10.,10.4,13.2,16.2])
    U=U+4.6*np.exp(-(((x-34)/15)**2+((z+184)/27)**2))       # the high ground behind the bluff
    return U.astype(np.float32)
U=upl(xx,zz)+.35*vnoise(xx,zz,11,21,4)+.05*np.clip(a-8,0,40)+(.11*np.clip(a-17,0,60) if FAR else 0)
q=np.clip(a/w0,0,1)
off=np.where(right,1,-1)*np.sign(-np.interp(s,S,gaussian_filter(K,60)))     # +1 on the outside of a bend
asym=np.clip(np.abs(np.interp(s,S,gaussian_filter(K,60)))*28,0,.75)
deep=np.clip(1-q**2.4,0,1)*(1+off*asym*q*.9)
rough=.045*vnoise(xx,zz,1.1,31,3)+.07*vnoise(xx,zz,4,32,3)
rough=np.where(shelf>0,rough*(1-shelf*.75)+shelf*(block2-.5)*.07,rough)
Hbed=bed-pool*deep+rough*np.where(s>391.5,.4,1)
t1=np.clip((a-w0)/wb,0,1); bar=hb*(t1**.8)*(1+.25*vnoise(xx,zz,3,33,3)*t1)
# little chutes and swales across the wide bars
bar=bar-np.clip(wb-3,0,3)/3*.22*np.exp(-((a-w0-wb*.72)/.7)**2)
t2=np.clip((a-w0-wb)/wr,0,1)
e=np.where(rockH>.5,1.0,np.where(wr<2,1.05,1.0)); smooth=t2*t2*(3-2*t2); shape=np.where(wr<2.2,.35*smooth+.65*t2,smooth)
base=bed+bar+rough*(a>=w0)
H=np.where(a<w0,Hbed,base+(U-base)*shape)
H=np.where(a>=w0+wb+wr,U,H)
H=H.astype(np.float32)
if FAR:
    ny=1/np.sqrt(1+np.gradient(H,CELL)[0]**2+np.gradient(H,CELL)[1]**2)
    np.savez('/tmp/w/far.npz',H=H,s=s,n=n,w0=w0,wb=wb,ny=ny,gx=gx,gz=gz); print('far land',H.shape); raise SystemExit
G=gaussian_filter(H,4); dz_,dx_=np.gradient(G,CELL); g=np.hypot(dx_,dz_)+1e-6; k=np.clip((g-.25)/.5,0,1)
G2=gaussian_filter(H,16); dz2,dx2=np.gradient(G2,CELL); g2=np.hypot(dx2,dz2)+1e-6; cv=np.interp(s,[384,388,395,397],[0,1,1,0]); dx_=dx_*(1-cv)+dx2/g2*g*cv; dz_=dz_*(1-cv)+dz2/g2*g*cv
ux,uz=(dx_/g*k).astype(np.float32),(dz_/g*k).astype(np.float32)
rockTop=np.minimum(np.interp(s,BED[:,0],BED[:,1])+rockH-.35+.15*vnoise(xx,zz,5,41,3),U-.55-.3*np.abs(vnoise(xx,zz,6,42,2))).astype(np.float32)
bare=np.maximum(shelf,fall)                         # bare chalk bed
rockTop=np.where((a<w0+wb)&(bare>.3),H+1,rockTop)
rockTop=np.where(rockH<.4,-99,rockTop); rockTop=np.where((a<w0+wb)&(bare>.3),H+1,rockTop).astype(np.float32)
contact=np.interp(-zz,[0,157,159,215,240,300,345],[-9,-9,8.1,8.3,8.6,10.7,11.0]).astype(np.float32)+.06*vnoise(xx,zz,9,43,2)
under=(np.interp(s,[122,130,160,166],[0,1,1,0])*(n<0)+np.interp(s,[300,308,345,352],[0,.45,.45,0])*(n<0)+np.interp(s,[166,175,205,212],[0,.5,.5,0])).astype(np.float32)
cave=np.interp(s,[386,390,394,396],[0,1,1,0]).astype(np.float32)
for nm,A in dict(H=H,ux=ux,uz=uz,rockTop=rockTop,contact=contact,bed=np.interp(s,BED[:,0],BED[:,1]),s=s,n=n,under=under,cave=cave,w0=w0,wb=wb).items(): A.astype(np.float32).tofile(f'/tmp/w/{nm}.f32')
json.dump(dict(NX=NX,NZ=NZ,CELL=CELL,X0=X0,Z0=Z0),open('/tmp/w/meta.json','w'))
print(NX,NZ,H.min(),H.max())
import cv2
sun=np.array([-.72,.50,-.48]); sun/=np.linalg.norm(sun)
zz_,xx_=np.gradient(H,CELL); nn=np.sqrt(xx_**2+zz_**2+1); sh=np.clip((-xx_*sun[0]+sun[1]-zz_*sun[2])/nn,0,1)
im=np.dstack([sh*200+30]*3); im[(a<w0)]=im[(a<w0)]*[1.,.8,.55]; im[rockTop>H]*= [1,1,.8]
cv2.imwrite('/tmp/w/hill.jpg',cv2.resize(np.clip(np.rot90(im),0,255).astype(np.uint8),None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
