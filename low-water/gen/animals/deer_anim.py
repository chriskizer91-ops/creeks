import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from deer import *
from crawfish_anim import S,keys,sn,MIR
def newp():
    p=Pose(SK);p.poles={}
    for s,m in(('R',1),('L',-1)): M=V3(m,1,1);p.poles['fore'+s]=nz(np.cross((F['fe']-F['el'])*M,(F['kn']-F['el'])*M));p.poles['thigh'+s]=nz(np.cross((H['hk']-H['hip'])*M,(H['st']-H['hip'])*M))
    p.poles['foreR']=p.poles['foreL']=V3(1,0,0);p.poles['thighR']=p.poles['thighL']=V3(1,0,0);return p
Q0=np.array([0,0,0,1.])
PF,PH=F['ho']-F['fe'],H['ho']-H['fe'];CH=H['fe']-H['hk']
def fleg(p,s,hoof,reach=0,tip=0,pas=0):
    """hoof: position of the hoof joint, right side coordinates. reach: extra swing of shoulder + upper arm (deg, + = forward), tip: hoof toe-down angle, pas: pastern drop"""
    m=1 if s=='R' else -1;h=np.asarray(hoof,float)*[m,1,1]
    p.set('scap'+s,rx(reach*.45));p.set('upper'+s,rx(reach*.55)); qp=rx(-tip*.75+pas); fe=h-qrot(qp,PF*[m,1,1]); p.ik2('fore'+s,'canF'+s,'pasF'+s,fe,V3(0,.05,-1),qp); p.world('hoofF'+s,rx(-tip));return p
def hleg(p,s,hoof,can=0,tip=0,pas=0,sw=0.):
    """can: tilt of the cannon from its standing slope (deg, + = foot swings forward under)"""
    m=1 if s=='R' else -1;h=np.asarray(hoof,float)*[m,1,1]; qp=rx(-tip*.75+pas);fe=h-qrot(qp,PH*[m,1,1]); qc=rx(can); hk=fe-qrot(qc,CH*[m,1,1]); r=p.ik2('thigh'+s,'shank'+s,'canH'+s,hk,V3(.12*m,.1,-1),qc)
    p.world('pasH'+s,qp);p.world('hoofH'+s,rx(-tip));return r
def neck(p,a,yaw=0,head=0,roll=0):
    for i in range(3):p.set(f'neck{i+1}',eul(a[i],yaw*(.22+.10*i),0))
    p.set('head',eul(head,yaw*.42,roll));return p
def ears(p,r=(0,0,0),l=None):
    """r: (turn: + swings the cup backward, lift: + raises, tilt)"""
    l=r if l is None else l
    p.set('earR',eul(r[2],-r[0],r[1]));p.set('earL',eul(l[2],l[0],-l[1]));return p
def lids(p,k): p.set('lidR',rz(lerp(112,0,k)));p.set('lidL',rz(lerp(-112,0,k)));return p
def tail(p,a,yaw=0,b=0): p.set('tail1',eul(-a,yaw,0));p.set('tail2',eul(-b,yaw*.6,0));return p
FHO,HHO=F['ho'],H['ho']; ST=(-20,-13,-4); STH=14   # relaxed neck, lower than the bind pose
def planted(p,fo=((0,0,0),(0,0,.0)),ho=((0,0,0),(0,0,.0)),reach=(0,0)):
    for i,s in enumerate('RL'): fleg(p,s,FHO+np.array(fo[i]),reach=reach[i]); hleg(p,s,HHO+np.array(ho[i]))
SF=((0,0,.015),(0,0,-.045));SHN=((0,0,.030),(0,0,-.050))
def blink(t,cs,w=.012): return min(1.,1.25*max(np.exp(-((t-c)/w)**2) for c in cs))
def stand(t,s):
    p=newp();br=sn(t,2);p.root=V3(.004*sn(t),-.012+.0015*br,0);p.set('body',eul(.25*br,0,.3*sn(t)));p.set('chest',rx(-.35*br)); yaw=keys(t,[(0,0),(.18,0),(.30,24),(.50,22),(.64,-8),(.84,-10),(1,0)]); neck(p,[ST[0]+.8*br,ST[1]+.6*sn(t,1,.1),ST[2]],float(yaw),STH+1.5*sn(t,1,.3),float(yaw)*-.10)
    e1=keys(t,[(0,0),(.08,0),(.13,55),(.24,50),(.30,5),(.62,0),(.66,-14),(.80,-10),(1,0)]);e2=keys(t,[(0,0),(.40,0),(.45,62),(.58,58),(.66,8),(1,0)]); fk=8*np.exp(-((t-.75)/.012)**2)-7*np.exp(-((t-.775)/.012)**2); ears(p,(float(e1)+fk,-4,0),(float(e2),-4,0)); lids(p,blink(t,(.21,.68)))
    tw=sum(np.exp(-((t-c)/.022)**2)*np.sin((t-c)*2*np.pi*22) for c in(.36,.82)); tail(p,4+2*abs(tw),22*tw); planted(p,SF,SHN);return p
def drink(t,s):
    p=newp(); k=float(keys(s,[(0,0),(1.25,1),(3.55,1),(4.85,0),(5,0)])); lap=np.sin(s*2*np.pi*1.6)*S(1.2,1.5,s)*S(3.6,3.3,s); lk=S(2.35,2.5,s)*S(2.95,2.8,s)   # a quick look up in the middle
    k2=k-.16*lk; p.root=V3(0,-.012-.115*k2,-.004*k2);p.set('body',eul(-7.5*k2,0,0));p.set('chest',rx(-11*k2)); a=lerp(np.array(ST,float),np.array([-70.,-30.,-6.]),k2); neck(p,a,0,float(lerp(STH,46,k2))+1.6*lap+10*lk); p.set('jaw',rx(-2.2*(1+lap)*S(1.2,1.5,s)*S(3.6,3.3,s)*(1-lk)))
    ears(p,(18*k*(1-lk)-14*lk,-6*k,0),(30*k*(1-lk)-14*lk,-6*k,0));lids(p,max(blink(s,(.55,3.9),.06),.18*k*(1-lk)));tw=np.exp(-((s-2.05)/.11)**2)*np.sin((s-2.05)*2*np.pi*4.5);tail(p,4+3*abs(tw),20*tw)
    o=.030*S(.1,.9,s)*S(4.9,4.2,s)   # front hooves stay where they are, the elbows bend and spread
    planted(p,SF,SHN,reach=(-9*k2,-4*k2));return p
def alert(t,s):
    p=newp();k=float(keys(s,[(0,0),(.10,.12),(.26,1.10),(.40,.98),(1.2,1)])); q=S(.35,.6,s); p.root=V3(0,-.012-.004*k,.006*k);p.set('body',rx(.6*k));p.set('chest',rx(1.4*k)); neck(p,np.array(ST)+np.array([25,13,1])*k,float(8*S(.5,.9,s)),STH-12*k+.0*q); ears(p,(-16*k,8*k,4*k));lids(p,0)
    tf=float(keys(s,[(0,0),(.16,0),(.46,1.12),(.62,.95),(1.2,1)])); wag=np.sin(s*2*np.pi*3.2)*S(.55,.7,s)*5;tail(p,lerp(4,118,tf),wag,22*tf); st=np.exp(-((s-.84)/.10)**2)   # one stamp of the front foot
    fo=[list(SF[0]),list(SF[1])];planted(p,fo,SHN); fleg(p,'L',FHO+np.array(SF[1])+[0,.085*st,-.030*st],reach=12*st,tip=38*st);return p
TB=.72
def bound(t,s):
    """stotting run: gather, hind feet throw her up, long float with the front knees folded, land on the front feet. white flag up."""
    p=newp(); u=t%1
    # height: ground contact u .78..1.22 (front land .80-.98, hind push 0-.20), flight .20...78
    fl=np.clip((u-.14)/.64,0,1);y=.23*4*fl*(1-fl)
    if u<.14: y=-.055*np.cos(np.pi*.5*(u/.14))
    elif u>.78: y=-.055*np.sin(np.pi*.5*((u-.78)/.22))
    pit=float(keys(u,[(0,-7),(.12,9),(.26,14),(.50,1),(.76,-15),(.90,-13),(1,-7)])); p.root=V3(0,.030+y,0); p.set('body',rx(pit)); sp=float(keys(u,[(0,9),(.22,-4),(.45,-3),(.78,4),(1,9)])); p.set('chest',rx(-sp)); neck(p,np.array([4,8,4.])-pit*.45+np.array([2,2,1])*sn(u,1,.3),0,-2-pit*.35);ears(p,(38,-6,0));lids(p,0);tail(p,112-pit+7*sn(u,1,.2),9*sn(u,2),16+8*sn(u,1,.1))
    Q,P=p.fk();V=VB*TB
    for s_,d in(('R',0.),('L',.045)):
        m=1 if s_=='R' else -1;M=V3(m,1,1)
        # front
        sh=P[SK.i('scap'+s_)]*M; w=(u-d*1.3-.78)%1; T0=.13
        if w<T0: f=w/T0; z=-.42+VB*TB*w; hoof=V3(.070,FHO[1],z);reach=lerp(26,-16,f);tip=12*S(.7,1,f);pas=10*np.sin(np.pi*f)
        else:
            f=(w-T0)/(1-T0); kz=[(0,-.42+V*T0),(.18,-.10),(.45,-.32),(.72,-.50),(.90,-.50),(1,-.42)];ky=[(0,FHO[1]),(.18,.26),(.45,.40),(.72,.27),(.90,.11),(1,FHO[1])]; z=float(pch(f,kz));yy=float(pch(f,ky)); hoof=V3(.070,yy+max(0,p.root[1]-.03)*S(0,.25,f)*S(1,.75,f)*.9,z);reach=float(keys(f,[(0,-16),(.4,16),(.8,30),(1,26)]));tip=float(keys(f,[(0,12),(.2,105),(.5,95),(.85,18),(1,0)]));pas=0
        fleg(p,s_,hoof,reach=reach,tip=tip,pas=pas)
        w=(u-d-.985)%1;T0=.14
        if w<T0: f=w/T0;z=.10+VB*TB*w;hoof=V3(.082,HHO[1]+.030*S(.75,1,f),z);tip=42*S(.55,1,f);can=lerp(24,-26,S(0,1,f));pas=8*np.sin(np.pi*f)
        else:
            f=(w-T0)/(1-T0);hoof=V3(.082,float(pch(f,[(0,HHO[1]+.03),(.16,.20),(.45,.30),(.75,.20),(1,HHO[1])]))+max(0,p.root[1]-.03)*S(0,.2,f)*S(1,.8,f)*.95,float(pch(f,[(0,.10+V*T0),(.16,.66),(.45,.50),(.75,.16),(.92,.05),(1,.10)])));tip=float(keys(f,[(0,42),(.18,80),(.5,58),(.85,8),(1,0)]));can=float(keys(f,[(0,-26),(.2,-46),(.5,-12),(.8,28),(1,24)]))
            pas=0
        hleg(p,s_,hoof,can=can,tip=tip,pas=pas)
    return p
VB=5.0
def pch(f,ks):
    from scipy.interpolate import PchipInterpolator; k=np.array(ks);return PchipInterpolator(k[:,0],k[:,1])(f)
def clips(): return dict(stand=bake_clip(SK,stand,7.,8,True),drink=bake_clip(SK,drink,5.,8,False),alert=bake_clip(SK,alert,1.2,15,False),bound=bake_clip(SK,bound,TB,28,True))
META=dict(bound_speed=VB)
if __name__=='__main__': save_rig('deer',SK,clips(),tmp='tmp' in sys.argv)
