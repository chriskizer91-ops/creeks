"""fallen sycamore, driftwood, and bank roots"""
import warnings;warnings.filterwarnings('ignore')
import numpy as np, json, os, sys
from mesh import *
from grow import norm,UP
import trees as TR
OUT=TR.OUT
def occl(P,N,I,ground=True,back=False,n=40,reach=1.6):
    """open share of the hemisphere, by rays (Blender's BVH)"""
    import bpy
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    b=BVHTree.FromPolygons(P.tolist(),I.tolist());D=sphere(n);q=np.round(P*500).astype(int);_,first,inv=np.unique(np.c_[q,np.round(N*2).astype(int)],axis=0,return_index=True,return_inverse=True);o=np.zeros(len(first))
    for k,i in enumerate(first):
        p=P[i]+N[i]*.012;s=w=0
        for d in D:
            c=d@N[i]
            if c<.05: continue
            sky=(.35+.65*max(d[1],0)) if d[1]>-.3 else .22
            w+=c*sky
            if ground and d[1]<0 and p[1]>-.05 and p[1]/-d[1]<reach*.5: s+=c*sky*.25;continue
            if back and d[2]<0: s+=c*sky*.35;continue
            if b.ray_cast(Vector(p),Vector(d),reach)[0] is None: s+=c*sky
        o[k]=s/max(w,1e-6)
    return np.clip(40+215*o[inv.ravel()],40,255)
def save(name,lod,M,stats,leaf=None,**k):
    P,N,U,E,I=M.arr();has=np.linalg.norm(N,axis=1)>.1;S=smooth_normals(P,I);N=np.where(has[:,None],N,S);E[:,2]=occl(P,N,I,**k);TR.write(name,'wood',lod,[P,N,U,E,I],stats)
    if leaf is not None: TR.write(name,'leaf',lod,leaf,stats)
def reg(name,stats,**k):
    L=sorted({int(x[-1]) for x in stats});f=OUT+'manifest.json';J=json.load(open(f)) if os.path.exists(f) else {}
    J.setdefault('pieces',{})[name]=dict(files={x:f'{name}_{x}.npz' for x in stats},triangles={f'lod{l}':sum(v[0] for q,v in stats.items() if q.endswith(str(l))) for l in L},vertices={f'lod{l}':sum(v[1] for q,v in stats.items() if q.endswith(str(l))) for l in L},**k);json.dump(J,open(f,'w'),indent=1);print(name,J['pieces'][name]['triangles'],flush=True)
def walk(r,p,d,L,n,kink,pull=(0,0,0),w0=.7,climb=1.):
    p=np.asarray(p,float);d=norm(np.asarray(d,float));w=np.zeros(3);o=[p]
    for i in range(n): w=w0*w+r.normal(0,kink,3);d=norm(d+w+np.asarray(pull)/n);d=norm(np.array([d[0],min(d[1],climb),d[2]]));p=p+d*L/n;o.append(p)
    return np.array(o)
def broken(M,r,P,R,side,bark,wood=4,jag=.6,flex=0,phase=0,vmin=.6,lobe=None):
    """tube with a splintered end"""
    k=side;tube(M,P,R,[k]*len(P),bark,np.full(len(P),flex),phase,vmin=vmin,lobe=lobe);d,A,B=frames(P);phi=np.arange(k)/k*2*np.pi;e=R[-1];o=(A[-1]*np.cos(phi)[:,None]+B[-1]*np.sin(phi)[:,None]);f=lobe(phi,len(P)-1)[:,None] if lobe is not None else 1.
    rim=P[-1]+o*e*f;tip=P[-1]+o*e*.78*f+d[-1]*(r.uniform(0,jag,k)*e*1.6)[:,None];c=P[-1]+d[-1]*e*.1;X=np.vstack([rim,tip,tip,[c]]);U=np.vstack([np.stack([phi*.16,np.zeros(k)],1),np.stack([phi*.16,np.full(k,.12)],1),np.stack([phi*.16,np.full(k,.12)],1),[[.5,.3]]]);I=[]
    for i in range(k): j=(i+1)%k;I+=[(i,j,k+j),(i,k+j,k+i),(2*k+i,2*k+j,3*k)]
    M.add(X,U,np.tile([flex*255,phase,255,wood],(3*k+1,1)),np.array(I))
def clip(P2,I,f):
    """cut a triangle sheet along f=0. returns verts, triangles where f>0, triangles where f<0, cut segments (ordered along the f>0 side)"""
    V=[tuple(x) for x in P2];F=list(f);cut={};pos=[];neg=[];seg=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut: t=F[a]/(F[a]-F[b]);cut[k]=len(V);V.append(tuple(np.array(V[a])+(np.array(V[b])-np.array(V[a]))*t));F.append(0.)
        return cut[k]
    for t in I:
        s=[F[i]>0 for i in t]
        if all(s): pos.append(tuple(t));continue
        if not any(s): neg.append(tuple(t));continue
        k=[i for i in range(3) if s[i]!=s[(i+1)%3] and s[i]!=s[(i+2)%3]][0];a,b,c=t[k],t[(k+1)%3],t[(k+2)%3];m,n=mid(a,b),mid(a,c);one,two=(pos,neg) if s[k] else (neg,pos);one.append((a,m,n));two+= [(m,b,c),(m,c,n)];seg.append((m,n) if s[k] else (n,m))
    return np.array(V),np.array(pos),np.array(neg),seg
def sm(r,n,L):
    """smooth random function of (angle, length): a few waves, periodic in the angle"""
    q=[(r.integers(0,4),r.uniform(-1,1)*L,r.uniform(0,6.28),1/(1+.35*i)) for i in range(n)];return lambda a,x:sum(w*np.sin(k*a+m*x+p) for k,m,p,w in q)
def log_a(lod):
    r=np.random.default_rng(404);M=Mesh();L=11.;x0=-5.5;na,nx=[(28,42),(14,18)][lod];ph=r.uniform(0,6.28,6)
    ax=lambda x:np.stack([x,.29-.085*(x-x0)/L+.36*np.exp(-(x-x0)/1.5)+.05*np.sin(x*.8),.22*np.sin((x-x0)/L*2.6)+.05*np.sin(x*1.7)],-1)
    def rad(a,x):
        t=(x-x0)/L;b=.305-.115*t+.24*np.exp(-(x-x0)/.42);lob=.32*np.exp(-(x-x0)/.6)*np.cos(5*a+1+.4*np.sin(a));return b*(1+lob+.045*np.sin(2*a+x*.7+ph[0])+.03*np.sin(3*a-x*.9+ph[1])+.02*np.sin(6*a+x*2+ph[2]))
    f=sm(r,9,2.4);g=sm(np.random.default_rng(5),9,9.);g2=sm(np.random.default_rng(8),6,26.);A=np.linspace(0,2*np.pi,na+1);X=x0+L*np.linspace(0,1,nx+1)**1.12;a_,x_=np.meshgrid(A,X);idx=np.arange(a_.size).reshape(a_.shape)
    a,b,c,d=idx[:-1,:-1].ravel(),idx[:-1,1:].ravel(),idx[1:,:-1].ravel(),idx[1:,1:].ravel();I=np.concatenate([np.stack([a,b,d],1),np.stack([a,d,c],1)])
    # bark keeps longest on the underside and near the root end
    fld=lambda a,x:.55*f(a,x)+.42*g(a,x)+.16*g2(a*1,x)-.55*np.cos(a-np.pi/2)+.35-.10*(x-x0)*.6
    V,pb,pw,seg=clip(np.stack([a_.ravel(),x_.ravel()],1),I,fld(a_.ravel(),x_.ravel()))
    def pos(V,off):
        a,x=V[:,0],V[:,1];q=rad(a,x)+off;return ax(x)+np.stack([0*x,np.sin(a)*q,np.cos(a)*q],1)
    # a runs from +z over the top (+y): the outside is seen with x to the right, so u (around) and v (along) follow
    def uvs(V,rep): return np.stack([V[:,1]*0+V[:,0]/(2*np.pi)*rep+(V[:,1]-x0)*.29,20-(V[:,1]-x0)/1.0*1.05],1)
    def part(T,off,bark):
        u,inv=np.unique(T,return_inverse=True);M.add(pos(V[u],off),uvs(V[u],2),np.tile([0,0,255,bark],(len(u),1)),inv.reshape(-1,3)[:,FL])
    FL=[0,1,2];P=pos(V,0.);t=pw[len(pw)//2];n=np.cross(P[t[1]]-P[t[0]],P[t[2]]-P[t[0]]);
    if n@(P[t].mean(0)-ax(np.array([V[t[0],1]]))[0])<0: FL=[0,2,1]
    part(pw,0.,4);part(pb,.016,0)
    X_=[];U_=[];I_=[]
    for i,(m,n) in enumerate(seg):   # torn bark edge
        q=pos(V[[m,n]],.016);z=pos(V[[m,n]],-.002);k=len(X_)*1;X_+=[q[0],q[1],z[1],z[0]];U_+=[[0,0],[.05,0],[.05,.02],[0,.02]];T=[(k,k+1,k+2),(k,k+2,k+3)];I_+=T if FL==[0,1,2] else [t[::-1] for t in T]
    if X_: M.add(np.array(X_),np.array(U_),np.tile([0,0,255,2],(len(X_),1)),np.array(I_))
    # splintered top end
    k=na;ph_=np.linspace(0,2*np.pi,k+1)[:-1];E0=np.stack([ph_,np.full(k,x0+L)],1);rim=pos(E0,0.);c=ax(np.array([x0+L]))[0];j=r.uniform(0,1,k);j=.05+.22*j**2+.12*np.clip(np.sin(ph_*2+1),0,1);t1=c+(rim-c)*.86+np.array([1.,0,0])*j[:,None];t2=c+(rim-c)*.45+np.array([1.,0,0])*(j[:,None]*.35-.04)
    Xc=np.vstack([rim,t1,t1,t2,[c-np.array([.05,0,0])]]);Uc=np.vstack([np.stack([ph_*.3,z],1) for z in(0*ph_,0*ph_+.2,0*ph_+.2,0*ph_+.35)]+[[[.5,.6]]]);I_=[]
    for i in range(k): q=(i+1)%k;I_+=[(i,q,k+q),(i,k+q,k+i),(2*k+i,2*k+q,3*k+q),(2*k+i,3*k+q,3*k+i),(3*k+i,3*k+q,4*k)]
    I_=np.array(I_);nn=np.cross(Xc[I_[0,1]]-Xc[I_[0,0]],Xc[I_[0,2]]-Xc[I_[0,0]]);
    if nn@(Xc[I_[0]].mean(0)-c)<0: I_=I_[:,::-1]
    M.add(Xc,Uc,np.tile([0,0,255,4],(len(Xc),1)),I_)
    # root plate: soil still packed round the crown of the roots
    cen=ax(np.array([x0]))[0];na2,nr=[(38,8),(12,4)][lod];w=sm(np.random.default_rng(3),7,5.);w2=sm(np.random.default_rng(9),7,17.);q=np.linspace(0,2*np.pi,na2+1);R_=np.linspace(0,1,nr+1);G=[];Ug=[]
    for face in(1,0):                      # outer (away from the trunk) and inner side
        for t in R_:
            rt=np.abs(np.sin(q*4.5+.6*w(q,1.)))**.5;ed=.62*(1+.20*w(q,1.)+.10*w2(q,1.)+.30*(rt-.6)) + (r.normal(0,.035,len(q)) if lod==0 else 0);ed[-1]=ed[0];rr=ed*t*(1+(r.normal(0,.03,len(q)) if lod==0 and 0<t<1 else 0));z=(.15+.07*w(q,t*3+4)+.06*w2(q,t*9)+(r.normal(0,.022,len(q)) if lod==0 else 0))*np.sqrt(np.clip(1-t**2.4,0,1)) if face else (-.20*np.sqrt(np.clip(1-t**3,0,1))*(1+.3*w2(q,t*8)));z=np.asarray(z)*np.ones_like(q);z[-1]=z[0];rr[-1]=rr[0]
            G.append(np.stack([cen[0]-.02-z,cen[1]+np.sin(q)*rr,cen[2]+np.cos(q)*rr],1));Ug.append(np.stack([np.cos(q)*t*2.1,np.sin(q)*t*2.1],1))
    I_=[];s=na2+1
    for fc in(0,1):
        for i in range(nr):
            for j in range(na2):
                a,b,c_,d=[fc*(nr+1)*s+v for v in(i*s+j,i*s+j+1,(i+1)*s+j,(i+1)*s+j+1)];I_+=[(a,b,d),(a,d,c_)] if fc else [(a,d,b),(a,c_,d)]
    Gm=np.concatenate(G);Gm[:,1]=np.maximum(Gm[:,1],-.12);I_=np.array(I_);fn=np.cross(Gm[I_[:,1]]-Gm[I_[:,0]],Gm[I_[:,2]]-Gm[I_[:,0]])
    if fn[:na2*nr*2].sum(0)[0]>0: I_=I_[:,::-1]
    M.add(Gm,np.concatenate(Ug),np.tile([0,0,255,2],(len(Gm),1)),I_)
    NR=24
    for i in range(NR):
        a=i*2.39996+r.uniform(-.14,.14);L_=r.uniform(.62,1.2);d=np.array([-r.uniform(-.25,.35),np.sin(a),np.cos(a)]);st=cen+np.array([-(.10+.09*(i%3)) if i%4 else .10,np.sin(a)*.10,np.cos(a)*.10]);n=9;P=walk(r,st,d,L_,n,.10,(-r.uniform(-.2,.5),-.15,0));low=P[:,1]<-.05;rb=r.uniform(.035,.085)*(1.25 if i%3 else .8);R=rb*np.linspace(1,.38,n+1)*(1+r.normal(0,.06,n+1));forks=[]
        P[:,1]=np.maximum(P[:,1],-.10-.0*P[:,1])
        for _ in range(r.integers(1,3)):
            q=int(r.integers(4,n));dd=norm(P[q]-P[q-1]);v=norm(dd+norm(r.normal(0,1,3))*.8);forks.append((walk(r,P[q],v,r.uniform(.18,.55),5,.15,(0,-.3,0)),R[q]*.6*np.linspace(1,.35,6)))
        if lod and i%2: continue
        if lod: broken(M,r,P[::3],R[::3],5,4 if i%2 else 2)
        else:
            broken(M,r,P[::2] if len(P)%2 else P,R[::2] if len(P)%2 else R,7,4 if i%2 else 2)
            for (fp,fr) in forks: broken(M,r,fp,fr,4,4 if i%2 else 2)
            for _ in range(1):
                q=int(r.integers(2,n));tube(M,walk(r,P[q],norm(r.normal(0,1,3)+[-.3,-.4,0]),r.uniform(.12,.42),5,.22,(0,-.6,0)),.010*np.linspace(1,.3,6),[3]*6,2,np.zeros(6),0)
    # broken limbs
    for x,a,rb,ln,el in((-1.7,1.25,.085,.75,.6),(.6,2.5,.10,.42,.7),(1.9,.45,.07,1.05,.5),(3.3,1.8,.075,.55,.6),(4.4,.9,.055,.9,.4),(-3.1,2.9,.06,.28,.9)):
        p=pos(np.array([[a,x]]),-rb*.9)[0];d=norm(np.array([el,np.sin(a),np.cos(a)]));P=walk(r,p,d,ln,6,.05,(.3,0,0));R=rb*np.interp(np.linspace(0,1,7),[0,.2,1],[1.5,1.05,.8]);b=0 if x>1 or x<-3 else 4
        broken(M,r,P if not lod else P[::3],R if not lod else R[::3],10 if not lod else 5,b,jag=1.3)
        if ln>.7 and not lod: broken(M,r,walk(r,P[4],norm(d+r.normal(0,.6,3)),.3,3,.05),R[4]*.5*np.linspace(1,.6,4),6,b,jag=1.3)
    return M
def driftlog(lod):
    r=np.random.default_rng(52);M=Mesh();n=[22,7][lod];t=np.linspace(0,1,n+1);k=[18,8][lod];P=np.stack([-1.5+3*t,.115-.03*t+.05*np.sin(t*5)+.05*t**3,.16*np.sin(t*3.6)+.05*np.sin(t*9)],1);ph=r.uniform(0,6.28,5)
    R=.105*np.interp(t,[0,.03,.12,.3,.6,.93,1],[.55,1.0,1.25,1.0,.82,.62,.38]);f=lambda phi,i:1+.10*np.sin(2*phi+ph[0]+i/n*3)+.06*np.sin(3*phi+ph[1]-i/n*5)+.04*np.sin(5*phi+ph[2]+i/n*7)
    P[:,1]+=np.maximum(0,R*1.02-P[:,1]);tube(M,P,R,[k]*(n+1),4,np.zeros(n+1),0,lobe=f,cap=True,vmin=.9);tube(M,P[:2][::-1]+np.array([[0,0,0],[-.03,0,0]]),R[:2][::-1]*np.array([1,.55]),[k]*2,4,np.zeros(2),0,cap=True,rep=1,lobe=lambda phi,i:f(-phi+np.pi,1-i))
    for x,a,rb,ln in((.32,1.2,.045,.55),(.55,2.4,.035,.2),(.72,.5,.032,.62),(.1,1.9,.05,.16),(.86,2.0,.02,.35)):
        i=int(x*n);d=norm(np.array([.75,np.sin(a),np.cos(a)*.9]));m=[7,3][lod];q=walk(r,P[i],d,ln,m,.09,(.2,.1,0));w=rb*np.interp(np.linspace(0,1,m+1),[0,.25,.9,1],[1.6,1,.65,.4]);tube(M,q,w,[[9,5][lod]]*(m+1),4,np.zeros(m+1),0,cap=True)
    return M
def rootwad(lod,seed,style):
    r=np.random.default_rng(seed);M=Mesh();C=[]
    def root(p,d,L,rb,pull,n,kink,lev,end=.25,w0=.72,hug=.05):
        P=walk(r,p,d,L,n,kink,pull,w0,.10 if lev==0 else .16);P[:,0]=1.3*np.tanh(P[:,0]/1.3*1.05)/np.tanh(1.05) if False else np.clip(P[:,0],-1.32,1.32);P[:,2]=np.where(np.arange(n+1)<2,np.maximum(P[:,2],-.12),P[:,2] if hug<0 else np.maximum(P[:,2],rb*.6+.02+hug*np.linspace(0,1,n+1)));P[:,1]=np.maximum(P[:,1],.0);t=np.linspace(0,1,n+1);R=rb*(1+(end-1)*t**.9)*(1+r.normal(0,.05,n+1));R[0]*=1.15;f=.55*t**1.5*min(1,.03/rb)
        if (lod==0 or (lev==0) or (lev==1 and rb>.012)) :
            st_=(1 if lev==0 else 2) if lod==0 else 3;k=sorted(set(list(range(0,n+1,st_))+[n]));sd=max(3,int(round(np.interp(rb,[.004,.01,.02,.04,.07],[3,4,6,7,9])*[1,.62][lod])));lp=r.uniform(0,6)
            tube(M,P[k],R[k],[sd]*len(k),2,f[k],int(r.integers(0,255)),vmin=.8,lobe=(lambda phi,i:1+.10*np.sin(2*phi+lp+i*.5)+.05*np.sin(3*phi-i)) if sd>4 else None)
        if lev<2:
            for _ in range([3,2][lev]):
                q=int(r.uniform(.25,.92)*n);dd=norm(P[min(q+1,n)]-P[q-1]);v=norm(dd*.8+norm(r.normal(0,1,3))*np.array([1,.7,.5])+[0,-.25,.12]);root(P[q],v,L*r.uniform(.3,.6),R[q]*r.uniform(.4,.65),(0,-.9,-.1),max(6,int(n*.6)),kink*1.15,lev+1)
        for _ in range([1,1,0][lev]):
            q=int(r.uniform(.3,1.)*n);C.append((P[q],norm(np.array([r.normal(0,.5),-1,r.normal(.08,.3)])),r.uniform(.4,.85)))
    N=[17,17][style]
    for i in range(N):
        x=-1.12+2.24*(i+.5)/N+r.normal(0,.05);y=r.uniform(1.12,1.52) if i%4 else r.uniform(.7,1.1);rb=[.042,.020,.030,.015][i%4]*r.uniform(.85,1.35);dx=r.normal(0,.55)-x*.35+(.9 if style else 0)*(-1 if x>0 else 1)
        if i%5==1: root([x,y,-.12],[dx,.12,.9],r.uniform(1.0,1.5),rb,(dx*.4,-2.6,-2.1),12,.14,0,.45,.72,-1)      # loops out and back into the bank
        else: root([x,y,-.12],[dx,.05,1.],r.uniform(.8,1.55),rb,(0,-3.0,-.45),12,.19,0,.25,.72,r.uniform(.0,.16))
    if style:                                         # one wrist-thick root running along under the lip
        root([-1.2,1.36,-.16],[1,-.02,.75],2.5,.058,(0,-.25,-1.3),20,.06,0,.5)
    else: root([.95,1.55,-.1],[-.55,-.35,.75],1.9,.052,(0,-1.2,-.5),17,.07,0,.4)
    class T_: pass
    T=T_();T.c=dict(droop=.03,ncard=.9);nn=len(C) if lod==0 else 46;C=[c for c in C if c[0][2]>.015 and c[0][1]>.15];nn=min(len(C),[34,22][lod]);C=[C[i] for i in np.random.default_rng(1).permutation(len(C))[:nn]];at=np.array([c[0] for c in C]);d=np.array([c[1] for c in C]);T.crown_c=at-np.array([0,.0,1.]);T.mid=np.array([0,.8,-1.]);T.ext=np.array([1.4,1.2,1.]);g=np.random.default_rng(2);sd=norm(np.cross(d,g.normal(0,1,d.shape)));hs=TR.tilebox('rootlets')[6]
    sz=np.array([c[2] for c in C])*(1 if lod==0 else 1.2);sz=np.minimum(sz,np.maximum(at[:,1]-.02,.12)/hs)
    lf=TR.cards(T,at,d,sd,sz,['rootlets']*len(C),np.full(len(C),.35),g.integers(0,256,len(C)),np.full(len(C),128),np.full(len(C),150.),g,rows=3 if lod==0 else 2);lf[0][:,2]=np.maximum(lf[0][:,2],.01);lf[3][:,2]=np.clip(90+120*np.clip(lf[0][:,2]/.5,0,1),0,255)
    return M,lf
if __name__=='__main__':
    w=sys.argv[1:] or ['log','drift','rootwad']
    if 'log' in w:
        s={}
        for l in(0,1): save('log_a',l,log_a(l),s)
        reg('log_a',s,length=11.0,thickness=.6,plate_width=2.4,note='lies along X from -5.5 (root plate) to +5.5 (broken top); trunk rests on y=0, roots of the plate go 0.1 m under',bark=['sycamore','dead','elm'])
    if 'drift' in w:
        s={}
        for l in(0,1): save('driftlog_a',l,driftlog(l),s)
        reg('driftlog_a',s,length=3.0,thickness=.22,bark=['dead'])
    if 'rootwad' in w:
        for nm,sd,sty in(('rootwad_a',11,0),('rootwad_b',29,1)):
            s={}
            for l in(0,1): M,lf=rootwad(l,sd,sty);save(nm,l,M,s,lf,ground=False,back=True)
            reg(nm,s,width=2.5,height=1.6,note='back plane z=0 (stubs run 0.12 m behind it), hangs toward +Z, lowest tips near y=0',bark=['elm'],leaf_tiles=['rootlets'])
