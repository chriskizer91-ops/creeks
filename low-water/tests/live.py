import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
        for q,w,h in(('phone',206,430),('laptop',480,270)):
            c=await b.new_context(viewport=dict(width=w,height=h),offline=True); g=await c.new_page(); e=[]; g.on('console',lambda m:e.append(m.text[:200]) if m.type in('error','warning') else None); g.on('pageerror',lambda x:e.append('PAGE '+str(x)[:200]))
            await g.goto('file://'+LW+'/dist/Low-Water.html?q='+q); await g.wait_for_function('window.READY',timeout=300000); await g.click('#go'); await g.keyboard.down('KeyW'); await g.wait_for_timeout(25000); await g.keyboard.up('KeyW'); print(q,await g.evaluate('({s:LW.Play.P.s,ms:Math.round(LW.R.ms||0),scale:+LW.R.scale.toFixed(2),time:+LW.R.time.toFixed(1),err:window.__err||[]})'),[x for x in e if 'GPU stall' not in x][:4]); await c.close()
        await b.close()
asyncio.run(main())
