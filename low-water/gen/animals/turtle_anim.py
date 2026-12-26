import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from turtle import *
import importlib
ID=np.array([0,0,0,1.])
def S(a,b,t): return float(sstep(a,b,t))
def keys(t,ks):
    if t<=ks[0][0]:return np.asarray(ks[0][1],float)
    for a,b in zip(ks[:-1],ks[1:]):
        if t<=b[0]: return np.asarray(a[1],float)+(np.asarray(b[1],float)-np.asarray(a[1],float))*S(a[0],b[0],t)
    return np.asarray(ks[-1][1],float)
sn=lambda t,n=1,ph=0:float(np.sin(2*np.pi*(n*t+ph)))
def newp():
    p=Pose(SK);p.poles={};
    for q,m in(('R',1),('L',-1)):
        for n in 'FH':
            a,b,c=[{'F':(HIPF,ELB,WRI),'H':(HIPH,KNE,ANK)}[n][i]*[m,1,1] for i in range(3)]; p.poles[f'up{n}{q}']=nz(np.cross(c-a,b-a))
    return p
def leg(p,n,q,foot,yaw=0,pitch=0,tip=0,pole=None):
    """foot: wrist/ankle position (right side coordinates)"""
    m=1 if q=='R' else -1;t=np.asarray(foot,float)*[m,1,1]; pl=V3(.75*m,.65,-.15 if n=='F' else -.35) if pole is None else np.asarray(pole)*[m,1,1]
    p.ik2(f'up{n}{q}',f'lo{n}{q}',f'ft{n}{q}',t,pl,qmul(ry(-yaw*m),rx(pitch))); p.set(f'tip{n}{q}',rx(tip)); return p
def neck(p,a,yaw=0,head=0,roll=0):
    """a: extra pitch per joint (+ = raises the head)"""
    for i in range(3): p.set(f'neck{i+1}',eul(a[i],yaw*(.2+.2*i),0))
    p.set('head',eul(head,yaw*.5,roll));return p
def blink(p,k):
    """lid slides down over the eye"""
    p.set('lidR',rz(lerp(112,0,k)));p.set('lidL',rz(lerp(-112,0,k)));return p
def bask(t,s):
    p=newp(); br=sn(t,2); p.root=V3(0,.0005*br-.0075,0); p.set('shell',eul(7+.5*br,0,0))
    yaw=keys(t,[(0,0),(.14,0),(.28,26),(.46,24),(.62,-4),(.80,-22),(.90,-20),(1,0)]); neck(p,[13+1.2*br,13,8],float(yaw),-12+2*sn(t,1,.1),float(yaw)*-.08)
    b=max(np.exp(-((t-.36)/.022)**2),np.exp(-((t-.70)/.05)**4)); blink(p,min(1,b*1.15))
    leg(p,'F','R',WRI+[.004,0,-.006],yaw=14); leg(p,'F','L',WRI+[.002,0,.004],yaw=20)
    # hind legs stretched out behind to soak up the sun, one foot lifted a little and its webs spread
    leg(p,'H','R',ANK+[-.004,.010+.0015*sn(t,2,.2),.016],yaw=-18,pitch=-24+3*sn(t,2,.2),tip=-8); leg(p,'H','L',ANK+[.002,0,.006],yaw=-6); p.set('tail',eul(2*sn(t,1),6*sn(t,1,.3),0)); return p
def gait(p,t,stride,D,lift,phF,phH,yaw=0):
    for n,q in(('F','R'),('H','L'),('F','L'),('H','R')):
        ph=(phF if n=='F' else phH)+(0 if q=='R' else .5); u=(t+ph)%1; base=WRI if n=='F' else ANK; L=stride*D; z0=-L/2; z1=L/2
        if u<D: z=lerp(z0,z1,u/D);y=0;pt=0;tp=0
        else: w=(u-D)/(1-D);e=.7*S(0,1,w)+.3*w;z=lerp(z1,z0,e);y=lift*np.sin(np.pi*w)**1.1;pt=-22*np.sin(np.pi*w)*(1-w*.6);tp=-18*np.sin(np.pi*w)
        leg(p,n,q,base+[-.004+.004*np.sin(np.pi*max(0,(u-D)/(1-D))),y,z+(.002 if n=='F' else -.006)],yaw=6 if n=='F' else 0,pitch=pt,tip=tp)
WSTR,WT=.050,1.4
def walk(t,s):
    p=newp(); p.root=V3(.0025*sn(t,1,.2),-.004+.0012*sn(t,2,.1),0); p.set('shell',eul(1.6+.8*sn(t,2,.3),2.2*sn(t,1,.05),2.2*sn(t,1,.20))); neck(p,[5,5,4],-3*sn(t,1,.05),-7+1.5*sn(t,2),0); blink(p,0); gait(p,t,WSTR,.70,.013,0.,.72); p.set('tail',eul(0,8*sn(t,1,.3),0));return p
def swim(t,s):
    """alternate paddling, body level in the water; the origin is still the point under the belly"""
    p=newp(); p.root=V3(0,.002*sn(t,2,.1),0);p.set('shell',eul(1.2*sn(t,2,.3),2.5*sn(t,1,.1),3.*sn(t,1,.25))); neck(p,[1,-3,-6],-4*sn(t,1,.1),-3+2*sn(t,2),0);blink(p,0)
    for n,q in(('F','R'),('H','L'),('F','L'),('H','R')):
        u=(t+(0 if n=='F' else .5)+(0 if q=='R' else .5))%1; D=.42   # power stroke, then a slow feathered recovery
        if u<D: w=S(0,1,u/D); a=lerp(-1,1,w); pw=np.sin(np.pi*u/D)
        else: w=S(0,1,(u-D)/(1-D)); a=lerp(1,-1,w); pw=-.45*np.sin(np.pi*(u-D)/(1-D))
        if n=='F': leg(p,'F',q,V3(.081-.004*abs(a),.030-.006*pw,-.073+.021*a),yaw=lerp(10,60,(a+1)/2),pitch=-52*max(pw,0)+18*max(-pw,0),tip=-20*pw,pole=(.8,.3,-.4))
        else: leg(p,'H',q,V3(.074-.010*a,.028-.006*pw,.098+.024*a),yaw=lerp(20,-28,(a+1)/2),pitch=-70*max(pw,0)-14,tip=-24*pw,pole=(.8,.45,-.6))
    p.set('tail',eul(12,8*sn(t,1),0));return p
def slide(t,s):
    """startles, draws the head in, shoves off with the hind feet and slips forward and down"""
    p=newp(); k=keys(t,[(0,0),(.22,1),(.62,1),(1,.4)]); push=S(.25,.78,t); p.root=V3(0,-.0075-.004*S(.05,.3,t)+.008*S(.3,.55,t)+.012*np.exp(-((t-.55)/.14)**2)-.040*S(.62,1,t),.004*S(.05,.25,t)-.150*push**1.15); pt=float(keys(t,[(0,7),(.22,3),(.5,7),(.75,-10),(1,-24)])); p.set('shell',eul(pt,0,float(4*np.sin(t*9)*k)))
    neck(p,np.array([13,13,8])*(1-k)+np.array([-6,-4,-2])*k,0,float(lerp(-12,2,k))); blink(p,float(.75*np.exp(-((t-.12)/.07)**2)))
    for q in 'RL':
        f0=WRI+[.003,0,-.001]; plant=S(.0,.0001,t); rel=S(.40,.62,t); wp=f0*[1 if q=='R' else -1,1,1]; swing=V3(.082,.026-.012*np.sin(t*7),-.060)*[1 if q=='R' else -1,1,1]+p.root; f=lerp(wp,swing,rel); leg(p,'F',q,f*[1 if q=='R' else -1,1,1],yaw=lerp(16,55,rel),pitch=-30*rel)
        f0=ANK+[-.002,0,.008]; rel=S(.66,.86,t); fw=f0*[1 if q=='R' else -1,1,1]; tr=V3(.066,.030,.122)*[1 if q=='R' else -1,1,1]+p.root+[0,.03*S(.6,1,t),0]; f=lerp(fw,tr,rel); leg(p,'H',q,f*[1 if q=='R' else -1,1,1],yaw=lerp(-8,-26,rel),pitch=-60*S(.45,.8,t),tip=-14*S(.5,.8,t))
    return p
def clips(): return dict(bask=bake_clip(SK,bask,8.,6,True),slide=bake_clip(SK,slide,.8,20,False),swim=bake_clip(SK,swim,1.6,10,True),walk=bake_clip(SK,walk,WT,12,True))
META=dict(walk_speed=round(WSTR/WT,4))
if __name__=='__main__': save_rig('turtle',SK,clips(),tmp='tmp' in sys.argv)
