"""sheet.jpg: every animal close up, then each clip in six frames"""
import sys;sys.path.insert(0,__file__.rsplit('/',1)[0]+'/kit')
from shot import *
from kit import *
from PIL import Image,ImageDraw,ImageFont
def cell(k,az,el,d,at,size,clip=None,t=0,fov=26,**q): return dict(key=k,clip=clip,t=t,at=list(at),eye=orbit(list(at),d,az,el),fov=fov,size=size,**q)
A=[('heron',[cell('heron',62,4,3.0,(0,.58,-.03),1,'idle',.0),cell('heron',90,6,1.35,(0,.62,.05),1,'idle',.3),cell('heron',48,4,.75,(0,.98,-.26),1,'idle',.0),cell('heron',140,16,3.7,(0,.65,0),1,'fly',.3,ground=False)]),
 ('turtle',[cell('turtle',60,10,.46,(0,.05,0),.13,'bask',.0),cell('turtle',68,6,.17,(0,.09,-.12),.13,'bask',.1),cell('turtle',150,35,.50,(0,.04,0),.13,'walk',.2),cell('turtle',60,-14,.50,(0,.05,0),.13,'swim',.35,ground=False)]),
 ('deer',[cell('deer',68,5,3.1,(0,.66,-.12),.9,'stand',.0),cell('deer',52,3,1.25,(0,.99,-.72),.9,'stand',.1),cell('deer',62,6,3.2,(0,.55,-.1),.9,'drink',.42),cell('deer',80,5,3.6,(0,.85,-.05),.9,'bound',.35)]),
 ('kingfisher',[cell('kingfisher',62,6,.50,(0,.07,-.01),.13,'perch',0),cell('kingfisher',50,5,.24,(0,.125,-.04),.13,'perch',.1),cell('kingfisher',118,12,.40,(0,.08,.01),.13,'perch',0),cell('kingfisher',150,30,.62,(0,.08,0),.13,'fly',.25,ground=False)]),
 ('frog',[cell('frog',62,10,.17,(0,.018,0),.045,'sit',0),cell('frog',70,7,.085,(0,.032,-.018),.045,'sit',0),cell('frog',150,45,.18,(0,.018,.005),.045,'sit',0),cell('frog',50,25,.22,(0,.02,.015),.045,'swim',.0,ground=False)]),
 ('crawfish',[cell('crawfish',58,25,.27,(0,.012,-.015),.06,'idle',0),cell('crawfish',30,18,.12,(0,.014,-.04),.06,'idle',0),cell('crawfish',150,40,.27,(0,.012,-.01),.06,'walk',.2),cell('crawfish',25,10,.27,(0,.028,-.02),.06,'threat',1)]),
 ('sunfish',[cell('sunfish',90,4,.33,(0,.037,0),.1,ground=False),cell('sunfish',70,6,.15,(0,.038,-.045),.1,ground=False),cell('minnow',90,8,.115,(0,.006,0),.05,ground=False),cell('minnow',50,30,.12,(0,.006,0),.05,ground=False)]),
 ('bugs',[cell('damselfly',55,22,.12,(0,.013,.006),.035),cell('damselfly',75,14,.055,(0,.013,-.006),.035),cell('strider',45,30,.095,(0,.002,0),.035),cell('strider',90,9,.055,(0,.003,0),.035)])]
CL=[('heron',c,at,d,1.,g) for c,at,d,g in(('idle',(0,.58,-.05),2.7,1),('stalk',(0,.48,-.1),2.7,1),('strike',(0,.48,-.2),2.9,1),('takeoff',(0,.75,0),4.0,0),('fly',(0,.62,0),3.6,0))]+[('turtle',c,(0,.045,0),.50,.13,g) for c,g in(('bask',1),('slide',0),('swim',0),('walk',1))]+[('deer',c,(0,.68,-.1),3.6,.9,1) for c in('stand','drink','alert','bound')]+[('kingfisher',c,(0,.08,0),.55,.13,g) for c,g in(('perch',1),('dive_ready',1),('fly',0))]+[('frog',c,(0,.02,0),.22,.045,g) for c,g in(('sit',1),('leap',0),('swim',0))]+[('crawfish',c,(0,.016,-.01),.28,.06,g) for c,g in(('idle',1),('threat',1),('walk',1),('flick',0))]
def main(tmp=False):
    D=OUT; names=['heron','turtle','deer','kingfisher','frog','crawfish','sunfish','minnow','damselfly','strider'];rg=dict(heron=.9,kingfisher=.88,sunfish=.42,minnow=.35,frog=.38,crawfish=.5,deer=.85,damselfly=.35)
    T=TMP+'/s_'; sh=[(T+n+'.jpg',dict(w=400,h=300,cols=4,cells=c)) for n,c in A]; lab=[(n,None) for n,_ in A]
    for n,c,at,d,sz,g in CL:
        rig=json.load(open(f'{D}/{n}_rig.json'))['clips'][c];cells=[]
        for i in range(8):
            t=i/8 if rig['loop'] else i/7; r=rig['root'][int(round(t*(len(rig['root'])-1)))] if not g and not rig['loop'] else [0,0,0]
            a=[at[j]+r[j] for j in range(3)];cells.append(cell(n,78 if n!='crawfish' else 60,12 if n!='crawfish' else 22,d,a,sz,c,t,fov=30,ground=bool(g)))
        sh.append((T+n+'_'+c+'.jpg',dict(w=200,h=150,cols=8,cells=cells)));lab.append((n,c))
    shots([dict(name=n,rough=rg.get(n,.7)) for n in names],sh)
    ims=[Image.open(s[0]) for s in sh];o=Image.new('RGB',(1600,sum(i.height for i in ims)));y=0;dr=ImageDraw.Draw(o);f=ImageFont.load_default(16)
    for i,(n,c) in zip(ims,lab):
        o.paste(i,(0,y));dr.text((8,y+6),n if c is None else f'{n}: {c}',fill=(20,26,30),font=f);y+=i.height
    o.save(D+'/sheet.jpg',quality=86);print(o.size,os.path.getsize(D+'/sheet.jpg')//1024,'KB')
if __name__=='__main__':main()
