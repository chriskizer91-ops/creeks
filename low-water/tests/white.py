import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# walks the creek looking for washed-out ground: python3 white.py out.jpg phone|laptop
import asyncio,io,sys
from playwright.async_api import async_playwright
from PIL import Image
import numpy as np
Q=sys.argv[2]; PAGE=sys.argv[3] if len(sys.argv)>3 else LW+'/dist/Low-Water.html'; W,H=(260,500) if Q=='phone' else (480,270)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        g=await b.new_page(viewport=dict(width=W,height=H)); await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+PAGE+'?q='+Q); await g.wait_for_function('window.READY',timeout=300000)
        await g.evaluate("for(const i of ['title','hud','place','say'])document.getElementById(i).style.display='none';LW.Play.P.on=true"); R=[]; step=24 if Q=='phone' else 36
        for s in range(8,388,step):
            for n,y in((0,.8),(0,1.6),(0,2.6),(0,-.8),(0,-1.6),(0,0)) if Q=='phone' else ((0,.8),(0,-1.2)):
                await g.evaluate(f"(()=>{{const P=LW.Play;LW.gl.depthMask(true);P.put({s},{n},{y});P.P.pitch=-.38;for(let i=0;i<8;i++)P.tick(.06);LW.R.snap=1;P.draw();P.draw()}})()"); q=Image.open(io.BytesIO(await g.screenshot(type='png',timeout=200000))).convert('RGB'); a=np.asarray(q).astype(float)[int(H*.40):]; l=a@[.25,.6,.15]; R.append((100*(l>212).mean(),s,y,q,await g.evaluate('+LW.R.lum.toFixed(3)')))
        await b.close(); R.sort(key=lambda r:-r[0]); print('washed-out share of the ground, worst first:',[(round(float(r[0]),1),r[1],r[2],'lum',r[4]) for r in R[:12]],'average %.2f%%'%np.mean([r[0] for r in R])); k=8 if Q=='phone' else 4; w=Image.new('RGB',(k*(W+6),H))
        for i,r in enumerate(R[:k]): w.paste(r[3],(i*(W+6),0))
        w.resize((1700,int(H*1700/w.width)),Image.LANCZOS).save(sys.argv[1],quality=92)
asyncio.run(main())
