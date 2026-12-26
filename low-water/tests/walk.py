import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
# Can the whole creek be walked, bridge to falls? Searches with the game's own footing rules, then really walks the route.
import asyncio
from playwright.async_api import async_playwright
JS='''async()=>{const P=LW.Play,W=LW.W,m=W.maps;const C=.25,key=(i,j)=>i*4000+j;const a=LW.at(4,0);const s0=[Math.round((a.x-m.X0)/C),Math.round((a.z-m.Z0)/C)];const prev=new Map([[key(...s0),null]]);let q=[s0],goal=null,far=0,farAt=null;const X=i=>m.X0+i*C,Z=j=>m.Z0+j*C;
let hint=new Map();while(q.length&&!goal){const n=[];for(const [i,j] of q){for(const [d,e] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const k=key(i+d,j+e);if(prev.has(k))continue;if(!P.can(X(i),Z(j),X(i+d),Z(j+e)))continue;prev.set(k,[i,j]);n.push([i+d,j+e]);let b=0,bd=1e9;const x=X(i+d),z=Z(j+e);for(let t=0;t<W.path.length;t+=2){const l=(W.path[t][0]-x)**2+(W.path[t][1]-z)**2;if(l<bd){bd=l;b=t}}if(b>far&&bd<120){far=b;farAt=[i+d,j+e];if(b>=386){goal=farAt;break}}}if(goal)break}q=n}
let r=[],c=goal||farAt;while(c){r.push([X(c[0]),Z(c[1])]);c=prev.get(key(...c))}r.reverse();
// now walk it with the real controls
const I=P.P;P.put(4,0);document.getElementById('title')&&document.getElementById('title').remove();P.P.on=true;let k=0,stuck=0,t=0,maxStuck=0,ms=0;const fly=[];while(k<r.length-1&&t<3000){const [tx,tz]=r[Math.min(r.length-1,k+2)];const d=Math.hypot(tx-I.x,tz-I.z);if(d<.45){k++;stuck=0;continue}I.yaw=Math.atan2(tx-I.x,-(tz-I.z));LW.I.my=1;P.tick(1/30);t+=1/30;stuck+=1/30;if(stuck>4){fly.push([+I.s.toFixed(0),+tx.toFixed(1),+tz.toFixed(1)]);k+=2;I.x=r[k<r.length?k:r.length-1][0];I.z=r[k<r.length?k:r.length-1][1];stuck=0}}
LW.I.my=0;const near=LW.F.list.map(f=>{let b=1e9;for(const kk of prev.keys()){const i=Math.floor(kk/4000),j=kk-i*4000;const d=Math.hypot(X(i)-f.x,Z(j)-f.z);if(d<b)b=d}return [f.id,+f.s,+b.toFixed(1),+(f.lev-f.y).toFixed(2)]});
let bones=1e9;for(const kk of prev.keys()){const i=Math.floor(kk/4000),j=kk-i*4000;bones=Math.min(bones,Math.hypot(X(i)-25.4,Z(j)+185))}
return {reached:goal?386:far,cells:prev.size,route:r.length,seconds:Math.round(t),stuck:fly.length,where:fly.slice(0,12),finds:near,bones,err:(window.__err||[]).slice(0,2)}}'''
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=await b.new_page(viewport=dict(width=200,height=300)); g.on('pageerror',lambda e:print('ERR',str(e)[:300]))
        await g.add_init_script('window.__keep=1;window.SHOT=1'); await g.goto('file://'+LW+'/dist/Low-Water.html?q=low'); await g.wait_for_function('window.READY',timeout=300000); print(await g.evaluate(JS)); await b.close()
asyncio.run(main())
