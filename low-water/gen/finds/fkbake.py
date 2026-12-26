"""fkbake.py - sculpt -> light meshes + baked pictures.
   build(sculpt,id,...) : dense mesh -> meshoptimizer -> charts -> Blender unwrap+pack -> bake -> lod files"""
from fk import *
import meshoptimizer as mo, tempfile, time
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

import meshoptimizer._loader as _ml,glob
_mol=[f for f in glob.glob(os.path.dirname(mo.__file__)+'/**/*',recursive=True) if '.so' in f][0]
def simplify(V,F,target,err=.05,attr=None,w=None,lock=None,opt=0):
    V=np.ascontiguousarray(V,f32);idx=np.ascontiguousarray(F,np.uint32).ravel();dst=np.empty_like(idx);re=np.zeros(1,f32)
    if attr is None: n=mo.simplify(dst,idx,V,target_index_count=int(target)*3,target_error=err,options=opt,result_error=re)
    else:
        fn=C.CDLL(_mol).meshopt_simplifyWithAttributes;fn.restype=C.c_size_t;z,vp=C.c_size_t,C.c_void_p;fn.argtypes=[vp,vp,z,vp,z,z,vp,z,vp,z,vp,z,C.c_float,C.c_uint,vp]
        attr=np.ascontiguousarray(attr,f32);w=np.array(w,f32);lk=np.zeros(len(V),np.uint8) if lock is None else lock
        n=fn(fp(dst),fp(idx),len(idx),fp(V),len(V),12,fp(attr),attr.shape[1]*4,fp(w),len(w),fp(lk),int(target)*3,err,opt,fp(re))
    F=dst[:n].reshape(-1,3).copy()
    F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]; k=np.sort(F,1); _,inv,ct=np.unique(k,axis=0,return_inverse=True,return_counts=True)
    return F[ct[inv.ravel()]==1],float(re[0])   # drop folded-flat face pairs
def compact(F,*arrs):
    u,inv=np.unique(F.ravel(),return_inverse=True); return (inv.reshape(-1,3).astype(np.uint32),)+tuple(a[u] for a in arrs)
def biggest(V,F,keep=.02):
    n=len(V);e=np.concatenate([F[:,[0,1]],F[:,[1,2]]]);k,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)),directed=False)
    c=np.bincount(l[F[:,0]],minlength=k);ok=c>=keep*c.max();F=F[ok[l[F[:,0]]]];return compact(F,V)
def fnormal(V,F): a=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); return a
def vnormal(V,F):
    fn=fnormal(V,F);fu=fn/(np.linalg.norm(fn,axis=1,keepdims=True)+1e-20);N=np.zeros_like(V)
    for i in range(3):
        a=V[F[:,(i+1)%3]]-V[F[:,i]];b=V[F[:,(i+2)%3]]-V[F[:,i]];an=np.arccos(np.clip((a*b).sum(1)/(np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1)+1e-20),-1,1))
        np.add.at(N,F[:,i],fu*an[:,None])
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-20)
def clean_labels(V,F,lab,minfrac=.02,it=6):
    """smooth chart labels over the face graph, then dissolve tiny islands so there are few charts and short seams"""
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1);fi=np.tile(np.arange(len(F)),3);key=e[:,0].astype(np.int64)*len(V)+e[:,1];o=np.argsort(key,kind='stable');k=key[o];f=fi[o]
    m=np.where(k[1:]==k[:-1])[0];A,B=f[m],f[m+1];el=np.linalg.norm(V[e[o][m,0]]-V[e[o][m,1]],axis=1)
    lab=np.unique(lab,return_inverse=True)[1].ravel();nl=lab.max()+1
    for _ in range(it):
        S=np.zeros((len(F),nl));np.add.at(S,(A,lab[B]),el);np.add.at(S,(B,lab[A]),el);S[np.arange(len(F)),lab]*=1.25;S[np.arange(len(F)),lab]+=1e-9;lab=S.argmax(1)
    ar=np.linalg.norm(fnormal(V,F),axis=1)
    for _ in range(40):
        same=lab[A]==lab[B];nc,cc=connected_components(coo_matrix((np.ones(same.sum()),(A[same],B[same])),(len(F),len(F))),directed=False)
        ca=np.bincount(cc,ar,minlength=nc);small=ca<minfrac*ar.sum()
        if not small.any() or nc==1: break
        d=~same;x,y=cc[A[d]],cc[B[d]];w=coo_matrix((np.r_[el[d],el[d]],(np.r_[x,y],np.r_[y,x])),(nc,nc)).tocsr();first=np.zeros(nc,int);first[cc]=lab;done=set()
        for c in np.where(small)[0][np.argsort(ca[small])]:
            r=w[c]
            if r.nnz==0: continue
            nb=r.indices[r.data.argmax()]
            if nb in done: continue
            lab[cc==c]=first[nb];done.add(c)
        if not done: break
    return cc,(A,B,e[o][m])
def xat(V,F,cost=6.):
    """robust multi-chart unwrap for shapes that will not open flat in one piece. per-corner uv"""
    import xatlas
    a=xatlas.Atlas();a.add_mesh(np.ascontiguousarray(V,f32),np.ascontiguousarray(F,np.uint32));c=xatlas.ChartOptions();c.max_cost=cost;c.max_iterations=3;c.normal_deviation_weight=1.2;c.roundness_weight=.02;c.straightness_weight=4.;c.normal_seam_weight=1.;p=xatlas.PackOptions();p.create_image=False
    a.generate(c,p);vm,ix,uv=a[0]
    if len(ix)!=len(F) or not (vm[ix]==F).all(): print('   xatlas changed the faces!',len(ix),len(F))
    return uv[ix].astype(f32)
def arap(Q,F,it=14):
    """open a relief flat: start from the straight-on view, relax so every triangle keeps its shape as well as it can. per-vertex uv"""
    from scipy.sparse.linalg import splu
    from scipy.sparse import csc_matrix,eye
    n=len(Q);P=Q[F].astype(float);a=P[:,1]-P[:,0];b=P[:,2]-P[:,0];la=np.linalg.norm(a,axis=1)+1e-12;ux=a/la[:,None];nn=np.cross(a,b);A=np.linalg.norm(nn,axis=1)+1e-12
    X=np.zeros((len(F),3,2));X[:,1,0]=la;X[:,2,0]=(b*ux).sum(1);X[:,2,1]=A/la
    # corner cotangents
    cot=np.zeros((len(F),3))
    for k in range(3):
        u=X[:,(k+1)%3]-X[:,k];v=X[:,(k+2)%3]-X[:,k];cot[:,k]=(u*v).sum(1)/A
    cot=np.clip(cot,.03,12.)*.5
    I=[];J=[];W=[]
    for k in range(3):
        i,j=F[:,(k+1)%3].astype(np.int64),F[:,(k+2)%3].astype(np.int64);I+=[i,j,i,j];J+=[j,i,i,j];W+=[-cot[:,k],-cot[:,k],cot[:,k],cot[:,k]]
    M=csc_matrix((np.concatenate(W),(np.concatenate(I),np.concatenate(J))),(n,n))+eye(n,format='csc')*1e-7;S_=splu(M);uv=Q[:,:2].astype(float).copy()
    sg=1.
    for _ in range(it):
        C2=np.zeros((len(F),2,2));T=uv[F]
        for k in range(3):
            e=X[:,(k+1)%3]-X[:,(k+2)%3];d=T[:,(k+1)%3]-T[:,(k+2)%3];C2+=cot[:,k,None,None]*d[:,:,None]*e[:,None,:]
        c=C2[:,0,0]+C2[:,1,1];s=C2[:,1,0]-C2[:,0,1];r=np.sqrt(c*c+s*s)+1e-20;c/=r;s/=r;R=np.stack([np.stack([c,-s],-1),np.stack([s,c],-1)],1)
        B_=np.zeros((n,2))
        for k in range(3):
            i,j=F[:,(k+1)%3],F[:,(k+2)%3];e=np.einsum('nij,nj->ni',R,X[:,(k+1)%3]-X[:,(k+2)%3])*cot[:,k,None];np.add.at(B_,i,e);np.add.at(B_,j,-e)
        uv=S_.solve(B_+1e-7*uv)
    return uv
def pack(U,isl,mar=1,nrot=16,steps=6):
    """tight packing of ready-made flat pieces (isl = piece number per triangle). U (faces,3,2) -> 0..1"""
    U=U.copy()
    for i in range(int(isl.max())+1):                                       # square every piece up first
        w=U[isl==i].reshape(-1,2);
        if len(w)==0: continue
        best=min(((np.ptp(w@np.array([np.cos(a),np.sin(a)]))*np.ptp(w@np.array([-np.sin(a),np.cos(a)])),a) for a in np.radians(np.arange(0,90,2.))))[1];U[isl==i]=(w@np.array([[np.cos(best),-np.sin(best)],[np.sin(best),np.cos(best)]])).reshape(-1,3,2)
    so=TMP+'/so/packer.so'
    if not os.path.exists(so) or os.path.getmtime(so)<os.path.getmtime(HERE+'/packer.c'): subprocess.run(['gcc','-O3','-march=native','-shared','-fPIC','-w','-o',so,HERE+'/packer.c','-lm'],check=True)
    L=C.CDLL(so);o=np.argsort(isl,kind='stable');S_=np.ascontiguousarray(U[o],f32);n=int(isl.max())+1;st=np.r_[0,np.cumsum(np.bincount(isl,minlength=n))].astype(np.int32)
    e1=S_[:,1]-S_[:,0];e2=S_[:,2]-S_[:,0];A=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()/2;hi=512/np.sqrt(A);lo=hi*.45;best=None
    def go(s):
        r=np.zeros((n,3),f32)
        for md in((0,1,2) if n<40 else (0,)):
            if L.pack(fp(S_),fp(st),n,C.c_float(s),mar,nrot,fp(r),md): return 1,r
        return 0,r
    while best is None:
        k,r=go(lo)
        if k: best=(lo,r)
        else: hi=lo;lo*=.85
    hi=min(hi,lo*1.95)
    for _ in range(steps):
        m=(lo+hi)/2;k,r=go(m)
        if k: lo=m;best=(m,r)
        else: hi=m
    s,r=best;c,sn=np.cos(r[isl,0]),np.sin(r[isl,0]);X=U[...,0]*c[:,None]-U[...,1]*sn[:,None];Y=U[...,0]*sn[:,None]+U[...,1]*c[:,None]
    V=np.stack([X*s/512+r[isl,1][:,None],Y*s/512+r[isl,2][:,None]],-1).astype(f32);V[...,1]=1-V[...,1];print('   packed: %.1f%% of the picture'%(A*(s/512)**2*100),flush=True);return V
def unwrap(V,F,charts,scale=None,margin=.004,method='MINIMUM_STRETCH',it=60,force=()):
    """Blender: seams at chart borders, low-stretch unwrap, tight pack. returns per-corner uv (v down)"""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me=bpy.data.meshes.new('m');s=1/np.abs(V).max();me.from_pydata((V*s).tolist(),[],F.astype(int).tolist());ob=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob;ob.select_set(True)
    ed={};
    for i,p in enumerate(me.polygons):
        for k in p.edge_keys: ed.setdefault(k,[]).append(charts[i])
    for e in me.edges: 
        c=ed.get(e.key,[0]);e.use_seam=bool(len(c)==1 or c[0]!=c[-1])
    me.uv_layers.new(name='u')
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    try: bpy.ops.uv.unwrap(method=method,iterations=it,margin=.001,fill_holes=True)
    except Exception as ex: print('unwrap fallback',ex);bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.001)
    bpy.ops.object.mode_set(mode='OBJECT');u=np.empty(len(me.loops)*2,f32);me.uv_layers[0].uv.foreach_get('vector',u);u=u.reshape(-1,3,2).copy()
    # any chart that failed or folded over: open it with xatlas instead
    e1=u[:,1]-u[:,0];e2=u[:,2]-u[:,0];sa=(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]);n3=np.linalg.norm(fnormal(V,F),axis=1)
    for c in range(charts.max()+1):
        m=np.where(charts==c)[0]
        if len(m)==0: continue
        sg=np.sign(sa[m].sum());bad=n3[m][(sa[m]*sg)<=0].sum()/n3[m].sum();rt=np.abs(sa[m])/np.maximum(n3[m],1e-12);md=np.median(rt);st=n3[m][(rt<md/12)|(rt>md*12)].sum()/n3[m].sum()
        ex=np.ptp(u[m].reshape(-1,2),axis=0).max();thin=np.abs(sa[m]).sum()/2/max(ex*ex,1e-30)
        if c in force or bad>.004 or st>.03 or thin<.03:
            f,v=compact(F[m],V);d=fnormal(v,f).sum(0);d/=np.linalg.norm(d)+1e-20;h=np.array([0,1.,0]) if abs(d[1])<.9 else np.array([1.,0,0]);r=np.cross(h,d);r/=np.linalg.norm(r);q=v@np.stack([r,np.cross(d,r),d],1)
            def fold(w): e1=w[:,1]-w[:,0];e2=w[:,2]-w[:,0];sg=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0];return np.abs(sg[sg<0]).sum()/np.abs(sg).sum(),sg
            how='relief';w=None
            for zs in(1.,.6,.35):                                              # flatten it as a relief seen from its own front
                w=arap(q*np.array([1,1,zs]),f,30)[f];fo,sg=fold(w)
                if fo<.006: break
            if fo>.035:
                how='xatlas';w=xat(v,f);_,sg=fold(w)
                if sg.sum()<0: w=w*np.array([-1,1],f32)
            u[m]=(w-w.reshape(-1,2).min(0))/max(np.ptp(w.reshape(-1,2),axis=0).max(),1e-9)+np.array([10.*(c+1),0]);print(f'   chart {c}: folded {bad*100:.1f}% stretched {st*100:.1f}% -> {how} (folded {fo*100:.2f}%)')
    # even texel size: scale every island by its real area
    for c in range(charts.max()+1):
        m=np.where(charts==c)[0]
        if len(m): w=u[m].reshape(-1,2).astype(float);u[m]=((w-w.min(0))/max(np.ptp(w,axis=0).max(),1e-30)+np.array([2.*c,0])).reshape(-1,3,2)
    ek={}
    for i,f in enumerate(F):
        for j in range(3):
            q0,q1=j,(j+1)%3
            if f[q0]>f[q1]: q0,q1=q1,q0
            ek.setdefault((int(f[q0]),int(f[q1]),*np.round(np.r_[u[i,q0],u[i,q1]],5).tolist()),[]).append(i)
    pr=np.array([(v[0],w) for v in ek.values() for w in v[1:]] or [(0,0)]);ni,isl=connected_components(coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),(len(F),len(F))),directed=False)
    A3=np.bincount(isl,np.linalg.norm(fnormal(V,F),axis=1),ni);e1=u[:,1]-u[:,0];e2=u[:,2]-u[:,0];A2=np.bincount(isl,np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]),ni)
    k=np.sqrt(A3/np.maximum(A2,1e-12))/np.sqrt(A3.sum());ext=np.zeros(ni);
    for c in range(ni):
        w=u[isl==c].reshape(-1,2);ext[c]=np.ptp(w,axis=0).max()
    lim=4*np.sqrt(A3/A3.sum())+.002;k=np.minimum(k,lim/np.maximum(ext,1e-9))
    if scale is not None:
        cs=np.ones(ni);cs[isl]=np.asarray(scale)[charts];k=k*cs
    u=u*k[isl][:,None,None]
    print('   islands',ni,'charts',charts.max()+1,'sizes',np.sort(np.bincount(isl))[::-1][:12],'k',np.round(k[np.argsort(-A3)][:12],2))
    return pack(u,isl)
def split(V,N,F,U):
    """weld to unique (vertex,uv)"""
    vi=F.ravel();uv=U.reshape(-1,2);k=np.concatenate([vi[:,None].astype(np.int64),np.round(uv*65536).astype(np.int64)],1);_,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True)
    return V[vi[ix]],N[vi[ix]],uv[ix],inv.reshape(-1,3).astype(np.uint32)
def dilate(img,mask,it=24):
    import cv2
    m=mask>0;im=img.copy();k=np.ones((3,3),np.uint8)
    for _ in range(it):
        if m.all(): break
        w=cv2.blur(m.astype(f32),(3,3));s=cv2.blur(im.astype(f32)*m[...,None],(3,3));nm=(w>1e-6)&~m;im[nm]=np.clip(s[nm]/w[nm][:,None]+.5,0,255).astype(np.uint8);m|=nm
    if not m.all(): # everything else: the mean, so far mips stay sane
        mean=img[mask>0].mean(0); im[~m]=mean
    return im
def bake(s,P,N,U,F,W=1024,cage=.05,ne=None,aon=28,aod=None,aogrid=170,offs=.7):
    s.prep_ao(aogrid);ext=float((s.hi-s.lo).max());ne=ne or ext/1100;aod=aod or ext*.45
    alb=np.zeros((W,W,3),np.uint8);nor=np.zeros((W,W,4),np.uint8);nor[...,:2]=128;nor[...,2:]=255;mask=np.zeros((W,W),np.uint8)
    s.L.k_bake.restype=C.c_int;e1=U[F[:,1]]-U[F[:,0]];e2=U[F[:,2]]-U[F[:,0]];offs=3.2*float(np.sqrt(np.linalg.norm(fnormal(P,F),axis=1).sum()/np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()))/W   # badly stretched picture dots fall back to the plain mesh normal
    m=s.L.k_bake(fp(np.ascontiguousarray(P,f32)),fp(np.ascontiguousarray(N,f32)),fp(np.ascontiguousarray(U,f32)),fp(np.ascontiguousarray(F,np.uint32)),len(F),W,C.c_float(cage),C.c_float(ne),aon,C.c_float(aod),fp(alb),fp(nor),fp(mask),C.c_float(offs))
    print('   bake: used %.1f%% of the picture, missed %.2f%%'%((mask==2).mean()*100,100*m/max(1,(mask>0).sum())))
    return dilate(alb,mask),dilate(nor,mask),mask
def save_npz(path,P,N,U,F,ext=None):
    np.savez_compressed(path,pos=np.ascontiguousarray(P,f32),nrm=np.ascontiguousarray(N,f32),uv=np.ascontiguousarray(U,f32),ext=np.zeros((len(P),4),np.uint8) if ext is None else ext,idx=np.ascontiguousarray(F,np.uint32))
def lodmesh(P,N,U,F,target,err=.2,w=(.25,.6)):
    """light version that keeps the uv layout: seams collapse only along themselves"""
    d=(P.max(0)-P.min(0)).max();G,e=simplify(P,F,target,err=err,attr=np.concatenate([N,U*3],1),w=[w[0]]*3+[w[1]]*2)
    if len(G)>target*1.02: G,e=simplify(P,F,target,err=1.)
    if len(G)>target*1.05: G,e=simplify(P,F,target,err=1.,opt=4 if hasattr(mo,'SIMPLIFY_PRUNE') else 0)
    k=target
    while len(G)==0 or (len(G)<4 and k<len(F)): k=k*2+2;G,e=simplify(P,F,k,err=.3)
    G,P2,N2,U2=compact(G,P,N,U);_,iv=np.unique(np.round(P2/d*1e5).astype(np.int64),axis=0,return_inverse=True);iv=iv.ravel();M=np.zeros((iv.max()+1,3));M[iv]=P2;Nw=vnormal(M,iv[G].astype(np.uint32))[iv];Nw=Nw*np.sign((Nw*N2).sum(1,keepdims=True)+1e-9)*.5+N2*.5;return P2,(Nw/(np.linalg.norm(Nw,axis=1,keepdims=True)+1e-9)).astype(f32),U2,G
DIRS6=np.array([[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]],float)
def lab_cut(base,cut):
    # chart labels = direction label, cut again by a region number, so long shapes fold up small in the picture
    def f(V,F):
        c=V[F].mean(1);return base(V,F)*16+cut(c)
    return f
def lab_dirs(dirs,bias=None):
    dirs=np.array(dirs,float)
    def f(V,F):
        n=fnormal(V,F);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-20;q=n@dirs.T
        if bias is not None: q=q+np.array(bias)
        return q.argmax(1)
    return f
def build(s,id,n=260,tri0=5000,tri1=380,label=None,W=1024,cage=.05,scale=None,center=True,margin=.004,aon=28,ne=None,keep=.02,minfrac=.02,aod=None,extra=None,method='MINIMUM_STRETCH',grow=1.,attrw=.09):
    t=time.time();V,F=s.mesh(n);F,V=biggest(V,F,keep);hi=len(F)
    N=s.normals(V,s.h*.8);ext=float((s.hi-s.lo).max())
    G,e=simplify(V,F,tri0,err=.1,attr=N,w=[attrw]*3)
    if len(G)>tri0*1.1: G,e=simplify(V,F,tri0,err=.3)
    G,Vl=compact(G,V);Vl=Vl.astype(f32);print(f'   {id}: dense {hi} -> {len(G)} tris (err {e:.4f}) {time.time()-t:.0f}s',flush=True)
    lab=(label or lab_dirs([[0,0,1],[0,0,-1]]))(Vl,G);ch,_=clean_labels(Vl,G,lab,minfrac);sc=None
    if scale is None: scale=lambda c,n:1.16 if n[2]>0 else .90
    if scale: sc=np.array([scale(Vl[G[ch==c]].mean((0,1)),fnormal(Vl,G[ch==c]).sum(0)) for c in range(ch.max()+1)],float)
    U=unwrap(Vl,G,ch,sc,margin,method);Nl=vnormal(Vl,G);P,Nn,Uv,I=split(Vl,Nl,G,U)
    # drop zero-area uv/degenerate faces
    a=fnormal(P,I);I=I[np.linalg.norm(a,axis=1)>1e-12];print(f'   charts {ch.max()+1}, verts {len(P)} {time.time()-t:.0f}s',flush=True)
    alb,nor,mask=bake(s,P,Nn,Uv,I,W,cage,ne,aon,aod);print(f'   baked {time.time()-t:.0f}s',flush=True)
    c=(P.min(0)+P.max(0))/2 if center else np.zeros(3,f32);Pm=((P-c)*.01*grow).astype(f32)
    L=[(Pm,Nn,Uv,I)]; 
    if tri1: L.append(lodmesh(Pm,Nn,Uv,I,tri1))
    os.makedirs(OUT,exist_ok=True)
    for k,l in enumerate(L): save_npz(f'{OUT}/{id}_lod{k}.npz',*l)
    Image.fromarray(alb).save(f'{OUT}/{id}.png');Image.fromarray(nor,'RGBA').save(f'{OUT}/{id}_n.png')
    size=[round(float(v),4) for v in (Pm.max(0)-Pm.min(0))];info=dict(files={'lod0':f'{id}_lod0.npz','lod1':f'{id}_lod1.npz','albedo':f'{id}.png','normal_ao_rough':f'{id}_n.png'},size=size,tris=[int(len(l[3])) for l in L],verts=[int(len(l[0])) for l in L],dense_tris=hi)
    if extra: info.update(extra)
    man(id,info);print('  ',id,info['size'],info['tris'],info['verts'],f'{time.time()-t:.0f}s',flush=True);return info
def man(id,info):
    import fcntl
    p=OUT+'/manifest.json'
    with open(TMP+'/man.lock','w') as lk:
        fcntl.flock(lk,fcntl.LOCK_EX);m=json.load(open(p)) if os.path.exists(p) else {};m.setdefault('pieces',{})[id]=info;json.dump(m,open(p,'w'),indent=1)
