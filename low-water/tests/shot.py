import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# python3 shot.py out.jpg [w h dpr q] -- "s,n,yaw,pitch,h[,fov]" ...   pictures of the creek from chosen spots
import sys,asyncio,time,io
from playwright.async_api import async_playwright
from PIL import Image
a=sys.argv[1:]; i=a.index('--'); o=a[0]; W,H,D,Q=(a[1:i]+['412','860','1','phone'])[:4] if i>1 else ('412','860','1','phone'); V=a[i+1:]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
        g=await b.new_page(viewport=dict(width=int(W),height=int(H)),device_scale_factor=float(D)); g.on('console',lambda m:print('LOG',m.text[:400]) if m.type in('error',) else None); g.on('pageerror',lambda e:print('ERR',str(e)[:400]))
        t=time.time(); await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?shot&q='+Q); await g.wait_for_function('window.READY',timeout=240000); print('load %.0fs'%(time.time()-t))
        im=[]
        for v in V:
            t=time.time(); r=await g.evaluate(f'LW.view({v})'); d=await g.evaluate("document.getElementById('c').toDataURL('image/jpeg',.9)"); import base64; im.append(Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')); print(v,r,'%.0fs'%(time.time()-t))
        await b.close(); w=sum(k.width for k in im)+6*(len(im)-1); s=Image.new('RGB',(w,im[0].height)); x=0
        for k in im: s.paste(k,(x,0)); x+=k.width+6
        if s.width>1700: s=s.resize((1700,int(s.height*1700/s.width)),Image.LANCZOS)
        s.save(o,quality=90)
asyncio.run(main())
