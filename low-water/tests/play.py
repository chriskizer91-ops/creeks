import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# plays the page by script: python3 play.py out.jpg W H "js;js" ...  (each step runs, then a picture)
import sys,asyncio,time,io,base64
from playwright.async_api import async_playwright
from PIL import Image
o,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); V=sys.argv[4:]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
        g=await b.new_page(viewport=dict(width=W,height=H),device_scale_factor=1,has_touch=W<700,is_mobile=W<700); g.on('console',lambda m:print('LOG',m.text[:500]) if m.type in('error',) else None); g.on('pageerror',lambda e:print('ERR',str(e)[:500]))
        await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?q='+('phone' if W<700 else 'laptop')); await g.wait_for_function('window.READY',timeout=300000)
        im=[]
        for v in V:
            t=time.time(); r=await g.evaluate(f'(async()=>{{const P=LW.Play,F=LW.F;const run=(s,n=8)=>{{for(let i=0;i<n;i++)P.tick(s/n)}};{v};LW.R.snap=1;P.draw();P.draw();return {{tris:Math.round(LW.R.tris),err:(window.__err||[]).slice(0,2).map(e=>e.slice(0,160)),s:P.P.s}}}})()'); await g.wait_for_timeout(900); d=await g.screenshot(type='jpeg',quality=90,timeout=180000); im.append(Image.open(io.BytesIO(d)).convert('RGB')); print(v[:70],r,'%.0fs'%(time.time()-t))
        await b.close(); w=sum(k.width for k in im)+6*(len(im)-1); s=Image.new('RGB',(w,im[0].height)); x=0
        for k in im: s.paste(k,(x,0)); x+=k.width+6
        if s.width>1700: s=s.resize((1700,int(s.height*1700/s.width)),Image.LANCZOS)
        s.save(o,quality=90)
asyncio.run(main())
