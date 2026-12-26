import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import asyncio,io,sys
from playwright.async_api import async_playwright
from PIL import Image
BREAK="(()=>{const P=WebGL2RenderingContext.prototype,o=P.shaderSource;P.shaderSource=function(s,t){if(/uGA,uGN/.test(t)&&/in vec4 vB/.test(t)&&/PK\\(vA/.test(t))t=t.replace('void main(){','void main(){broken;');return o.call(this,s,t)}})();"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); im=[]
        for t in ['0','B','N','3']:
            g=await b.new_page(viewport=dict(width=300,height=560)); await g.add_init_script('window.__keep=1;window.SHOT=1;window.__failland='+(t if t in '012345' else '0')+';'+(BREAK if t=='B' else '')+('window.__noland=2;' if t=='N' else '')); await g.goto('file://'+LW+'/dist/Low-Water.html?q=phone'); await g.wait_for_function('window.READY',timeout=300000)
            print(t, await g.evaluate("[LW.R.ground,LW.R.notes,(window.__err||[]).map(e=>e.slice(0,120)),document.getElementById('note')?.textContent?.slice(0,260)]"))
            if t=='B': open('/tmp/note.png','wb').write(await g.screenshot(type='png',timeout=200000))
            await g.evaluate("for(const i of ['title','hud','place','say'])document.getElementById(i).style.display='none';LW.Play.P.on=true;(()=>{const P=LW.Play;P.put(20,2,-.2);P.P.pitch=-.25;for(let i=0;i<8;i++)P.tick(.06);for(let k=0;k<14;k++){P.tick(.05);LW.R.time+=1.2;LW.R.snap=1;P.draw()}})()"); print('   after', await g.evaluate('[LW.R.ground,LW.R.notes,LW.R.passed,LW.W.land[0].v===null,LW.gl.getError()]')); im.append(Image.open(io.BytesIO(await g.screenshot(type='png',timeout=200000))).convert('RGB')); await g.close()
        await b.close(); w=Image.new('RGB',(306*len(im),560))
        for i,k in enumerate(im): w.paste(k,(i*306,0))
        w.save('/tmp/tiers.jpg',quality=90)
asyncio.run(main())
