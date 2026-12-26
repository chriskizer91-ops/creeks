import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from heron import *
NP=np.array([SK.wp[SK.i(f'neck{i+1}')] for i in range(NN)]+[SK.wp[SK.i('head')]]); dd=np.diff(NP,axis=0); NREST=np.degrees(np.arctan2(-dd[:,2],dd[:,1]))   # rest pitch, 0 up, 90 forward
def neck(p,pit,head,yaw=0,hyaw=0,roll=0):
    """pit: 8 world pitches (deg, 0 = up, 90 = forward), head: bill pitch below horizontal, yaw spread along the neck"""
    pit=np.asarray(pit,float)
    for i in range(NN):
        y=yaw*(i/(NN-1))**1.2; p.world(f'neck{i+1}',qmul(ry(y),rx(-(pit[i]-NREST[i]))))
    p.world('head',qmul(ry(yaw+hyaw),qmul(rx(-(head-4)),rz(roll))))
    return p
PRB=[PA(i/4*9) for i in range(5)];SEB=[SA(i/3*10) for i in range(4)];TEB=[96,103]
# folded in-plane headings
FH,FF,FD=101,-74,97; FP=[91,90,88.5,87,85.5]; FS=[86,89,92,95]; FT=[96,98]
def fold_basis():
    r=nz(V3(-.035,-.44,.90)); n=V3(.90,.40,0); n=nz(n-r*np.dot(n,r)); X=np.cross(n,r); return qmat(np.stack([X,n,r],1))
QF=fold_basis()
def wing(p,f=1.,up=0.,twist=0.,sweep=0.,elbow=None,wrist=None,feath=None,cup=0.,hup=0.,sides='RL',lift=0.):
    """f 1 folded .. 0 spread. up = dihedral deg, twist = leading edge up(+), hup = extra bend of the hand, cup = primaries lag"""
    fe=f if elbow is None else elbow;fw=f if wrist is None else wrist;ff=f if feath is None else feath
    qo=qmul(rz(up),qmul(ry(-sweep),rx(twist)))
    qf=qmul(QF,ry(-(FH-AH))); q=slerp(qo,qf,f)
    L={'humerus':q,'forearm':qmul(ry(-lerp(0,(FF-AF)-(FH-AH),fe)),rz(lerp(hup*.45,2,fe))),'hand':qmul(ry(-lerp(0,(FD-AD)-(FF-AF),fw)),rz(lerp(hup,0,fw)))}
    if fw>0: L['hand']=qmul(L['hand'],rx(0))
    for i in range(5):
        d=lerp(0,(FP[i]-PRB[i])-(FD-AD),ff); ax=a2(PRB[i]); L[f'prim{i+1}']=qmul(ry(-d),qmul(qax(np.cross(ax,[0,1,0]),np.radians(cup*(.5+.125*i)*(1-ff))),qax(ax,np.radians(-4*ff))))
    for i in range(4):
        d=lerp(0,(FS[i]-SEB[i])-(FF-AF),ff); ax=a2(SEB[i]); L[f'sec{i+1}']=qmul(ry(-d),qmul(qax(np.cross(ax,[0,1,0]),np.radians(cup*.35*(1-ff)-1.5*ff)),qax(ax,np.radians((3*i-3)*ff))))
    for i in range(2):
        d=lerp(0,(FT[i]-TEB[i])-(FH-AH),ff); ax=a2(TEB[i]); L[f'tert{i+1}']=qmul(ry(-d),qmul(qax(np.cross(ax,[0,1,0]),np.radians(cup*.2*(1-ff)-2*ff)),qax(ax,np.radians((6+5*i)*ff))))
    for k,q in L.items():
        if 'R' in sides:p.set(k+'R',q)
        if 'L' in sides:p.set(k+'L',q*np.array([1,-1,-1,1]))
    return p
HP={s:HIP*[1 if s=='R' else -1,1,1] for s in 'RL'}
def leg(p,s,foot,yaw=0,curl=0,pitch=0,flat=True,pole=None):
    """foot = world position of the foot joint offset (x out, y up from the ground, z), curl folds the toes when lifted, pitch tips the foot (toes down)"""
    m=1 if s=='R' else -1; t=V3(foot[0]*m,FOO[1]+foot[1],foot[2]); p.ik2('tibia'+s,'tarsus'+s,'foot'+s,t,V3(.10*m,.05,1) if pole is None else pole,qmul(ry(-yaw*m),rx(-pitch)))
    for n,a in(('toeI',1),('toeM',1),('toeO',1)): p.set(n+s,rx(-curl*a))
    p.set('toeB'+s,rx(curl*.9)); return p
P_S=[70,62,24,-22,-42,-30,12,62]       # resting S
KZ={s:0 for s in 'RL'}
def S(a,b,t): return float(sstep(a,b,t))
def keys(t,ks):
    """smooth keyframes [(t,value or array)]"""
    if t<=ks[0][0]:return np.asarray(ks[0][1],float)
    for a,b in zip(ks[:-1],ks[1:]):
        if t<=b[0]: return np.asarray(a[1],float)+(np.asarray(b[1],float)-np.asarray(a[1],float))*S(a[0],b[0],t)
    return np.asarray(ks[-1][1],float)
def newp():
    p=Pose(SK);p.poles={'tibiaR':V3(-1,0,0),'tibiaL':V3(-1,0,0)};return p
def body(p,pitch=0,roll=0,yaw=0,root=(0,0,0),tail=0):
    """pitch + = chest up"""
    p.root=np.asarray(root,float);p.set('body',eul(pitch,yaw,roll));p.set('tail',rx(-tail));return p
sn=lambda t,n=1,ph=0:np.sin(2*np.pi*(n*t+ph))
def idle(t,s):
    p=newp(); sh=np.exp(-((t-.60)/.045)**2); sh2=sh*np.sin((t-.60)*2*np.pi*22)
    body(p,pitch=.6*sn(t)+2.0*sh,roll=-1.2+.5*sn(t,1,.2)+2.*sh2,root=(.012+.004*sn(t),-.004+.002*sn(t,2),.0),tail=1.5*sn(t,1,.4)+6*sh2)
    yaw=keys(t,[(0,0),(.10,0),(.20,38),(.40,34),(.52,2),(.66,-4),(.76,-30),(.88,-26),(1,0)]); hp=12+4*sn(t,1,.1)+5*S(.2,.28,t)*S(.42,.36,t)
    b=np.array([0,0,1,2,2,0,-1,-2.])*sn(t,1,.15)*1.3; neck(p,np.array(P_S)+b+np.array([2,-2,-4,6,8,2,-6,-4])*sh,hp,yaw,hyaw=yaw*.45,roll=.12*yaw)
    wing(p,1-.035*sh-.004*sn(t),up=10); p.set('plume',eul(4*sn(t,2),0,3*sn(t,1,.3)+10*sh2));p.set('crest',eul(3*sn(t,2,.2)+4*sh,2*sn(t),0))
    leg(p,'R',(.030,0,.004)); leg(p,'L',(.058,.030,.036),curl=16,pitch=26,yaw=10); return p
STR,TST=.34,3.2
def stalk(t,s):
    p=newp(); D=.68; bob=sn(t,2,.0)
    body(p,pitch=-7+1.2*sn(t,2,.1),roll=1.6*sn(t,1,.10),yaw=1.5*sn(t,1,.2),root=(-.010*sn(t,1,.10),-.036+.007*sn(t,2,.32),0),tail=2*sn(t,2,.3))
    for q,ph in (('R',0),('L',.5)):
        u=(t+ph)%1; v=STR/D*1.0   # distance covered during one stance = STR*D
        zf,zb=-.115,-.115+STR*D
        if u<D: w=u/D; z=zf+(zb-zf)*w; y=0;c=0;pt=0
        else:
            w=(u-D)/(1-D); e=float(sstep(0,1,w))*.75+w*.25; z=zb+(zf-zb)*e; y=.115*np.sin(np.pi*min(1,w)**.85)**1.15; c=62*np.sin(np.pi*w)**.7; pt=40*np.sin(np.pi*min(1,w*1.15))**1.0*(1-w)
        leg(p,q,(.034,y,z),curl=c,pitch=pt)
    # the head is held still over the water, then slides forward once per step
    h=(t*2+.10)%1; k=lerp(1,0,h/.62) if h<.62 else float(sstep(.62,1,h)); A=np.array([92,86,52,8,-14,-4,38,84]);B=np.array([98,94,72,40,24,34,64,98]); neck(p,lerp(A,B,k),24,yaw=5*sn(t,1,.3),hyaw=3*sn(t,1,.35)); wing(p,1)
    p.set('plume',rx(-14+7*sn(t,2,.4)));p.set('crest',rx(3*sn(t,2,.4)));return p
def strike(t,s):
    p=newp(); P0=np.array(P_S);C=np.array([82,92,38,-52,-78,-40,34,104.]);X=np.array([118,124,128,130,130,130,130,131.]);C2=np.array([96,100,64,-6,-30,-6,52,104.])
    T=[0,.50,.60,.70,.78,1.02,1.5]; pit=keys(s,[(0,P0),(.42,C),(.56,C),(.655,X),(.76,X),(1.02,C2),(1.5,P0)]) if True else 0
    hd=keys(s,[(0,12),(.42,34),(.56,40),(.655,46),(.76,46),(1.02,18),(1.5,12)]); bp=keys(s,[(0,0),(.42,-9),(.56,-12),(.67,-34),(.78,-33),(1.05,-10),(1.5,0)]); dr=keys(s,[(0,0),(.42,-.045),(.56,-.05),(.67,-.085),(.78,-.08),(1.05,-.03),(1.5,0)]); fz=keys(s,[(0,0),(.42,.02),(.56,.02),(.67,-.045),(.78,-.04),(1.05,0),(1.5,0)])
    body(p,pitch=float(bp),root=(0,float(dr),float(fz)),tail=float(-bp*.3)); neck(p,pit,float(hd)); o=float(keys(s,[(.54,0),(.62,1),(.665,1),(.70,.18),(1.0,.12),(1.3,0)])); p.set('jaw',rx(-15*o))
    f=float(keys(s,[(.5,0),(.68,1),(.8,.8),(1.15,0)])); wing(p,1-.10*f,up=10); leg(p,'R',(.040,0,-.030)); leg(p,'L',(.043,0,.034)); p.set('plume',rx(float(keys(s,[(0,0),(.56,8),(.68,-40),(.85,14),(1.1,-6),(1.5,0)])))); p.set('crest',rx(float(keys(s,[(0,0),(.56,4),(.66,-24),(.85,12),(1.5,0)])))); return p
FLYN=[112,112,38,-66,-112,-72,8,66]
TFLY=.84
def flap(p,u,amp=1.,tw=20):
    """u 0..1: 0 top of the stroke, down until .54, then the wing folds a little and lifts"""
    D=.54
    if u<D: a=.5+.5*np.cos(np.pi*u/D);dn=np.sin(np.pi*u/D);upst=0
    else: a=.5-.5*np.cos(np.pi*(u-D)/(1-D));dn=0;upst=np.sin(np.pi*(u-D)/(1-D))
    ang=lerp(-34,44,a)*amp; hl=lerp(-34,44,.5+.5*np.cos(np.pi*((u-.07)%1)/D) if ((u-.07)%1)<D else .5-.5*np.cos(np.pi*(((u-.07)%1)-D)/(1-D)))
    wing(p,0,up=ang,twist=tw-9*dn+14*upst,sweep=4-8*dn+6*upst,elbow=.06+.26*upst*amp,wrist=.05+.34*upst*amp,feath=.03+.22*upst*amp,hup=(hl-ang)*1.1+4*dn-26*upst*amp,cup=15*dn*amp-10*upst); return a,dn,upst
def trail(p,k=1.,sw=0.):
    for s in 'RL':
        m=1 if s=='R' else -1
        p.world('femur'+s,qmul(rx(-18*k-20*(1-k)),ID)); p.world('tibia'+s,qmul(ry(1.5*m),rx(-76-4*k+sw))); p.world('tarsus'+s,qmul(ry(-1.*m),rx(-79+sw*1.6))); p.world('foot'+s,rx(-158+sw*2)); 
        for n,a in(('toeI',10),('toeM',3),('toeO',10)):p.set(n+s,rx(-a))
        p.set('toeB'+s,rx(35))
ID=np.array([0,0,0,1.])
def fly(t,s):
    p=newp(); a=.5+.5*np.cos(2*np.pi*(t-.02)); body(p,pitch=-19+2.2*sn(t,1,.55),root=(0,.022*np.cos(2*np.pi*(t-.60)),0),tail=4*sn(t,1,.3)-4)
    flap(p,t); b=2.5*sn(t,1,.6); neck(p,np.array(FLYN)+[0,b,b,-b,-b,0,b,b],4); trail(p,1,2.0*sn(t,1,.75)); p.set('plume',rx(-52+8*sn(t,1,.4)));p.set('crest',rx(10+5*sn(t,1,.2)));return p
def takeoff(t,s):
    p=newp(); P0=np.array(P_S);LE=np.array([92,86,56,22,6,16,50,84.])
    pit=keys(s,[(0,P0),(.36,LE),(.80,LE),(1.8,FLYN)]); hd=keys(s,[(0,12),(.36,6),(.8,-4),(1.8,4)]); bp=keys(s,[(0,0),(.36,-16),(.66,12),(1.1,6),(1.8,-17)])
    ry_=keys(s,[(0,0),(.36,-.125),(.62,.05)]) if s<.62 else .05+ .62*(s-.62)+.10*np.sin((s-.62)*2*np.pi/.62)*.3; rz_=keys(s,[(0,0),(.36,.0),(.62,-.10)]) if s<.62 else -.10-.55*(s-.62)-.50*(s-.62)**2
    body(p,pitch=float(bp),root=(0,float(ry_),float(rz_)),tail=float(keys(s,[(0,0),(.36,-6),(.7,16),(1.8,-3)]))); neck(p,pit,float(hd))
    st=.56  # first downstroke starts
    if s<st:
        f=float(keys(s,[(.10,1),(.52,0)])); u_=float(keys(s,[(0,0),(.30,8),(st,56)])); wing(p,f,up=u_,twist=16,sweep=0,elbow=float(keys(s,[(.14,1),(.54,.06)])),wrist=float(keys(s,[(.18,1),(.56,.05)])),feath=float(keys(s,[(.12,1),(.54,.03)])),hup=-14*float(sstep(.15,.3,s)*sstep(.56,.4,s)),cup=0)
    else:
        u=(s-st)/((1.8-st)/2); flap(p,u%1,amp=lerp(1.28,1.,min(1,u/2)),tw=float(lerp(12,20,min(1,u/2))))
    if s<.62:
        for q in 'RL':
            lift=float(sstep(.50,.62,s)); leg(p,q,(.043,.0+lift*.02,-.012),pitch=50*lift,curl=-10*lift)
        p._l=p.r.copy()
    else:
        # blend from the push-off to trailing legs
        e=newp(); body(e,pitch=float(bp),root=p.root); 
        for q in 'RL': leg(e,q,(.043,FOO[1]*0+float(p.root[1])*.92-.02,-.012-.10+.30*float(sstep(.62,1.,s))*1.0+float(p.root[2])*.9+.08),pitch=60,curl=20)
        f=newp(); body(f,pitch=float(bp),root=p.root); trail(f,1,10*float(sstep(1.7,.9,s))); k=float(sstep(.62,1.22,s))
        for q in 'RL':
            for n in ('femur','tibia','tarsus','foot','toeI','toeM','toeO','toeB'): p.set(n+q,slerp(e.r[SK.i(n+q)],f.r[SK.i(n+q)],k))
    p.set('plume',rx(float(keys(s,[(0,0),(.36,-20),(.7,10),(1.2,-30),(1.8,-52)]))));p.set('crest',rx(float(keys(s,[(0,0),(.4,-6),(.8,14),(1.8,10)]))));return p
def clips():
    return dict(idle=bake_clip(SK,idle,7.,8,True),stalk=bake_clip(SK,stalk,TST,10,True),strike=bake_clip(SK,strike,1.5,20,False),takeoff=bake_clip(SK,takeoff,1.8,20,False),fly=bake_clip(SK,fly,TFLY,19,True))
META=dict(stalk_speed=round(STR/TST,4))
if __name__=='__main__': save_rig('heron',SK,clips(),tmp='tmp' in sys.argv)
