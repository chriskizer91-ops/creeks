"""leaves.png / leaves_n.png : 8x4 tiles of leafy sprays drawn from real 3D leaves by a small z-buffer renderer (4x4 samples a pixel)."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import numpy as np, cv2, json, sys, math
from numba import njit
from scipy import ndimage as nd
from PIL import Image
import leaftex as L
from leaftex import lin,srgb
OUT=LW+'/assets/trees/';TILE=512;SS=4
TEX=[];TEXN=[];BANK={}
def bank(sp,turns,seed=0,brown=0.):
    key=(sp,tuple(turns),brown)
    if key in BANK: return BANK[key]
    ids=[]
    for i,t in enumerate(turns):
        im,n=L.paint(sp,L.template(sp,seed+i%3),t,seed*31+i,brown if np.isscalar(brown) else brown[i]);ids.append(len(TEX));TEX.append(im);TEXN.append(n)
    BANK[key]=ids;return ids
@njit(cache=True)
def raster(P,N,T,UV,TINT,TRI,TID,TR,tex,texn,W,H,col,nrm,zb,al):
    ts=tex.shape[1]
    for k in range(TRI.shape[0]):
        a,b,c=TRI[k];ax,ay,az=P[a];bx,by,bz=P[b];cx,cy,cz=P[c]
        ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if abs(ar)<1e-6: continue
        x0=max(0,int(min(ax,bx,cx)));x1=min(W-1,int(max(ax,bx,cx))+1);y0=max(0,int(min(ay,by,cy)));y1=min(H-1,int(max(ay,by,cy))+1)
        tid=TID[k];tr=TR[k]
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                px=x+.5;py=y+.5
                w0=((bx-px)*(cy-py)-(cx-px)*(by-py))/ar;w1=((cx-px)*(ay-py)-(ax-px)*(cy-py))/ar;w2=1-w0-w1
                if w0<-1e-6 or w1<-1e-6 or w2<-1e-6: continue
                z=w0*az+w1*bz+w2*cz
                if z<=zb[y,x]: continue
                nx=w0*N[a,0]+w1*N[b,0]+w2*N[c,0];ny=w0*N[a,1]+w1*N[b,1]+w2*N[c,1];nz=w0*N[a,2]+w1*N[b,2]+w2*N[c,2]
                if tid>=0:
                    u=(w0*UV[a,0]+w1*UV[b,0]+w2*UV[c,0])*ts-.5;v=(w0*UV[a,1]+w1*UV[b,1]+w2*UV[c,1])*ts-.5
                    iu=int(math.floor(u));iv=int(math.floor(v));fu=u-iu;fv=v-iv
                    if iu<0 or iv<0 or iu>=ts-1 or iv>=ts-1: continue
                    g00=(1-fu)*(1-fv);g10=fu*(1-fv);g01=(1-fu)*fv;g11=fu*fv
                    A=g00*tex[tid,iv,iu,3]+g10*tex[tid,iv,iu+1,3]+g01*tex[tid,iv+1,iu,3]+g11*tex[tid,iv+1,iu+1,3]
                    if A<.5: continue
                    tx=w0*T[a,0]+w1*T[b,0]+w2*T[c,0];ty=w0*T[a,1]+w1*T[b,1]+w2*T[c,1];tz=w0*T[a,2]+w1*T[b,2]+w2*T[c,2]
                    # bitangent = n x t
                    qx=ny*tz-nz*ty;qy=nz*tx-nx*tz;qz=nx*ty-ny*tx
                    m0=g00*texn[tid,iv,iu,0]+g10*texn[tid,iv,iu+1,0]+g01*texn[tid,iv+1,iu,0]+g11*texn[tid,iv+1,iu+1,0]
                    m1=g00*texn[tid,iv,iu,1]+g10*texn[tid,iv,iu+1,1]+g01*texn[tid,iv+1,iu,1]+g11*texn[tid,iv+1,iu+1,1]
                    th=g00*texn[tid,iv,iu,2]+g10*texn[tid,iv,iu+1,2]+g01*texn[tid,iv+1,iu,2]+g11*texn[tid,iv+1,iu+1,2]
                    s=1. if nz>=0 else -1.
                    nx=nx+tx*m0*s+qx*m1*s;ny=ny+ty*m0*s+qy*m1*s;nz=nz+tz*m0*s+qz*m1*s
                    for q in range(3): col[y,x,q]=(g00*tex[tid,iv,iu,q]+g10*tex[tid,iv,iu+1,q]+g01*tex[tid,iv+1,iu,q]+g11*tex[tid,iv+1,iu+1,q])*TINT[k,q]
                    if nz<0:   # paler underside
                        g=(col[y,x,0]+col[y,x,1]+col[y,x,2])/3
                        for q in range(3): col[y,x,q]=col[y,x,q]*.78+g*.22+.012
                    nrm[y,x,2]=th*tr
                else:
                    for q in range(3): col[y,x,q]=TINT[k,q]
                    nrm[y,x,2]=0
                if nz<0: nx=-nx;ny=-ny;nz=-nz
                l=math.sqrt(nx*nx+ny*ny+nz*nz)+1e-9
                nrm[y,x,0]=nx/l;nrm[y,x,1]=ny/l;zb[y,x]=z;al[y,x]=1.
norm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
class G:
    """a bag of triangles in metres: x right, y up the tile, z towards the eye"""
    def __init__(s,seed): s.r=np.random.default_rng(seed);s.P=[];s.N=[];s.T=[];s.U=[];s.I=[];s.C=[];s.D=[];s.R=[];s.n=0
    def add(s,P,N,T,U,I,C,D,R):
        s.P.append(P);s.N.append(N);s.T.append(T);s.U.append(U);s.I.append(I+s.n);s.C.append(np.tile(C,(len(I),1)));s.D.append(np.full(len(I),D));s.R.append(np.full(len(I),R));s.n+=len(P)
    def tube(s,pts,r0,r1,col,sides=6):
        pts=np.asarray(pts,float);n=len(pts);d=norm(np.gradient(pts,axis=0));u=norm(np.cross(d,[.13,.21,.97]));v=np.cross(u,d);a=np.arange(sides)/sides*2*np.pi
        r=np.linspace(r0,r1,n)[:,None,None];N=u[:,None]*np.cos(a)[None,:,None]+v[:,None]*np.sin(a)[None,:,None];P=pts[:,None]+N*r
        I=[];
        for i in range(n-1):
            for j in range(sides): k=(j+1)%sides;A,B,C,D=i*sides+j,i*sides+k,(i+1)*sides+j,(i+1)*sides+k;I+=[(A,B,C),(B,D,C)]
        P=P.reshape(-1,3);N=N.reshape(-1,3);s.add(P,N,N*0,np.zeros((len(P),2)),np.array(I),np.asarray(col)*(1+s.r.normal(0,.08)),-1,0)
    def leaf(s,sp,ids,at,d,up,ln,fold=.25,curl=.4,twist=0,wave=.03,pet=.0,petcol=None,roll=0):
        r=s.r;d=norm(np.asarray(d,float));sd=norm(np.cross(d,up));nr=np.cross(sd,d)
        if roll: sd,nr=sd*np.cos(roll)+nr*np.sin(roll),nr*np.cos(roll)-sd*np.sin(roll)
        at=np.asarray(at,float)
        if pet:
            b=at+d*pet*.96+nr*pet*.12;s.tube([at,at+d*pet*.5+nr*pet*.12,b],ln*.013,ln*.010,petcol if petcol is not None else lin([140,130,70]),4);at=b
        fr=L.fr(sp);na,nb=11,9;t=np.linspace(0,1,na);q=np.linspace(-1,1,nb)
        y=(1.0+(fr-1)/2)-t*fr            # leaf-lengths along the midrib for texture row t
        x=q*fr/2;Y,X=np.meshgrid(y,x,indexing='ij');ph=r.uniform(0,6.28,3)
        ang=curl*np.clip(Y,0,1.1);  # bending away along the length
        yy=np.where(curl!=0,np.sin(ang)/max(abs(curl),1e-3)*np.sign(curl),Y) if abs(curl)>.02 else Y
        zz=-(1-np.cos(ang))/curl if abs(curl)>.02 else Y*0
        yy=np.where(Y<0,Y,yy);zz=np.where(Y<0,0,zz)
        zc=np.abs(X)*fold*(1-.35*np.abs(X))+wave*np.sin(Y*7+ph[0]+X*3)*np.abs(X)*2+wave*np.sin(X*9+ph[1])
        tw=twist*Y;X2=X*np.cos(tw)-zc*np.sin(tw);Z2=X*np.sin(tw)+zc*np.cos(tw)
        # local frame turns with the curl
        ca,sa=np.cos(ang),np.sin(ang)
        PP=at+(sd*X2[...,None]+d*(yy+Z2*sa)[...,None]+nr*(zz+Z2*ca)[...,None])*ln
        du=np.gradient(PP,axis=1);dv=-np.gradient(PP,axis=0);N=norm(np.cross(du,dv));T=norm(du)
        U=np.stack(np.meshgrid(t,(q+1)/2,indexing='ij')[::-1],-1);idx=np.arange(na*nb).reshape(na,nb)
        A,B,C,D=idx[:-1,:-1].ravel(),idx[:-1,1:].ravel(),idx[1:,:-1].ravel(),idx[1:,1:].ravel();I=np.concatenate([np.stack([A,C,B],1),np.stack([B,C,D],1)])
        k=np.exp(r.normal(0,.13));h=r.normal(0,.07)
        s.add(PP.reshape(-1,3),N.reshape(-1,3),T.reshape(-1,3),U.reshape(-1,2),I,np.array([k*(1+h),k,k*(1-h)]),ids[r.integers(len(ids))],1)
    def ball(s,c,rad,col):
        a=np.linspace(0,2*np.pi,11)[:-1];b=np.linspace(0,np.pi,7);N=np.array([[np.sin(j)*np.cos(i),np.cos(j),np.sin(j)*np.sin(i)] for j in b for i in a]);I=[]
        for j in range(6):
            for i in range(10): k=(i+1)%10;A,B,C,D=j*10+i,j*10+k,(j+1)*10+i,(j+1)*10+k;I+=[(A,B,C),(B,D,C)]
        s.add(np.asarray(c)+N*rad,N,N*0,np.zeros((70,2)),np.array(I),np.asarray(col),-1,0)
    def merge(s,o,M,off,k=1.,tint=1.):
        P,N,T,U,I,C,D,R=o.arr();s.P.append(P@M.T*k+off);s.N.append(N@M.T);s.T.append(T@M.T);s.U.append(U);s.I.append(I+s.n);s.C.append(C*tint);s.D.append(D);s.R.append(R);s.n+=len(P)
    def arr(s): return [np.concatenate(x) for x in(s.P,s.N,s.T,s.U,s.I,s.C,s.D,s.R)]
def rotz(a): c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1.]])
def roty(a): c,s=np.cos(a),np.sin(a);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rotx(a): c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def bez(a,d,L_,bend,r,n=8,jag=.0):
    """a crooked shoot from a, starting in direction d, bending by vector bend; returns points"""
    p=[np.asarray(a,float)];d=norm(np.asarray(d,float))
    for i in range(n): d=norm(d+np.asarray(bend)/n+r.normal(0,jag,3));p.append(p[-1]+d*L_/n)
    return np.array(p)
at=lambda P,t:np.array([np.interp(t,np.linspace(0,1,len(P)),P[:,i]) for i in range(3)])
def dirat(P,t): return norm(at(P,min(1,t+.06))-at(P,max(0,t-.06)))
TW=dict(syc=lin([128,112,84]),pec=lin([112,100,84]),elm=lin([104,88,72]),oak=lin([98,80,66]),cot=lin([140,124,88]),wil=lin([148,126,70]),dog=lin([118,72,58]),pos=lin([134,128,116]))
def shoots(g,P,n,L0,L1,ang,col,r0,r1,t0=.18,t1=.92,bend=(0,.35,0),jag=.12,zf=.5):
    """side shoots left and right in turn along stem P"""
    out=[]
    for i in range(n):
        t=t0+(t1-t0)*(i+g.r.uniform(-.25,.25))/max(1,n-1);t=min(max(t,.05),.98);sg=1 if i%2 else -1;d=dirat(P,t);a=ang*g.r.uniform(.8,1.2)*sg
        v=rotz(a)@d;v[2]+=g.r.normal(0,zf);ln=(L0+(L1-L0)*(t-t0)/(t1-t0+1e-6))*g.r.uniform(.8,1.2);Q=bez(at(P,t),v,ln,bend,g.r,7,jag);g.tube(Q,r0,r1,col);out.append(Q)
    return out
# ------------ the sprays
def sycamore(seed,turns,n=15,br=0.):
    g=G(seed);r=g.r;ids=bank('sycamore',turns,1,br);c=TW['syc'];P=bez([0,0,0],[r.normal(0,.1),1,0],.62,[r.normal(0,.3),0,0],r,9,.09);g.tube(P,.0055,.002,c)
    Q=[(P,0.22)]+[(q,.25) for q in shoots(g,P,4,.32,.2,.75,c,.0032,.0016,.22,.75)]
    k=0
    for S_,t0 in Q:
        m=5 if S_ is P else 3
        for i in range(m):
            t=t0+(1-t0)*i/(m-1);sg=1 if (i+k)%2 else -1;d=dirat(S_,t);v=rotz(sg*(1.0 if t<.98 else .1)*r.uniform(.6,1.2))@d;v=v+np.array([0,-.25,r.normal(.15,.35)])
            g.leaf('sycamore',ids,at(S_,t),v,norm([r.normal(0,.35),r.normal(.15,.4),1]),r.uniform(.105,.15)*(1.1-.35*t),r.uniform(.05,.35),r.uniform(-.2,.9),r.normal(0,.3),.035,.055*r.uniform(.7,1.3))
            k+=1
    return g
def pecan(seed,turns,br=0.,n=6):
    g=G(seed);r=g.r;ids=bank('pecan',turns,2,br);c=TW['pec'];P=bez([0,0,0],[r.normal(0,.08),1,0],.46,[r.normal(0,.3),0,0],r,8,.09);g.tube(P,.006,.003,c);rc=lin([134,126,66])
    for i in range(n):
        t=.25+.75*i/(n-1);sg=1 if i%2 else -1;d=rotz(sg*(1.05-.85*(t>.97))*r.uniform(.75,1.1))@dirat(P,t);d[2]+=r.normal(.1,.3);R_=bez(at(P,t),d,r.uniform(.28,.38),[sg*.15,-.75*r.uniform(.5,1.2),r.normal(0,.2)],r,10,.03);g.tube(R_,.0016,.0008,rc,4)
        m=r.integers(5,7)
        for j in range(m):
            u=.22+.74*j/(m-1);dd=dirat(R_,u);ln=.115*(1-abs(u-.62)*.6)*r.uniform(.9,1.1)
            for q in(1,-1):
                v=rotz(q*r.uniform(.8,1.15))@dd;v+=np.array([0,-.25,r.normal(0,.22)]);g.leaf('pecan',ids,at(R_,u),v,norm([r.normal(0,.4),r.normal(.1,.35),1]),ln,.3,r.uniform(.1,.8),r.normal(0,.3),.02,.004)
        g.leaf('pecan',ids,R_[-1],dirat(R_,1),norm([r.normal(0,.3),.1,1]),.11,.3,.5,0,.02,.01)
    return g
def elm(seed,turns,br=0.,dens=1.):
    g=G(seed);r=g.r;ids=bank('elm',turns,3,br);c=TW['elm'];P=bez([0,0,0],[r.normal(0,.1),1,0],.5,[r.normal(0,.5),0,0],r,10,.10);g.tube(P,.0042,.0012,c)
    Q=shoots(g,P,9,.26,.13,.85,c,.0022,.0008,.12,.93,jag=.13);Q2=[];[Q2.extend(shoots(g,q,3,.11,.08,.8,c,.0012,.0006,.25,.8)) for q in Q[:6]]
    for S_ in [P]+Q+Q2:
        l=np.linalg.norm(np.diff(S_,axis=0),axis=1).sum();m=max(3,int(l/.021*dens))
        for i in range(m):
            t=.15+.85*i/(m-1);sg=1 if i%2 else -1;v=rotz(sg*r.uniform(.6,1.05)*(t<.97))@dirat(S_,t);v[2]+=r.normal(.05,.35)
            if r.random()<.1: continue
            g.leaf('elm',ids,at(S_,t),v,norm([r.normal(0,.45),r.normal(.15,.45),1]),r.uniform(.034,.05),.35,r.uniform(-.1,.7),r.normal(0,.3),.02,.003)
    return g
def redoak(seed,turns,br=0.):
    g=G(seed);r=g.r;ids=bank('redoak',turns,4,br);c=TW['oak'];P=bez([0,0,0],[r.normal(0,.1),1,0],.44,[r.normal(0,.3),0,0],r,8,.11);g.tube(P,.0055,.0022,c)
    for S_ in [P]+shoots(g,P,4,.24,.15,.8,c,.003,.0018,.25,.8):
        m=7 if S_ is P else 5
        for i in range(m):
            t=.35+.65*(i/(m-1))**.7;v=rotz((i-(m-1)/2)/m*2.5*r.uniform(.7,1.2)+r.normal(0,.2))@dirat(S_,t);v+=np.array([0,-.2,r.normal(.1,.35)])
            g.leaf('redoak',ids,at(S_,t),v,norm([r.normal(0,.4),r.normal(.1,.4),1]),r.uniform(.11,.15),r.uniform(.1,.4),r.uniform(-.2,.8),r.normal(0,.35),.03,.03*r.uniform(.8,1.3))
    return g
def cottonwood(seed,turns,br=0.):
    g=G(seed);r=g.r;ids=bank('cottonwood',turns,5,br);c=TW['cot'];P=bez([0,0,0],[r.normal(0,.1),1,0],.48,[r.normal(0,.3),0,0],r,8,.08);g.tube(P,.0055,.002,c)
    for S_ in [P]+shoots(g,P,5,.26,.14,.75,c,.003,.0014,.2,.85):
        m=8 if S_ is P else 5
        for i in range(m):
            t=.25+.75*i/(m-1);sg=1 if i%2 else -1;v=rotz(sg*r.uniform(.5,1.3))@dirat(S_,t);v+=np.array([0,-.65,r.normal(.1,.4)]);
            g.leaf('cottonwood',ids,at(S_,t),v,norm([r.normal(0,.5),r.normal(.1,.4),1]),r.uniform(.07,.095),r.uniform(.05,.35),r.uniform(-.2,.5),r.normal(0,.4),.02,.05*r.uniform(.8,1.4),lin([176,160,80]))
    return g
def willow(seed,turns,br=0.):
    g=G(seed);r=g.r;ids=bank('willow',turns,6,br);c=TW['wil'];P=bez([0,0,0],[r.normal(0,.12),1,0],.62,[r.normal(0,.35),0,0],r,10,.05);g.tube(P,.0032,.001,c)
    for S_ in [P]+shoots(g,P,5,.36,.18,.42,c,.0018,.0008,.12,.75,bend=(0,.5,0),jag=.04):
        l=np.linalg.norm(np.diff(S_,axis=0),axis=1).sum();m=int(l/.034)
        for i in range(m):
            t=.1+.9*i/(m-1);sg=1 if i%2 else -1;v=rotz(sg*r.uniform(.3,.75)*(t<.98))@dirat(S_,t);v[2]+=r.normal(.05,.3)
            g.leaf('willow',ids,at(S_,t),v,norm([r.normal(0,.6),r.normal(0,.5),1]),r.uniform(.075,.115),.3,r.uniform(-.3,.6),r.normal(0,.8),.01,.006)
    return g
def cedar(seed,tone):
    """red cedar: flat-topped feathery fans of scale-covered cords"""
    g=G(seed);r=g.r;cols=[lin(x) for x in tone]
    def cord(P,r0,r1,lev):
        cc=cols[r.integers(len(cols))]*np.exp(r.normal(0,.16));n=len(P)
        # beaded: scales as little swellings
        m=max(4,int(np.linalg.norm(np.diff(P,axis=0),axis=1).sum()/.0042));t=np.linspace(0,1,m);Q=np.stack([np.interp(t,np.linspace(0,1,n),P[:,i]) for i in range(3)],1)
        d=norm(np.gradient(Q,axis=0));u=norm(np.cross(d,[.13,.21,.97]));v=np.cross(u,d);a=np.arange(5)/5*2*np.pi
        R_=(r0+(r1-r0)*t)*(1+.28*np.where(np.arange(m)%2,1,-1));N=u[:,None]*np.cos(a)[None,:,None]+v[:,None]*np.sin(a)[None,:,None];I=[]
        for i in range(m-1):
            for j in range(5): k=(j+1)%5;I+=[(i*5+j,i*5+k,(i+1)*5+j),(i*5+k,(i+1)*5+k,(i+1)*5+j)]
        s0=len(g.D);g.add((Q[:,None]+N*R_[:,None,None]).reshape(-1,3),norm(N+.35*d[:,None]).reshape(-1,3),0*N.reshape(-1,3),np.zeros((m*5,2)),np.array(I),cc,-2,0.0)
        g.C[-1]=g.C[-1]*(.82+.3*np.repeat(np.repeat(np.arange(m-1)%2,5),2))[:,None]
    P=bez([0,0,0],[r.normal(0,.1),1,0],.46,[r.normal(0,.3),0,0],r,9,.07);g.tube(P,.0042,.0014,lin([112,78,56]))
    for Q in shoots(g,P,11,.27,.10,.72,lin([112,80,58]),.0022,.001,.08,.95,bend=(0,.5,0),jag=.08):
        for q in shoots(G2(g),Q,9,.105,.05,.6,cols[0],.0018,.001,.12,.97,bend=(0,.3,0),jag=.08,zf=.45):
            cord(q,.0023,.0014,1)
            for w in shoots(G2(g),q,6,.045,.022,.6,cols[0],.001,.001,.15,.95,bend=(0,.3,0),jag=.06,zf=.4): cord(w,.0020,.0012,2)
    return g
class G2:        # shoots without drawing the stems
    def __init__(s,g): s.r=g.r
    def tube(s,*a,**k): pass
def dogwood(seed,turns,br=0.):
    g=G(seed);r=g.r;ids=bank('dogwood',turns,7,br);c=TW['dog'];P=bez([0,0,0],[r.normal(0,.1),1,0],.4,[r.normal(0,.35),0,0],r,8,.07);g.tube(P,.0036,.0014,c)
    for S_ in [P]+shoots(g,P,6,.2,.12,.75,c,.0022,.001,.2,.85):
        m=5 if S_ is P else 3
        for i in range(m):
            t=.3+.7*i/(m-1)
            for q in(1,-1):
                v=rotz(q*r.uniform(.7,1.1)*(1 if t<.98 else .5))@dirat(S_,t);v+=np.array([0,-.2,r.normal(.05,.3)]);g.leaf('dogwood',ids,at(S_,t),v,norm([r.normal(0,.4),r.normal(.15,.4),1]),r.uniform(.055,.08),r.uniform(.15,.45),r.uniform(.1,.9),r.normal(0,.3),.02,.008,lin([130,84,66]))
    return g
def possum(seed,turns,nl=.35,berries=1.):
    g=G(seed);r=g.r;ids=bank('possum',turns,8,.1);c=TW['pos'];P=bez([0,0,0],[r.normal(0,.1),1,0],.44,[r.normal(0,.35),0,0],r,9,.09);g.tube(P,.0042,.0015,c)
    S1=shoots(g,P,8,.24,.14,.85,c,.0024,.001,.12,.92,jag=.1);S2=[];[S2.extend(shoots(g,q,3,.10,.07,.85,c,.0014,.0007,.25,.8)) for q in S1]
    for S_ in [P]+S1+S2:
        l=np.linalg.norm(np.diff(S_,axis=0),axis=1).sum()
        for i in range(int(l/.017)):
            t=r.uniform(.12,1);p=at(S_,t);d=dirat(S_,t)
            if r.random()<.42*berries:
                for _ in range(r.integers(1,4)): o=norm(r.normal(0,1,3))*np.array([1,1,.8]);g.ball(p+o*.0095+[0,-.002,.003],r.uniform(.0042,.0052),lin([176,36,26])*np.exp(r.normal(0,.18)))
            if r.random()<nl: v=rotz(r.choice([1,-1])*r.uniform(.5,1.1))@d;v[2]+=r.normal(.1,.3);g.leaf('possum',ids,p,v,norm([r.normal(0,.4),r.normal(.1,.4),1]),r.uniform(.035,.052),.3,r.uniform(0,.6),0,.02,.005)
    return g
def bare(seed,c):
    g=G(seed);r=g.r;P=bez([0,0,0],[r.normal(0,.1),1,0],.55,[r.normal(0,.4),0,0],r,11,.10);g.tube(P,.0055,.0012,c)
    for q in shoots(g,P,9,.34,.15,.7,c,.0028,.0009,.12,.93,jag=.10):
        for w in shoots(g,q,6,.15,.08,.7,c,.0016,.0007,.2,.93,jag=.10):
            shoots(g,w,3,.06,.04,.7,c,.001,.0006,.3,.9,jag=.08)
            g.tube([w[-1],w[-1]+.006*norm(w[-1]-w[-2])],.0014,.0005,c)
    return g
def rootlets(seed):
    """hair roots washed out of a bank: a few crooked strings with finer ones off them"""
    g=G(seed);r=g.r
    for i in range(8):
        c=lin([[112,84,62],[92,68,50],[128,102,78]][i%3])*np.exp(r.normal(0,.14));x=r.normal(0,.05);P=bez([x*.5,0,r.normal(0,.02)],[x*8+r.normal(0,.3),1,r.normal(0,.2)],r.uniform(.28,.62),[-x*4,.7,0],r,16,.20);g.tube(P,r.uniform(.0020,.0042),.0007,c,5)
        for q in shoots(g,P,6,.16,.08,.6,c,.0012,.0005,.2,.95,bend=(0,.9,0),jag=.24,zf=.3): shoots(g,q,2,.07,.04,.6,c,.0007,.0004,.3,.9,bend=(0,.7,0),jag=.2)
    return g
def far(seed,make,n=9,spread=1.15,k=(.62,.85),reach=.42):
    """a dense clump: many sprays fanned out from one stalk"""
    g=G(seed);r=g.r;c=lin([110,96,78]);g.tube(bez([0,0,0],[0,1,0],.45,[0,0,0],r,6,.05),.007,.004,c)
    for i in range(n):
        a=spread*(2*(i+.5)/n-1)*(1 if i%2 else .9)+r.normal(0,.08);h=.06+reach*abs(np.cos(a))*((i*7)%n)/n;o=make(seed*17+i)
        g.merge(o,rotz(-a)@roty(r.uniform(-.5,.5))@rotx(r.uniform(-.35,.35)),np.array([0,h,r.uniform(-.10,.10)]),r.uniform(*k))
    return g
def multi(seed,make,n,spread,k=(.85,1.),low=.13,yz=.45):
    """a fuller spray: two to five shoots sharing one stalk"""
    g=G(seed);r=g.r;g.tube([[0,0,0],[.004,low*.5,.003],[0,low,0]],.0062,.0048,lin([112,96,78]))
    for i in range(n):
        a=0 if n==1 else spread*(2*i/(n-1)-1)+r.normal(0,.05);o=make(seed*13+i);P=np.concatenate(o.P);b=np.arctan2(P[:,0].mean(),P[:,1].mean())
        g.merge(o,rotz(b-a)@roty(r.uniform(-yz,yz)+(np.pi if i%2 else 0)*0),np.array([0,low*(1-abs(a)/(spread+1e-6)),(i%3-1)*.03]),r.uniform(*k)*(1-.12*abs(a)))
    return g
def fallen():
    g=G(77);r=g.r;px=1/TILE;specs=[('sycamore',.52,0),('pecan',.62,0),('elm',.5,0),('redoak',.56,0),('cottonwood',.5,0),('willow',.45,0),('sycamore',.9,.3),('redoak',.97,.3)]
    ln=[.128,.185,.15,.185,.165,.20,.128,.185]
    for i,(sp,t,b) in enumerate(specs):
        ids=bank(sp,[t],20+i,b);cx=((i%4)+.5)/4-.5;cy=1-((i//4)+.5)/2;l=ln[i];pt=.03 if sp!='willow' else .012
        g.leaf(sp,ids,[cx,cy-l/2-pt*.4,0],[r.normal(0,.04),1,0],[0,0,1],l,.12 if i<6 else .3,.25 if i<6 else .6,.1,.035,pt)
    return g
def draw(g,fit=True,seedz=0):
    P,N,T,U,I,C,D,R=g.arr();P=P.copy()
    if fit:                       # turn it upright so left and right balance
        for _ in range(6):
            x0,x1=np.percentile(P[:,0],[.5,99.5]);b=np.arctan2((x0+x1)/2,np.percentile(P[:,1],70));M=rotz(b);P=P@M.T;N=N@M.T;T=T@M.T
    x0,x1,y0,y1=P[:,0].min(),P[:,0].max(),P[:,1].min(),P[:,1].max()
    if fit: 
        # texture margins of leaves are empty, so measure by a first quick draw at low size
        s=min((TILE/2-9)/max(-x0,x1),(TILE-16)/(y1-y0))
        for _ in range(2):
            a=_draw(P,N,T,U,I,C,D,R,s,y0,1)[3];ys,xs=np.nonzero(a>0);s*=min((TILE/2-9)/max(256-xs.min(),xs.max()-255),(TILE-17)/(TILE-8-ys.min()))
    else: s=TILE;y0=0
    col,nr,z,al=_draw(P,N,T,U,I,C,D,R,s,y0,SS)
    # crevice darkening where something lies closely above
    zz=np.where(al>0,z,-1e3);w=al;f=16
    zs=cv2.resize(np.where(al>0,z,0).astype(np.float32),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA);ws=cv2.resize(w,None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA)
    zg=cv2.GaussianBlur(zs,(0,0),7)/(cv2.GaussianBlur(ws,(0,0),7)+1e-4);zg=cv2.resize(zg,(z.shape[1],z.shape[0]),interpolation=cv2.INTER_LINEAR)
    ao=np.clip(1-np.clip((zg-z)/(26*SS),0,1)*.42,.55,1);col*=ao[...,None]
    ds=lambda x:cv2.resize(x,(TILE,TILE),interpolation=cv2.INTER_AREA);A=ds(al);cc=ds(col*al[...,None])/(A[...,None]+1e-6);nn=ds(nr*al[...,None])/(A[...,None]+1e-6)
    lum=(cc@np.array([.2126,.7152,.0722]))[...,None];cc=cc*.86+lum*.14*np.array([1.06,1.,.86])      # calmer, more olive and ochre than pure pigment
    return cc,nn,A,TILE/s
def _draw(P,N,T,U,I,C,D,R,s,y0,ss):
    W=TILE*ss;q=np.stack([(P[:,0]*s+TILE/2)*ss,(TILE-8-(P[:,1]-y0)*s)*ss if y0 is not None else 0,P[:,2]*s*ss],1).astype(np.float64)
    if y0==0 and s==TILE: q[:,1]=(TILE-P[:,1]*s)*ss
    col=np.zeros((W,W,3),np.float32);nr=np.zeros((W,W,3),np.float32);z=np.full((W,W),-1e6,np.float32);al=np.zeros((W,W),np.float32)
    raster(q,N,T,U,C,I.astype(np.int64),D.astype(np.int64),R.astype(float),TXA,TXN,W,W,col,nr,z,al);return col,nr,z,al
def bleed(c,A,passes=1):
    ind=nd.distance_transform_edt(A<.35,return_distances=False,return_indices=True);f=c[ind[0],ind[1]];b=cv2.GaussianBlur(f,(0,0),5);d=nd.distance_transform_edt(A<.05)
    k=np.clip((d-4)/14,0,1)[...,None];return f*(1-k)+b*k
CG=[[92,104,60],[78,94,54],[104,108,62],[70,86,52]];CB=[[104,102,60],[118,100,58],[86,92,54],[92,98,58]]
JOBS=[ # name, builder
 ('sycamore_0',lambda:multi(11,lambda s:sycamore(s,(.12,.2,.28,.35,.46,.22)),3,.6)),('sycamore_1',lambda:multi(12,lambda s:sycamore(s,(.28,.4,.46,.55,.34,.6),br=.05),3,.6)),('sycamore_2',lambda:multi(14,lambda s:sycamore(s,(.45,.58,.70,.38,.55,.78),br=.1),3,.52)),
 ('pecan_0',lambda:multi(21,lambda s:pecan(s,(.08,.16,.24,.2,.3)),3,.6)),('pecan_1',lambda:multi(22,lambda s:pecan(s,(.25,.36,.45,.32,.5),.05),3,.6)),('pecan_2',lambda:multi(23,lambda s:pecan(s,(.42,.52,.6,.36,.66),.1),3,.5)),
 ('elm_0',lambda:multi(31,lambda s:elm(s,(.08,.18,.26,.32)),3,.6)),('elm_1',lambda:multi(32,lambda s:elm(s,(.28,.4,.48,.2,.55)),3,.6)),
 ('elm_2',lambda:multi(33,lambda s:elm(s,(.48,.6,.66,.4,.72),.08,.9),3,.5)),('redoak_0',lambda:multi(41,lambda s:redoak(s,(.1,.2,.3,.16,.4)),3,.5)),('redoak_1',lambda:multi(42,lambda s:redoak(s,(.35,.48,.55,.42,.6)),3,.6)),('redoak_2',lambda:multi(43,lambda s:redoak(s,(.55,.66,.72,.8,.6),.06),3,.5)),
 ('cottonwood_0',lambda:multi(51,lambda s:cottonwood(s,(.3,.42,.5,.2,.55)),3,.52)),('cottonwood_1',lambda:multi(52,lambda s:cottonwood(s,(.5,.58,.66,.46,.72),.06),3,.52)),('willow_0',lambda:multi(61,lambda s:willow(s,(.12,.2,.3,.36)),6,.62)),('willow_1',lambda:multi(62,lambda s:willow(s,(.3,.42,.5,.24,.58)),6,.62)),
 ('cedar_0',lambda:multi(71,lambda s:cedar(s,CG),3,.52)),('cedar_1',lambda:multi(72,lambda s:cedar(s,CB),3,.52)),('dogwood_0',lambda:multi(81,lambda s:dogwood(s,(.12,.22,.35,.42,.3)),3,.52)),('dogwood_1',lambda:multi(84,lambda s:dogwood(s,(.45,.55,.65,.72,.35)),3,.52)),
 ('possumhaw_0',lambda:multi(83,lambda s:possum(s,(.3,.45,.55,.65),.10,1.15),3,.5)),('bare_0',lambda:multi(91,lambda s:bare(s,lin([120,106,90])),3,.6)),('bare_1',lambda:multi(92,lambda s:bare(s,lin([142,130,112])),3,.5)),('rootlets',lambda:rootlets(95)),
 ('far_sycamore',lambda:far(101,lambda s:sycamore(s,(.12,.28,.4,.46,.55,.34)),14)),('far_pecan',lambda:far(102,lambda s:pecan(s,(.16,.25,.36,.45,.3)),15)),('far_elm',lambda:far(103,lambda s:elm(s,(.18,.28,.4,.5),0.,1.),14)),
 ('far_redoak',lambda:far(104,lambda s:redoak(s,(.2,.35,.48,.6,.7,.55)),13)),('far_cottonwood',lambda:far(105,lambda s:cottonwood(s,(.4,.5,.58,.3,.66)),14)),('far_willow',lambda:far(106,lambda s:willow(s,(.12,.24,.36,.5)),26,.85)),
 ('far_cedar',lambda:far(107,lambda s:cedar(s,CG+CB[:2]),12,.75,(.75,1.),.6)),('fallen',fallen)]
if __name__=='__main__':
    import os;os.makedirs(OUT,exist_ok=True)
    only=sys.argv[1:];A8=np.zeros((2048,4096,4),np.uint8);N8=np.zeros((2048,4096,3),np.uint8);info={}
    if only and os.path.exists('/tmp/trees/atl.npz'): z=np.load('/tmp/trees/atl.npz');A8=z['a'].copy();N8=z['n'].copy();info=json.load(open(OUT+'atlas.json'))['tiles']
    for i,(nm,f) in enumerate(JOBS):
        if only and not any(o in nm for o in only): continue
        g=f();TXA=np.array(TEX or [np.zeros((384,384,4),np.float32)]);TXN=np.array(TEXN or [np.zeros((384,384,3),np.float32)])
        c,n,A,m=draw(g,nm!='fallen');c=bleed(c,A);n=bleed(n,A)
        y,x=(i//8)*512,(i%8)*512;A8[y:y+512,x:x+512,:3]=np.round(srgb(c)*255);A8[y:y+512,x:x+512,3]=np.round(A*255)
        N8[y:y+512,x:x+512]=np.round(np.clip(np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,n[...,2]]),0,1)*255)
        cv=float(A.mean());mean=[float(v) for v in (c*A[...,None]).sum((0,1))/A.sum()]
        info[nm]=dict(index=i,col=i%8,row=i//8,metres=round(m,3) if nm!='fallen' else None,cover=round(cv,3),mean_linear=[round(v,4) for v in mean]);print(nm,round(m,2),'cover %.2f'%cv,np.round(srgb(np.array(mean))*255).astype(int),flush=True)
        TEX.clear();TEXN.clear();BANK.clear()
    np.savez('/tmp/trees/atl.npz',a=A8,n=N8);Image.fromarray(A8,'RGBA').save(OUT+'leaves.png');Image.fromarray(N8).save(OUT+'leaves_n.png')
    json.dump(dict(size=[4096,2048],tile=512,grid=[8,4],stalk=[256,504],tiles=info),open(OUT+'atlas.json','w'),indent=1)
    a=A8.astype(np.float32);k=a[...,3:]/255;bg=np.array([150,180,215.]);Image.fromarray((a[...,:3]*k+bg*(1-k)).astype(np.uint8)).resize((2048,1024),Image.LANCZOS).save('/tmp/trees/atlas_view.png')
