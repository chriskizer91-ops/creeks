"""white-tailed doe in her October coat, 0.95 m at the shoulder"""
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from kit import *
import heron
from heron import eye_part,eye_paint,hashr
V3=lambda *a:np.array(a,float); col=hexc
F=dict(scap=V3(.070,.875,-.270),pt=V3(.082,.705,-.345),el=V3(.083,.620,-.232),kn=V3(.080,.345,-.246),fe=V3(.080,.100,-.239),ho=V3(.080,.046,-.260))
H=dict(hip=V3(.070,.805,.330),st=V3(.098,.635,.225),hk=V3(.085,.432,.424),fe=V3(.082,.108,.375),ho=V3(.082,.047,.352))
NK=[V3(0,.810,-.340),V3(0,.925,-.445),V3(0,1.035,-.520)];HD=V3(0,1.130,-.572)
EYR=.0175;EAX=nz(V3(1,.10,-.40));EY=V3(.0520,1.1255,-.6370);EYC=EY-EAX*EYR;EB=V3(.0330,1.1690,-.5760)
def skeleton():
    k=Skel();k.add('root',None,[0,0,0]);k.add('body','root',[0,.800,.140]);k.add('chest','body',[0,.780,-.080])
    k.add('neck1','chest',NK[0]);k.add('neck2','neck1',NK[1]);k.add('neck3','neck2',NK[2]);k.add('head','neck3',HD);k.add('jaw','head',[0,1.090,-.640]);k.add2('ear','head',EB);k.add2('lid','head',EYC)
    k.add('tail1','body',[0,.870,.462]);k.add('tail2','tail1',[0,.785,.500])
    k.add2('scap','chest',F['scap']);k.add2('upper','scap',F['pt']);k.add2('fore','upper',F['el']);k.add2('canF','fore',F['kn']);k.add2('pasF','canF',F['fe']);k.add2('hoofF','pasF',F['ho'])
    k.add2('thigh','body',H['hip']);k.add2('shank','thigh',H['st']);k.add2('canH','shank',H['hk']);k.add2('pasH','canH',H['fe']);k.add2('hoofH','pasH',H['ho']);return k.done()
SK=skeleton()
def sculpt():
    s=Sculpt();P=lambda d,k:d[k]
    s.sweep('trunk',[[0,.755,-.430,.040,.055,.060],[0,.765,-.390,.075,.100,.105],[0,.770,-.300,.106,.165,.170],[0,.768,-.210,.120,.172,.182],[0,.765,-.070,.134,.150,.168],[0,.775,.100,.136,.143,.150],[0,.790,.240,.124,.150,.125],[0,.800,.350,.104,.142,.105],[0,.805,.430,.068,.108,.090],[0,.805,.478,.025,.055,.050]],k=.05,n=90,p=2.1,skin=[(0,'chest'),(.30,'chest'),(.55,'body'),(1,'body')])
    s.sweep('neck',[[0,.775,-.310,.074,.130,.135],[0,.865,-.395,.062,.100,.108],[0,.960,-.470,.050,.072,.078],[0,1.045,-.528,.0440,.057,.061],[0,1.120,-.565,.0420,.050,.050]],k=.06,n=70,up=(0,.75,1),skin=[(0,'chest'),(.12,'chest'),(.32,'neck1'),(.50,'neck2'),(.66,'neck2'),(.80,'neck3'),(.94,'neck3'),(1,'head')])
    s.sweep('head',[[0,1.128,-.553,.034,.042,.040],[0,1.133,-.595,.050,.046,.056],[0,1.119,-.645,.0465,.042,.055],[0,1.097,-.697,.0360,.032,.042],[0,1.077,-.742,.0300,.0265,.0330],[0,1.062,-.775,.0265,.0225,.0275],[0,1.053,-.797,.0170,.0165,.0190]],k=.025,n=80,skin='head',p=2.15)
    s.ball('cheek',[.0240,1.098,-.615],[.0230,.034,.046],k=.02,skin='head'); s.ball('brow',[.0400,1.1430,-.6300],[.0120,.0085,.0230],k=.012,skin='head'); s.ball('poll',[0,1.160,-.585],[.034,.018,.030],k=.02,skin='head')
    s.ball('socket',EY+EAX*.0025,[.0125,.0145,.0185],op=1,k=.007,rot=np.stack([EAX,nz(np.cross(np.cross(EAX,[0,1,0]),EAX)),nz(np.cross(EAX,[0,1,0]))],1)); s.ball('nose',[0,1.0590,-.7975],[.0215,.0145,.0100],k=.006,skin='head')
    s.ball('nostril',[.0138,1.0580,-.8045],[.0045,.0055,.0055],op=1,k=.004)
    s.sweep('mouth',[[0,1.0375,-.815,.0010],[.0160,1.0380,-.795,.0010],[.0265,1.0445,-.762,.0010],[.0330,1.0540,-.724,.0006]],op=1,k=.003,n=30); s.sweep('chin',[[0,1.0335,-.781,.0150,.0090,.0095],[0,1.0480,-.728,.0190,.0130,.0150]],k=.010,n=10,skin='head')
    s.ball('should',[.078,.775,-.300],[.038,.115,.068],k=.05,skin='scapR',rot=np.array([[1,0,0],[0,.94,-.34],[0,.34,.94]]).T)
    s.sweep('legF',[[.064,.780,-.300,.040,.085],[.076,.690,-.295,.046,.080],[*F['el'],.0390,.0600],[.082,.520,-.236,.0275,.0360],[.081,.400,-.243,.0185,.0215],[*F['kn'],.0205,.0240],[.080,.295,-.244,.0148,.0178],[.080,.200,-.240,.0125,.0165],[*F['fe'],.0168,.0205],[.080,.068,-.250,.0140,.0165],[*F['ho'],.0172,.0205]],k=.045,n=110,up=(0,0,-1),skin=[(0,'chest'),(.05,'scapR'),(.10,'upperR'),(.17,'upperR'),(.27,'foreR'),(.52,'foreR'),(.615,'canFR'),(.85,'canFR'),(.925,'pasFR'),(.98,'pasFR'),(1,'hoofFR')])
    s.sweep('legH',[[.050,.830,.330,.064,.125],[.078,.730,.300,.066,.135],[.090,.635,.280,.053,.100],[.090,.550,.325,.0350,.058],[.086,.475,.398,.0205,.0290],[*H['hk'],.0205,.0300],[.084,.375,.414,.0158,.0215],[.083,.240,.394,.0135,.0185],[*H['fe'],.0172,.0215],[.082,.074,.361,.0145,.0168],[*H['ho'],.0178,.0210]],k=.045,n=110,up=(0,0,-1),skin=[(0,'body'),(.08,'body'),(.18,'thighR'),(.27,'thighR'),(.37,'shankR'),(.50,'shankR'),(.585,'canHR'),(.86,'canHR'),(.93,'pasHR'),(.98,'pasHR'),(1,'hoofHR')])
    for nm,c,b,sg in(('f',F['ho'],'hoofFR',1),('h',H['ho'],'hoofHR',1)):
        for j,x in enumerate((-.0100,.0100)):
            s.sweep(f'hoof{nm}{j}',[[c[0]+x*.75,c[1]+.004,c[2]+.004,.0098,.0150,.0150],[c[0]+x,c[1]-.018,c[2]-.0080,.0112,.0200,.0165],[c[0]+x*1.06,.0085,c[2]-.0190,.0112,.0235,.0185]],k=.0035,n=14,up=(0,.2,-1),cap=.0075,skin=b,p=2.4)
            s.ball(f'dew{nm}{j}',[c[0]+x*1.25,F['fe'][1]-.012,c[2]+(.040 if nm=='f' else .044)],[.0050,.0095,.0055],k=.004,skin=('pasFR' if nm=='f' else 'pasHR'))
        s.sweep(f'cleft{nm}',[[c[0],.050,c[2]-.034,.0010],[c[0],.004,c[2]-.034,.0016]],op=1,k=.004,n=6,cap=.03) if False else None
    return s
def tail_sculpt():
    s=Sculpt();s.sweep('tail',[[0,.890,.440,.022,.020,.020],[0,.855,.478,.030,.018,.018],[0,.790,.503,.036,.0150,.0150],[0,.715,.512,.030,.0120,.0120],[0,.655,.512,.013,.0070,.0070],[0,.630,.510,.0025,.0025,.0025]],k=.01,n=40,up=(0,0,1),skin=[(0,'body'),(.10,'tail1'),(.38,'tail1'),(.58,'tail2'),(1,'tail2')]);return s
# ------------------------------------------------------------------ coat
TAN,GBR,DKB,WHI,CRM=col('ab8a66'),col('937a5d'),col('66523d'),col('ebe4d6'),col('cdb491')
def fur(x,D,size,tone_amp=1.):
    P,N,r=x.P,x.N,x.rng; S_=[];L_=[]
    for ln,sp in((.034,.0052),(.022,.0036),(.013,.0023),(.0075,.0015)):
        i=scatter(P,N,sp,r);m=np.abs(np.log(size[i]/ln))<.33;S_.append(i[m]);L_.append(np.full(m.sum(),ln))
    i=np.concatenate(S_);L=np.concatenate(L_)*r.uniform(.8,1.2,len(i)); id0,s0,a0,id1,s1,a1=stamp(x,P[i],D[i]+r.normal(0,.10,(len(i),3)),N[i],L,L*.075+.0007,r.random(len(i)),shape=1.); ok=id0>=0;j=np.maximum(id0,0);tone=np.where(ok,r.uniform(-1,1,len(i))[j],0);Lp=np.where(ok,L[j],.02);R=np.where(ok[:,None],P[i][j],P); return np.where(ok,s0,.5),np.where(ok,a0,0),tone,Lp,R
def paint_body(x):
    P,N,sc=x.P,x.N,x.sc; names=('trunk','neck','head','legF','legH');Q={k:sc.q(k,P) for k in names};D=np.stack([Q[k][0] for k in names],1);w=np.exp(-(D-D.min(1,keepdims=True))/.012);w/=w.sum(1,keepdims=True)
    def tang(nm):
        n=sc.N[sc.names.index(nm)];i=np.clip((Q[nm][1]*(len(n)-1)).astype(int),0,len(n)-1);return n[i,9:12]
    fl=tang('trunk')*[1,1,1]*w[:,:1]+(-tang('neck'))*w[:,1:2]-tang('head')*w[:,2:3]+tang('legF')*w[:,3:4]+tang('legH')*w[:,4:5]; fl=nz(fl); fl[:,1]-=.38*(w[:,0]+.5*w[:,1])*np.abs(N[:,0]); fl[:,1]-=.25*w[:,0]
    lf,lh=Q['legF'][1],Q['legH'][1]; size=.030*w[:,0]+.027*w[:,1]+lerp(.017,.0085,sstep(1.13,1.02,P[:,1]))*w[:,2]+lerp(.022,.011,sstep(.2,.6,lf))*w[:,3]+lerp(.024,.012,sstep(.25,.6,lh))*w[:,4]
    s0,a0,tone,Lp,R=fur(x,fl,size); M=P*.45+R*.55; X,Y,Z=M.T; ax=np.abs(X); n1=fbm(P,9,4);n2=fbm(P,45,3);n3=fbm(P,300,2)
    c=mix3(np.tile(TAN,(x.n,1)),GBR,np.clip(.42+1.3*n1+.35*tone,0,1)); c=mix3(c,col('6f5a45'),np.clip(sstep(.25,.95,N[:,1])*w[:,0]*.45+sstep(.5,1.,np.cos(Q['neck'][2]))*w[:,1]*.4,0,1)); 
    up=N[:,1]; c=mix3(c,DKB,np.exp(-(X/.030)**2)*(up>.2)*w[:,0]*.45+.0); c=mix3(c,col('ad865f'),sstep(.25,-.35,up)*(w[:,0]+w[:,1]*.5)*.35)
    # belly, inside of the legs, throat
    bel=sstep(-.42,-.72,N[:,1]+.10*n2+.06*tone)*w[:,0]*sstep(-.33,-.24,Z)*sstep(.46,.40,Z); c=mix3(c,WHI,bel*.92)
    inn=sstep(.02,-.55,N[:,0]*np.sign(P[:,0]+1e-9)*1.+.10*n2)*np.maximum(w[:,3]*sstep(.72,.58,Y)*sstep(.22,.48,Y),w[:,4]*sstep(.80,.62,Y)*sstep(.26,.52,Y)); c=mix3(c,mix3(np.tile(WHI,(x.n,1)),CRM,np.clip(.35+n2,0,1)),inn*.74)
    leg=w[:,3]*sstep(.22,.42,lf)+w[:,4]*sstep(.30,.5,lh); c=mix3(c,col('9c7853'),leg*(1-inn)*.45); fr=sstep(.3,.8,-N[:,2])*leg; c=mix3(c,col('6d543c'),fr*sstep(.40,.15,Y)*.45)
    nk=w[:,1]*np.abs(Q['neck'][2])/np.pi; tb=sstep(.70,.86,np.abs(Q['neck'][2])/np.pi+.05*n2)*w[:,1]*sstep(.60,.74,Q['neck'][1]); c=mix3(c,WHI,tb*.92); c=mix3(c,col('9b8a74'),sstep(.75,.95,np.abs(Q['neck'][2])/np.pi)*w[:,1]*sstep(.6,.3,Q['neck'][1])*.4)
    rum=sstep(.020,-.02,np.hypot(ax/.95,(Y-.790)*.62)-.052+.012*n2)*sstep(.36,.42,Z); c=mix3(c,WHI,rum*.95)
    # ---- face
    h=w[:,2]*sstep(-.545,-.575,P[:,2]); u=V3(0,-.402,-.916); al=(P-V3(0,1.130,-.590))@u; hx=np.abs(P[:,0]); low=P[:,1]-(1.130+(P[:,2]+.590)*(.402/.916)) # height above the skull line
    fc=mix3(np.tile(col('a38261'),(x.n,1)),col('8d7257'),np.clip(.4+.8*n2+.4*tone,0,1)); fc=mix3(fc,DKB,np.exp(-(hx/.017)**2)*sstep(.020,.030,low)*sstep(.16,.02,al)*.75); fc=mix3(fc,col('5e4936'),np.exp(-(hx/.020)**2)*sstep(.0,.03,low)*sstep(.02,.19,al)*.55)
    ey=np.linalg.norm((P-EY)*[.5,1,1],axis=1); fc=mix3(fc,WHI,sstep(.0350,.0265,ey+.004*n2+.0025*tone)*sstep(.0170,.0200,ey)*.58*(.55+.45*sstep(.4,-.3,(P[:,1]-EY[1])/.03))); fc=mix3(fc,col('241b15'),sstep(.0212,.0182,ey)*.95); tear=np.exp(-(((P[:,2]-(EY[2]-.0215))/.0060)**2+((P[:,1]-(EY[1]-.0085))/.0030)**2))*(hx>.02); fc=mix3(fc,col('2a2019'),np.clip(tear*1.4,0,1))
    chin=sstep(-.004,-.016,low+.004*n2)*sstep(.075,.125,al); fc=mix3(fc,WHI,chin*.92); jawp=sstep(-.034,-.048,low+.005*n2)*sstep(-.01,.03,al); fc=mix3(fc,WHI,jawp*.85)
    band=sstep(.1590,.1690,al+.002*tone)*sstep(.1990,.1920,al); fc=mix3(fc,WHI,band*.88*sstep(.026,.008,low)); fc=mix3(fc,col('3a2d23'),np.exp(-((al-.1995)/.0050)**2)*sstep(-.014,-.005,low)*.75); spot=np.exp(-(((al-.188)/.008)**2+((low+.013)/.005)**2)); fc=mix3(fc,col('3a2d23'),np.clip(spot*1.3,0,1)*.8)
    nose=sstep(.0040,.0005,np.linalg.norm((P-V3(0,1.0600,-.7990))/[1.15,1.0,.95],axis=1)-.0180-.0015*n3)*(P[:,1]>1.0430); wl,wm,_=worley(P,1/.0022,1.); nc=mix3(np.tile(col('211d1c'),(x.n,1)),col('3a3331'),sstep(.1,.5,wm-wl)); fc=mix3(fc,nc,nose); my=np.interp(-P[:,2],[.724,.762,.795,.815],[1.0540,1.0445,1.0380,1.0375]); mo=np.exp(-((P[:,1]-my)/.0014)**2)*sstep(-.719,-.729,P[:,2]); fc=mix3(fc,col('2e231c'),mo*.8)
    c=mix3(c,fc,h)
    # hooves
    hf=(P[:,1]<.052)*1.; hoof=sstep(.0480,.0440,P[:,1]+.002*tone-.10*(np.where(P[:,2]<0,-.26-P[:,2],.352-P[:,2])).clip(-.02,.02)); dew=np.zeros(x.n)
    for nm in('f0','f1','h0','h1'): dew=np.maximum(dew,sstep(.0015,.0002,sc.q('dew'+nm,P)[0]))
    hoof=np.maximum(hoof,dew*(P[:,1]<.13)); hc=mix3(np.tile(col('2c2521'),(x.n,1)),col('4b4037'),np.clip(.4+.35*np.sin(P[:,1]*1500)+n3,0,1)); c0=c; fz=(1-hoof)*(1-nose*h)
    # hair shading
    tip=sstep(.55,1.,s0); c=c*(1+.105*tone*fz)[:,None]; c=c*(1-.15*sstep(.35,0,s0)*fz)[:,None]; c=mix3(c,np.clip(c*1.18+.015,0,1),tip*fz*.45); c=mix3(c,c*.80,sstep(.55,1,np.abs(a0))*fz*.6); c*=(1+.05*n3)[:,None]; c=mix3(c,hc,hoof)
    x.h=((1-a0**2)*.00045*(Lp/.03)+s0*.00035*(Lp/.03))*fz+nose*h*sstep(.05,.35,wm-wl)*.0003-mo*h*.0012; return c
def paint_tail(x):
    P,N=x.P,x.N; fl=np.tile([0,-1.,.05],(x.n,1)); s0,a0,tone,Lp,R=fur(x,fl+np.c_[P[:,0]*8,np.zeros((x.n,2))],np.full(x.n,.034)); M=P*.4+R*.6; back=sstep(-.10,.30,N[:,2]+.10*tone); ax=np.abs(M[:,0]); wd=np.interp(M[:,1],[.63,.655,.715,.79,.855],[.002,.013,.030,.036,.030]); c=mix3(np.tile(col('8f6a48'),(x.n,1)),col('6b4d35'),np.clip(.4+.6*tone+sstep(.80,.68,M[:,1])*.5,0,1)); c=mix3(c,WHI,sstep(.55,.78,ax/wd+.10*tone)); c=mix3(np.tile(WHI,(x.n,1)),c,back); c*=(1+.07*tone)[:,None]*(1-.14*sstep(.35,0,s0))[:,None]; x.h=(1-a0**2)*.0006+s0*.0005; return c
def ears():
    p=loft_part('ears',SK,None,density=1.15); ax=nz(V3(.80,.62,.10)); face=nz(V3(-.10,.12,-1)); face=nz(face-ax*np.dot(face,ax)); sd=np.cross(ax,face); L=.172; rows=9; n=9
    f=np.linspace(0,1,rows); wd=np.interp(f,[0,.12,.3,.5,.7,.86,.95,1],[.0150,.0230,.0350,.0400,.0345,.0210,.0105,.0008]); cup=np.interp(f,[0,.2,.5,1],[.95,.80,.52,.15])
    for side in(0,1):   # 0 inside of the ear (faces forward), 1 back of the ear
        G=np.zeros((rows,n,3))
        for i in range(rows):
            for j,a in enumerate(np.linspace(-1,1,n)):
                th=a*np.pi*.62*cup[i]+1e-6; R=wd[i]/max(np.sin(min(np.pi*.5,np.pi*.62*cup[i])),.2) ; x_=R*np.sin(th); z_=R*(np.cos(th)-1)*-1.; q=EB+ax*(L*f[i]-.012)+sd*x_+face*(z_-.35*R*cup[i]-(.0035*(1-abs(a)**4)*np.sin(np.pi*min(1,f[i]*.9+.1)) if side else 0)); G[i,j]=q-ax*.018*abs(a)**2*(f[i]<.05)
        at=np.stack([np.broadcast_to(f[:,None],(rows,n)),np.broadcast_to(np.linspace(-1,1,n)[None],(rows,n)),np.full((rows,n),side),np.zeros((rows,n))],-1); N=vnormals(G.reshape(-1,3),grid_faces(rows,n)); fw=(N@face).mean()>0; sheet(p,G,'earR',isl=side,aid=side,at=at,lod1=(3,2),flip=(fw if side else not fw))
    def paint(x):
        s,a,k,_=x.A.T; P=x.P; fl=np.tile(ax,(x.n,1))+sd*np.sign(a)[:,None]*.55*(k<.5)[:,None]; s0,a0,tone,Lp,R=fur(x,fl,np.where(k>.5,.011,.022)); n=fbm(P,70,3)
        bk=mix3(np.tile(col('8a6d52'),(x.n,1)),col('6d5744'),np.clip(.4+.6*n+.4*tone,0,1)); bk=mix3(bk,col('3f3229'),np.maximum(sstep(.80,.96,s),sstep(.80,1.,np.abs(a)))*.75); ins=mix3(np.tile(col('c9a893'),(x.n,1)),col('a98673'),np.clip(.5+n,0,1)); ins=mix3(ins,WHI,np.clip(sstep(.18,.62,np.abs(a)+.18*tone)+sstep(.35,.10,s)*.6,0,1)*.9); ins=mix3(ins,col('4a3a30'),np.maximum(sstep(.88,.98,np.abs(a)+.02*tone),sstep(.93,.99,s))*.8); vn=np.exp(-((np.abs(a+.12*np.sin(s*7))-.12)/.03)**2)*(k<.5)*sstep(.8,.4,s); ins=mix3(ins,col('8f6a58'),vn*.35)
        c=np.where((k>.5)[:,None],bk,ins); c*=(1+.08*tone)[:,None]*(1-.12*sstep(.35,0,s0))[:,None]; x.h=(1-a0**2)*.0002+s0*.0002; x.ao=np.where(k<.5,lerp(.50,1.,np.clip(sstep(.0,.5,s)*.7+np.abs(a)*.4,0,1)),1).astype(np.float32); return c
    p.paint=paint;return p
def lids():
    p=loft_part('lids',SK,None,density=1.6);dome(p,EY+EAX*.0009,EAX,V3(0,1,0),EYR+.0010,'lidR',.80,(4,2),(12,6))
    def paint(x): Y=(x.P-EY)[:,1]/EYR;n=fbm(x.P,300,3);c=mix3(np.tile(col('7a604a'),(x.n,1)),col('c9b8a0'),np.clip(.35+.6*n+.4*sstep(.1,.7,Y),0,1));return mix3(c,col('1d1612'),sstep(-.12,-.22,Y+.03*n))
    p.paint=paint;return p
def make(tmp=False):
    s=sculpt();HC=V3(0,1.105,-.665);wp=lambda p:HC+(p-HC)*(1+1.25*np.exp(-(np.linalg.norm(p-HC,axis=1)/.17)**2))[:,None]
    ra=lambda P:np.c_[ringattr(s,'neck',P,5),ringattr(s,'legF',P,11),ringattr(s,'legH',P,11)]
    b=sdf_part('body',s,SK,.0050,3450,680,paint_body,warp=wp,nw=.55,soft=.016,seam_cost=6.,wsmooth=6,bend=ra,bw=.035); t=sdf_part('tail',tail_sculpt(),SK,.0035,150,36,paint_tail,nw=.4,soft=.01,density=.8,seam_cost=6.)
    h=heron.SK;heron.SK=SK;e=eye_part('eye',EY,EAX,EYR,'head',eye_paint(col('5a3a20'),col('3a2414'),col('120e0b'),pupil=.50,hs=.17,hl=(.26,-.30),oval=(1.35,.72)),density=2.2,depth=.60,rings=(4,2),segs=(12,8));heron.SK=h
    return build('deer',[b,t,ears(),lids(),e],SK,1024,tmp=tmp)
if __name__=='__main__':print(make('tmp' in sys.argv))
