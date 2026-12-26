import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import asyncio,io,sys
from playwright.async_api import async_playwright
from PIL import Image
ok=[];shots=[]
def T(n,v): ok.append((n,bool(v))); print('PASS' if v else 'FAIL',n, '' if v else v)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
        c=await b.new_context(viewport=dict(width=412,height=860),device_scale_factor=1,has_touch=True,is_mobile=True,offline=True); g=await c.new_page(); errs=[]; g.on('console',lambda m:errs.append(m.text[:300]) if m.type=='error' else None); g.on('pageerror',lambda e:errs.append('PAGE '+str(e)[:300]))
        await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?q=phone'); await g.wait_for_function('window.READY',timeout=300000)
        cdp=await c.new_cdp_session(g); J=g.evaluate
        async def touch(t,pts): await cdp.send('Input.dispatchTouchEvent',dict(type=t,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(pts)]))
        async def ticks(s,n=10): await J(f'for(let i=0;i<{n};i++)LW.Play.tick({s}/{n})')
        async def shot(): await J('LW.R.snap=1;LW.Play.draw();LW.Play.draw()'); shots.append(Image.open(io.BytesIO(await g.screenshot(type='jpeg',quality=90,timeout=200000))).convert('RGB'))
        await ticks(.5); await g.tap('#go'); await ticks(1); T('start button',await J('LW.Play.P.on')); await g.wait_for_timeout(1800)
        s0=await J('LW.Play.P.s'); await touch('touchStart',[(100,700)]); await touch('touchMove',[(100,640)]); await ticks(6,120); await touch('touchEnd',[]); s1=await J('LW.Play.P.s'); T(f'left thumb walks ({s0}->{s1})',s1>s0+6)
        y0=await J('LW.Play.P.yaw'); await touch('touchStart',[(320,500)]); await touch('touchMove',[(250,500)]); await touch('touchEnd',[]); await ticks(.2,2); y1=await J('LW.Play.P.yaw'); T(f'right thumb looks ({y0:.2f}->{y1:.2f})',abs(y1-y0)>.2)
        await g.tap('#kn'); await ticks(1.5,20); print(await J('[LW.I.kneel,LW.Play.P.eye,LW.Play.P.on,LW.I.on]')); T('kneel',await J('LW.Play.P.eye<.75'))
        # stand by the first tooth, look at it, tap it on the screen
        aim='''(f,d)=>{const P=LW.Play.P;const a=Math.atan2(f.x-P.x,-(f.z-P.z));P.yaw=a;P.pitch=Math.atan2(f.y-(P.y+P.eye),Math.hypot(f.x-P.x,f.z-P.z));LW.Play.tick(.03);LW.Play.draw();const v=LW.R.vp,w=v[3]*f.x+v[7]*f.y+v[11]*f.z+v[15];return [(v[0]*f.x+v[4]*f.y+v[8]*f.z+v[12])/w*.5+.5,.5-(v[1]*f.x+v[5]*f.y+v[9]*f.z+v[13])/w*.5]}'''
        await J('LW.Play.put(29.3,-4.6,0)'); await ticks(1,10); q=await J(f'({aim})(LW.F.list[0])'); await ticks(2.6,8); await shot(); await g.touchscreen.tap(q[0]*412,q[1]*860); await ticks(.3,3); await g.wait_for_timeout(1500); T('tap picks up the tooth',await J('!!(LW.F.hold&&LW.F.hold.ready)')); await ticks(1,10); await shot()
        for turn in range(26):
            await touch('touchStart',[(110,360)])
            for k in range(1,9): await touch('touchMove',[(110+k*24,340+(k%2)*26+(turn%5)*14-20)]); await ticks(.06,2)
            await touch('touchEnd',[]); await ticks(.1,2)
            if turn==5: await shot()
            if await J('LW.F.hold.shown'): break
        T(f'rubbing cleans it (after {turn+1} strokes)',await J('LW.F.hold.shown')); await g.wait_for_timeout(1000); await ticks(1.2,12); await g.wait_for_timeout(700); await shot(); await g.tap('#keep'); await ticks(.6,6); T('kept in the tin',await J("LW.F.got.has('ptychodus')&&!LW.F.hold")); await g.wait_for_timeout(1100)
        await g.tap('#tinb'); await g.wait_for_timeout(500); T('tin opens',await J("document.getElementById('tin').classList.contains('on')&&document.querySelectorAll('.cell.got').length===1&&document.querySelectorAll('.cell').length===23")); shots.append(Image.open(io.BytesIO(await g.screenshot(type='jpeg',quality=90))).convert('RGB')); await g.tap('.cell.got'); await g.wait_for_timeout(1500); await ticks(.5,5); T('look at it again from the tin',await J('LW.F.hold&&LW.F.hold.again')); await g.tap('#keep'); await g.wait_for_timeout(300); await g.tap('#tinx'); T('tin closes',await J("!document.getElementById('tin').classList.contains('on')"))
        # turn a stone with a crawfish under it
        r=await J(f'''(()=>{{const f=LW.F.flips.find(f=>f.live==='crawfish');const s=LW.W;LW.Play.put(f.s-1.6,-4.4,0);for(let i=0;i<10;i++)LW.Play.tick(.05);const q=({aim})({{x:f.x,y:f.y+.05,z:f.z}});return [q[0],q[1],Math.hypot(LW.Play.P.x-f.x,LW.Play.P.z-f.z)]}})()'''); await g.touchscreen.tap(r[0]*412,r[1]*860); await ticks(1.8,30); T(f'stone turns over ({r[2]:.1f} m away)',await J("LW.F.flips.some(f=>f.a>1)")); T('crawfish found',await J("LW.life.list.some(a=>a.id==='crawfish'&&a.on)")); await shot(); await ticks(9,90); T('stone goes back',await J("LW.F.flips.every(f=>f.a<.05)"))
        # skip a stone
        await J("LW.Play.P.stone=1;LW.I.kneel=false;LW.Play.put(146,6,-1.45);LW.Play.P.pitch=-.12"); await ticks(1.2,12); await J('LW.Play.draw()'); await g.touchscreen.tap(206,470); await ticks(.1,2); T('stone thrown',await J('!!LW.F.sk')); n=await J('(()=>{let m=0;for(let i=0;i<200;i++){LW.Play.tick(.02);if(LW.F.sk)m=Math.max(m,LW.F.sk.n)}return m})()'); T(f'it skips ({n} skips)',n>0)
        # animals
        await J("Object.assign(LW.life.list.find(a=>a.id==='heron'),{st:'home',clip:'idle',t:0,timer:0,x:LW.life.list.find(a=>a.id==='heron').home.x,z:LW.life.list.find(a=>a.id==='heron').home.z,y:LW.life.list.find(a=>a.id==='heron').home.y,pitch:0});LW.Play.put(124,4,0)"); await ticks(.2,4); t=await J("(()=>{const A=LW.life.list;const h=A.find(a=>a.id==='heron'),k=A.filter(a=>a.id==='turtle');const r=[h.st,k.map(a=>a.st).join()];const P=LW.Play.P;const a=LW.at(148,5.2);P.x=a.x;P.z=a.z;P.y=LW.floorAt(a.x,a.z);for(let i=0;i<120;i++)LW.Play.tick(.03);return [...r,h.st,k.map(a=>a.st).join()]})()"); T('heron flies when crowded '+str(t),t[0]=='home' and t[2]!='home')
        await J("(()=>{const P=LW.Play.P,a=LW.life.list.find(a=>a.id==='turtle');P.x=a.home.x+2.2;P.z=a.home.z+1.5;P.y=2.7;P.s=144})()"); await ticks(5,150); T('turtles slide off '+await J("LW.life.list.filter(a=>a.id==='turtle').map(a=>a.st).join()"),await J("LW.life.list.filter(a=>a.id==='turtle').every(a=>a.st!=='home')"))
        # the wall
        await J("LW.Play.put(246,1.6,1.45);LW.Play.P.pitch=0"); await ticks(1,10); T('near the bones',await J('LW.NECK.near')); 
        for seg in range(9):
            await J(f"(()=>{{const P=LW.Play.P;const a=LW.at(242.3+{seg}*.95,2.2);P.x=a.x;P.z=a.z;P.y=LW.floorAt(a.x,a.z);P.yaw=Math.PI/2;P.pitch=0}})()"); await ticks(.3,4); await J('LW.Play.draw()')
            for row in range(9):
                await touch('touchStart',[(30,250+row*42)])
                for k in range(1,8): await touch('touchMove',[(30+k*50,250+row*42+(k%2)*18)]); await ticks(.04,1)
                await touch('touchEnd',[])
            if await J('LW.NECK.done'): break
        T(f'rubbing uncovers the neck ({await J("LW.NECK.clean.toFixed(2)")}, {seg+1} steps along)',await J('LW.NECK.done')); await ticks(3,20); await g.wait_for_timeout(4200); await J("LW.Play.put(246,-2.6,1.45)"); await ticks(1,10); T('its card shows',await J("document.getElementById('card').classList.contains('on')")); await shot(); await g.tap('#keep'); T('back to walking',await J('LW.I.on'))
        snd=await J("(async()=>{LW.I;return 1})()"); saved=await J("localStorage.getItem('lowwater1')"); T('progress is saved',saved and 'ptychodus' in saved and 'neckdone' in saved); T('no errors '+str(errs[:3]),not errs)
        await b.close(); w=sum(k.width for k in shots)+6*(len(shots)-1); s=Image.new('RGB',(w,860)); x=0
        for k in shots: s.paste(k,(x,0)); x+=k.width+6
        s.resize((1700,int(860*1700/s.width)),Image.LANCZOS).save(LW+'/shots/test.jpg',quality=90); print(sum(v for _,v in ok),'of',len(ok),'passed')
asyncio.run(main())
