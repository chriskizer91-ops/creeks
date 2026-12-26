"""Bark: four tiling sets asked for + 'dead' (silvery bare wood). 1024 px = 1.1 m around, 1.0 m up. Heights in millimetres (about 1 px = 1 mm)."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, cv2, json, base64, io
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import Image
from leaftex import lin,srgb
N=1024;OUT=LW+'/assets/trees/';REF=LW+'/refs/Altars-of-thariea-/game/shared/trees/%s.json'
gf=lambda a,s:nd.gaussian_filter(a.astype(np.float32),s,mode='wrap')
def nz(r,sy,sx=None): a=gf(r.standard_normal((N,N)),(sy,sx or sy));return a/a.std()
def painting(n):
    d=json.load(open(REF%n));im=Image.open(io.BytesIO(base64.b64decode(d['tex']['bark'].split(',')[1]))).convert('RGB');a=np.asarray(im,float)/255
    a=np.concatenate([a]*3,0);a=np.concatenate([a]*3,1)[448:1088,448:1088];a=cv2.resize(a,(1280,1280),interpolation=cv2.INTER_CUBIC)[128:1152,128:1152]
    return a@np.array([.35,.45,.2])
def warp(r,amp,s,ax=1.,ay=1.): return nz(r,s)*amp*ax+nz(r,s/3)*amp*.3*ax,nz(r,s)*amp*ay+nz(r,s/3)*amp*.3*ay
yy,xx=np.mgrid[0:N,0:N].astype(float)
def cells(r,n,asp,wx,wy,jit=1.):
    """Voronoi cells asp times taller than wide, tiling. returns id, gap to the border (px across), centre"""
    H=N/asp;cw=np.sqrt(N*H/n);gx=max(2,int(round(N/cw)));gy=max(2,int(round(H/cw)));p=[]
    for j in range(gy):
        for i in range(gx): p.append(((i+.5*(j%2)+.5+r.uniform(-.5,.5)*jit)%gx*N/gx,(j+.5+r.uniform(-.5,.5)*jit)%gy*H/gy))
    p=np.array(p)%[N,H];d,i=cKDTree(p,boxsize=[N,H]).query(np.stack([(xx+wx).ravel()%N,((yy+wy).ravel()/asp)%H],1),3)
    return i[:,0].reshape(N,N),((d[:,1]-d[:,0])/2).reshape(N,N),p,i[:,1].reshape(N,N)
def ramp(t,stops,cols):
    c=np.array([lin(x) for x in cols]);return np.stack([np.interp(t,stops,c[:,k]) for k in range(3)],-1)
def wrapdo(f,a,p=60): return f(np.tile(a,(3,3))[N-p:2*N+p,N-p:2*N+p])[p:-p,p:-p]
def hp(a,s): return a-gf(a,s)
def finish(name,c,h,strength=1.,lo=.02,hi=.62):
    """h in mm/px; crevice darkening, normal, save"""
    cav=np.clip((gf(h,14)-h)/9,0,1);c=c*(1-.30*cav[...,None]);c=c*(1+.05*nz(np.random.default_rng(5),.7))[...,None];c=np.clip(c,lo,hi)
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2*strength;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/2*strength
    n=np.dstack([-gx,gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);q=(h-np.percentile(h,.5))/(np.percentile(h,99.5)-np.percentile(h,.5))
    Image.fromarray(np.round(srgb(c)*255).astype(np.uint8)).save(OUT+f'bark_{name}.png');Image.fromarray(np.round(np.clip(np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,q]),0,1)*255).astype(np.uint8)).save(OUT+f'bark_{name}_n.png')
    print(name,'mean sRGB',np.round(srgb(c.mean((0,1)))*255).astype(int),'height mm %.1f'%(h.max()-h.min()))
def sycamore():
    r=np.random.default_rng(3);wx,wy=warp(r,26,34);w2=warp(r,5,6);birch=hp(painting('birch'),20);birch/=birch.std()
    # three sheets lie over the cream; each is torn along jigsaw cells of its own size, so the edges are ragged and nest inside each other
    big=.75*nz(r,95,70)+.5*nz(r,38,30)
    L=[(.22,260,1.5,1.0),(.62,330,1.5,1.3),(1.05,480,1.5,1.6),(1.55,800,1.6,1.9)]      # cover threshold, cells, aspect, thickness mm
    cols=[[(221,214,194),(206,201,178)],[(191,188,158),(176,173,144)],[(163,153,126),(150,145,120)],[(146,129,106),(156,140,119)],[(116,102,88),(98,87,77)]]
    m=nz(r,22);f=nz(r,3);ff=nz(r,1.1);t=np.clip(.5+.3*m+.12*f,0,1)[...,None]
    c=lin(cols[0][0])*(1-t)+lin(cols[0][1])*t;h=.7*nz(r,40)+.22*f+.10*birch;prev=np.ones((N,N))
    age=big
    for k,(th,n,asp,thick) in enumerate(L):
        i,g,p,_=cells(r,n,asp,wx+w2[0],wy+w2[1]);a=age[(p[:,1]*asp).astype(int)%N,p[:,0].astype(int)%N]+r.normal(0,.42,len(p));on=(a>th)[i]
        on=(gf(on,3.2)+.035*f>.5)&(prev>.5);on=wrapdo(lambda q:nd.binary_opening(q,iterations=3),on);
        lab,q=nd.label(on);sz=np.bincount(lab.ravel());on=on&(sz[lab]>160)
        din=nd.distance_transform_edt(np.tile(on,(3,3))[N-60:2*N+60,N-60:2*N+60])[60:-60,60:-60];dout=nd.distance_transform_edt(~np.tile(on,(3,3))[N-60:2*N+60,N-60:2*N+60])[60:-60,60:-60]
        t=np.clip(.5+.35*nz(r,16)+.22*f+.10*birch,0,1)[...,None];cc=lin(cols[k+1][0])*(1-t)+lin(cols[k+1][1])*t
        cc=cc*(1+.16*np.exp(-din/2.5)-.10*np.exp(-((din-7)/5)**2))[...,None]           # pale torn rim
        c=c*(1-.34*np.exp(-dout/2.6)*(~on))[...,None]                                     # dark line under the edge
        s=np.clip(din/2.2,0,1)[...,None];c=c*(1-s)+cc*s
        h=h+on*(thick*np.clip(din/2.,0,1)+.9*np.exp(-din/5))                               # edges curl up
        if k>=2:                                                                              # old plates crack and scale
            _,g2,_,_=cells(r,1500 if k==2 else 2600,1.7,wx*.6+w2[0],wy*.6+w2[1]);ck=np.exp(-(g2/1.5)**2)*on*np.clip(din/4,0,1);h-=ck*1.6;c=c*(1-.38*ck)[...,None]
        prev=wrapdo(lambda q:nd.binary_erosion(q,iterations=2),on)
    # corky dots and short level creases in the cream
    d=np.zeros((N,N));
    for _ in range(900): x,y,w=r.integers(0,N),r.integers(0,N),r.uniform(1.5,6);d[y%N,np.arange(int(x-w),int(x+w)+1)%N]=r.uniform(.4,1)
    d=np.clip(gf(d,.8)*2,0,1);c=c*(1-.25*d)[...,None];h+=d*.5
    c=c*(1+.035*birch+.03*ff)[...,None]*.76;finish('sycamore',c,h,1.15)
def pecan():
    """long flat-topped ridges that split and rejoin, broken across into loose scaly plates"""
    r=np.random.default_rng(8);L=painting('oak');L=np.clip(L/np.percentile(L,97),0,1);det=hp(L,5);det/=det.std();tone=gf(L,3)-gf(L,40);tone/=tone.std()
    lean=nz(r,170,70)*15+nz(r,40,16)*3.2;i,g,p,_=cells(r,115,5.2,lean+nz(r,7)*1.5,nz(r,30,12)*14)
    i2,g2,p2,_=cells(r,620,1.7,lean+nz(r,6)*3,nz(r,8)*5+nz(r,40,8)*8);i3,g3,_,_=cells(r,2600,1.3,lean+nz(r,4)*2,nz(r,5)*3)
    n1=nz(r,12,5)*1.6;rid=np.clip((g+n1)/9.5,0,1)**.62;own=r.normal(0,1,len(p))[i];pl=r.normal(0,1,len(p2))[i2];slant=(((yy+0*xx)-p2[i2][...,1]*1.7+N/2)%N-N/2)/60.
    crack=np.exp(-(g2/1.5)**2)*(nz(r,30)>-.5);fine=np.exp(-(g3/.9)**2)*np.clip(nz(r,24)+.2,0,1)
    h=13*rid+rid*(1.0*own+1.5*pl*np.clip(g2/2.5,0,1)+.9*np.clip(slant,-1.5,1.5)-3.0*crack-1.1*fine)+.75*det+.45*nz(r,3,1)
    t=np.clip(.06+.60*rid+rid*(.035*own+.045*pl-.20*crack-.10*fine)+.055*det+.05*tone+.03*nz(r,2.5,.8),0,1)
    c=ramp(t,[0,.28,.55,.8,1],[(40,33,27),(70,61,52),(100,91,80),(127,119,107),(146,140,129)]);k=np.clip(.5+.3*nz(r,45)+.2*nz(r,8),0,1)[...,None];c=c*(k*np.array([1.05,.99,.90])+(1-k)*np.array([.96,1.0,1.03]))
    li=np.clip((nz(r,13)+.6*nz(r,3)-1.85)*1.5,0,1)*rid;c=c*(1-.5*li[...,None])+lin([134,142,116])*.5*li[...,None];finish('pecan',c,gf(h,.6),.85)
def elm():
    """narrower, tighter, shallower weave than pecan, browner"""
    r=np.random.default_rng(14);L=painting('oak');det=hp(L,4);det/=det.std();lean=nz(r,130,50)*13+nz(r,30,12)*2.6;i,g,p,_=cells(r,300,6.0,lean+nz(r,6)*1.4,nz(r,26,10)*12)
    i2,g2,p2,_=cells(r,1500,2.2,lean+nz(r,5)*2.4,nz(r,7)*4+nz(r,30,7)*6);rid=np.clip((g+nz(r,10,4)*1.2)/6,0,1)**.65;own=r.normal(0,1,len(p))[i];pl=r.normal(0,1,len(p2))[i2];crack=np.exp(-(g2/1.2)**2)*(nz(r,24)>-.4)
    h=7.5*rid+rid*(.9*own+.9*pl*np.clip(g2/2,0,1)-1.7*crack)+.5*det+.4*nz(r,3,1);t=np.clip(.06+.58*rid+rid*(.05*own+.045*pl-.17*crack)+.055*det+.03*nz(r,2.5,.8),0,1)
    c=ramp(t,[0,.28,.55,.8,1],[(44,34,27),(75,61,50),(105,90,75),(130,115,98),(150,137,120)]);k=np.clip(.5+.35*nz(r,50),0,1)[...,None];c=c*(k*np.array([1.05,.98,.91])+(1-k)*np.array([.98,1.,1.01]));finish('elm',c,gf(h,.55),.9)
def cedar():
    r=np.random.default_rng(21);wx=nz(r,120,40)*13+nz(r,40,16)*4;wy=0*wx
    fib=nz(r,46,1.0)+.6*nz(r,20,.8);fib/=fib.std()
    h=np.zeros((N,N));t=np.full((N,N),.42)
    for n,asp,th in((120,11,3.2),(210,13,2.4),(330,15,1.7)):     # overlapping shredded strips
        i,g,p,_=cells(r,n,asp,wx+nz(r,30,8)*3,nz(r,14,5)*26);a=r.uniform(0,1,len(p))[i];on=a>.45;e=np.clip(g/2.2,0,1)
        lift=np.exp(-g/4)*1.2;h+=on*(th*e+lift*e);t+=on*(.16*(r.uniform(-1,1,len(p))[i])+.05)*e-.22*np.exp(-(g/1.7)**2)
    h+=.85*fib+.3*nz(r,8,.7);t=np.clip(t+.085*fib+.05*nz(r,60,20),0,1)
    c=ramp(t,[0,.25,.5,.75,1],[(66,40,30),(104,66,48),(136,92,68),(158,122,96),(174,152,130)]);finish('cedar',c,gf(h,(1.2,.55)),.95)
def dead():
    r=np.random.default_rng(29);wx=nz(r,160,60)*16;kn=[(200,300,26),(700,760,34),(880,180,18)]
    for x,y,s in kn:
        dx=(xx-x+N/2)%N-N/2;dy=(yy-y+N/2)%N-N/2;wx=wx+dx*1.5*np.exp(-(dx**2+(dy/2.2)**2)/(2*(s*1.5)**2))
    ph=(xx+wx);g=np.zeros((N,N))
    for k,a in((23,1.),(61,.7),(117,.5)): g+=a*np.sin(ph/N*2*np.pi*k+nz(r,140,20)*1.2)
    g=g/g.std()+.9*nz(r,60,1.1);g/=g.std()
    i,gg,p,_=cells(r,170,16,wx,nz(r,30,8)*20);ck=np.exp(-(gg/1.5)**2)*np.clip(nz(r,60,12)+.25,0,1)
    h=.9*g+.4*nz(r,14,.7)-5*np.clip(ck,0,1)+.8*nz(r,60,30);t=np.clip(.55+.11*g-.55*np.clip(ck,0,1)+.10*nz(r,70,30)+.03*nz(r,2,1),0,1)
    c=ramp(t,[0,.25,.5,.75,1],[(74,62,52),(122,110,96),(156,146,131),(178,170,156),(192,186,172)]);finish('dead',c,gf(h,(1.,.6)),1.)
if __name__=='__main__':
    import sys
    for f in(sycamore,pecan,elm,cedar,dead):
        if len(sys.argv)<2 or f.__name__ in sys.argv[1:]: f()
    ims=[]
    for n in('sycamore','pecan','elm','cedar','dead'):
        a=lin(np.asarray(Image.open(OUT+f'bark_{n}.png')));m=np.asarray(Image.open(OUT+f'bark_{n}_n.png'))/255.*2-1;nn=m.copy();nn[...,2]=np.sqrt(np.clip(1-m[...,0]**2-m[...,1]**2,0,1))
        l=np.array([.75,.35,.55]);l/=np.linalg.norm(l);s=np.clip(nn@l,0,1)[...,None]*np.array([1.9,1.6,1.15])+np.array([.38,.45,.6]);ims.append(srgb(a*s*.75))
    W=np.concatenate([np.concatenate(ims[:3],1),np.concatenate([ims[3],ims[4],np.roll(ims[0],(512,512),(0,1))],1)]);Image.fromarray((W*255).astype(np.uint8)).resize((1536,1024),Image.LANCZOS).save('/tmp/trees/barks.jpg')
