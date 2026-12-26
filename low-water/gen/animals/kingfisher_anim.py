import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kingfisher import *
from crawfish_anim import S,keys,sn,MIR
PRB=[PA(i/2*7) for i in range(3)];SEB=[SA(i*6) for i in range(2)];FH,FF,FD=100,-76,97;FP=[92,90,88];FS=[86,94]
def fold_basis():
    r=nz(V3(.02,-.84,.54));n=V3(.90,.24,.36);n=nz(n-r*np.dot(n,r));X=np.cross(n,r);return qmat(np.stack([X,n,r],1))
QF=fold_basis()
def wing(p,f=1.,up=0.,twist=0.,sweep=0.,elbow=None,wrist=None,feath=None,cup=0.,hup=0.):
    fe=f if elbow is None else elbow;fw=f if wrist is None else wrist;ff=f if feath is None else feath
    qo=qmul(rx(twist),qmul(rz(up),ry(-sweep)));L={'humerus':slerp(qo,qmul(QF,ry(-(FH-AH))),f),'forearm':qmul(ry(-lerp(0,(FF-AF)-(FH-AH),fe)),rz(lerp(hup*.45,2,fe))),'hand':qmul(ry(-lerp(0,(FD-AD)-(FF-AF),fw)),rz(lerp(hup,0,fw)))}
    for i in range(3): ax=a2(PRB[i]);L[f'prim{i+1}']=qmul(ry(-lerp(0,(FP[i]-PRB[i])-(FD-AD),ff)),qax(np.cross(ax,[0,1,0]),np.radians(cup*(.5+.25*i)*(1-ff))))
    for i in range(2): ax=a2(SEB[i]);L[f'sec{i+1}']=qmul(ry(-lerp(0,(FS[i]-SEB[i])-(FF-AF),ff)),qmul(qax(np.cross(ax,[0,1,0]),np.radians(cup*.35*(1-ff)-1.5*ff)),qax(ax,np.radians((6*i-2)*ff))))
    L['tert1']=qmul(ry(-lerp(0,(97-100)-(FH-AH),ff)),qax(a2(100),np.radians(7*ff)))
    for k,q in L.items(): p.set(k+'R',q);p.set(k+'L',q*MIR)
    return p
def newp():
    p=Pose(SK);p.poles={'tibiaR':V3(-1,0,0),'tibiaL':V3(-1,0,0)};return p
def legs(p,lift=0.):
    for s,m in(('R',1),('L',-1)): p.ik2('tibia'+s,'tarsus'+s,'foot'+s,FO*[m,1,1],V3(0,.1,1),np.array([0,0,0,1.]))
def head(p,pitch=0,yaw=0,roll=0,ext=0):
    p.set('neck',eul(ext,yaw*.35,0));p.set('head',eul(pitch-ext,yaw*.65,roll));return p
def bump(t,c,w): return float(np.exp(-((t-c)/w)**2))
def perch(t,s):
    p=newp(); bb=bump(t,.32,.030)+bump(t,.42,.030); yaw=keys(t,[(0,0),(.10,0),(.15,32),(.27,32),(.52,32),(.57,-24),(.80,-24),(.86,0),(1,0)]); br=.6*sn(t,3); tf=bump(t,.35,.03)+.8*bump(t,.62,.03)
    p.root=V3(0,-.0125+.0004*sn(t,3)-.0015*bb,-.002);p.set('body',rx(br-3*bb));p.set('tail',rx(-14*tf+1.5*sn(t,1)));head(p,3+9*bb,float(yaw),float(yaw)*.12,-5*bb);p.set('crest',rx(4*sn(t,1,.2)+9*bump(t,.57,.05)+6*bb));wing(p,1-.012*tf-.004*sn(t,3));legs(p);return p
def dive_ready(t,s):
    p=newp();k=float(keys(t,[(0,0),(.55,1),(1,1)]));q=S(.55,.75,t)*np.sin(s*16)*.5*S(1,.9,t); p.root=V3(0,-.0125-.002*k,-.002-.004*k);p.set('body',rx(-34*k+q));p.set('tail',rx(12*k));head(p,-8*k,0,0,-10*k);p.set('crest',rx(-12*k));wing(p,1-.07*k,up=0,twist=0);legs(p);return p
def fly(t,s):
    p=newp();u=t%1;D=.52;dn=u<D; a=.5+.5*np.cos(np.pi*u/D) if dn else .5-.5*np.cos(np.pi*(u-D)/(1-D)); v=np.sin(np.pi*u/D) if dn else 0;w=0 if dn else np.sin(np.pi*(u-D)/(1-D)); ang=lerp(-42,56,a); u2=(u-.08)%1;a2_=.5+.5*np.cos(np.pi*u2/D) if u2<D else .5-.5*np.cos(np.pi*(u2-D)/(1-D)); hl=lerp(-42,56,a2_)
    p.root=V3(0,.0070*np.cos(2*np.pi*(u-.60)),0);p.set('body',rx(-52+2.5*sn(t,1,.55)));p.set('tail',rx(-10+4*sn(t,1,.3)));head(p,38-2.5*sn(t,1,.55),0,0,12);p.set('crest',rx(-16+5*sn(t,1,.2)))
    wing(p,0,up=ang,twist=52-10*v+14*w,sweep=2-8*v+8*w,elbow=.05+.34*w,wrist=.05+.44*w,feath=.03+.28*w,hup=(hl-ang)*1.1-24*w,cup=14*v-8*w)
    for q,m in(('R',1),('L',-1)): p.set('tibia'+q,rx(-20));p.set('tarsus'+q,rx(70));p.set('foot'+q,rx(-60))
    return p
def clips(): return dict(perch=bake_clip(SK,perch,5.,8,True),dive_ready=bake_clip(SK,dive_ready,1.2,12,False),fly=bake_clip(SK,fly,.44,24,True))
META={}
if __name__=='__main__': save_rig('kingfisher',SK,clips(),tmp='tmp' in sys.argv)
