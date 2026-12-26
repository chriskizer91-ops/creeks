import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from frog import *
from crawfish_anim import S,keys,sn,MIR,both
TL=np.linalg.norm(FT-AN)
def newp():
    p=Pose(SK);p.poles={}
    for s,m in(('R',1),('L',-1)):
        for a,b,c,n in((HI,KN,AN,'thigh'),(SH,EL,WR,'armA')): a_,b_,c_=[v*[m,1,1] for v in(a,b,c)];p.poles[n+s]=nz(np.cross(c_-a_,b_-a_))
    return p
def arm(p,s,t,yaw=0,pitch=0,pole=(.8,.1,.8)):
    m=1 if s=='R' else -1; p.ik2('armA'+s,'armB'+s,'hand'+s,np.asarray(t)*[m,1,1],V3(*pole)*[m,1,1],qmul(ry(-yaw*m),rx(pitch)));return p
def hind(p,s,ank,fdir,yaw=0,pitch=0,toe=0,pole=(.7,.45,-.75),fw=None):
    """ank: ankle target, fdir: direction from the ankle to the ball of the foot"""
    m=1 if s=='R' else -1; q=qfromto(nz(FT-AN)*[m,1,1],nz(np.asarray(fdir,float))*[m,1,1]); p.ik2('thigh'+s,'shank'+s,'tarsus'+s,np.asarray(ank)*[m,1,1],V3(*pole)*[m,1,1],q); p.world('foot'+s,qmul(ry(-yaw*m),rx(pitch)) if fw is None else fw); p.set('toes'+s,rx(toe)); return p
def lid(p,k): p.set('lidR',rz(lerp(128,0,k)));p.set('lidL',rz(lerp(-128,0,k)));return p
AS=V3(.0198,.0062,.0265);FD=nz(V3(.0085,-.0036,-.0135))
def sitpose(p,pitch=24,root=(0,-.0035,0),thr=0,head=-6):
    p.root=np.asarray(root,float);p.set('body',rx(pitch));p.set('head',rx(head));p.set('throat',rx(thr))
    for s in 'RL': arm(p,s,V3(.0150,.0022,-.0175)+[root[0]*(1 if s=='R' else -1)*0,0,root[2]],yaw=-12); hind(p,s,AS+[0,0,root[2]],FD,yaw=2)
    return lid(p,0)
def sit(t,s):
    p=newp(); pu=.5+.5*np.sin(2*np.pi*4*t); sitpose(p,21+.5*sn(t),(0,-.0035+.0002*sn(t),0),thr=9*pu**1.5-1,head=-6+.8*sn(t,1,.2)); return lid(p,float(min(1,1.2*np.exp(-((t-.62)/.035)**2))))
HOP=.34
def leap(t,s):
    """.6 s: gather, shoot out flat, land front feet first. Root ends HOP metres ahead."""
    p=newp(); cr=S(0,.12,t)*S(.24,.13,t); u=float(np.clip((t-.17)/(.86-.17),0,1)); ex=S(.12,.26,t)*S(.80,.52,t); land=S(.62,.88,t)
    z=-HOP*(u*.92+.08*S(0,1,u))-.008*S(.12,.18,t)*S(.4,.2,t); y=.098*4*u*(1-u); st=S(.90,1.,t)
    p.root=V3(0,-.0035-.0030*cr+y+.006*ex,z); pit=float(keys(t,[(0,21),(.12,20),(.24,38),(.50,6),(.72,-20),(.88,8),(1,21)])); p.set('body',rx(pit));p.set('head',rx(float(keys(t,[(0,-6),(.24,-22),(.5,-6),(.75,12),(1,-6)]))));p.set('throat',rx(-1)); lid(p,.55*S(.10,.25,t)*S(.95,.8,t))
    Q,P=p.fk(); 
    for q in 'RL':
        m=1 if q=='R' else -1; M=V3(m,1,1); sh=P[SK.i('armA'+q)]*M; hp=P[SK.i('thigh'+q)]*M; Rb=lambda v:qrot(Q[SK.i('body')],V3(*v)*M)*M
        g0=V3(.0150,.0022,-.0175); g1=g0+[0,0,-HOP]; tuck=sh+Rb((.0060,-.0050,.0170)); reach=sh+Rb((.0045,-.0145,-.0120)); a=lerp(g0,tuck,S(.13,.24,t)); a=lerp(a,reach,S(.42,.68,t)); a=lerp(a,g1,S(.76,.86,t)); arm(p,q,a,yaw=-12,pitch=float(-70*S(.14,.24,t)*S(.70,.45,t)-25*S(.45,.7,t)*S(.86,.78,t)))
        k0=AS; k1=AS+[0,0,-HOP]; far=hp+Rb((.0100,-.0060,.0555)); rel=S(.18,.24,t); aa=lerp(k0+[0,.006*S(.12,.2,t),0],far,S(.13,.25,t)); mid=hp+Rb((.0150,-.0060,.0120)); aa=lerp(aa,mid,S(.48,.74,t)); aa=lerp(aa,k1,S(.76,.90,t))
        e=S(.13,.25,t)*S(.72,.48,t); fd=nz(lerp(FD,Rb((.10,-.30,1.)),e)); hind(p,q,aa,fd,yaw=lerp(2,4,e),pole=tuple(lerp(V3(.7,.45,-.75),V3(.9,.1,-.35),e)),fw=qmul(ry(-lerp(2,60,e)*m),rx(-150*e)) if e>.001 else None,toe=-8*e)
    return p
def swim(t,s):
    """body level, legs gather slowly then kick wide and glide"""
    p=newp(); k=float(keys(t,[(0,1),(.46,0),(.64,1),(1,1)])); w=float(np.exp(-((t-.55)/.075)**2)); p.root=V3(0,.002*sn(t,1,.1),-.006*S(.46,.7,t)*S(1.,.7,t)+.004*S(.1,.45,t)*S(.6,.47,t)); p.set('body',rx(6+3*(1-k)));p.set('head',rx(-4));p.set('throat',rx(0));lid(p,0);Q,P=p.fk()
    for q in 'RL':
        m=1 if q=='R' else -1; M=V3(m,1,1); hp=P[SK.i('thigh'+q)]*M;sh=P[SK.i('armA'+q)]*M
        out=hp+[.0100+.012*w,-.002,.0560-.010*w]; inn=hp+[.0135,-.003,.0100]; aa=lerp(inn,out,k); hind(p,q,aa,nz(lerp(V3(.95,-.1,.15),V3(.06+.5*w,-.05,1),k)),pole=tuple(lerp(V3(.9,.15,-.6),V3(1,.1,-.2),k)),fw=qmul(ry(-m*lerp(80,150-35*w,k)),rx(-14)),toe=14*w-6*(1-k))
        arm(p,q,sh+lerp(V3(.0110,-.0060,-.0080),V3(.0055,-.0050,.0170),k),yaw=lerp(20,130,k),pitch=-20)
    return p
def clips(): return dict(sit=bake_clip(SK,sit,3.,8,True),leap=bake_clip(SK,leap,.6,24,False),swim=bake_clip(SK,swim,1.1,12,True))
META=dict(leap_distance=HOP)
if __name__=='__main__': save_rig('frog',SK,clips(),tmp='tmp' in sys.argv)
