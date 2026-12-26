import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# the shoreline at real phone sharpness: python3 shore.py out.jpg "js" ...
import sys,asyncio,io
from playwright.async_api import async_playwright
from PIL import Image
import numpy as np
PHONE='--phonechip' in sys.argv; A=[a for a in sys.argv[1:] if not a.startswith('--')]; o=A[0]; V=A[1:]
# phones may read pictures at half precision unless told otherwise: do the same to every plain picture read whose sampler wasn't declared highp
HOOK='''(()=>{const P=WebGL2RenderingContext.prototype,o=P.shaderSource;P.shaderSource=function(s,t){if(!/precision highp sampler2D;/.test(t)){const f='vec4 HF(vec4 v){return vec4(unpackHalf2x16(packHalf2x16(v.xy)),unpackHalf2x16(packHalf2x16(v.zw)));}\\n';const n=(t.match(/texture(Lod)?\\(uDp,/g)||[]).length;t=t.replace(/textureLod\\(uDp,q,0\\.\\)/g,'HF(textureLod(uDp,q,0.))').replace(/texture\\(uDp,(\\w+)\\)/g,'HF(texture(uDp,$1))');const i=t.lastIndexOf('precision highp');const j=t.indexOf('\\n',i)+1;if(n)t=t.slice(0,j)+f+t.slice(j),window.__hooked=(window.__hooked||0)+1}return o.call(this,s,t)}})()'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        c=await b.new_context(viewport=dict(width=412,height=785),device_scale_factor=2.625,has_touch=True,is_mobile=True); g=await c.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        await g.add_init_script('window.__keep=1;window.SHOT=1'); PHONE and await g.add_init_script(HOOK); await g.goto('file://'+LW+'/dist/Low-Water.html?q=phone'); await g.wait_for_function('window.READY',timeout=300000)
        await g.evaluate("document.getElementById('title').remove();document.getElementById('hud').style.display='none';document.getElementById('place').style.display='none';document.getElementById('say').style.display='none';LW.Play.P.on=true")
        im=[]
        for v in V:
            r=await g.evaluate(f"(()=>{{const P=LW.Play;{v};for(let i=0;i<8;i++)P.tick(.06);LW.R.snap=1;P.draw();P.draw();return [LW.R.w,LW.R.h,+LW.R.lum.toFixed(3),window.__hooked||0,(window.__err||[]).length]}})()"); d=await g.screenshot(type='png',timeout=200000); q=Image.open(io.BytesIO(d)).convert('RGB'); a=np.asarray(q)[:, :, :].astype(int); lo=a[a.shape[0]//3:]; print(v[:60],r,'near-white in the lower part: %.1f%%'%(100*(lo.min(2)>228).mean())); im.append(q.resize((412,785),Image.LANCZOS) if '--full' not in o else q)
        await b.close(); w=sum(k.width for k in im)+6*(len(im)-1); s=Image.new('RGB',(w,im[0].height)); x=0
        for k in im: s.paste(k,(x,0)); x+=k.width+6
        s.save(o,quality=92)
asyncio.run(main())
