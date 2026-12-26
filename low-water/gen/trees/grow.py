"""Growing a tree: crooked trunk and limbs first (they lean to the light), then twigs by space colonisation, thickness by the pipe model."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
norm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
UP=np.array([0,1.,0])
def catmull(pts,step):
    p=np.asarray(pts,float);d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1)**.7)];f=CubicSpline(d,p,bc_type='natural');q=f(np.linspace(0,d[-1],400))
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))];n=max(2,int(round(l[-1]/step)));t=np.linspace(0,l[-1],n+1);return np.stack([np.interp(t,l,q[:,i]) for i in range(3)],1)
class Tree:
    def __init__(s,cfg):
        s.c=cfg;s.r=np.random.default_rng(cfg.get('seed',1));s.p=[];s.par=[];s.kind=[];s.clumps=[];s.limbs=[]
    def add(s,p,par,kind): s.p.append(np.asarray(p,float));s.par.append(par);s.kind.append(kind);return len(s.p)-1
    def line(s,pts,par,kind):
        ids=[]
        for q in pts: par=s.add(q,par,kind);ids.append(par)
        return ids
    def shoot(s,p0,d,L,kind,par,up=.0,kink=.10,to=None,topull=0.,sag=0.):
        """walk a limb: correlated wander, turning up (or toward a point), sagging with its weight in the middle"""
        D=s.c['D'];n=max(2,int(L/D));d=norm(np.asarray(d,float));p=np.asarray(p0,float).copy();w=np.zeros(3);ids=[]
        for i in range(n):
            w=.72*w+s.r.normal(0,kink,3);f=i/n;d=d+w*.35+UP*(up*f-sag*(1-f))*D/L*2
            if to is not None: d=d+norm(np.asarray(to)-p)*topull
            d=norm(d);p=p+d*D;par=s.add(p,par,kind);ids.append(par)
        return ids
    def build(s):
        c=s.c;r=s.r;D=c['D'];ck=c.get('kink',.12)
        s.trunks=[]
        for st in c['stems']:
            P=catmull(st['pts'],D);n=len(P);w=np.cumsum(r.normal(0,1,(n,3)),0);w-=np.linspace(0,1,n)[:,None]*w[-1];w[:,1]*=.2;f=np.linspace(0,1,n)[:,None]
            P=P+w*D*.10*st.get('wob',1.)*np.minimum(1,f*5);ids=s.line(P,-1,0);s.trunks.append((ids,st))
        for ids,st in s.trunks:
            L=st.get('limbs');n=len(ids)
            if L:
                az=L.get('az0',r.uniform(0,6.28))
                for i in range(L['n']):
                    f=(i+r.uniform(-.3,.3))/max(1,L['n']-1);f=min(max(f,0),1);t=L['t0']+(L.get('t1',.97)-L['t0'])*f**L.get('tp',.9);k=ids[min(n-2,int(t*(n-1)))]
                    az+=2.4+r.normal(0,.35);dx=np.array([np.cos(az),0,np.sin(az)]);bias=1+c.get('light',.0)*dx[0]
                    ln=np.interp(f,[0,.35,.7,1],L['len'])*r.uniform(.8,1.2)*bias;el=np.radians(np.interp(f,[0,1],L['el'])+r.normal(0,7))
                    s.limb(k,dx*np.cos(el)+UP*np.sin(el),ln,L)
            for e in st.get('extra',[]):
                k=ids[int(np.argmin([abs(s.p[i][1]-e['y']) for i in ids]))];a=np.radians(e['az']);el=np.radians(e['el']);s.limb(k,np.array([np.cos(a)*np.cos(el),np.sin(el),np.sin(a)*np.cos(el)]),e['len'],{**(L or {}),**e})
            if st.get('top',True): s.clump(s.p[ids[-1]],c['rc']*.95)
        s.colonise();s.smooth();s.pipe();return s
    def clump(s,p,rad): s.clumps.append((np.asarray(p,float)+s.r.normal(0,.22,3)*rad,rad*s.r.uniform(.75,1.25)))
    def limb(s,k,d,ln,L,lev=0):
        c=s.c;r=s.r;ids=s.shoot(s.p[k],d,ln,1+lev,k,up=L.get('up',.6),kink=c.get('kink',.12),sag=L.get('sag',.0));n=len(ids);s.limbs.append(ids)
        s.clump(s.p[ids[-1]],c['rc']*(1 if lev==0 else .85));s.clump(s.p[ids[int(n*.62)]],c['rc']*.62)
        m=L.get('sub',3) if lev==0 else L.get('sub2',0);sg=r.choice([-1,1])
        for j in range(m):
            t=L.get('s0',.38)+(.9-L.get('s0',.38))*(j+r.uniform(-.2,.2)+.3)/m;q=ids[min(n-2,max(1,int(t*n)))];dd=norm(s.p[q]-s.p[s.par[q]]);sd=norm(np.cross(dd,UP)+r.normal(0,.35,3));sg=-sg
            v=dd*np.cos(.85)+sd*sg*np.sin(.85)*r.uniform(.8,1.3)+UP*r.uniform(-.15,.3);l=ln*(1-t*.55)*r.uniform(.4,.65)
            if l>s.c['D']*2.5: s.limb(q,v,l,L,lev+1)
    def colonise(s):
        c=s.c;r=s.r;D=c['D'];A=[];vol=np.array([q[1]**3 for q in s.clumps]);share=vol**.8*r.uniform(.45,1.4,len(vol));share/=share.sum()
        for (p,R),w in zip(s.clumps,share):
            n=max(4,int(c['attract']*w));u_=norm(r.normal(0,1,(n,3)));u=u_*r.uniform(0,1,(n,1))**(1/3.)*R*(1+.22*np.sin(3*np.arctan2(u_[:,2],u_[:,0])+p[0]*5)+.18*np.sin(4*u_[:,1]+p[2]*7))[:,None]*np.array([1,c.get('flat',.72),1]);A.append(p+u)
        A=np.concatenate(A);A=A[A[:,1]>c.get('ymin',1.2)];keep=c.get('dk',1.7)*D;di=c.get('di',9)*D;trop=np.array(c.get('trop',[0,.12,0]),float);start=[i for i in range(len(s.p)) if s.kind[i]>0 or s.p[i][1]>c['ycrown']]
        P=[s.p[i] for i in start];ids=list(start)
        nk={i:0 for i in ids}
        for it in range(90):
            if not len(A): break
            T=cKDTree(np.array(P));d,j=T.query(A);A=A[d>keep];j=j[d>keep];d=d[d>keep];m=d<di
            if not m.any(): break
            uj=np.unique(j[m]);new=0
            for q in uj:
                a=A[m&(j==q)];v=norm(a-P[q]).sum(0);base=s.p[ids[q]]-s.p[s.par[ids[q]]] if s.par[ids[q]]>=0 else UP
                v=norm(norm(v)+.55*norm(base)+trop+r.normal(0,.13,3));x=P[q]+v*D
                if T.query(x)[0]<D*.45 or nk[ids[q]]>=3: continue
                i=s.add(x,ids[q],3);nk[ids[q]]+=1;P.append(x);ids.append(i);nk[i]=0;new+=1
            if not new: break
    def smooth(s):
        s.p=np.array(s.p);s.par=np.array(s.par);s.kind=np.array(s.kind);n=len(s.p);ch=np.bincount(s.par[s.par>=0],minlength=n)
        for _ in range(2):
            q=s.p.copy();cnt=np.zeros(n);acc=np.zeros((n,3));m=s.par>=0;np.add.at(acc,s.par[m],s.p[m]);np.add.at(cnt,s.par[m],1);k=(cnt>0)&m&(s.kind==3);q[k]=.5*s.p[k]+.25*acc[k]/cnt[k][:,None]+.25*s.p[s.par[k]];s.p=q
        s.nch=ch
    def pipe(s):
        """r^e = sum of children r^e ; e is found so that the trunk comes out at the wanted thickness"""
        n=len(s.p);c=s.c;rt=c.get('rtip',.006);seg=np.r_[[0. if q<0 else np.linalg.norm(s.p[i]-s.p[q]) for i,q in enumerate(s.par)]]
        base=s.trunks[0][0][0];order=np.arange(n)[::-1];s.seg=seg
        def run(e):
            a=np.zeros(n);g=rt**e
            for i in order:              # children always come after their parents
                a[i]=max(a[i],g)+g*.10
                if s.par[i]>=0: a[s.par[i]]+=a[i]
            return a**(1/e)
        lo,hi=1.35,4.
        for _ in range(26):
            e=(lo+hi)/2
            if run(e)[base]>c['r13']: lo=e
            else: hi=e
        r_=run(e);s.e=e;d=np.zeros(n)
        for i in range(n):
            if s.par[i]>=0: d[i]=d[s.par[i]]+seg[i]
        s.dist=d
        for ids,st in s.trunks:          # trunks keep tapering below the crown
            y=s.p[ids][:,1];yc=max(c['ycrown'],1e-3);r_[ids]*=1+c.get('taper',.16)*np.clip(1-y/yc,0,1)-.16*0
        s.rad=r_;s.dmax=d.max();rb=r_[base];s.flex=np.clip(.62*(d/s.dmax)**1.35+.38*(1-np.sqrt(np.clip(r_/rb,0,1)))*np.clip(d/(.25*s.dmax),0,1),0,1)
        nch=np.zeros(n,int);tips=np.zeros(n,int)
        for i in order:
            if tips[i]==0: tips[i]=1
            if s.par[i]>=0: tips[s.par[i]]+=tips[i];nch[s.par[i]]+=1
        s.tips=tips;s.nch=nch
    def chains(s):
        """every chain follows the thickest child; returns lists of node ids, the first one being the parent it springs from"""
        n=len(s.p);main=np.full(n,-1);best=np.zeros(n)
        for i in range(n):
            q=s.par[i]
            if q>=0:
                turn=0
                w=s.rad[i]*(1+(s.kind[i]==s.kind[q])*.8)
                if w>best[q]: best[q]=w;main[q]=i
        out=[]
        for i in range(n):
            q=s.par[i]
            if q<0 or main[q]!=i:
                ch=[q,i] if q>=0 else [i]
                while main[ch[-1]]>=0: ch.append(main[ch[-1]])
                out.append(ch)
        return out
