"""Single-leaf pictures: outline, veins, relief and autumn colour, one species at a time."""
import numpy as np, cv2
from scipy import ndimage as nd
S=512                      # picture size of a single leaf
def lin(c): c=np.asarray(c,float)/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def noise(rng,sig,aniso=1.,n=S):
    a=rng.standard_normal((n,n)).astype(np.float32); a=nd.gaussian_filter(a,(sig*aniso,sig),mode='wrap'); return a/(a.std()+1e-9)

# ---- outlines: right half from the stalk (0,0) to the tip (0,1). (x,y,bulge): bulge of the edge arriving at that point, + is outward
def arc(p,q,b,n=7):
    p=np.array(p);q=np.array(q);d=q-p;nr=np.array([d[1],-d[0]]);t=np.linspace(0,1,n+1)[1:,None]
    return p+d*t+nr*b*4*t*(1-t)
def half(pts):
    out=[np.array([[pts[0][0],pts[0][1]]])]
    for a,b in zip(pts[:-1],pts[1:]): out.append(arc(a[:2],b[:2],b[2] if len(b)>2 else 0))
    return np.concatenate(out)
def blade(w,serr=0,depth=.02,n=60):           # simple leaf from a half-width function, forward-pointing teeth
    s=np.linspace(0,1,n*4+1);x=w(s)
    if serr: f=(s*serr)%1; x=x+depth*np.where(f<.8,f/.8,(1-f)/.2)*np.minimum(1,x*12); 
    x[0]=x[-1]=0
    return np.stack([x,s],1)
SP={}
SP['sycamore']=dict(half=half([(0,0),(.09,-.06,.1),(.27,-.03,.05),(.45,-.02,-.12),(.45,.08,-.1),(.66,.13,-.14),(.6,.22,-.12),(.75,.33,-.14),(.68,.41,-.12),(.86,.60,-.14),(.67,.60,-.12),(.60,.70,-.14),(.50,.60,-.1),(.37,.56,-.08),(.38,.64,-.05),(.47,.73,-.14),(.34,.76,-.12),(.33,.88,-.14),(.19,.88,-.1),(0,1.06,-.08)]),
  prim=[(.86,.60),(.64,.13)],teeth=[(.45,-.02,1),(.75,.33,0),(.60,.70,0),(.47,.73,-1),(.33,.88,-1)],prot=.12)
SP['redoak']=dict(half=half([(0,0),(.05,.04,.1),(.10,.12,.02),(.22,.14,-.1),(.20,.18,-.06),(.13,.23,-.15),(.12,.28,-.2),(.22,.34,-.1),(.36,.33,-.08),(.33,.39,-.1),(.40,.46,-.12),(.28,.47,-.1),(.12,.49,-.12),(.11,.54,-.2),(.24,.62,-.12),(.42,.64,-.08),(.36,.70,-.1),(.40,.79,-.12),(.27,.75,-.1),(.11,.71,-.1),(.10,.76,-.2),(.17,.84,-.1),(.25,.90,-.12),(.13,.90,-.1),(0,1.03,-.1)]),
  prim=[],teeth=[(.22,.14,-1),(.38,.40,-1),(.40,.71,-1),(.25,.90,-1)],sub=[(1,(.36,.33)),(1,(.40,.46)),(2,(.42,.64)),(2,(.40,.79))],prot=.02)
SP['cottonwood']=dict(half=None,prim=[(.44,.30)],pin=(5,.62,.2),prot=.06)
def _cw():
    a=half([(0,0),(.12,-.035,.05),(.34,.02,.1),(.46,.14,.12),(.45,.28,.05),(.36,.46,.04),(.22,.66,-.02),(.09,.84,-.05),(0,1.0,-.04)])
    n=len(a);nr=np.gradient(a,axis=0);nr=np.stack([nr[:,1],-nr[:,0]],1);nr/=np.linalg.norm(nr,axis=1)[:,None]+1e-9
    t=np.linspace(0,1,260);b=np.stack([np.interp(t,np.linspace(0,1,n),a[:,i]) for i in(0,1)],1);m=np.stack([np.interp(t,np.linspace(0,1,n),nr[:,i]) for i in(0,1)],1)
    am=.016*np.sin(np.clip((t-.15)/.72,0,1)*np.pi)**.5*np.abs(np.sin(t*np.pi*15)); return b+m*am[:,None]
SP['cottonwood']['half']=_cw()
sm=lambda s,p,q:np.sin(np.pi*np.clip(s,0,1)**p)**q
SP['elm']=dict(half=blade(lambda s:.27*sm(s,.92,.72),17,.028),prim=[],pin=(12,.62,.10),prot=.03,asym=.86)
SP['pecan']=dict(half=blade(lambda s:.165*sm(s,.72,.85),26,.012),prim=[],pin=(13,.5,.16),prot=.02,falc=.05,asym=.85)
SP['willow']=dict(half=blade(lambda s:.062*sm(s,.75,.8),40,.004),prim=[],pin=(14,.35,.05),prot=.02,falc=.028)
SP['dogwood']=dict(half=blade(lambda s:.27*sm(s,.8,.8),0),prim=[],pin=(4,.35,.34),prot=.02)
SP['possum']=dict(half=blade(lambda s:.20*sm(s,1.35,.75),12,.012),prim=[],pin=(6,.6,.15),prot=.03)
FRS=dict(sycamore=1.86)      # the picture covers FR leaf-lengths; stalk joint at x .5, y (1+(FR-1)/2)/FR from the top
fr=lambda name:FRS.get(name,1.24)
def topx(p,FR): p=np.asarray(p,float); return np.stack([(p[...,0]/FR+.5)*S,(1+(FR-1)/2-p[...,1])/FR*S],-1)
def template(name,seed):
    """alpha, vein strength, distance-from-vein (0..1), distance-from-edge, relief"""
    rng=np.random.default_rng(seed);sp=SP[name];FR=fr(name);H=sp['half'];fal=sp.get('falc',0);asy=sp.get('asym',1)
    def bend(p):
        p=np.array(p,float);p[...,0]=p[...,0]+fal*(4*p[...,1]*(1-p[...,1])-0.0)-fal*0;return p
    wob=lambda:1+rng.normal(0,.05,len(H)//8+3)
    def side(sg):
        k=np.interp(np.linspace(0,1,len(H)),np.linspace(0,1,len(H)//8+3),wob()) if name in('sycamore','redoak') else 1
        x=H[:,0]*k*(asy if sg<0 else 1);return np.stack([x*sg,H[:,1]],1)
    poly=np.concatenate([side(1),side(-1)[::-1]]);SS=4
    m=np.zeros((S*SS,S*SS),np.uint8);cv2.fillPoly(m,[np.round(topx(bend(poly),FR)*SS*16).astype(np.int32)],255,cv2.LINE_AA,4)
    a=cv2.resize(m,(S,S),interpolation=cv2.INTER_AREA)/255.
    V=np.zeros((S*2,S*2),np.float32)      # vein weight picture
    lines=[]
    def vein(p,w0,w1,curve=0,sg=1):
        p=np.asarray(p,float)
        if len(p)==2: p=np.concatenate([p[:1],arc(p[0],p[1],curve*sg,10)])
        q=topx(bend(p),FR)*2;n=len(q)
        for i in range(n-1):
            w=w0+(w1-w0)*i/(n-1);c=np.zeros_like(V);lo=np.floor(np.minimum(q[i],q[i+1])-w-3).astype(int);hi=np.ceil(np.maximum(q[i],q[i+1])+w+3).astype(int)
            lo=np.clip(lo,0,S*2-1);hi=np.clip(hi,1,S*2);yy,xx=np.mgrid[lo[1]:hi[1],lo[0]:hi[0]];d=q[i+1]-q[i];L=d@d+1e-9
            t=np.clip(((xx-q[i][0])*d[0]+(yy-q[i][1])*d[1])/L,0,1);D=np.hypot(xx-q[i][0]-t*d[0],yy-q[i][1]-t*d[1])
            V[lo[1]:hi[1],lo[0]:hi[0]]=np.maximum(V[lo[1]:hi[1],lo[0]:hi[0]],np.clip(w-D+.7,0,1)*min(1,.45+w/7))
        lines.append(q/2)
    vein([(0,0),(0,.98)],7.5,1.2)
    for sg in(1,-1):
        k=asy if sg<0 else 1;pr=[((0,0),(0,1))]
        for x,y in sp['prim']: vein([(0,0),(sg*x*k,y)],6 if y>.2 else 4.5,1.2,.05,sg); pr.append(((0,0),(x,y)))
        ends=[]
        for t in sp.get('teeth',[]):
            tx,ty=t[0],t[1]
            if t[2]==1: s=(0,0)
            elif t[2]==-1: s=(0,max(.04,ty-tx*.75))
            else: s=(sp['prim'][0][0]*.5,sp['prim'][0][1]*.5)
            vein([(sg*s[0]*k,s[1]),(sg*tx*k,ty)],3.6,1,.06,sg);ends.append((s,(tx,ty)))
        for i,(x,y) in sp.get('sub',[]):
            s,e=ends[i];m_=(s[0]+(e[0]-s[0])*.55,s[1]+(e[1]-s[1])*.55);vein([(sg*m_[0]*k,m_[1]),(sg*x*k,y)],2.3,.8,.05,sg)
        if name in('sycamore','redoak'):   # small side veins between the big ones
            for (s,e) in ends+[((0,0),p) for p in sp['prim']]+[((0,0),(0,1))]:
                s=np.array(s);e=np.array(e);d=e-s
                for f in np.arange(.22,.95,.13):
                    b=s+d*f;L=.13*(1-f*.5)
                    for q in(1,-1):
                        an=np.arctan2(d[1],d[0])+q*.85;ee=b+L*np.array([np.cos(an),np.sin(an)])
                        if ee[0]>.0: vein([(sg*b[0]*k,b[1]),(sg*ee[0]*k,ee[1])],1.6,.5,.1*q,sg)
        if 'pin' in sp:
            n,slope,cv=sp['pin']
            for i in range(n):
                y0=.03+.86*(i+(.0 if sg>0 else .35))/n;xm=np.interp(np.linspace(0,1,40),H[:,1].cumsum()*0+np.linspace(0,1,len(H)),H[:,0])
                # walk out until the margin
                hw=lambda y:np.max(H[np.abs(H[:,1]-y)<.03,0],initial=0)*k
                x=0;y=y0;P=[(0,y)];ang=slope if name!='dogwood' else .55
                for _ in range(40):
                    y+=.02*ang*(1+cv*9*x);x+=.02*.8
                    if x>hw(y)*.97 or y>.99: break
                    P.append((sg*x,y))
                if len(P)>2: vein(np.array(P),3.2 if name!='willow' else 1.6,.8)
    V=cv2.resize(V,(S,S),interpolation=cv2.INTER_AREA)
    big=V>.3;dv=nd.distance_transform_edt(~big);mx=nd.gaussian_filter(nd.maximum_filter(dv,25),6)+2;dn=np.clip(dv/mx,0,1)
    de=nd.distance_transform_edt(a>.5)/S*FR
    # fine net
    p=rng.random((900,2))*S;from scipy.spatial import cKDTree
    yy,xx=np.mgrid[0:S,0:S];d,_=cKDTree(p).query(np.stack([xx.ravel(),yy.ravel()],1),2);net=np.clip(1-(d[:,1]-d[:,0]).reshape(S,S)/2.2,0,1)
    V=np.maximum(V,net*.16)
    h=(np.sqrt(dn)*7-V*4+noise(rng,10)*1.2+noise(rng,3)*.35)
    return dict(a=a,v=V,dn=dn,de=de,h=h,rng=rng,hw=float(H[:,0].max()))
# ---- autumn colour: ramp from summer green to fallen brown
R=lambda *c:np.array([lin([int(x[i:i+2],16) for i in(0,2,4)]) for x in c])
RAMP=dict(
 sycamore=R('4a6428','66792f','8c8f36','b39a3c','b98e42','9b6f3b','7a5532'),
 pecan   =R('43602a','5a7430','83882f','b0952f','c39a30','a77931','7b5a30'),
 elm     =R('3f5a28','587030','868a30','b89c30','c9a233','ac7f30','7d5c30'),
 redoak  =R('3f5426','62692c','8d6a2c','a2512a','96352a','7d2c25','6b4228'),
 cottonwood=R('587432','84922f','b3a032','cfa52e','cf9a2b','b07e2c','7d5a2e'),
 willow  =R('55713a','6c813b','8b9440','ada044','b99c42','997b3b','765a35'),
 dogwood =R('41602f','5a6d33','75653a','834a3a','763037','6a2b33','694434'),
 possum  =R('4b6a30','667c33','929237','b7a03a','c0a03d','a07c38','775836'))
VEIN=dict(sycamore=lin([186,178,112]),pecan=lin([160,150,80]),elm=lin([150,144,78]),redoak=lin([172,122,72]),cottonwood=lin([206,190,104]),willow=lin([176,170,104]),dogwood=lin([150,128,92]),possum=lin([170,160,90]))
def paint(name,T,turn,seed,brown=.0,size=384):
    """colour a template. turn 0 green .. 1 brown. returns rgba (linear) and (nx,ny,light through)"""
    rng=np.random.default_rng(seed);R_=RAMP[name]
    big=noise(rng,45);mid=noise(rng,9);fine=noise(rng,1.4)
    t=turn+.13*(T['dn']-.55)+.05*big+.035*mid+.11*np.exp(-T['de']/.035)*(turn>.12)
    t=np.clip(t,0,1)*(len(R_)-1);i=np.minimum(t.astype(int),len(R_)-2);f=(t-i)[...,None]
    c=R_[i]*(1-f)+R_[i+1]*f
    c*=(1+.10*mid+.05*fine)[...,None]
    sp=np.clip((noise(rng,5)+.4*noise(rng,2)-2.25+brown*1.3)*2.2,0,1)+np.clip((brown*.9-T['de']/.05+.35*mid)*1.2,0,1)
    sp=np.clip(sp,0,1)[...,None]*.85;c=c*(1-sp)+lin([112,78,44])*(1+.15*mid[...,None])*sp
    vv=(T['v']*.62)[...,None];c=c*(1-vv)+(.5*VEIN[name]+.5*c*1.5)*vv
    g=T['h'];gx=nd.gaussian_filter(np.gradient(g,axis=1),.8);gy=nd.gaussian_filter(np.gradient(g,axis=0),.8)
    k=1.15;nx=-gx*k;ny=gy*k
    tr=np.clip(.95-.55*np.clip(T['v'],0,1)-.25*sp[...,0]+.05*mid,0.1,1)
    a=T['a'];ind=nd.distance_transform_edt(a<.6,return_distances=False,return_indices=True);c=c[ind[0],ind[1]]
    im=np.dstack([np.clip(c,.012,.62),a]).astype(np.float32);n=np.dstack([nx,ny,tr]).astype(np.float32)
    rs=lambda x:cv2.resize(x,(size,size),interpolation=cv2.INTER_AREA)
    return rs(im),rs(n)
if __name__=='__main__':
    from PIL import Image
    rows=[]
    for n in SP:
        T=template(n,3);rows.append(np.concatenate([(lambda im:im[...,:3]*im[...,3:]+.75*(1-im[...,3:]))(paint(n,T,t,int(t*100),b,300)[0]) for t,b in((.05,0),(.3,0),(.45,.1),(.6,.1),(.8,.3))],1))
    W=np.concatenate([np.concatenate(rows[:4]),np.concatenate(rows[4:])],1);Image.fromarray((srgb(W)*255).astype(np.uint8)).save('/tmp/trees/leaves_single.png')
