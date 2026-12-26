# Where the loose stone lies, and the floor the water and the walker meet
import numpy as np, json
from path import path
S,PX,PZ,TX,TZ,K=path(); M=json.load(open('/tmp/w/meta.json')); NX,NZ,C,X0,Z0=[M[k] for k in('NX','NZ','CELL','X0','Z0')]
rd=lambda n:np.fromfile(f'/tmp/w/{n}.f32',np.float32).reshape(NZ,NX)
F=rd('floor'); w0=rd('w0'); wb=rd('wb'); ss=rd('s'); nn=rd('n')
rng=np.random.default_rng(11)
mesh=[]
for k in range(12):
    p=np.fromfile(f'/tmp/w/rock{k}.pos',np.float32).reshape(-1,3); mesh.append(p)
def at(A,x,z): return A[np.clip(((z-Z0)/C+.5).astype(int),0,NZ-1),np.clip(((x-X0)/C+.5).astype(int),0,NX-1)]
def sn(s,n): i=int(np.clip(s/.1,0,len(S)-1)); return PX[i]-TZ[i]*n, PZ[i]+TX[i]*n
rocks=[]  # kind,x,y,z,sx,sy,sz,yaw,tiltx,tiltz
top=F.copy()
def euler(yaw,tx,tz):
    cy,sy=np.cos(yaw),np.sin(yaw); cx,sx=np.cos(tx),np.sin(tx); cz,sz=np.cos(tz),np.sin(tz)
    Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]); Rx=np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); Rz=np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]); return Ry@Rx@Rz
def put(k,s,n,size,sink=.3,flat=1.,tilt=.16,raster=True):
    x,z=sn(s,n); x=float(x);z=float(z)
    if abs(z+184.95)<5 and 22.4<x<26.2 and size>.24: return
    if not(X0+3<x<X0+NX*C-3 and Z0+3<z<Z0+NZ*C-3): return
    sc=np.array([size*rng.uniform(.85,1.15),size*flat*rng.uniform(.85,1.15),size*rng.uniform(.85,1.15)])
    yaw=rng.uniform(0,6.283); tx,tz=rng.normal(0,tilt,2); R=euler(yaw,tx,tz); q=(mesh[k]*sc)@R.T
    g=at(top,np.array([x]),np.array([z]))[0]
    if size>.25:
        r=[at(F,np.array([x+dx]),np.array([z+dz]))[0] for dx,dz in((size*.7,0),(-size*.7,0),(0,size*.7),(0,-size*.7))]
        if max(r)-min(r)>size*1.1+.25: return
    low=q[:,1].min(); y=g-low-sink*(q[:,1].max()-low)
    rocks.append([int(k),x,float(y),z,*sc.tolist(),yaw,float(tx),float(tz)])
    if raster:
        w=q+[x,y,z]; ix=((w[:,0]-X0)/C+.5).astype(int); iz=((w[:,2]-Z0)/C+.5).astype(int); np.maximum.at(top,(iz,ix),w[:,1].astype(np.float32))
U=rng.uniform
# step pools: a dam of boulders at every step
for st in (178.4,188.4,199.4,208.4):
    n=-3.4
    while n<3.4:
        z=U(.42,.85); put(rng.choice([5,6,7,3,4]),st+U(-.35,.5),n,z,.38,.9); n+=z*1.25
    for _ in range(9): put(rng.choice([5,6,7,8,9]),st+U(-3.5,3),U(-4,4),U(.18,.45),.35)
for _ in range(26): put(rng.choice([5,6,7]),U(168,214),rng.choice([-1,1])*U(2.6,4.6),U(.4,1.1),.4)
# rockfall under the bluff
for _ in range(46): s=U(219,284); put(rng.choice([0,1,2,3,4]),s,U(2.9,4.6),U(.3,1.25)**1.0,.28,1,.3)
for s,n,z in((231,1.4,1.5),(262,1.9,1.2),(274,.8,1.35),(287,2.4,1.3)): put(rng.choice([3,4]),s,n,z,.4,1,.2)
# boulder garden and the foot of the fall
for _ in range(74): s=U(340,381); put(rng.choice([0,1,2,3,4,3,4,5]),s,U(-6.2,6.2),U(.35,1.2),.32,1,.24)
for s,n,z in((349,-1.2,1.7),(355,2.2,1.9),(362,-2.6,1.8),(368,1.5,1.5),(374,-3.8,2.0),(378,3.9,1.9)): put(rng.choice([3,4,1]),s,n,z,.38,1,.16)
for _ in range(16): put(rng.choice([3,4,5]),U(388.4,391),rng.choice([-1,1])*U(3.4,6.4),U(.4,1.1),.3,1,.3)
# broken slabs along the ledges
for _ in range(34): put(rng.choice([0,1,2]),U(84,124),rng.choice([-1,1])*U(3.2,6.2),U(.3,.95),.25,1,.14)
# a few strays, and stepping stones
for _ in range(34): put(rng.choice([5,6,3,8]),U(12,340),U(-6,6),U(.25,.6),.4)
for i,n in enumerate(np.linspace(-2.7,2.7,6)): put(rng.choice([0,1,2]),34+U(-.25,.25),n,U(.42,.55),.35,1.3,.04)
nb=len(rocks)
# cobbles: riffles and bars
for a,b,m in((10,24,60),(26,70,330),(120,128,30),(158,216,200),(216,345,420),(340,392,190)):
    for _ in range(m):
        s=U(a,b); n=rng.normal(0,3.6); put(rng.choice([8,9,5,6,7,8,9]),s,n,U(.07,.2),.35,.9,.3)
print('boulders',nb,'cobbles',len(rocks)-nb)
json.dump(dict(rocks=rocks,big=nb),open('/tmp/w/rocks.json','w')); top.astype(np.float32).tofile('/tmp/w/top.f32')
