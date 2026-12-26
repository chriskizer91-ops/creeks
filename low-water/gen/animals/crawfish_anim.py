import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from crawfish import *
def S(a,b,t): return float(sstep(a,b,t))
def keys(t,ks):
    if t<=ks[0][0]:return np.asarray(ks[0][1],float)
    for a,b in zip(ks[:-1],ks[1:]):
        if t<=b[0]: return np.asarray(a[1],float)+(np.asarray(b[1],float)-np.asarray(a[1],float))*S(a[0],b[0],t)
    return np.asarray(ks[-1][1],float)
sn=lambda t,n=1,ph=0:float(np.sin(2*np.pi*(n*t+ph)))
MIR=np.array([1,-1,-1,1.])
def both(p,n,q,q2=None): p.set(n+'R',q);p.set(n+'L',(q if q2 is None else q2)*MIR);return p
def newp():
    p=Pose(SK);p.poles={}
    for i in range(4):
        for s,m in(('R',1),('L',-1)): a,b,c=[v*[m,1,1] for v in(LB[i],LK[i],LT[i])];p.poles[f'leg{i+1}a{s}']=nz(np.cross(c-a,b-a))
    return p
def leg(p,i,s,foot,up=1.):
    m=1 if s=='R' else -1; a=LK[i]-LB[i]; p.ik2(f'leg{i+1}a{s}',f'leg{i+1}b{s}',f'leg{i+1}c{s}',np.asarray(foot)*[m,1,1],V3(.35*m,up,0),None)
def stand(p):
    for i in range(4):
        for s in 'RL': leg(p,i,s,LT[i])
def tail(p,c,spread=1.):
    for i in range(6): p.set(f'ab{i+1}',rx(c[i] if np.ndim(c) else c))
    both(p,'fan',eul(0,-8*(1-spread)*3,0))
def ants(p,t,a=1.,base=(0,0)):
    for s,m,ph in(('R',1,0.),('L',-1,.37)):
        p.set('ant1'+s,eul(base[0]+a*9*sn(t,1,ph),m*(base[1]+a*12*sn(t,1,ph+.22)),0));p.set('ant2'+s,eul(a*7*sn(t,2,ph),m*a*8*sn(t,1,ph+.1),0));p.set('ant3'+s,eul(-6+a*8*sn(t,2,ph-.12),m*a*9*sn(t,1,ph),0))
def idle(t,s):
    p=newp();p.root=V3(0,.0004*sn(t,2),0);p.set('body',eul(.8*sn(t,2,.2),.6*sn(t),0)); tail(p,[2,2,3,3,4,5+2*sn(t,1,.2)]); ants(p,t)
    both(p,'clawA',eul(1.5*sn(t,1,.1),2*sn(t,1,.4),0),eul(1.5*sn(t,1,.5),2*sn(t,1,.8),0)); o=lambda q:max(0,q); both(p,'finger',ry(7+9*o(sn(t,2,.1))*o(sn(t))),ry(7+9*o(sn(t,2,.6))*o(-sn(t)))); both(p,'eyestalk',eul(3*sn(t,1,.3),5*sn(t,1),0)); stand(p); return p
def threat(t,s):
    p=newp(); k=float(keys(t,[(0,0),(.16,-.12),(.42,1.08),(.55,1),(1,1)])); w=k*np.sin(s*7)*.6*S(.45,.6,t); p.root=V3(0,.0035*k,.004*k);p.set('body',eul(20*k+w,1.5*w,0)); tail(p,np.array([-3,-4,-3,1,8,16])*k+[2,2,3,3,4,5])
    both(p,'clawA',eul(42*k+2*w,-26*k,14*k));both(p,'clawB',eul(16*k,20*k,0));both(p,'hand',eul(10*k+2*w,8*k,-6*k)); sp=k*(1-.55*max(0,np.sin((s-.9)*9))*S(.55,.6,t)*S(1,.9,t)); both(p,'finger',ry(7+30*sp)); ants(p,t*1.5,.7,(14*k,16*k)); both(p,'eyestalk',eul(-10*k,0,0)); stand(p); return p
WS,WT=.030,.9
def walk(t,s):
    p=newp();p.root=V3(.0005*sn(t),.0012+.0004*sn(t,2),0);p.set('body',eul(1.5+.6*sn(t,2),1.2*sn(t),1.2*sn(t,1,.25))); tail(p,[1,1,2,2,3+sn(t,2),4+1.5*sn(t,2,.2)]);ants(p,t,.6); both(p,'clawA',eul(5+1.5*sn(t,1,.1),2.5*sn(t),0),eul(5+1.5*sn(t,1,.6),-2.5*sn(t),0));both(p,'finger',ry(6)); D=.62
    for i in range(4):
        for q,ph in(('R',0),('L',.5)):
            u=(t+ph+[0,.75,.5,.25][i]*1.)%1; L=WS*D
            if u<D: z=lerp(-L/2,L/2,u/D);y=0
            else: w=(u-D)/(1-D);z=lerp(L/2,-L/2,.7*S(0,1,w)+.3*w);y=.0075*np.sin(np.pi*w)
            leg(p,i,q,LT[i]+[-.002,y,z*1.0])
    return p
def flick(t,s):
    """one snap: the tail claps under the belly and throws the whole animal backward (+Z)"""
    p=newp(); k=float(keys(t,[(0,0),(.12,-.25),(.42,1),(.62,.95),(1,.12)])); go=float(S(.14,.85,t)); p.root=V3(0,.030*np.sin(np.pi*min(1,go*.93))+.004*go,.150*go); p.set('body',eul(-10*np.sin(np.pi*go)+6*k,0,0)); c=np.array([18,30,36,38,38,34])*k+[2,2,3,3,4,5]; tail(p,c); both(p,'fan',ry(16*(1-k)))
    tr=S(.15,.45,t)*(1-.6*S(.8,1,t)); both(p,'clawA',eul(-14*tr,16*tr,0));both(p,'clawB',eul(4*tr,14*tr,0));both(p,'hand',eul(0,8*tr,0));both(p,'finger',ry(7-6*tr)); 
    for s_,m in(('R',1),('L',-1)): p.set('ant1'+s_,eul(-6*tr,m*20*tr,0))
    for i in range(4):
        for q in 'RL':
            m=1 if q=='R' else -1; f=LT[i]*[.72,1,1]+[0,.004,-.020+.004*i]; w=f*[m,1,1]+p.root; st=LT[i]*[m,1,1]; k2=S(.12,.30,t)*(1-S(.86,1,t)*.0); leg(p,i,q,lerp(st,w,k2)*[m,1,1])
    return p
def clips(): return dict(idle=bake_clip(SK,idle,4.,8,True),threat=bake_clip(SK,threat,1.6,12,False),walk=bake_clip(SK,walk,WT,14,True),flick=bake_clip(SK,flick,.4,24,False))
META=dict(walk_speed=round(WS/WT,4))
if __name__=='__main__': save_rig('crawfish',SK,clips(),tmp='tmp' in sys.argv)
