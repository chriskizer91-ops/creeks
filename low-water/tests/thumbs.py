import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# makes the tin's pictures by holding each find up in the game itself
import asyncio,base64,json,sys,os
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
P=LW+'/assets/pack/'
async def main():
    ids=[k for k in json.load(open(P+'findinfo.json')) if k!='libonectes']
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=await b.new_page(viewport=dict(width=420,height=420)); g.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?q=low'); await g.wait_for_function('window.READY',timeout=300000); sheet=Image.new('RGB',(6*270,((len(ids)+5)//6)*270),(40,42,28))
        await g.evaluate("LW.Play.P.on=true;LW.Play.put(30,-4,0);LW.Play.tick(.05);LW.R.snap=1;LW.Play.draw()")
        for q,i in enumerate(ids):
            w,h,d=await g.evaluate(f"(async()=>{{await LW.hold('{i}',true);const f=LW.F.hold;f.w=[.0,.0];f.t=2;const s=Math.sin(-.16),c=Math.cos(-.16);f.q=[Math.sin(.14),s*.8,0,c];LW.Play.draw();const r=LW.shotHand();LW.drop();return r}})()")
            a=np.frombuffer(base64.b64decode(d),np.uint8).reshape(h,w,4)[::-1]; im=Image.fromarray(a.copy(),'RGBA'); bb=im.getchannel('A').getbbox(); im=im.crop(bb); m=max(im.size); s=Image.new('RGBA',(m,m)); s.paste(im,((m-im.width)//2,(m-im.height)//2)); s=s.resize((256,256),Image.LANCZOS); s.save(P+f'thumb_{i}.webp',quality=84,method=6); sheet.paste(s,(q%6*270+7,q//6*270+7),s)
        await b.close(); sheet.save(LW+'/shots/thumbs.jpg',quality=90)
asyncio.run(main())
