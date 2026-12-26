import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import asyncio
from playwright.async_api import async_playwright
JS='''async()=>{const S=LW.S,c=S.S.ctx;if(!c)return 'no sound';const an=c.createAnalyser();an.fftSize=8192;S.S.out.connect(an);const b=new Float32Array(8192);const meas=async(ms,fn)=>{let s=0,n=0,pk=0;const t=performance.now();while(performance.now()-t<ms){fn&&fn();an.getFloatTimeDomainData(b);for(const v of b){s+=v*v;pk=Math.max(pk,Math.abs(v))}n+=b.length;await new Promise(r=>setTimeout(r,60))}return [+(10*Math.log10(s/n+1e-12)).toFixed(1),+pk.toFixed(2)]};
const out={state:c.state,nature:!!S.S.N};const at=async(k,s)=>{LW.Play.put(s,0,0);for(let i=0;i<80;i++)LW.Play.tick(.05);out[k]=await meas(1600,()=>{for(let i=0;i<4;i++)S.tick(.05,LW.Play.P,false)})};await at('quiet pool',146);await at('riffle',300);await at('falls',384);
LW.Play.put(146,6,0);let side=1;for(const [k,kind,d] of [['step gravel',0,0],['step rock',1,0],['step leaves',5,0],['step mud',3,0],['wade',0,.25]])out[k]=await meas(900,()=>{if(Math.random()<.12)S.step(kind,d,false,side*=-1)});out['found']=await meas(700,(()=>{let d=0;return()=>{if(!d){d=1;S.found()}}})());out.plop=await meas(500,(()=>{let d=0;return()=>{if(!d){d=1;S.plop(1,1)}}})());
// work per frame
const t=[],f=[];let calls=0;const P=WebGL2RenderingContext.prototype;for(const k of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced']){const o=P[k];P[k]=function(...a){calls++;return o.apply(this,a)}}
for(const s of [40,100,190,250]){LW.Play.put(s,0,0);LW.Play.tick(.03);LW.Play.draw();for(let i=0;i<6;i++){let a=performance.now();LW.Play.tick(.016);t.push(performance.now()-a);calls=0;a=performance.now();LW.Play.draw();f.push(performance.now()-a);out['draws at '+s]=calls}}
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];out.tick_ms=+med(t).toFixed(2);out.draw_js_ms=+med(f).toFixed(2);out.err=(window.__err||[]).slice(0,2);return out}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']); g=await b.new_page(viewport=dict(width=200,height=420)); g.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        await g.add_init_script('window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?q=phone'); await g.wait_for_function('window.READY',timeout=300000); await g.click('#go'); await g.wait_for_timeout(2800); r=await g.evaluate(JS); [print(k,v) for k,v in r.items()] if isinstance(r,dict) else print(r); await b.close()
asyncio.run(main())
