import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import warnings;warnings.filterwarnings('ignore')
import numpy as np, json, sys, os
from PIL import Image
from grow import Tree,norm,UP
from mesh import *
from cfg import CFG
OUT=LW+'/assets/trees/'
ATL=json.load(open(OUT+'atlas.json'))['tiles'];BARK=dict(sycamore=0,pecan=1,elm=2,cedar=3,dead=4)
_im=None
def atlas():
    global _im
    if _im is None: _im=np.asarray(Image.open(OUT+'leaves.png'))
    return _im
_bb={}
def tilebox(nm):
    """the filled part of a tile: u0,v0,u1,v1 in picture units, and in metres from the stalk"""
    if nm not in _bb:
        t=ATL[nm];a=atlas()[t['row']*512:t['row']*512+512,t['col']*512:t['col']*512+512,3]>40;ys,xs=np.nonzero(a);x0,x1,y0,y1=xs.min()-3,xs.max()+4,ys.min()-3,508;m=t['metres']/512
        _bb[nm]=((t['col']*512+x0)/4096,(t['row']*512+y0)/2048,(t['col']*512+x1)/4096,(t['row']*512+y1)/2048,(x0-256)*m,(x1-256)*m,(504-y0)*m,(504-y1)*m,t['cover'])
    return _bb[nm]
def write(name,kind,k,M,stats):
    P,N,U,E,I=M;ok=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)>1e-10;I=I[ok]
    np.savez(OUT+f'{name}_{kind}_lod{k}.npz',pos=P.astype(np.float32),nrm=norm(N).astype(np.float32),uv=U.astype(np.float32),ext=np.clip(np.round(E),0,255).astype(np.uint8),idx=I.astype(np.uint32));stats[f'{kind}_lod{k}']=[len(I),len(P)]
# ---------------------------------------------------------------- wood
def flare(c,r,seed):
    """root swellings round the foot of the trunk"""
    rg=np.random.default_rng(seed);n=c.get('roots',6);a=(np.arange(n)+rg.uniform(-.28,.28,n))/n*2*np.pi+rg.uniform(0,6);am=rg.uniform(.45,1.,n)*c.get('flare',.75);w=rg.uniform(.26,.42,n);hh=rg.uniform(.28,.62,n)*(r/.4)**.6
    ph=rg.uniform(0,6.28,8)
    def f(phi,y):
        o=np.ones_like(phi)
        for i in range(n): d=np.angle(np.exp(1j*(phi-a[i])));o+=am[i]*np.exp(-(d/w[i])**2)*np.exp(-np.maximum(y,-.05)/hh[i])*(1 if y>-.05 else 1.05)
        o+=.12*np.exp(-max(y,0)/(.9*r/.4))+.22*np.exp(-max(y,-.1)/(.22*r/.4))
        o+=.035*np.sin(2*phi+ph[0]+y*.5)+.03*np.sin(3*phi+ph[1]-y*.7)+.016*np.sin(5*phi+ph[2]+y*1.3)      # never a perfect circle
        return o
    return f,a,am
def wood(T,lod,rng):
    c=T.c;M=Mesh();bark=BARK[c['bark']];ch=T.chains();P=T.p;R=T.rad;info={}
    H_=P[:,1].max();fl0=max(.007,.03*H_/18);cut=[0.,.0011*H_,.0033*H_][lod];bud=[c.get('wood0',15000),c.get('wood1',2800),c.get('wood2',205)][lod];q=[1.,.62,.34][lod]
    tr={t[0][0]:t[1] for t in T.trunks};jobs=[]
    def sides(r,trunk):
        s=int(round(np.interp(r,[0,.008,.02,.05,.1,.2,.4],[3,3,4,6,9,13,18])));
        if trunk: s=max(s,int(np.interp(r,[0,.03,.1,.2],[5,8,14,18])))
        return max(3,int(round(s*q)))
    for h in ch:
        trunk=h[0] in tr;p=P[h].copy();r=R[h].copy();fx=T.flex[h].copy()
        if not trunk:
            if r[1]<cut or len(h)<2: continue
            r0=min(r[0]*.8,r[1]*1.30);r[0]=r0
            d_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];r=r*(1+.38*np.exp(-np.maximum(d_-R[h[0]],0)/(1.6*r[1]+.02)))      # collar where a limb leaves
        L=np.linalg.norm(np.diff(p,axis=0),axis=1).sum();jobs.append((r[1]*L if not trunk else 1e9,trunk,h,p,r,fx))
    jobs.sort(key=lambda j:-j[0]);used=0;phb={}
    lim={}
    def limb_of(i):          # one phase per main limb
        j=i
        while T.par[j]>=0 and T.kind[j]!=1 and T.kind[j]!=0: j=T.par[j]
        while T.par[j]>=0 and T.kind[j]==1 and T.kind[T.par[j]]==1: j=T.par[j]
        return j
    count=0
    for _,trunk,h,p,r,fx in jobs:
        if used>bud and not trunk: break
        # thin out rings: keep where it bends or where the thickness changes
        n=len(h);keep=[0];tol=[.10,.3,.9][lod]
        for i in range(1,n-1):
            if (i==1 and not trunk and lod<2): keep.append(i);continue
            j=keep[-1];s=p[i+1]-p[j];l=np.linalg.norm(s);dv=np.linalg.norm(np.cross(p[j+1:i+1]-p[j],s/l),axis=1).max() if i>j else 0;gap=np.linalg.norm(p[i]-p[j])
            if dv>tol*max(r[i],fl0*(.4 if lod==0 else 1)) or gap>[7,14,40][lod]*max(r[i],fl0): keep.append(i)
        keep.append(n-1);keep=sorted(set(keep));lb=limb_of(h[1] if len(h)>1 else h[0]);ph=phb.setdefault(lb,int(rng.integers(0,256))) if not trunk else 0
        if trunk:
            st=tr[h[0]];y0=p[0][1];rb=r[0];info.setdefault('foot',[]).append((p[0],rb));main=h[0]==T.trunks[0][0][0]
            zs=np.array([[-.6,-.3,-.08,.04,.14,.27,.45,.7,1.0,1.35,1.8,2.3,2.9,3.5],[-.6,-.05,.15,.45,1.0,2.0,3.4],[-.5,.0,.9]][lod],float);zs=zs[(zs<P[h[-1]][1]*.8)]
            if c.get('stemtree'): zs=np.array([[-.4,-.05,.1,.3],[-.4,.1],[-.3]][lod])
            yy=p[:,1];lo=[np.array([np.interp(z,yy,p[:,0]),z,np.interp(z,yy,p[:,2])]) if z>0 else p[0]+np.array([0,z,0])+(p[1]-p[0])*np.array([1,0,1])*min(0,z)*.5 for z in zs];ks=[k for k in keep if yy[k]>zs[-1]+.25]
            rr=np.r_[np.interp(zs,yy,r),r[ks]];ff=np.r_[np.interp(np.maximum(zs,0),yy,fx),fx[ks]];pp=np.vstack([lo,p[ks]]);F=None
            if not c.get('stemtree'):
                fl,a,am=flare(c,rb,c['seed']+5);F=lambda phi,k:fl(phi,pp[k][1])
                scars=[(rng.uniform(0,6.28),rng.uniform(.5,max(.6,c['ycrown']*.9)),rng.uniform(.5,.9)*rb*.55) for _ in range(c.get('scars',3))]
                def lobe(phi,k,fl=fl,pp=pp,rr=rr):
                    o=fl(phi,pp[k][1])
                    for an,y,s in scars: dd=((np.angle(np.exp(1j*(phi-an)))*rr[k])**2+(pp[k][1]-y)**2)/s**2;o=o+(.16*np.exp(-dd)-.13*np.exp(-dd*5))
                    return o
                F=lobe
            sd=[sides(x,True) for x in rr];
            if lod==0 and not c.get('stemtree'): sd=[36 if y<.55 and rb>.12 else max(s,20) if y<3 else s for s,y in zip(sd,pp[:,1])]
            tube(M,pp,rr,sd,bark,ff,0,lobe=F);used=sum(len(i) for i in M.I)
            if lod<2 and not c.get('stemtree'):      # roots leaving the foot and diving into the ground
                for i in range(len(a)):
                    kA=.6+.55*am[i]/c.get('flare',.75);L=rb*rng.uniform(2.4,4.4)*kA;t=np.linspace(0,1,[10,5][lod]);bend=np.cumsum(rng.normal(0,.10,len(t)))+rng.normal(0,.35)*t**1.5
                    rad=rb*.75+L*t;hgt=rb*1.05*kA*np.exp(-t*L/(rb*.95))-.02-.26*t**1.6-(t>.98)*.12;ang=a[i]+bend;q_=np.stack([rad*np.cos(ang),hgt-rb*.12,-rad*np.sin(ang)],1)+p[0];rr_=rb*np.interp(t,[0,.25,.6,1],[.40,.30,.19,.08])*kA;lump=rng.uniform(0,6)
                    tube(M,q_,rr_,[[10,6][lod]]*len(t),bark,t*0,0,vmin=.6,lobe=lambda phi,k,l=lump:1+.12*np.cos(2*phi)+.07*np.sin(3*phi+l+k*.6))
        else:
            k=keep;tube(M,p[k],r[k],[sides(x,False) for x in r[k]],bark,fx[k],ph)
        count+=1;used=sum(len(i) for i in M.I)
    # dead stubs
    if lod<2:
        for _ in range(c.get('stubs',5)):
            big=[l for l in T.limbs if len(l)>3];src=T.trunks[0][0] if rng.random()<.6 or not big else big[rng.integers(len(big))]
            i=src[int(rng.uniform(.18,.75)*(len(src)-1))]
            if P[i][1]<min(1.2,.2*H_): continue
            dv=P[i]-P[T.par[i]] if T.par[i]>=0 else UP;s=norm(np.cross(dv,rng.normal(0,1,3)));d=norm(s+norm(dv)*rng.uniform(.2,.8));rs=min(R[i]*.4,rng.uniform(.02,.055)*min(1,H_/12));L=R[i]+rng.uniform(.08,.5)*min(1,H_/12);t=np.linspace(0,1,4)[:,None];cv=rng.normal(0,.12,3)
            tube(M,P[i]+d*L*t+cv*L*t**2,rs*np.array([1.5,1.05,.85,.6]),[[7,4][lod]]*4,bark,np.full(4,T.flex[i]),0,cap=True)
    P_,N_,U_,E_,I_=M.arr();N_=smooth_normals(P_,I_);return [P_,N_,U_,E_,I_],info
# ---------------------------------------------------------------- leaves
def spots(T,rng):
    """where sprays hang: along the last thin shoots, every tip first"""
    c=T.c;P=T.p;tw=(T.tips<=c.get('tipmax',3))&(T.kind>0)&(P[:,1]>c.get('ymin',1.2));ids=np.nonzero(tw)[0];tip=ids[T.nch[ids]==0];rest=np.setdiff1d(ids,tip);n=c['cards'];S=list(tip)
    if len(S)>n: S=list(rng.permutation(S)[:n])
    more=n-len(S);src=rest if len(rest) else tip;S+=list(rng.choice(src,more,replace=more>len(src))) if more>0 else []
    S=np.array(S);d=norm(P[S]-P[T.par[S]]);f=np.zeros(len(S));f[len(tip):]=rng.uniform(0,1,max(0,len(S)-len(tip)));at=P[S]-(P[S]-P[T.par[S]])*f[:,None];return S,at,d,(np.arange(len(S))<len(tip))
def cards(T,at,d,side,size,tiles,flex,phase,hue,openn,rng,rows=3,droop=None,ncard=None):
    """gently bent strips; size 1 = true size of the spray"""
    c=T.c;cw=c.get('cw',1.);n=len(at);dr=c.get('droop',.18) if droop is None else droop;M=Mesh();P=[];U=[];E=[];I=[];NN=[];cen=T.crown_c;t=np.linspace(0,1,rows);tw=rng.normal(0,.35,n);bow=rng.normal(0,.10,n);fold=rng.uniform(-.22,.22,n)
    for i in range(n):
        u0,v0,u1,v1,x0,x1,h,h0,_=tilebox(tiles[i]);k=size[i];dv=d[i];s=norm(side[i]-dv*(side[i]@dv));nr=np.cross(s,dv);X=[]
        if rng.random()<.5: u0,u1=u1,u0;x0,x1=-x1,-x0;u0,u1=u1,u0;fl=True         # mirror half of them
        else: fl=False
        for j,q in enumerate(t):
            a=tw[i]*(q-.3);ss=s*np.cos(a)+nr*np.sin(a);mid=at[i]+dv*(h0+(h-h0)*q)*k+nr*bow[i]*h*k*4*q*(1-q)-UP*dr*h*k*q*q
            X+=[mid+ss*x0*k*cw,mid+ss*x1*k*cw]
        X=np.array(X);P.append(X);uu=(u1,u0) if fl else (u0,u1);U+=[[uu[z],v1+(v0-v1)*q] for q in t for z in(0,1)]
        b=i*rows*2
        for j in range(rows-1):
            o=b+j*2;w=(o,o+1,o+3,o+2);I+=[(w[0],w[1],w[2]),(w[0],w[2],w[3])]
        no=norm(X-cen[i]);nc=nr if nr@(X.mean(0)-cen[i])>0 else -nr;NN.append(norm(no*1.0+norm((X-T.mid)/np.array(T.ext))*.55+nc*(ncard or c.get('ncard',.45))+UP*.12))
        fx=np.clip(flex[i]+.06+.22*t*k,0,1);E.append(np.stack([np.repeat(fx,2)*255,np.full(rows*2,phase[i]),np.repeat(openn[i],1).repeat(rows*2) if np.ndim(openn[i])==0 else openn[i],np.full(rows*2,hue[i])],1))
    return [np.concatenate(P),np.concatenate(NN),np.array(U),np.concatenate(E),np.array(I)]
def make(name,only_wood=False):
    c=CFG[name];rng=np.random.default_rng(c['seed']*7+1);T=Tree(c).build();stats={};k_=c['H']/(T.p[:,1].max()+c['top']);T.p=T.p*k_;T.clumps=[(a*k_,b*k_) for a,b in T.clumps]
    nw=c['cards'];c=dict(c,cards=int(nw*1.3));T.c=c;S,at,d,istip=spots(T,rng)
    # few leaves live in the dark middle: drop the most shaded places first, which opens the crown from below
    K0=Crown(at,np.full(len(at),.25*(c['rc']/1.8)**2),max(.12,np.ptp(at,axis=0).max()/22));o=K0.see(at,k=.5);keep=np.sort(np.argsort(-(o/o.std()+rng.normal(0,.55,len(o))))[:nw]);S,at,d,istip=S[keep],at[keep],d[keep],istip[keep];n=len(S)
    # each card belongs to the nearest foliage mass: normals swell out of that mass and the crown
    C=np.array([q[0] for q in T.clumps]);from scipy.spatial import cKDTree
    _,j=cKDTree(C).query(at,3);w=1/(np.linalg.norm(C[j]-at[:,None],axis=2)+.3);T.crown_c=((C[j]*w[...,None]).sum(1)/w.sum(1)[:,None])-UP*c['rc']*.35;T.mid=at.mean(0)-UP*.1*np.ptp(at[:,1]);T.ext=np.maximum(np.percentile(np.abs(at-T.mid),90,axis=0),.3)
    out=norm(at-T.crown_c);lit=norm((at-T.mid)/T.ext)
    dv=norm(d*c.get('along',.8)+out*.55+rng.normal(0,.38,(n,3))+np.array([0,c.get('hang',-.05),0]));sd=norm(np.cross(dv,UP)+rng.normal(0,c.get('roll',.95),(n,3)))
    names=list(c['tiles']);pw=np.array([c['tiles'][k] for k in names],float)
    # colour turns limb by limb: outer and upper masses are further on
    g=np.random.default_rng(c['seed']).normal(0,1,len(C))[j[:,0]]*.8+.5*lit[:,1]+.25*np.linalg.norm(lit*[1,0,1],axis=1)+rng.normal(0,.75,n);rk=np.argsort(np.argsort(g))/n;cum=np.cumsum(pw)/pw.sum();tile=[names[min(int(np.searchsorted(cum,x)),len(names)-1)] for x in rk]
    size=c.get('size',1.)*rng.uniform(.8,1.22,n);flex=T.flex[S];ph=rng.integers(0,256,n);hue=np.clip(rng.normal(128,34,n)+18*g,8,248)
    area=np.array([(tilebox(t)[5]-tilebox(t)[4])*tilebox(t)[6]*.62 for t in tile])*size**2*np.array([ATL[t]['cover'] for t in tile])/.62*1.0
    mc=at+dv*(np.array([tilebox(t)[6] for t in tile])*size)[:,None]*.5;cell=max(.12,T.ext.max()/11);K=Crown(mc,area,cell);T.K=K
    def sky(P,N=None): return np.clip(28+232*K.see(P,N,k=c.get('kk',.5))**.8,45,255)
    op=sky(mc);L0=cards(T,at,dv,sd,size,tile,flex,ph,hue,op,rng);P0=L0[0];op2=np.clip(sky(P0),45,255);L0[3][:,2]=op2;write(name,'leaf',0,L0,stats)
    box=np.array([P0.min(0),P0.max(0)]);f0,col0=coverage(P0,L0[2],L0[4],atlas(),box);log=[f'cover {np.round(f0,2)}']
    # lighter levels: the cards are gathered into fewer, bigger ones and their size is tuned until the crown covers the same share of sky
    from scipy.cluster.vq import kmeans2
    far=c['far']
    for lod,nc,rows in((1,c.get('cards1',1150),3),(2,c.get('cards2',310),2)):
        nc=min(nc,n);km,lb=kmeans2(mc,mc[np.random.default_rng(3).choice(n,nc,replace=False)],iter=6,seed=1,minit='matrix');cnt=np.bincount(lb,minlength=nc);ok=cnt>0;av=lambda a:np.stack([np.bincount(lb,a[:,q],nc) for q in range(a.shape[1])],1)[ok]/cnt[ok][:,None]
        ce=av(mc);dd=norm(norm(av(dv))+.5*norm((ce-T.mid)/T.ext)+rng.normal(0,.25,(len(ce),3)));w=(cnt[ok]/cnt[ok].mean())**.33;tl=[];g_=np.bincount(lb,g,nc)[ok]/cnt[ok]
        rk=np.argsort(np.argsort(g_+rng.normal(0,.3,len(g_))))/len(g_)
        for x in rk:
            if lod==1 and rng.random()<c.get('mix1',.8): tl.append(names[min(int(np.searchsorted(cum,x)),len(names)-1)])
            else: tl.append(far if isinstance(far,str) else far[min(int(x*len(far)),len(far)-1)])
        hh=np.array([tilebox(t)[6] for t in tl]);T.crown_c_=T.crown_c;T.crown_c=av(T.crown_c_);fl=np.bincount(lb,flex,nc)[ok]/cnt[ok];hu=np.clip(128+18*g_+rng.normal(0,14,len(g_)),8,248);phx=rng.integers(0,256,len(ce));sdd=norm(np.cross(dd,UP)+rng.normal(0,1.,dd.shape));lo,hi=.3,5.
        for _ in range(9):
            k=np.sqrt(lo*hi);r2=np.random.default_rng(9);sz=w*k*(1/hh)*hh.mean()*r2.uniform(.9,1.1,len(w));Lk=cards(T,ce-dd*(hh*sz)[:,None]*.5,dd,sdd,sz,tl,fl,phx,hu,np.full(len(ce),200.),r2,rows=rows,ncard=1.1);f,col=coverage(Lk[0],Lk[2],Lk[4],atlas(),box)
            if f.mean()<f0.mean(): lo=k
            else: hi=k
        Lk[3][:,2]=np.clip(sky(Lk[0])*.9,45,255);T.crown_c=T.crown_c_;write(name,'leaf',lod,Lk,stats);log.append(f'lod{lod} x{k:.2f} cover {np.round(f,2)} colour {np.round(col/col0,2)}')
    for lod in(0,1,2):
        W,info=wood(T,lod,np.random.default_rng(c['seed']+99));P_=W[0];W[3][:,2]=np.where(P_[:,1]<-.02,60,sky(P_+W[1]*.05,W[1]));write(name,'wood',lod,W,stats)
    top=P0[:,1].max();b=T.trunks[0][0];r13=np.interp(1.3,T.p[b][:,1],T.rad[b]);cr=np.percentile(np.hypot(P0[:,0]-T.mid[0],P0[:,2]-T.mid[2]),97)
    m=dict(species=c['species'],height=round(float(top),2),crown_radius=round(float(cr),2),crown_centre_xz=[round(float(T.mid[0]),2),round(float(T.mid[2]),2)],crown_base=round(float(np.percentile(P0[:,1],3)),2),trunk_radius_1_3m=round(float(r13),3),lean_deg=round(float(np.degrees(np.arctan2(np.hypot(*(T.p[b[-1]]-T.p[b[0]])[[0,2]]),T.p[b[-1]][1]))),1),lean_towards='+X' if name.endswith('_a') and c.get('lean') else None,bark=c['bark'],leaf_tiles=sorted(set(tile)),far_tile=far,
      files={f'{k}_lod{l}':f'{name}_{k}_lod{l}.npz' for k in('wood','leaf') for l in(0,1,2)},triangles={f'lod{l}':dict(wood=stats[f'wood_lod{l}'][0],leaf=stats[f'leaf_lod{l}'][0],total=stats[f'wood_lod{l}'][0]+stats[f'leaf_lod{l}'][0]) for l in(0,1,2)},vertices={f'lod{l}':stats[f'wood_lod{l}'][1]+stats[f'leaf_lod{l}'][1] for l in(0,1,2)})
    print(name,'nodes',len(T.p),'e %.2f'%T.e,{k:v['total'] for k,v in m['triangles'].items()},'wood',[m['triangles'][f'lod{l}']['wood'] for l in(0,1,2)],'h',m['height'],'cr',m['crown_radius'],'r',m['trunk_radius_1_3m'],'tips',istip.sum(),'/',n,'sky',np.percentile(op2,[2,50,98]).astype(int),*log,flush=True)
    f=OUT+'manifest.json';J=json.load(open(f)) if os.path.exists(f) else {};J.setdefault('trees',{})[name]=m;json.dump(J,open(f,'w'),indent=1);return T
if __name__=='__main__':
    for n in(sys.argv[1:] or CFG): make(n)
