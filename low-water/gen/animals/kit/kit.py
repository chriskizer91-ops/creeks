"""LOW WATER animals kit: implicit sculpting, retopo, bake, paint helpers, skeletons and clips.
Facing -Z, +X is the animal's right, Y up. Half models live on x>=0 and are mirrored (sharing the texture)."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import os, ctypes, json, subprocess, numpy as np, time
from numpy.ctypeslib import ndpointer
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); TMP='/tmp/animals'; OUT=LW+'/assets/animals'
os.makedirs(TMP,exist_ok=True)
SS=int(os.environ.get("SS","2"))
SO=TMP+'/libsculpt.so'
if not os.path.exists(SO) or os.path.getmtime(SO)<os.path.getmtime(HERE+'/sculpt.c'):
    subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-fopenmp','-shared','-fPIC',HERE+'/sculpt.c','-o',SO,'-lm'])
C=ctypes.CDLL(SO)
def f32(a): return np.ascontiguousarray(a,dtype=np.float32)
def i32(a): return np.ascontiguousarray(a,dtype=np.int32)
def pt(a): return a.ctypes.data_as(ctypes.c_void_p) if a is not None else None
cf=ctypes.c_float
def nz(v): v=np.asarray(v,dtype=np.float64); return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def sstep(a,b,x): t=np.clip((np.asarray(x)-a)/(b-a),0,1); return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t
def mix3(a,b,t): return np.asarray(a)+(np.asarray(b)-np.asarray(a))*np.asarray(t)[...,None]
def hexc(s): s=s.lstrip('#'); return np.array([int(s[i:i+2],16)/255 for i in (0,2,4)])
def fbm(P,f,o=4):
    P=f32(P); r=np.zeros(len(P),np.float32); C.fbm(pt(P),len(P),cf(f),o,pt(r)); return r
def worley(P,f,j=1.0):
    P=f32(P); a=np.zeros(len(P),np.float32);b=a.copy();c=a.copy(); C.worley(pt(P),len(P),cf(f),cf(j),pt(a),pt(b),pt(c)); return a,b,c

# ---------------------------------------------------------------- splines
def norm_ctrl(ctrl):
    o=[]
    for r in ctrl:
        r=[float(v) for v in r]
        if len(r)==4:r=r+[r[3],r[3],0.]
        elif len(r)==5:r=r+[r[4],0.]
        elif len(r)==6:r=r+[0.]
        o.append(r)
    return np.array(o)
def spline(ctrl,n,cols=None):
    """centripetal-ish Catmull-Rom through control rows (any columns, first 3 = position), n samples evenly by arc length. returns samples, t"""
    c=np.asarray(ctrl,float); m=len(c)
    if m==1: return c.copy(),np.zeros(1)
    d=np.sqrt(np.maximum(np.linalg.norm(np.diff(c[:,:3],axis=0),axis=1),1e-9)); k=np.r_[0,np.cumsum(d)]
    from scipy.interpolate import PchipInterpolator, CubicSpline
    u=np.linspace(0,k[-1],400)
    P=CubicSpline(k,c[:,:3],bc_type='natural')(u) if m>2 else np.stack([np.interp(u,k,c[:,j]) for j in range(3)],1)
    R=PchipInterpolator(k,c[:,3:])(u) if m>2 and c.shape[1]>3 else (np.stack([np.interp(u,k,c[:,j]) for j in range(3,c.shape[1])],1) if c.shape[1]>3 else np.zeros((400,0)))
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    s=np.linspace(0,L[-1],n); A=np.concatenate([P,R],1)
    return np.stack([np.interp(s,L,A[:,j]) for j in range(A.shape[1])],1),s/L[-1]
def ctrl_t(ctrl):
    """arc-length t of every control point"""
    A,t=spline(ctrl,400); c=np.asarray(ctrl,float)[:,:3]
    return np.array([t[np.argmin(np.linalg.norm(A[:,:3]-p,axis=1))] for p in c])
def frames(P,up):
    T=np.gradient(P,axis=0) if len(P)>1 else np.array([[0,0,1.]]); T=nz(T)
    up=np.broadcast_to(np.asarray(up,float),P.shape)
    S=nz(np.cross(up,T)); U=nz(np.cross(T,S)); return S,U,T

# ---------------------------------------------------------------- implicit sculpt
class Sculpt:
    def __init__(s): s.N=[];s.S=[];s.K=[];s.names=[];s.skin=[];s.cnt=0;s.region=[]
    def sweep(s,name,ctrl,k=.01,up=(0,1,0),n=28,p=2.,op=0,skin=None,cap=None,region=0):
        """ctrl rows: x y z rx ry_top ry_bottom egg"""
        c=np.asarray(ctrl,float)
        if c.shape[1]==4: c=np.c_[c,c[:,3],c[:,3],np.zeros(len(c))]
        if c.shape[1]==5: c=np.c_[c,c[:,4],np.zeros(len(c))]
        if c.shape[1]==6: c=np.c_[c,np.zeros(len(c))]
        A,t=spline(c,n if len(c)>1 else 1); S,U,T=frames(A[:,:3],up)
        rc=np.minimum(A[:,3],np.minimum(A[:,4],A[:,5])) if cap is None else np.full(len(A),cap)
        s._add(name,np.c_[A[:,:3],S,U,T,A[:,3:6],rc,A[:,6]],k,p,op,skin,region); return s
    def ball(s,name,pos,r,k=.01,rot=None,p=2.,op=0,skin=None,region=0):
        """ellipsoid, r=(x,y,z) radii; rot 3x3 columns = local x,y,z axes"""
        r=np.broadcast_to(np.asarray(r,float),(3,)); R=np.eye(3) if rot is None else np.asarray(rot)
        s._add(name,np.r_[pos,R[:,0],R[:,1],R[:,2],r[0],r[1],r[1],r[2],0][None],k,p,op,skin,region); return s
    def _add(s,name,nodes,k,p,op,skin,region):
        c=nodes[:,:3].mean(0); R=(np.linalg.norm(nodes[:,:3]-c,axis=1)+np.max(np.abs(nodes[:,12:16]),axis=1)*(1+1.4*np.abs(nodes[:,16]))).max()
        s.N.append(nodes);s.S.append([s.cnt,len(nodes),op]);s.K.append([k,p,*c,R]);s.cnt+=len(nodes);s.names.append(name);s.skin.append(skin);s.region.append(region)
    def arr(s):
        s._a=(f32(np.concatenate(s.N)),i32(s.S),f32(s.K)); return s._a
    def d(s,P):
        n,S,K=s.arr();P=f32(P);o=np.zeros(len(P),np.float32);C.sdf_eval(pt(n),pt(S),pt(K),len(S),pt(P),len(P),pt(o));return o
    def project(s,P,dirs=None,maxd=.02):
        n,S,K=s.arr();P=f32(P).copy();G=np.zeros_like(P);D=None if dirs is None else f32(dirs)
        C.sdf_project(pt(n),pt(S),pt(K),len(S),pt(P),pt(D),len(P),cf(maxd),pt(G));return P,G
    def q(s,name,P):
        n,S,K=s.arr();P=f32(P);d=np.zeros(len(P),np.float32);t=d.copy();a=d.copy()
        C.stroke_query(pt(n),pt(S),pt(K),s.names.index(name),pt(P),len(P),pt(d),pt(t),pt(a));return d,t,a
    def grid(s,h,half=True,pad=.01):
        n,S,K=s.arr(); lo=np.min([(k[2:5]-k[5]) for k,o in zip(K,S) if o[2]==0],0)-pad; hi=np.max([(k[2:5]+k[5]) for k,o in zip(K,S) if o[2]==0],0)+pad
        # tighten
        A=n; r=np.max(np.abs(A[:,12:16]),1)*(1+np.abs(A[:,16])); lo=np.maximum(lo,(A[:,:3]-r[:,None]).min(0)-pad); hi=np.minimum(hi,(A[:,:3]+r[:,None]).max(0)+pad)
        if half: lo[0]=0
        dim=np.ceil((hi-lo)/h).astype(int)+2; G=np.zeros(dim,np.float32); o=f32(lo)
        C.grid_eval(pt(n),pt(S),pt(K),len(S),pt(o),cf(h),*[int(x) for x in dim],pt(G)); return G,o

def simplify(V,F,target,attr=None,aw=None,opts=16,err=1.0,lock=None):
    import meshoptimizer.simplifier as ms
    A=ms.lib.meshopt_simplifyWithAttributes
    if A.argtypes is None:
        v=ctypes.c_void_p;z=ctypes.c_size_t;A.argtypes=[v,v,z,v,z,z,v,z,v,z,v,z,cf,ctypes.c_uint,v];A.restype=z
    dst=np.zeros(F.size,np.uint32); idx=F.astype(np.uint32).ravel(); re=np.zeros(1)
    if attr is None: n=ms.simplify(dst,idx,f32(V),target_index_count=target*3,target_error=err,options=opts,result_error=re)
    else: n=ms.simplify_with_attributes(dst,idx,f32(V),f32(attr),f32(aw),target_index_count=target*3,target_error=err,options=opts,vertex_lock=lock,result_error=re)
    return dst[:n].reshape(-1,3).astype(np.int64)
def compact(F,*arrs):
    u,inv=np.unique(F,return_inverse=True); return inv.reshape(F.shape),[a[u] for a in arrs]

class Part: pass
def comps(F,n):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e=np.r_[F[:,[0,1]],F[:,[1,2]]]; return connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)),False)[1]
def smooth_w(V,F,W,it):
    from scipy.sparse import coo_matrix
    n=len(V);e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];e=np.r_[e,e[:,::-1]]
    A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)).tocsr();A.data[:]=1;D=np.asarray(A.sum(1)).ravel()
    for _ in range(it): W=.5*W+.5*(A@W)/np.maximum(D,1)[:,None]
    return W

def sdf_part(name,sc,skel,h,tris,tris1,paint,half=True,warp=None,density=1.,soft=.012,nw=.25,wsmooth=3,seam_cost=2.,aoh=None,normdev=2.,hidebelow=None,keep=None,bend=None,bw=.05):
    """mesh the sculpt (dense), retopologise to `tris` (count is for the modelled half), unwrap"""
    from skimage.measure import marching_cubes
    t0=time.time(); G,o=sc.grid(h,half); V,F,_,_=marching_cubes(G,0,spacing=(h,)*3); V=V+o; F=F[:,::-1] if True else F
    nh=len(F); V,N=sc.project(V,None,h)
    if half: V[np.abs(V[:,0])<h*.02,0]=0
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
    if (np.einsum('ij,ij->i',fn,N[F[:,0]])).mean()<0: F=F[:,::-1]
    # keep biggest shell only
    c=comps(F,len(V)); 
    if keep!='all':
        b=np.bincount(c[F[:,0]]).argmax(); F=F[c[F[:,0]]==b]
    if hidebelow is not None:
        F=F[~hidebelow(V[F].mean(1))]
    F,(V,N)=compact(F,V,N)
    W=V if warp is None else warp(V)
    at_=N;aw=[nw*.05]*3
    if bend is not None: B=bend(V); at_=np.c_[N,B]; aw=aw+[bw]*B.shape[1]
    L=simplify(W,F,tris,at_,aw)
    L,(LV,LN,LW)=compact(L,V,N,W)
    import xatlas
    at=xatlas.Atlas(); at.add_mesh(f32(LW),L.astype(np.uint32),f32(LN)); co=xatlas.ChartOptions(); co.max_iterations=4; co.max_cost=seam_cost; co.normal_deviation_weight=normdev; co.normal_seam_weight=2.; co.roundness_weight=.02; co.straightness_weight=3.
    po=xatlas.PackOptions(); po.create_image=False; po.padding=1; at.generate(co,po); vm,fi,uv=at.get_mesh(0)
    uvm=uv*[at.width,at.height]/at.texels_per_unit
    LV,LN,LW=LV[vm],LN[vm],LW[vm]; fi=fi.astype(np.int64); isl=comps(fi,len(LV))
    p=Part(); p.name=name;p.kind='sdf';p.sc=sc;p.mirror=half;p.paint=paint;p.density=density;p.h=h;p.aoh=aoh or max(h*1.5,np.ptp(V,axis=0).max()/170)
    p.lods=[]
    def lod(F_):
        F2,(v,n,u,i)=compact(F_,LV,LN,uvm,isl); w=skin_sdf(sc,skel,v,soft) if skel else np.zeros((len(v),1))+1.
        if skel:
            key=np.round(v,7); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); w=smooth_w(v[ix],inv[F2],w[ix],wsmooth)[inv]
        return dict(V=v,N=n,F=F2,uv=u*density,W=w,A=np.zeros((len(v),4)),I=i)
    p.lods.append(lod(fi))
    if tris1: p.lods.append(lod(simplify(LW,fi,tris1,LN,[nw*.03]*3,opts=16)))
    else: p.lods.append(p.lods[0])
    print(f'  [{name}] sculpt {nh} tris -> {len(p.lods[0]["F"])} / {len(p.lods[1]["F"])}, islands {isl.max()+1}, {time.time()-t0:.1f}s',flush=True)
    return p

def ringattr(sc,name,P,cycles):
    """wavy attribute along a sweep: keeps loops of edges where the part has to bend"""
    d,t,_=sc.q(name,P); f=sstep(.02,.004,d)*sstep(0,.08,t); a=t*cycles*2*np.pi; return np.c_[np.cos(a)*f,np.sin(a)*f]
def knots_w(knots,t,skel):
    """knots [(t,bone),...] -> (n,B) weights, linear blend between knots"""
    W=np.zeros((len(t),len(skel.names))); ks=sorted(knots,key=lambda k:k[0])
    if len(ks)==1: W[:,skel.i(ks[0][1])]=1; return W
    for a,b in zip(ks[:-1],ks[1:]):
        if b[0]-a[0]<1e-9: continue
        m=(t>=a[0])&(t<b[0]); f=((t[m]-a[0])/(b[0]-a[0])); f=f*f*(3-2*f); W[np.where(m)[0],skel.i(a[1])]+=1-f; W[np.where(m)[0],skel.i(b[1])]+=f
    W[t<ks[0][0],skel.i(ks[0][1])]=1; W[t>=ks[-1][0],skel.i(ks[-1][1])]=1; return W
def skin_sdf(sc,skel,P,soft):
    ds=[];Ws=[]
    for nm,sk in zip(sc.names,sc.skin):
        if sk is None: continue
        d,t,_=sc.q(nm,P); ds.append(d); Ws.append(knots_w([(0,sk)] if isinstance(sk,str) else sk,t,skel))
    d=np.stack(ds,1); w=np.exp(-(d-d.min(1,keepdims=True))/soft); w/=w.sum(1,keepdims=True)
    return np.einsum('ns,snb->nb',w,np.stack(Ws))

def loft_part(name,skel,paint,mirror=True,density=1.):
    p=Part();p.name=name;p.kind='loft';p.mirror=mirror;p.paint=paint;p.density=density;p.skel=skel;p.lods=[Mesh(skel),Mesh(skel)];p.isl={};return p
class Mesh:
    def __init__(s,skel): s.sk=skel;s.v=[];s.n=[];s.f=[];s.uv=[];s.w=[];s.a=[];s.i=[];s.c=0
    def add(s,V,N,F,uv,W,A,I):
        if len(V)==0:return
        s.v.append(V);s.n.append(N);s.f.append(F+s.c);s.uv.append(uv);s.w.append(W);s.a.append(A);s.i.append(np.full(len(V),I));s.c+=len(V)
    def fin(s,dens):
        if isinstance(s,dict): return s
        return dict(V=np.concatenate(s.v),N=np.concatenate(s.n),F=np.concatenate(s.f),uv=np.concatenate(s.uv)*dens,W=np.concatenate(s.w),A=np.concatenate(s.a),I=np.concatenate(s.i))
def weights(skel,w,t):
    """w: bone name | knots list | callable(t)->(n,B)"""
    if skel is None: return np.ones((len(t),1))
    if isinstance(w,str): return knots_w([(0,w)],t,skel)
    if callable(w): return w(t)
    return knots_w(w,t,skel)
def grid_faces(r,c,flip=False):
    i=np.arange(r-1)[:,None]*c+np.arange(c-1)[None]; i=i.ravel(); F=np.r_[np.c_[i,i+c,i+1],np.c_[i+1,i+c,i+c+1]]; return F[:,::-1] if flip else F
def vnormals(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V)
    for k in range(3): np.add.at(N,F[:,k],n)
    return nz(N)
def tube(part,ctrl,w,rings=(10,5),segs=(8,4),up=(0,1,0),isl=0,aid=0,seam=np.pi,cap=(True,True),rows=None,taper=True):
    """lofted tube. ctrl rows x y z rx ry_top ry_bottom egg. attr: t, theta/2pi (0 = up), aid, radius. theta 0 faces `up`, increases toward side = up x tangent"""
    c=norm_ctrl(ctrl)
    tc=ctrl_t(c)
    for L in (0,1):
        r,s=rings[L],segs[L]
        if r==0: continue
        A,t=spline(c,200); tt=np.linspace(0,1,r) if rows is None else np.interp(np.linspace(0,1,r),np.linspace(0,1,len(rows)),rows)
        A=np.stack([np.interp(tt,t,A[:,j]) for j in range(A.shape[1])],1); S,U,T=frames(A[:,:3],up)
        th=np.linspace(0,2*np.pi,s+1)-seam; cs,sn=np.cos(th),np.sin(th)
        ry=np.where(cs[None]>0,A[:,4:5],A[:,5:6]); rx=A[:,3:4]*(1+A[:,6:7]*cs[None]); x=rx*sn[None]; y=ry*cs[None]
        V=A[:,None,:3]+S[:,None]*x[...,None]+U[:,None]*y[...,None]; 
        per=2*np.pi*np.sqrt((A[:,3]**2+((A[:,4]+A[:,5])/2)**2)/2); per=per if taper else np.full_like(per,per.max()); ln=np.linalg.norm(np.diff(A[:,:3],axis=0),axis=1); ll=np.r_[0,np.cumsum(ln)]
        uv=np.stack([np.broadcast_to((np.linspace(0,1,s+1)-.5),(r,s+1))*np.maximum(per,per.max()*.12)[:,None],np.broadcast_to(ll[:,None],(r,s+1))],-1)
        at=np.stack([np.broadcast_to(tt[:,None],(r,s+1)),np.broadcast_to(th/(2*np.pi),(r,s+1)),np.full((r,s+1),aid),np.broadcast_to(A[:,3:4],(r,s+1))],-1)
        V=V.reshape(-1,3);F=grid_faces(r,s+1); N=vnormals(V,F).reshape(r,s+1,3); N[:,0]=N[:,-1]=nz(N[:,0]+N[:,-1])
        for e,cc in ((0,cap[0]),(r-1,cap[1])):   # pointed/closed ends
            if cc and A[e,3]<1e-4+0.25*A[:,3].max(): N[e]=nz(N[e]+T[e]*(-1.5 if e==0 else 1.5))
        # orientation check
        f0=F[0];n0=np.cross(V[f0[1]]-V[f0[0]],V[f0[2]]-V[f0[0]]); ctr=(A[0,:3]+A[1,:3])/2; out=V[f0].mean(0)-ctr
        fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); cen=np.repeat(((A[:-1,:3]+A[1:,:3])/2)[None],1,0)[0]; fc=V[F].mean(1); near=cen[np.argmin(((fc[:,None]-cen[None])**2).sum(-1),1)]
        if np.einsum('ij,ij->i',fn,fc-near).sum()<0: F=F[:,::-1]; N=-N
        # drop degenerate faces at pinched ends
        ar=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1); F=F[ar>1e-12]
        W=weights(part.skel,w,at[...,0].ravel()); part.lods[L].add(V,N.reshape(-1,3),F,uv.reshape(-1,2),W,at.reshape(-1,4),isl)
    return tc
def feather(part,root,d,n,length,width,w,segs=(4,1),cols=(3,2),isl=0,aid=0,shape=0.,bend=0.,camber=.12,sweep=0.,var=0.,profile=None,rootw=.35,flip=False):
    """a feather/blade card. root, d direction, n face normal, bend = droop angle over length, sweep = sideways curve. attr: s, across(-1..1), aid, var"""
    root=np.asarray(root,float); d=nz(d); n=nz(np.asarray(n,float)-d*np.dot(n,d)); sd=np.cross(d,n)
    for L in (0,1):
        sg=segs[L]
        if sg==0: continue
        cn=cols[L]; s=np.linspace(0,1,sg+1); a=np.linspace(-1,1,cn)
        an=-bend*s; ds=length/sg
        # integrate centre line
        cx=np.zeros(sg+1);cy=np.zeros(sg+1);cs=np.zeros(sg+1)
        for i in range(1,sg+1):
            m=-bend*(s[i-1]+s[i])/2; cx[i]=cx[i-1]+np.cos(m)*ds; cy[i]=cy[i-1]+np.sin(m)*ds; cs[i]=sweep*length*s[i]**2
        pf=profile(s) if profile is not None else np.minimum(rootw+(1-rootw)*np.minimum(1,s/.3),1.)*np.where(s>.75,1-(s-.75)/.25*(.25+.45*shape),1.)
        hw=width/2*pf
        P=root+d*cx[:,None]+n*cy[:,None]+sd*cs[:,None]; nn=n*np.cos(an)[:,None]-d*np.sin(an)[:,None]
        V=P[:,None]+sd*(hw[:,None]*a[None])[...,None]-nn[:,None]*(camber*hw[:,None]*np.abs(a[None])**1.5)[...,None]
        L0,W0=part.isl.setdefault(isl,(length,width)); uv=np.stack([(hw*W0/width)[:,None]*a[None],np.broadcast_to((s*L0)[:,None],(sg+1,cn))],-1)
        at=np.stack([np.broadcast_to(s[:,None],(sg+1,cn)),np.broadcast_to(a[None],(sg+1,cn)),np.full((sg+1,cn),aid),np.full((sg+1,cn),var)],-1)
        V=V.reshape(-1,3);F=grid_faces(sg+1,cn);N=vnormals(V,F)
        if (N@n).mean()<0: F=F[:,::-1];N=-N
        N=nz(N); 
        if flip: F=F[:,::-1];N=-N
        W=weights(part.skel,w,at[...,0].ravel()); part.lods[L].add(V,N,F,uv.reshape(-1,2),W,at.reshape(-1,4),isl)
def sheet(part,Vg,w,isl=0,aid=0,uvg=None,at=None,lod1=(2,2),flip=False,wg=None,nfix=(),closed=False):
    """free grid surface Vg (r,c,3); lod1 keeps every n-th row/col"""
    r,c=Vg.shape[:2]
    if closed:   # a closed loop per row: make the faces look outward
        f=grid_faces(r,c,flip);v=Vg.reshape(-1,3);n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ce=np.repeat(Vg.mean(1),c,0); o=v[f].mean(1)-ce[f].mean(1)
        if np.einsum('ij,ij->i',n,o).sum()<0: flip=not flip
    lu=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Vg,axis=0),axis=-1).mean(1))]; 
    if uvg is None:
        lv=np.cumsum(np.concatenate([np.zeros((r,1)),np.linalg.norm(np.diff(Vg,axis=1),axis=-1)],1),1); lv-=lv.mean(1,keepdims=True); uvg=np.stack([lv,np.broadcast_to(lu[:,None],(r,c))],-1)
    if at is None: at=np.stack([np.broadcast_to(np.linspace(0,1,r)[:,None],(r,c)),np.broadcast_to(np.linspace(0,1,c)[None],(r,c)),np.full((r,c),aid),np.zeros((r,c))],-1)
    N0=vnormals(Vg.reshape(-1,3),grid_faces(r,c,flip)).reshape(r,c,3)
    for a,b in nfix: N0[:,a]=N0[:,b]
    for L in (0,1):
        a,b=(1,1) if L==0 else lod1
        ri=np.unique(np.r_[np.arange(0,r,a),r-1]);ci=np.unique(np.r_[np.arange(0,c,b),c-1])
        V=Vg[np.ix_(ri,ci)].reshape(-1,3);F=grid_faces(len(ri),len(ci),flip);N=N0[np.ix_(ri,ci)].reshape(-1,3)
        A_=at[np.ix_(ri,ci)].reshape(-1,4); W=weights(part.skel,w,A_[:,0]) if wg is None else wg[np.ix_(ri,ci)].reshape(len(V),-1)
        part.lods[L].add(V,N,F,uvg[np.ix_(ri,ci)].reshape(-1,2),W,A_,isl)
def dome(part,c,axis,up,r,w,depth=.62,rings=(4,2),segs=(12,8),isl=0,aid=0,bulge=1.):
    """eye dome: spherical cap, attr: rho(0 centre..1 rim), angle/2pi (0=up), aid"""
    axis=nz(axis); up=nz(np.asarray(up,float)-axis*np.dot(up,axis)); sd=np.cross(axis,up); mx=np.arccos(1-depth)
    for L in (0,1):
        R,S=rings[L],segs[L]; 
        if R==0: continue
        th=np.linspace(0,2*np.pi,S,endpoint=False); V=[np.zeros(3)];A=[[0,0,aid,0]];uv=[[0,0]]
        for i in range(1,R+1):
            f=i/R*mx
            for a in th: V.append((sd*np.sin(a)+up*np.cos(a))*np.sin(f)*r-axis*(1-np.cos(f))*r*bulge);A.append([i/R,a/(2*np.pi),aid,0]);uv.append([np.sin(a)*f*r,-np.cos(a)*f*r])
        F=[[0,1+i,1+(i+1)%S] for i in range(S)]
        for k in range(R-1):
            for i in range(S): a=1+k*S+i;b=1+k*S+(i+1)%S;F+= [[a,a+S,b],[b,a+S,b+S]]
        V=np.array(V);F=np.array(F);N=vnormals(V,F)
        if (N@axis).mean()<0:F=F[:,::-1];N=-N
        part.lods[L].add(V+np.asarray(c),N,F,np.array(uv),weights(part.skel,w,np.zeros(len(V))),np.array(A,float),isl)

# ---------------------------------------------------------------- pack, bake, write
def tri_basis(P,uv,F):
    e1=P[F[:,1]]-P[F[:,0]];e2=P[F[:,2]]-P[F[:,0]];s1=uv[F[:,1]]-uv[F[:,0]];s2=uv[F[:,2]]-uv[F[:,0]]
    return e1,e2,s1,s2
def build(name,parts,skel,size,alpha=False,ss=SS,ext=None,pad=3,bounds=None,extra=None,seed=0,ao_rays=40,tmp=False):
    t0=time.time(); outd=TMP+'/out' if tmp else OUT; os.makedirs(outd,exist_ok=True)
    for p in parts: p.lods=[l if isinstance(l,dict) else l.fin(p.density) for l in p.lods]
    # ---- islands
    isl=[]
    for pi,p in enumerate(parts):
        l=p.lods[0]
        for k in np.unique(l['I']): 
            m=l['I']==k; u=l['uv'][m]; isl.append((pi,k,u.min(0),np.maximum(u.max(0)-u.min(0),1e-5)))
    area=0
    for pi,p in enumerate(parts):
        l=p.lods[0]; seen=set()
        e1=l['uv'][l['F'][:,1]]-l['uv'][l['F'][:,0]];e2=l['uv'][l['F'][:,2]]-l['uv'][l['F'][:,0]]; ar=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; p.ar=ar.sum()
    G=size//2 if size>=1024 else size; g2=size/G
    tot=sum(np.prod(i[3]) for i in isl); sc_hi=np.sqrt(G*G/tot)*1.6; lo,hi=sc_hi*.2,sc_hi; best=None
    def attempt(sc):
        ms=[];off=[];ws=[];hs=[];o=0
        for pi,k,mn,sz in isl:
            l=parts[pi].lods[0];f=l['F'][l['I'][l['F'][:,0]]==k]; pd=pad/g2; w,h=[int(np.ceil(v*sc+2*pd))+1 for v in sz]
            if w>G or h>G: return None
            import cv2
            m=np.zeros((h,w),np.uint8); q=(l['uv'][f]-mn)*sc+pd
            u,ix=np.unique(np.round(q.reshape(len(q),-1)*4).astype(int),axis=0,return_index=True)
            cv2.fillPoly(m,[],1) if False else None
            for t in q[ix]: cv2.fillConvexPoly(m,np.round(t*16).astype(np.int32),1,shift=4)
            r=int(np.ceil(pd)); m=cv2.dilate(m,np.ones((2*r+1,)*2,np.uint8)); ms.append(m.ravel());off.append(o);ws.append(w);hs.append(h);o+=w*h
        n=len(isl); order=np.argsort([-(max(a,b)*1000+min(a,b)) for a,b in zip(ws,hs)]); ox=np.zeros(n,np.int32);oy=ox.copy();ro=ox.copy()
        M=np.concatenate(ms); ok=C.pack(pt(M),pt(i32(off)),pt(i32(ws)),pt(i32(hs)),pt(i32(order)),n,G,G,pt(ox),pt(oy),pt(ro))
        return (sc,ox,oy,ro,ws,hs) if ok else None
    for it in range(9):
        mid=np.sqrt(lo*hi); r=attempt(mid)
        if r: best=r;lo=mid
        else: hi=mid
    sc,ox,oy,ro,ws,hs=best; pd=pad/g2
    for q,(pi,k,mn,sz) in enumerate(isl):
        for li in range(2):
            l=parts[pi].lods[li]
            if 'UV' not in l: l['UV']=np.zeros_like(l['uv'],dtype=np.float64)
            m=l['I']==k; u=(l['uv'][m]-mn)*sc+pd
            if ro[q]: u=np.stack([u[:,1],ws[q]-u[:,0]],1)
            l['UV'][m]=(u+[ox[q],oy[q]])/G
    print(f'  packed {len(isl)} islands, {sc*g2:.0f} px per metre at density 1, {time.time()-t0:.1f}s',flush=True)
    # ---- raster at supersampled size
    S=size*ss; V=[];N=[];UV=[];F=[];A=[];PI=[];IS=[];c=0
    for pi,p in enumerate(parts):
        l=p.lods[0]; V.append(l['V']);N.append(l['N']);UV.append(l['UV']);F.append(l['F']+c);A.append(l['A']);PI.append(np.full(len(l['F']),pi));IS.append(l['I'][l['F'][:,0]]+pi*100000);c+=len(l['V'])
    V=np.concatenate(V);N=np.concatenate(N);UV=np.concatenate(UV);F=np.concatenate(F);A=np.concatenate(A);PI=np.concatenate(PI);IS=np.concatenate(IS)
    tri=np.zeros(S*S,np.int32);ba=np.zeros((S*S,3),np.float32); C.raster_uv(pt(f32(UV)),pt(i32(F)),len(F),S,S,pt(tri),pt(ba))
    m=np.where(tri>=0)[0]; T=tri[m];b=ba[m].astype(np.float32); ix=F[T]
    I=lambda X:(X[ix[:,0]]*b[:,:1]+X[ix[:,1]]*b[:,1:2]+X[ix[:,2]]*b[:,2:3]).astype(np.float32)
    P=I(V);Nl=nz(I(N)).astype(np.float32);At=I(A);pid=PI[T];iid=IS[T]
    alb=np.zeros((len(m),3),np.float32);alp=np.ones(len(m),np.float32);hgt=np.zeros(len(m),np.float32);aoo=np.ones(len(m),np.float32);Ns=Nl.copy();Ps=P.copy()
    for pi,p in enumerate(parts):
        q=np.where(pid==pi)[0]
        if len(q)==0: continue
        x=Part(); x.P=P[q];x.N=Nl[q];x.A=At[q];x.n=len(q);x.ao=np.ones(len(q),np.float32);x.alpha=np.ones(len(q),np.float32);x.h=np.zeros(len(q),np.float32);x.isl=iid[q]-pi*100000;x.px=1/(sc*g2*p.density);x.rng=np.random.default_rng(seed+pi)
        if p.kind!='loft':
            half=p.mirror and p.kind=='sdf'
            # the smooth surface is found once per final texel (a block of ss*ss samples), painted detail stays supersampled
            mq=m[q]; bk=((mq//S)//ss*size+(mq%S)//ss)*4096+(iid[q]-pi*100000); _,ri,rv=np.unique(bk,return_index=True,return_inverse=True); rv=rv.ravel(); cn=np.bincount(rv).astype(np.float32)[:,None]
            mean=lambda A:np.stack([np.bincount(rv,A[:,j]) for j in range(3)],1).astype(np.float32)/cn
            p0=mean(x.P); p1,n1=p.sc.project(p0,nz(mean(x.N)),.012 if np.ptp(p.lods[0]['V'],axis=0).max()>.3 else .003); x.P=x.P+(p1-p0)[rv]; x.N=n1[rv]; x.sc=p.sc
            gd,o=p.sc.grid(p.aoh,half,pad=.03 if p.aoh>.002 else .01)
            cs=x.px*2.2/ (1 if ss>1 else 1); kk=np.floor(x.P/cs).astype(np.int64)+100000; kk=(kk[:,0]*4000037+kk[:,1])*4000037+kk[:,2]; _,ri,rv=np.unique(kk,return_index=True,return_inverse=True); rv=rv.ravel()
            nn=np.stack([np.bincount(rv,x.N[:,j]) for j in range(3)],1); cc=np.bincount(rv)[:,None]; pp=np.stack([np.bincount(rv,x.P[:,j]) for j in range(3)],1)/cc; nn=nz(nn+x.N[ri]*.01); ra=np.zeros(len(ri),np.float32)
            C.ao(pt(gd),pt(o),cf(p.aoh),*[int(z) for z in gd.shape],pt(f32(pp)),pt(f32(nn)),len(ri),ao_rays,cf(np.ptp(p.lods[0]['V'],axis=0).max()*.22),int(half),pt(ra)); x.ao=ra[rv]; del gd
            x.ao=np.clip(x.ao*1.08,0,1)
        r=p.paint(x); alb[q]=r; alp[q]=x.alpha;hgt[q]=x.h;aoo[q]=x.ao;Ns[q]=x.N;Ps[q]=x.P
    # ---- normal from height: Mikkelsen, in texture space
    im=np.full(S*S,-1,np.int32);im[m]=np.arange(len(m)); 
    def nb(d):
        j=m+d; ok=(j>=0)&(j<S*S); r=np.full(len(m),-1); r[ok]=im[j[ok]]; bad=(r>=0); bad[bad]=iid[r[bad]]!=iid[bad]; r[bad]=-1; return r
    def diff(d):
        a=nb(d);b_=nb(-d);s=np.arange(len(m));ca=np.where(a>=0,a,s);cb=np.where(b_>=0,b_,s);k=((a>=0).astype(np.float32)+(b_>=0));k=np.maximum(k,1)[:,None]
        return (Ps[ca]-Ps[cb])/k,((hgt[ca]-hgt[cb])/k[:,0])
    dPx,hx=diff(1);dPy,hy=diff(S)
    r1=np.cross(dPy,Ns);r2=np.cross(Ns,dPx);det=np.einsum('ij,ij->i',dPx,r1);gr=np.sign(det)[:,None]*(hx[:,None]*r1+hy[:,None]*r2)
    lim=np.linalg.norm(gr,axis=1)/(np.abs(det)+1e-20);gr*=np.minimum(1,2.2/np.maximum(lim,1e-9))[:,None]
    No=nz(np.abs(det)[:,None]*Ns-gr+Ns*1e-20)
    # ---- to tangent space with the same cotangent frame three.js builds
    e1,e2,s1,s2=tri_basis(V,UV,F); fn=nz(np.cross(e1,e2)); q0p=np.cross(Nl,e1[T]);q1p=np.cross(e2[T],Nl)
    # T = dual basis: solve dP = T du + B dv in the plane of N
    dt=(s1[:,0]*s2[:,1]-s1[:,1]*s2[:,0])[T]
    Tt=(e1[T]*s2[T,1:2]-e2[T]*s1[T,1:2])/dt[:,None];Bb=(e2[T]*s1[T,:1]-e1[T]*s2[T,:1])/dt[:,None]
    # cotangent frame (perp to N): Tc = cross(Bb,N)*sgn, Bc = cross(N,Tt)*sgn
    sg=np.sign(np.einsum('ij,ij->i',np.cross(Tt,Bb),Nl))[:,None]; Tc=np.cross(Bb,Nl)*sg;Bc=np.cross(Nl,Tt)*sg
    dm=np.sqrt(np.maximum(np.maximum((Tc**2).sum(1),(Bc**2).sum(1)),1e-20))[:,None];Tc/=dm;Bc/=dm
    # world n = Tc*x + Bc_up*y + N*z ; solve 2x2 in plane
    def inv(n):
        z=np.einsum('ij,ij->i',n,Nl);a=np.einsum('ij,ij->i',n,Tc);b_=np.einsum('ij,ij->i',n,Bc);tt=(Tc**2).sum(1);bb=(Bc**2).sum(1);tb=(Tc*Bc).sum(1);D=tt*bb-tb*tb;D=np.where(np.abs(D)<1e-6,1e-6,D)
        return np.stack([(a*bb-b_*tb)/D,-(b_*tt-a*tb)/D,np.maximum(z,.05)],1)
    tn=inv(No); tn/=np.linalg.norm(tn,axis=1,keepdims=True)
    # cavity
    H=np.zeros(S*S,np.float32);H[m]=hgt;Wm=np.zeros(S*S,np.float32);Wm[m]=1
    import cv2
    H=H.reshape(S,S);Wm=Wm.reshape(S,S); kb=9; bl=cv2.GaussianBlur(H*Wm,(0,0),2.5*ss)/np.maximum(cv2.GaussianBlur(Wm,(0,0),2.5*ss),1e-3); cav=(bl-H).ravel()[m]*sc*g2*ss
    cav=np.clip(1-np.maximum(cav,0)*.35,.6,1.03); aoo=np.clip(aoo*np.clip(cav,0,1),0,1); alb=alb*np.clip(.55+.45*cav,0,1.02)[:,None]
    def down(X):
        ch=X.shape[1];O=np.zeros((S*S,ch),np.float32);O[m]=X;O=O.reshape(S,S,ch); w=Wm; 
        num=cv2.resize(O,(size,size),interpolation=cv2.INTER_AREA).reshape(size,size,ch);den=cv2.resize(w,(size,size),interpolation=cv2.INTER_AREA); 
        return num/np.maximum(den,1e-6)[...,None],den>0
    alb=np.clip(alb,.02,.97)
    # weight colour by alpha so cut-out edges stay clean
    aw=np.maximum(alp,.02)[:,None]; col,mk=down(alb*aw);aww,_=down(aw);col/=np.maximum(aww,1e-6); tns,_=down(tn);aoI,_=down(aoo[:,None]);alI,_=down(alp[:,None])
    tns=tns/np.maximum(np.linalg.norm(tns,axis=2,keepdims=True),1e-6)
    def fill(X,mask):   # push-pull bleed
        X=X.astype(np.float32);w=mask.astype(np.float32);lv=[(X*w[...,None],w)]
        while lv[-1][1].shape[0]>1:
            a,b_=lv[-1];h=a.shape[0]//2;lv.append((cv2.resize(a,(h,h),interpolation=cv2.INTER_AREA).reshape(h,h,-1),cv2.resize(b_,(h,h),interpolation=cv2.INTER_AREA).reshape(h,h)))
        cur=lv[-1][0]/np.maximum(lv[-1][1][...,None],1e-9)
        for a,b_ in lv[-2::-1]:
            cur=cv2.resize(cur,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_LINEAR).reshape(a.shape);k=np.clip(b_*1e6,0,1)[...,None];cur=np.where(k>.5,a/np.maximum(b_[...,None],1e-9),cur)
        return cur
    solid=mk&(alI[...,0]>.3)
    col=fill(col,solid);nm=fill(np.concatenate([tns[...,:2]*.5+.5,aoI],2),mk)
    a8=lambda X:np.clip(np.round(X*255),0,255).astype(np.uint8)
    if alpha:
        al=np.where(mk,alI[...,0],0); Image.fromarray(np.dstack([a8(col),a8(al)])).save(f'{outd}/{name}.png')
    else: Image.fromarray(a8(col)).save(f'{outd}/{name}.png')
    Image.fromarray(a8(nm)).save(f'{outd}/{name}_n.png')
    # ---- meshes
    info={}
    for li in range(2):
        V=[];N=[];U=[];F=[];W=[];E=[];PA=[];c=0
        for pi,p in enumerate(parts):
            l=p.lods[li]; e=ext(p,l,False) if ext else np.zeros((len(l['V']),4))
            v,n,u,f,w=l['V'],l['N'].copy(),l['UV'],l['F'],l['W']
            mid=(np.abs(v[:,0])<1e-7)&(p.kind=='sdf')&p.mirror
            if mid.any(): n[mid,0]=0;n=nz(n)
            V.append(v);N.append(n);U.append(u);F.append(f+c);W.append(w);E.append(e); 
            if p.mirror:
                nv=len(v); ren=np.arange(nv)+nv; 
                keep=~mid; ren=np.where(mid,np.arange(nv),nv+np.cumsum(keep)-1)
                V.append(v[keep]*[-1,1,1]);N.append(n[keep]*[-1,1,1]);U.append(u[keep]);F.append(ren[f][:,::-1]+c)
                W.append((w[:,skel.mir] if skel else w)[keep]);E.append((ext(p,l,True) if ext else np.zeros((nv,4)))[keep]); c+=int(keep.sum())
                if skel and mid.any(): # symmetric weights on the midline
                    W[-2]=np.where(mid[:,None],(w+w[:,skel.mir])/2,w)
            c+=len(v)
        V,N,U,F,W,E=[np.concatenate(x) for x in (V,N,U,F,W,E)]
        d={}; 
        # weld
        wq=W; key=np.round(np.c_[V*1e6,U*1e5,N*200,E],0); _,ix,iv=np.unique(key,axis=0,return_index=True,return_inverse=True); iv=iv.ravel(); order=np.argsort(ix); rk=np.empty_like(order);rk[order]=np.arange(len(order)); F=rk[iv][F]; ix=ix[order]; V,N,U,W,E=V[ix],N[ix],U[ix],W[ix],E[ix]
        F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
        import meshoptimizer.optimizer as mo
        d=dict(pos=f32(V),nrm=f32(nz(N)),uv=f32(U),ext=np.clip(np.round(E),0,255).astype(np.uint8),idx=F.astype(np.uint32))
        if skel:
            o=np.argsort(-W,axis=1)[:,:4]; ww=np.take_along_axis(W,o,1); ww=np.where(ww<.012,0,ww); ww/=ww.sum(1,keepdims=True); q=np.floor(ww*255).astype(int); rem=255-q.sum(1); q[:,0]+=rem; o=np.where(q>0,o,0)
            d['joint']=o.astype(np.uint8);d['weight']=q.astype(np.uint8); assert (d['weight'].astype(int).sum(1)==255).all()
        np.savez_compressed(f'{outd}/{name}_lod{li}.npz',**d); info[f'lod{li}']=dict(tris=len(F),verts=len(V))
        if li==0: info['bounds']=[np.round(V.min(0),4).tolist(),np.round(V.max(0),4).tolist()]
    print(f'  {name}: lod0 {info["lod0"]} lod1 {info["lod1"]}  {time.time()-t0:.1f}s',flush=True)
    return info

# ---------------------------------------------------------------- stamps (feathers, scales, fur)
def scatter(P,N,spacing,rng,cap=None):
    """blue-noise-ish subset of surface texels as seeds"""
    k=np.floor(P/spacing).astype(np.int64)+100000; o=rng.permutation(len(P)); key=(k[:,0]*4000037+k[:,1])*4000037+k[:,2]; _,ix=np.unique(key[o],return_index=True); return o[ix]
def stamp(x,seeds,D,Nr,length,width,prio,shape=0.):
    n=len(seeds); D=nz(D-Nr*np.einsum('ij,ij->i',D,Nr)[:,None]); L=np.broadcast_to(length,(n,));
    sd=f32(np.c_[seeds,D,Nr,L,np.broadcast_to(width,(n,)),prio,np.broadcast_to(shape,(n,))]); cell=float(L.max())*.75
    m=x.n;a=[np.zeros(m,np.int32)]+[np.zeros(m,np.float32) for _ in range(2)]+[np.zeros(m,np.int32)]+[np.zeros(m,np.float32) for _ in range(2)]
    C.stamp(pt(sd),n,cf(cell),pt(f32(x.P)),pt(f32(x.N)),m,*[pt(z) for z in a]); return a

# ---------------------------------------------------------------- skeleton + clips
def qmul(a,b):
    a=np.asarray(a,float);b=np.asarray(b,float);x1,y1,z1,w1=np.moveaxis(a,-1,0);x2,y2,z2,w2=np.moveaxis(b,-1,0)
    return np.stack([w1*x2+x1*w2+y1*z2-z1*y2,w1*y2-x1*z2+y1*w2+z1*x2,w1*z2+x1*y2-y1*x2+z1*w2,w1*w2-x1*x2-y1*y2-z1*z2],-1)
def qinv(q): return np.asarray(q)*np.array([-1,-1,-1,1.])
def qrot(q,v):
    q=np.asarray(q,float);v=np.asarray(v,float);u=q[...,:3];w=q[...,3:4];t=2*np.cross(u,v);return v+w*t+np.cross(u,t)
def qax(axis,ang): axis=nz(axis);return np.r_[axis*np.sin(ang/2),np.cos(ang/2)]
def rx(d): return qax((1,0,0),np.radians(d))
def ry(d): return qax((0,1,0),np.radians(d))
def rz(d): return qax((0,0,1),np.radians(d))
def eul(x=0,y=0,z=0): return qmul(ry(y),qmul(rx(x),rz(z)))
def qfromto(a,b):
    a=nz(a);b=nz(b);c=np.dot(a,b)
    if c<-.99999: o=np.cross(a,[1,0,0]) if abs(a[0])<.9 else np.cross(a,[0,1,0]); return qax(o,np.pi)
    q=np.r_[np.cross(a,b),1+c];return q/np.linalg.norm(q)
def qmat(M):
    from scipy.spatial.transform import Rotation as R; return R.from_matrix(M).as_quat()
def qbasis(f0,u0,f1,u1):
    """rotation taking direction f0 (with up u0) to f1 (with up u1)"""
    def B(f,u): f=nz(f);s=nz(np.cross(f,u));return np.stack([f,np.cross(s,f),s],1)
    return qmat(B(f1,u1)@B(f0,u0).T)
def slerp(a,b,t):
    a=np.asarray(a,float);b=np.asarray(b,float);d=np.dot(a,b)
    if d<0:b=-b;d=-d
    if d>.9995:q=a+(b-a)*t;return q/np.linalg.norm(q)
    o=np.arccos(d);return (a*np.sin((1-t)*o)+b*np.sin(t*o))/np.sin(o)
class Skel:
    def __init__(s): s.names=[];s.par=[];s.wp=[];s.mir=None
    def i(s,n): return s.names.index(n)
    def add(s,name,parent,pos):
        s.names.append(name);s.par.append(-1 if parent is None else s.i(parent));s.wp.append(np.asarray(pos,float))
    def add2(s,name,parent,pos):
        """pair nameR / nameL ; parent may itself be a pair base"""
        pr=lambda S:parent+S if parent+S in s.names else parent
        s.add(name+'R',pr('R'),pos);s.add(name+'L',pr('L'),np.asarray(pos)*[-1,1,1])
    def done(s):
        s.wp=np.array(s.wp);s.off=np.array([s.wp[i]-(s.wp[p] if p>=0 else 0) for i,p in enumerate(s.par)])
        m=[]
        for n in s.names:
            k=n[:-1]+{'R':'L','L':'R'}.get(n[-1],n[-1]); m.append(s.i(k) if k in s.names else s.i(n))
        s.mir=np.array(m);return s
    def fk(s,rot,root):
        B=len(s.names);Q=np.zeros((B,4));P=np.zeros((B,3))
        for i in range(B):
            p=s.par[i]
            if p<0:Q[i]=rot[i];P[i]=s.off[i]+root
            else:Q[i]=qmul(Q[p],rot[i]);P[i]=P[p]+qrot(Q[p],s.off[i])
        return Q,P
class Pose:
    def __init__(s,sk): s.sk=sk;s.r=np.tile([0,0,0,1.],(len(sk.names),1));s.root=np.zeros(3)
    def set(s,n,q): s.r[s.sk.i(n)]=q;return s
    def rot(s,n,q): i=s.sk.i(n);s.r[i]=qmul(s.r[i],q);return s
    def fk(s): return s.sk.fk(s.r,s.root)
    def world(s,n,q):
        """set local rotation so that the bone's world rotation becomes q"""
        i=s.sk.i(n);Q,_=s.fk();p=s.sk.par[i];s.r[i]=qmul(qinv(Q[p]),q) if p>=0 else np.asarray(q,float);return s
    def ik2(s,a,b,c,target,pole,endrot=None):
        """two-bone: a (hip) b (knee) c (ankle). pole = world direction the knee bends to"""
        sk=s.sk;ia,ib,ic=sk.i(a),sk.i(b),sk.i(c);Q,P=s.fk();A=P[ia];t=np.asarray(target,float);l1=np.linalg.norm(sk.off[ib]);l2=np.linalg.norm(sk.off[ic]);d=t-A;L=np.linalg.norm(d);L2=min(max(L,abs(l1-l2)*1.02+1e-6),(l1+l2)*.9995);dn=d/max(L,1e-9)
        pl=nz(np.asarray(pole,float)-dn*np.dot(pole,dn));ca=(l1*l1+L2*L2-l2*l2)/(2*l1*L2);sa=np.sqrt(max(0,1-ca*ca));K=A+dn*l1*ca+pl*l1*sa;E=A+dn*L2
        sv=nz(np.cross(dn,pl)); 
        # rest directions with rest pole estimated from geometry
        r1=nz(sk.off[ib]);r2=nz(sk.off[ic]);rs=np.cross(nz(sk.off[ib]+sk.off[ic]),sk.off[ib]); 
        rs=s.poles[a] if hasattr(s,'poles') and a in s.poles else (nz(rs) if np.linalg.norm(rs)>1e-6 else sv)
        def bas(d_,s_): d_=nz(d_);s_=nz(s_-d_*np.dot(s_,d_));return np.stack([d_,np.cross(s_,d_),s_],1)
        q1=qmat(bas(K-A,sv)@bas(r1,rs).T);q2=qmat(bas(E-K,sv)@bas(r2,rs).T);p=sk.par[ia];Qp=Q[p] if p>=0 else np.array([0,0,0,1.])
        s.r[ia]=qmul(qinv(Qp),q1);s.r[ib]=qmul(qinv(q1),q2)
        if endrot is not None:s.r[ic]=qmul(qinv(q2),endrot)
        return L/(l1+l2)
def bake_clip(sk,fn,dur,fps,loop):
    """fn(t in 0..1, seconds)->Pose"""
    n=int(round(dur*fps));n=max(n,2);R=[];T=[]
    for i in range(n if loop else n+1):
        p=fn(i/n,i/fps if not loop else i/n*dur);R.append(p.r/np.linalg.norm(p.r,axis=1,keepdims=True));T.append(p.root.copy())
    R=np.array(R)
    for b in range(R.shape[1]):
        for i in range(1,len(R)):
            if np.dot(R[i,b],R[i-1,b])<0:R[i,b]*=-1
    return dict(fps=fps,loop=bool(loop),rot=R,root=np.array(T))
def r4(v):
    v=round(float(v),4);return int(v) if v==int(v) else v
def save_rig(name,sk,clips,tmp=False):
    d=dict(bones=[dict(name=n,parent=int(p),pos=[r4(v) for v in o]) for n,p,o in zip(sk.names,sk.par,sk.off)],
      clips={k:dict(fps=c['fps'],loop=c['loop'],rot=[[[r4(v) for v in q] for q in f] for f in c['rot']],root=[[r4(v) for v in f] for f in c['root']]) for k,c in clips.items()})
    p=f'{TMP+"/out" if tmp else OUT}/{name}_rig.json';json.dump(d,open(p,'w'),separators=(',',':'));print('  rig',os.path.getsize(p)//1024,'KB',{k:len(c['rot']) for k,c in clips.items()});return d
