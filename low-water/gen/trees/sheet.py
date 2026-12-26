"""sheet.jpg: everything on one page, lit like the game"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import json,math
from PIL import Image
from view import shot
O=LW+'/assets/trees/';J=json.load(open(O+'manifest.json'))['trees'];T='/tmp/trees/sh.png';W=Image.new('RGB',(1600,3180),(150,180,215))
def put(x,y,w,h,*a,**k): shot(T,w,h,*a,**k);W.paste(Image.open(T).convert('RGB'),(x,y))
i=0
for n,m in J.items():
    H=m['height'];cx=m['crown_centre_xz'][0]*.7;d=H*1.15+1;w,h=320,384
    put(320*(i%5),384*(i//5),w,h,[cx+d*.18,1.6 if H>5 else 1.2,d],[cx,H*.47,0],2*math.degrees(math.atan(max(.62*H/d*1.02,m['crown_radius']*1.15/d*h/w))),[(n,0,0,0,0)],sc=max(3,H*.75),mid=[cx,H*.5,0],sm=2048);i+=1
put(1280,768,320,384,[3,1.6,24],[2.4,8.6,0],50,[('sycamore_a',0,0,0,2)],sc=13,mid=[2,8,0],sm=2048)
y=1152
put(0,y,800,560,[5.8,1.55,2.2],[2.2,5.6,-.6],70,[('sycamore_a',0,0,0,0)],sc=11,mid=[2,8,0]);put(800,y,400,560,[-.9,1.5,2.0],[.1,1.1,0],66,[('sycamore_a',0,0,0,0)],sc=11,mid=[2,8,0]);put(1200,y,400,560,[-1.0,1.5,1.9],[.1,1.1,0],66,[('pecan_a',0,0,0,0)],sc=11,mid=[2,8,0]);y+=560
put(0,y,640,330,[-3,1.7,6.2],[-.6,.5,0],52,[('log_a',0,0,0,0)],sc=7,mid=[0,1,0]);put(640,y,320,330,[-7.6,1.5,2.4],[-5.4,.7,0],60,[('log_a',0,0,0,0)],sc=7,mid=[0,1,0],sun=(-.8,.42,.45));put(960,y,320,330,[.3,1.3,2.8],[0,.8,0],58,[('rootwad_a',0,0,0,0)],sc=3,mid=[0,.8,0],bank=True,sun=(-.5,.42,.75));put(1280,y,320,330,[.3,1.3,2.8],[0,.8,0],58,[('rootwad_b',0,0,0,0)],sc=3,mid=[0,.8,0],bank=True,sun=(-.5,.42,.75));y+=330
put(0,y,320,320,[.6,1.4,2.6],[0,.2,0],62,[('driftlog_a',0,0,0,0)],sc=3,mid=[0,.5,0])
for k,b in enumerate(('sycamore','pecan','elm','cedar')): W.paste(Image.open(O+f'bark_{b}.png').resize((320,320),Image.LANCZOS),(320+320*k,y))
y+=320
a=Image.open(O+'leaves.png').convert('RGBa').resize((1600,800),Image.LANCZOS).convert('RGBA');W.paste(a,(0,y),a);W=W.crop((0,0,1600,y+800));W.save(O+'sheet.jpg',quality=88)
