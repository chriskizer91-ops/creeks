import numpy as np
from numba import njit
from scipy.ndimage import map_coordinates,gaussian_filter
norm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
class Mesh:
    def __init__(s): s.P=[];s.U=[];s.E=[];s.I=[];s.n=0;s.N=[];s.K=[]
    def add(s,P,U,E,I,N=None,K=None):
        s.P.append(np.asarray(P,float));s.U.append(np.asarray(U,float));s.E.append(np.asarray(E,float));s.I.append(np.asarray(I,int)+s.n);s.N.append(np.zeros((len(P),3)) if N is None else N);k=s.n;s.n+=len(P);return k
    def arr(s): return [np.concatenate(x) for x in(s.P,s.N,s.U,s.E,s.I)] if s.n else None
def zipper(a0,na,b0,nb):
    """join two rings (na+1 and nb+1 points, last = seam copy of the first) that may have different numbers of sides"""
    I=[];i=j=0
    while i<na or j<nb:
        if j>=nb or (i<na and (i+1)/na<=(j+1)/nb+1e-9): I.append((a0+i,a0+i+1,b0+j));i+=1
        else: I.append((a0+i,b0+j+1,b0+j));j+=1
    return I
def frames(P):
    d=norm(np.gradient(P,axis=0));a=norm(np.cross(np.array([0,0,-1.]) if abs(d[0][2])<.9 else np.array([1.,0,0]),d[0]));A=[]
    for i in range(len(P)): a=norm(a-d[i]*(a@d[i]));A.append(a)
    A=np.array(A);return d,A,np.cross(d,A)
def tube(M,P,R,sides,bark,flex,phase,lobe=None,rep=None,cap=False,v0=0.,vmin=.35,vmax=2.6,sky=255.):
    """P centre line, R radius per ring, sides per ring. lobe(phi,k)-> radius factor. u runs to the right seen from outside, v downward"""
    d,A,B=frames(P);n=len(P);rep=rep or max(1,int(round(2*np.pi*R[:max(1,n//2)].mean()/1.1)));rate=np.clip(1/(2*np.pi*np.maximum(R,.004)/1.1/rep),vmin,vmax)
    seg=np.r_[0,np.linalg.norm(np.diff(P,axis=0),axis=1)];s=np.cumsum(seg*rate);v=np.ceil(s[-1])+v0-s;I=[];X=[];U=[];E=[];st=[];c=0
    for i in range(n):
        k=sides[i];phi=np.arange(k+1)/k*2*np.pi;f=lobe(phi,i) if lobe is not None else 1.
        X.append(P[i]+(A[i]*np.cos(phi)[:,None]+B[i]*np.sin(phi)[:,None])*(R[i]*f*np.ones(k+1))[:,None]);U.append(np.stack([np.arange(k+1)/k*rep+(.23 if bark==0 else .06)*v[i],np.full(k+1,v[i])],1));E.append(np.tile([flex[i]*255,phase,sky,bark],(k+1,1)));st.append(c);c+=k+1
        if i: I+=zipper(st[i-1],sides[i-1],st[i],k)
    X=np.concatenate(X);U=np.concatenate(U);E=np.concatenate(E)
    if cap:
        k=sides[-1];X=np.vstack([X,P[-1]+d[-1]*R[-1]*.25]);U=np.vstack([U,[rep*.5,v[-1]-.05]]);E=np.vstack([E,E[-1]]);I+=[(st[-1]+j,st[-1]+j+1,c) for j in range(k)]
    M.add(X,U,E,np.array(I));return X
def smooth_normals(P,I):
    fn=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]);q=np.round(P*2e4).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.ravel();N=np.zeros((inv.max()+1,3))
    for k in range(3): np.add.at(N,inv[I[:,k]],fn)
    return norm(N[inv])
# ---------- how much sky a point sees through the crown
def sphere(n):
    i=np.arange(n)+.5;y=1-2*i/n;a=i*2.399963;q=np.sqrt(1-y*y);return np.stack([q*np.cos(a),y,q*np.sin(a)],1)
class Crown:
    def __init__(s,pos,area,cell):
        lo=pos.min(0)-cell*3;hi=pos.max(0)+cell*3;s.lo=lo;s.c=cell;sh=np.ceil((hi-lo)/cell).astype(int)+1;g=np.zeros(sh);q=np.round((pos-lo)/cell).astype(int);np.add.at(g,tuple(q.T),area/cell**3);s.g=gaussian_filter(g,.8);s.L=np.linalg.norm(hi-lo)
    def see(s,P,N=None,k=.5,nd=56,skip=.8):
        D=sphere(nd*2);D=D[D[:,1]>-.12];w=.25+np.clip(D[:,1],0,1);ds=s.c*.9;m=int(min(s.L,14)/ds)+1;T=np.zeros(len(P));W=np.zeros(len(P))
        for d,ww in zip(D,w):
            tau=np.zeros(len(P))
            for i in range(m):
                q=((P+d*(skip*s.c+i*ds)-s.lo)/s.c).T;tau+=map_coordinates(s.g,q,order=1,mode='constant',cval=0)*ds
            a=ww*(np.ones(len(P)) if N is None else np.clip(N@d*.75+.35,0,1));T+=a*np.exp(-k*tau);W+=ww if N is None else a
        return T/(W+1e-9)
UPV=np.array([0,1.,0])
@njit(cache=True)
def cover_raster(P,UV,I,atl,W,x0,y0,s,out,col):
    H=out.shape[0];th,tw=atl.shape[:2];z=np.full((H,W),-1e9)
    for t in range(I.shape[0]):
        a,b,c=I[t];ax=(P[a,0]-x0)*s;ay=(P[a,1]-y0)*s;bx=(P[b,0]-x0)*s;by=(P[b,1]-y0)*s;cx=(P[c,0]-x0)*s;cy=(P[c,1]-y0)*s;ar=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if abs(ar)<1e-9: continue
        for y in range(max(0,int(min(ay,by,cy))),min(H-1,int(max(ay,by,cy))+1)+1):
            for x in range(max(0,int(min(ax,bx,cx))),min(W-1,int(max(ax,bx,cx))+1)+1):
                px=x+.5;py=y+.5;w0=((bx-px)*(cy-py)-(cx-px)*(by-py))/ar;w1=((cx-px)*(ay-py)-(ax-px)*(cy-py))/ar;w2=1-w0-w1
                if w0<0 or w1<0 or w2<0: continue
                zz=w0*P[a,2]+w1*P[b,2]+w2*P[c,2]
                if zz<=z[y,x]: continue
                u=int((w0*UV[a,0]+w1*UV[b,0]+w2*UV[c,0])*tw);v=int((w0*UV[a,1]+w1*UV[b,1]+w2*UV[c,1])*th)
                if u<0 or v<0 or u>=tw or v>=th or atl[v,u,3]<128: continue
                z[y,x]=zz;out[y,x]=1;col[y,x,0]=atl[v,u,0];col[y,x,1]=atl[v,u,1];col[y,x,2]=atl[v,u,2]
VIEWS=[(0,0),(1.57,0),(.8,0),(2.4,0),(0,1.57)]
def coverage(P,UV,I,atl,box,px=150):
    """share of the crown's own outline box that is leaf, over 4 side views and one from below; and mean colour"""
    f=[];cc=[]
    for az,el in VIEWS:
        c,s=np.cos(az),np.sin(az);R=np.array([[c,0,s],[0,1,0],[-s,0,c]])
        if el: R=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)@R
        Q=P@R.T;b=box@R.T;lo=b.min(0);hi=b.max(0);s_=px/(hi[1]-lo[1]);W=int((hi[0]-lo[0])*s_)+1;out=np.zeros((px,W));col=np.zeros((px,W,3));cover_raster(Q,UV,I,atl,W,lo[0],lo[1],s_,out,col);f.append(out.mean());cc.append(col[out>0].mean(0) if out.any() else np.zeros(3))
    return np.array(f),np.mean(cc,0)
