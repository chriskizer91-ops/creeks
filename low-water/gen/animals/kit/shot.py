"""render contact sheets with the real three.js path. shots(jobs,out) ; job cells see view.html"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import http.server,threading,json,base64,os,numpy as np,sys,urllib.parse
from kit import OUT,TMP,HERE
THREE=LW+'/node/node_modules/three/build/'
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def do_GET(s):
        p=urllib.parse.urlparse(s.path).path; d=s.server.dir; ct='application/octet-stream'
        try:
            if p=='/':b=open(HERE+'/view.html','rb').read();ct='text/html'
            elif p.startswith('/three/'):b=open(THREE+os.path.basename(p),'rb').read();ct='text/javascript'
            elif p.startswith('/tex/'):b=open(d+'/'+os.path.basename(p),'rb').read();ct='image/png'
            elif p.startswith('/mesh/'):
                _,_,n,l=p.split('/');z=np.load(f'{d}/{n}_lod{l}.npz');o={k:base64.b64encode(z[k].tobytes()).decode() for k in z.files}
                from PIL import Image
                o['alpha']=Image.open(f'{d}/{n}.png').mode=='RGBA'
                if os.path.exists(f'{d}/{n}_rig.json'):o['rig']=json.load(open(f'{d}/{n}_rig.json'))
                b=json.dumps(o).encode();ct='application/json'
            else:raise IOError
            s.send_response(200);s.send_header('Content-Type',ct);s.end_headers();s.wfile.write(b)
        except (IOError,KeyError) as e:s.send_response(404);s.end_headers()
def shots(loads,sheets,tmp=False):
    """loads: list of dict(name,lod,key,rough..), sheets: list of (path, dict(w,h,cols,cells))"""
    from playwright.sync_api import sync_playwright
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);srv.dir=TMP+'/out' if tmp else OUT;threading.Thread(target=srv.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        pg=b.new_page();pg.on('console',lambda m:print('  js:',m.text[:300]) if m.type in('error','warning') and '404' not in m.text and 'GPU stall' not in m.text else None);pg.on('pageerror',lambda e:print('  ERR',e))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/');pg.wait_for_function('window.ready==1')
        for l in loads:pg.evaluate('o=>load(o)',l)
        for path,s in sheets:
            pg.evaluate('o=>sheet(o)',s);u=pg.evaluate("document.getElementById('c').toDataURL('image/jpeg',.92)");open(path,'wb').write(base64.b64decode(u.split(',')[1]))
        b.close()
    srv.shutdown()
def orbit(at,dist,az,el):
    """az 0 = in front of the animal (camera at -Z), 90 = its right side"""
    a,e=np.radians(az),np.radians(el);return [at[0]+dist*np.sin(a)*np.cos(e),at[1]+dist*np.sin(e),at[2]-dist*np.cos(a)*np.cos(e)]
def clip_sheet(name,clip,n,at,dist,size,az=(90,0),el=6,w=260,h=260,fov=30,tmp=False,out=None,loop=None,key=None,grid=None,**k):
    cells=[]
    for a in az:
        for i in range(n):cells.append(dict(key=key or name,clip=clip,t=i/(n if loop else n-1),at=list(at),eye=orbit(at,dist,a,el),fov=fov,size=size,grid=grid,**k))
    return (out or f'{TMP}/{name}_{clip}.jpg',dict(w=w,h=h,cols=n,cells=cells))
