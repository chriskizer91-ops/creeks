import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# What grows where. Every tree and plant along the creek, chosen by how wet, shady, steep and sunny its spot is.
import numpy as np, json, os
from scipy.ndimage import gaussian_filter, distance_transform_edt
from noise import vnoise
from path import path
W,D=451,1876; X0,Z0=-46.,-348.; C=.2
r=lambda n:np.fromfile(f'/tmp/w/{n}.f32',np.float32).reshape(3751,901)[::2,::2]
H=r('H');F=r('top');fl=r('floor');s=r('s');n=r('n');w0=r('w0');wb=r('wb');rt=r('rockTop'); lev=np.fromfile('/tmp/w/level.f32',np.float32).reshape(D,W)
m=np.frombuffer(open(LW+'/assets/world/maps.bin','rb').read(),np.uint8); N=W*D; kind=m[4*N:5*N].reshape(D,W); wet=m[7*N:8*N].reshape(D,W); ao=m[8*N:9*N].reshape(D,W)/255.
gx,gz=np.meshgrid(np.arange(W)*C+X0,np.arange(D)*C+Z0); a=np.abs(n); hw=fl-lev
gy,gxx=np.gradient(gaussian_filter(fl,1.),C); slope=np.hypot(gy,gxx); rockhere=(F-fl)>.06
dw=distance_transform_edt(wet==0)*C
import ctypes; PK=ctypes.CDLL('/tmp/w/pick.so')
def pick(P,rad,count,pre=None,dim=2):
    P=np.ascontiguousarray(P,np.float32); out=np.empty(max(1,count),np.int32); pre=np.zeros((0,3),np.float32) if pre is None else np.ascontiguousarray(pre,np.float32); f=lambda a,t:a.ctypes.data_as(ctypes.POINTER(t))
    c=PK.pick(f(P,ctypes.c_float),len(P),dim,ctypes.c_float(rad),count,f(out,ctypes.c_int),f(pre,ctypes.c_float),len(pre)); return out[:c]
rng=np.random.default_rng(21); S,PX,PZ,TX,TZ,K=path(); OUT={}
def sn(q,k): i=int(np.clip(q/.1,0,len(S)-1)); return float(PX[i]-TZ[i]*k),float(PZ[i]+TX[i]*k),float(TX[i]),float(TZ[i])
def g(A,x,z): return float(A[int(np.clip((z-Z0)/C+.5,0,D-1)),int(np.clip((x-X0)/C+.5,0,W-1))])
def add(k,x,y,z,yaw,sc,tx=0.,tz=0.,hue=None): OUT.setdefault(k,[]).append((x,y,z,yaw%(2*np.pi),sc,tx,tz,rng.random() if hue is None else hue))
# ---- trees: a few chosen by hand, then the wood behind them ----
trees=[]  # x,z,r
ban=[]
def tree(k,x,z,sc=1.,toward=None,lean=0.,clear=0):
    if toward is None: yaw=rng.uniform(0,6.283)
    else: yaw=np.arctan2(-toward[1],toward[0])+rng.normal(0,.12)
    if not(X0+.5<x<X0+W*C-.5 and Z0+.5<z<Z0+D*C-.5): return
    add(k,x,g(H,x,z)-.10,z,yaw,sc,rng.normal(0,.025),rng.normal(0,.025)); trees.append((x,z,k,sc))
def hero(k,q,o,sc=1.,face=True):
    x,z,tx,tz=sn(q,o); d=np.array([-(-tz)*np.sign(o),-tx*np.sign(o)]); tree(k,x,z,sc,d if face else None)
def bank(q,side):  # where the bank top begins
    i=np.argmin(np.abs(np.arange(3,20,.2)*0)); 
    for o in np.arange(3,20,.25):
        x,z,_,_=sn(q,o*side)
        if g(a,x,z)>g(w0,x,z)+g(wb,x,z)+.4 and g(hw,x,z)>1.5: return o
    return 9.
B=lambda q,side,d=.6:side*(bank(q,side)+d)
hero('pecan_a',14,B(14,1,1.0),1.0); hero('pecan_a',18,B(18,-1,1.5),1.05);  hero('redoak_a',28,B(28,1,2.2))
hero('cottonwood_a',47,B(47,-1,-.4),1.05); hero('sycamore_b',57,B(57,1,.6)); hero('willow_a',71,-10.2,.95); hero('willow_a',40,-9.8,1.); hero('redoak_a',66,B(66,-1,2))
hero('sycamore_a',99,B(99,-1,.7),1.); hero('redoak_a',90,B(90,1,2.5)); hero('cedar_a',84,B(84,1,1.0)); hero('elm_a',108,B(108,1,1.)); hero('sycamore_a',116,B(116,1,.9),.95)
hero('pecan_a',129,B(129,-1,1.0),1.0); hero('sycamore_b',141,B(141,-1,1.1)); hero('elm_b',149,B(149,-1,.7)); hero('cottonwood_a',152,B(152,1,1.2)); hero('willow_a',134,8.6,.9); hero('pecan_a',160,B(160,-1,.9),1.05)
for q,sd,k in((169,1,'sycamore_a'),(176,-1,'sycamore_a'),(181,1,'elm_a'),(186,-1,'pecan_a'),(191,1,'sycamore_a'),(197,-1,'elm_a'),(202,1,'pecan_a'),(207,-1,'sycamore_a')): hero(k,q,B(q,sd,.7),rng.uniform(.88,1.05))
hero('cedar_a',222,B(222,1,1.6)); hero('elm_b',232,B(232,1,1.4)); hero('cedar_a',246,B(246,1,1.5),1.1); hero('redoak_a',258,B(258,1,3)); hero('cedar_b',252,B(252,1,1.3)); hero('cedar_a',270,B(270,1,1.8)); hero('elm_b',279,B(279,1,1.6))
hero('cottonwood_a',236,B(236,-1,2.5)); hero('redoak_a',266,B(266,-1,2.)); hero('willow_a',282,-7,1.)
hero('sycamore_b',298,B(298,-1,1.)); hero('redoak_a',309,B(309,-1,1.4)); hero('sycamore_a',321,B(321,-1,.8)); hero('cottonwood_a',330,B(330,1,1.)); hero('elm_a',338,B(338,-1,1.)); hero('pecan_a',347,B(347,1,1.))
hero('sycamore_a',358,B(358,-1,.8)); hero('redoak_a',368,B(368,1,1.6)); hero('cedar_a',375,B(375,-1,1.6)); hero('sycamore_b',383,B(383,1,2.)); hero('redoak_a',387,B(387,-1,2.4)); hero('elm_b',396,3.9,1.); hero('sycamore_a',399,-4.6,.85); hero('pecan_a',407,5.,1.); hero('elm_a',412,-5.,1.)
top=(a>w0+wb+1.2)&(H-lev>2.2)&(a<30)
def cand(mask): 
    j,i=np.nonzero(mask); t=rng.permutation(len(j)); j,i=j[t],i[t]; P=np.zeros((len(j),3),np.float32); P[:,0]=gx[j,i]+rng.uniform(-.1,.1,len(j)); P[:,2]=gz[j,i]+rng.uniform(-.1,.1,len(j)); return P,j,i
for zone,rr in((top&(s>163)&(s<216)&(a<=17),4.0),(top&(s>216)&(s<286)&(n>0)&(a<=17),5.2),(top&(a<=17),4.9),(top&(a>17),5.7)):
    P,j,i=cand(zone)
    for k_ in pick(P,rr,2000,np.array([(x,0,z) for x,z,_,_ in trees],np.float32)):
        x,z,q,nn_=P[k_,0],P[k_,2],s[j[k_],i[k_]],n[j[k_],i[k_]]; dry=(216<q<290 and nn_>0) or q>380
        k=rng.choice(['cedar_a','cedar_b','elm_b','redoak_a','elm_a'],p=[.32,.16,.22,.16,.14]) if dry else rng.choice(['pecan_b','elm_a','elm_b','redoak_a','sycamore_b','pecan_a','cedar_a','cottonwood_a'],p=[.24,.23,.12,.14,.09,.08,.07,.03])
        tree(str(k),float(x),float(z),rng.uniform(.78,1.12))
print('trees',len(trees))
# the wood beyond, on the rising ground
Z_=np.load('/tmp/w/far.npz'); fa=np.abs(Z_['n']); fx,fz=np.meshgrid(Z_['gx'],Z_['gz']); fm=((fa>18.5)|(fz>25)|(fz<-343))&(fa<46)&(fa>Z_['w0']+Z_['wb']+2); jj,ii=np.nonzero(fm); t_=rng.permutation(len(jj)); P=np.zeros((len(jj),3),np.float32); P[:,0]=fx[jj,ii][t_]+rng.uniform(-.6,.6,len(jj)); P[:,2]=fz[jj,ii][t_]+rng.uniform(-.6,.6,len(jj)); Hh=Z_['H'][jj,ii][t_]; c0=0
for k_ in pick(P,6.6,3000,np.array([(x,0,z) for x,z,_,_ in trees],np.float32)):
    x,z=float(P[k_,0]),float(P[k_,2]); k=str(rng.choice(['pecan_b','elm_a','elm_b','redoak_a','sycamore_b','cedar_a','cottonwood_a'],p=[.23,.23,.14,.16,.08,.12,.04])); add(k,x,float(Hh[k_])-.35,z,rng.uniform(0,6.283),rng.uniform(.8,1.15)); trees.append((x,z,k,1.)); c0+=1
fm2=((fa>17.2)|(fz>25))&(fa<30)&(fa>Z_['w0']+Z_['wb']+1); jj,ii=np.nonzero(fm2); t_=rng.permutation(len(jj)); P=np.zeros((len(jj),3),np.float32); P[:,0]=fx[jj,ii][t_]+rng.uniform(-.6,.6,len(jj)); P[:,2]=fz[jj,ii][t_]+rng.uniform(-.6,.6,len(jj)); Hh=Z_['H'][jj,ii][t_]
for k_ in pick(P,3.1,900): add(str(rng.choice(['dogwood_a','possumhaw_a','cedar_b','sapling_a'],p=[.44,.16,.2,.2])),float(P[k_,0]),float(Hh[k_])-.2,float(P[k_,2]),rng.uniform(0,6.283),rng.uniform(.9,1.5))
print('beyond',c0)
# windows in the leaves: places where the sun should reach the creek
SUN=np.array([-.66,.66,-.42]); SUN/=np.linalg.norm(SUN)
MT0=json.load(open(LW+'/assets/trees/manifest.json'))['trees']
WIN=[(24,-1,3.2),(36,-2,4.),(47,-4,4.),(60,-2,3.2),(76,0,2.6),(90,1.5,3.4),(98,-1,3.),(107,2,3.),(118,-1,2.2),(134,3,3.4),(146,0,3.4),(158,4,3.),(172,0,1.6),(184,1,2.),(195,-1,1.7),(206,0,2.),(220,1,4.),(231,3.5,5.),(243,4,5.),(255,4,5.),(266,2,4.5),(278,0,3.5),(292,1,2.6),(305,3,3.2),(318,1,3.),(331,4,3.4),(344,0,2.8),(354,1,3.),(366,-1,3.),(379,1,3.4),(388,0,2.6),(392.5,0,2.4)]
WIN+=[(238+2*k,3.6,2.6) for k in range(9)]
cut=0
for q,o,rad in WIN:
    x,z,_,_=sn(q,o); p=np.array([x,g(lev,x,z)+.3,z])
    for k in list(OUT):
        M=MT0.get(k)
        if not M: continue
        keep=[]
        for t in OUT[k]:
            yaw,sc=t[3],t[4]; cx,cz=M['crown_centre_xz']; c_,s_=np.cos(yaw),np.sin(yaw); hh=M['height'];b=M['crown_base']; cc=np.array([t[0]+(c_*cx+s_*cz)*sc,t[1]+(b+hh)/2*sc,t[2]+(-s_*cx+c_*cz)*sc]); rr=np.array([M['crown_radius']*sc*.80,(hh-b)/2*sc*.86,M['crown_radius']*sc*.80])
            v=cc-p; al=v@SUN; d=(v-al*SUN)/(rr+rad*.55)
            if al>0 and (d@d)<1.0: cut+=1; continue
            keep.append(t)
        OUT[k]=keep
print('opened',cut); OUT={k:v for k,v in OUT.items() if v}; trees=[(t[0],t[2],k,t[4]) for k in OUT if k in MT0 for t in OUT[k]]; print('trees left',len(trees))
MT=json.load(open(LW+'/assets/trees/manifest.json'))['trees']; have=set(MT)
cr=[]
for k in list(OUT):
    for x,y,z,yaw,sc,*_ in OUT[k]:
        M=MT.get(k); 
        if not M: continue
        cx,cz=M['crown_centre_xz']; c_,s_=np.cos(yaw),np.sin(yaw); hh=M['height'];b=M['crown_base']; cr.append((x+(c_*cx+s_*cz)*sc,y+(b+hh)/2*sc,z+(-s_*cx+c_*cz)*sc,M['crown_radius']*sc*.92,(hh-b)/2*sc,.13))
np.array(cr,np.float32).tofile('/tmp/w/crowns.f32')
# ---- understory on the banks ----
def spots(mask,count,rad):
    P,j,i=cand(mask)
    for k in pick(P,rad,count): yield float(P[k,0]),float(P[k,2]),j[k],i[k]
q1=vnoise(gx,gz,3.2,71,3);q2=vnoise(gx,gz,1.3,72,3);q3=vnoise(gx,gz,9,73,3); fl=np.where(s<7.5,fl+50,fl); bank_=(a>w0+wb*.75)&(a<16.5)&(slope<1.5)&(hw>.45)
for x,z,j,i in spots((a>w0+wb+.7)&(a<17)&(slope<1.6)&(hw>.9)&(q3>-.5),330,2.3):
    k=rng.choice(['dogwood_a','possumhaw_a','sapling_a','cedar_b'],p=[.42,.24,.26,.08]); add(k,x,g(fl,x,z)-.06,z,rng.uniform(0,6.283),rng.uniform(.7,1.15))
tr=np.array([(x,z) for x,z,_,_ in trees]); 
sunny=ao; 
_nz=~((np.abs(gz+184.95)<5.2)&(gx>21.9)&(gx<26))
def put(k,mask,count,rad,sc=(.8,1.2),tilt=.10,sink=.02,hue=None,rock=False):
    ks=k if isinstance(k,list) else [k]; c=0
    for x,z,j,i in spots(mask&_nz&(rock|~rockhere),count,rad): add(ks[int(rng.integers(len(ks)))],x,g(fl,x,z)-sink,z,rng.uniform(0,6.283),rng.uniform(*sc),rng.normal(0,tilt),rng.normal(0,tilt)); c+=1
    print(ks[0],c)
soft=(kind!=1)&(kind!=2); inn=a<16.8
shade=np.interp(s,[0,30,75,90,122,130,160,170,212,222,284,296,340,350,392,400],[.7,.3,.3,.5,.5,.6,.6,1,1,.2,.2,.7,.6,.6,.8,.8])+.25*q3
put(['seaoats_a','seaoats_b','seaoats_c'],inn&soft&(hw>.16)&(hw<5.)&(slope<1.9)&(a>w0+.35*wb)&(q1+.8*shade>.25),6500,.31,(.75,1.15),.08)
put(['bunchgrass_a','bunchgrass_b'],inn&soft&(hw>.42)&(slope<1.5)&(a>w0+.45*wb)&(q1-.9*shade+.5*q2>-.45),2300,.46,(.7,1.15),.08)
put('shortgrass_a',inn&soft&(hw>.35)&(slope<1.9)&(q2+.3*q1>-.3)&(a>w0+.4*wb),6500,.22,(.7,1.4),.08)
put('sedge_a',inn&soft&(hw>.02)&(hw<.55)&(dw<1.8)&(q2>.1),900,.36,(.7,1.2),.08)
put(['waterwillow_a','waterwillow_b'],soft&(hw>-.16)&(hw<.14)&(q1>.32)&(np.abs(gaussian_filter(a-w0,2))<2.2),1500,.19,(.75,1.15),.06)
put('horsetail_a',inn&soft&(hw>.0)&(hw<.7)&(q3>.35)&(q2>-.1)&(shade>.55),420,.4,(.7,1.1),.05)
put('cattail_a',soft&(hw>-.35)&(hw<.10)&(((s>70)&(s<86))|((s>125)&(s<136))|((s>312)&(s<322)))&(q1>.05),130,.45,(.8,1.1),.05)
put(['forb_a','forb_b'],inn&soft&(hw>.5)&(slope<1.2)&(q1*-1+q2*.4>-.05)&(a>w0+.5*wb),900,.5,(.7,1.15),.07)
put('aster_a',inn&soft&(hw>.45)&(slope<1.2)&(q2-.4*shade>.25)&(a>w0+.5*wb),700,.4,(.8,1.25),.07)
put('ivy_ground_a',inn&soft&(hw>.6)&(slope<2.2)&(q1<.1)&(a>w0+wb*.8),1100,.6,(.8,1.3),.1)
put('seedling_a',inn&soft&(hw>.3)&(slope<1.3)&(q2<.2),1300,.4,(.7,1.6),.1)
put(['litter_a','litter_b','litter_c'],inn&(hw>.05)&(slope<1.5)&(q2+.5*q1>-.3),3400,.38,(.7,1.3),.05,-.004)
put(['sticks_a','sticks_b'],inn&(hw>.03)&(slope<.9),420,.9,(.7,1.4),.05,-.01)
put('driftlog_a',(hw>.1)&(hw<.9)&(slope<.4)&(a>w0+.2)&(a<w0+wb),16,6,(.6,1.1),.04,.03)
# ---- on walls: ferns at the seeps, creeper from the tops, roots out of the undercut banks ----
P=np.fromfile('/tmp/w/mesh.pos',np.float32).reshape(-1,3);Nn=np.fromfile('/tmp/w/mesh.nrm',np.float32).reshape(-1,3);ax=np.fromfile('/tmp/w/mesh.aux',np.uint8).reshape(-1,8);ms=np.fromfile('/tmp/w/mesh.s',np.float32)
ct=np.fromfile('/tmp/w/contact.f32',np.float32).reshape(3751,901); gi=lambda A:A[np.clip(((P[:,2]-Z0)*10+.5).astype(int),0,3750),np.clip(((P[:,0]-X0)*10+.5).astype(int),0,900)]
hv=(ax[:,6].astype(float)-128)/127; h_=np.sign(hv)*hv*hv*4; rock=(ax[:,1].astype(int)+ax[:,2])>150; dc=P[:,1]-gi(ct); nm=vnoise(P[:,0],P[:,2],1.8,81,3)
_wz=~((np.abs(P[:,2]+184.95)<5.2)&(np.abs(P[:,0]-25.4)<1.6)&(P[:,1]>4.8)&(P[:,1]<8.0))
def wall(k,mask,count,rad,sc,out=.0,flat=False,hue=None):
    ks=k if isinstance(k,list) else [k]; q=np.flatnonzero(mask&_wz); 
    if not len(q): print(ks[0],0); return
    q=rng.permutation(q); c=0
    for v in q[pick(P[q],rad,count,None,3)]:
        p=P[v]; nn=Nn[v]; yaw=np.arctan2(nn[0],nn[2]); add(ks[int(rng.integers(len(ks)))],float(p[0]+nn[0]*out),float(p[1]),float(p[2]+nn[2]*out),yaw+rng.normal(0,.2) if not flat else rng.uniform(0,6.28),rng.uniform(*sc),0 if not flat else rng.normal(0,.15),0 if not flat else rng.normal(0,.15)); c+=1
    print(ks[0],'on walls',c)
seep=((np.abs(dc)<.16)&(ms>214)&(ms<396))|((ms>84)&(ms<124)&(h_>.1)&(h_<1.6))|((ms>366)&(ms<394)&((np.abs(dc)<.35)|(h_<.9)))
wall(['fern_a','fern_b'],rock&seep&(np.abs(Nn[:,1])<.75)&(nm>-.05)&(h_>.12),520,.34,(.55,1.1),-.02)
wall('moss_a',rock&(Nn[:,1]>.35)&(h_>.03)&(h_<1.8)&(nm>.1)&(ax[:,5]<150),700,.17,(.6,1.8),-.01,True)
edge=(ax[:,4]>140)&(Nn[:,1]<.62)&(Nn[:,1]>-.1)&(h_>1.5)
wall('creeper_a',edge&(nm>.35)&(ms>84)&(ms<395),80,1.5,(.7,1.25),.05)
und=np.fromfile('/tmp/w/under.f32',np.float32).reshape(3751,901)
wall(['rootwad_a','rootwad_b'],(gi(und)>.35)&(ax[:,4]>120)&(h_>.95)&(h_<1.5)&(np.abs(Nn[:,1])<.55),46,1.7,(.7,1.05),-.10)
# grapevines from the crowns over the banks
for x,z,k,sc in trees:
    if k in('sycamore_a','pecan_a','cottonwood_a') and rng.random()<.5:
        for _ in range(2): xx,zz=x+rng.uniform(-3,3),z+rng.uniform(-3,3); add('grapevine_a',xx,g(H,x,z)+rng.uniform(5.2,7.5),zz,rng.uniform(0,6.28),rng.uniform(.9,1.6))
_l=json.load(open(LW+'/assets/pack/sets.json'))['log']; add('log_a',_l['x'],_l['y'],_l['z'],_l['yaw'],1.0,0,_l['tz'])
names=sorted(OUT); blob=b''; J={}
for k in names:
    A=np.array(OUT[k]); q=np.zeros(len(A),dtype=[('x','<u2'),('y','<u2'),('z','<u2'),('w','u1'),('s','u1'),('t','i1',2),('h','u1'),('o','u1'),('l','<u2')])
    q['x']=np.round((A[:,0]+80)/160*65535);q['y']=np.round((A[:,1]+3)/46*65535);q['z']=np.round((A[:,2]+405)/505*65535);q['w']=np.round(A[:,3]/(2*np.pi)*255);q['s']=np.clip(np.round(A[:,4]*100),1,255);q['t']=np.clip(np.round(A[:,5:7]*200),-127,127);q['h']=A[:,7]*255
    ii_=np.clip(((A[:,0]-X0)/C+.5).astype(int),0,W-1);jj_=np.clip(((A[:,2]-Z0)/C+.5).astype(int),0,D-1); q['o']=np.where(ao[jj_,ii_]>0,ao[jj_,ii_],.7)*255; q['l']=np.round((lev[jj_,ii_]+3)/46*65535)
    J[k]=[len(blob)//14,len(A)]; blob+=q.tobytes()
open(LW+'/assets/pack/scatter.bin','wb').write(blob); json.dump(J,open(LW+'/assets/pack/scatter.json','w')); print(sum(len(v) for v in OUT.values()),'things',len(blob),'bytes'); print({k:len(v) for k,v in OUT.items()})
