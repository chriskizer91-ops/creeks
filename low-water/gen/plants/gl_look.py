"""python3 gl_look.py W H scene.json:out.jpg ...  (real-time style pictures in Chrome)"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import sys, json, os, base64, threading, http.server, functools, shutil, time, numpy as np
from playwright.sync_api import sync_playwright
WEB = '/tmp/plants/web'; A = LW+'/assets/plants/'
def bins(names):
    for n in names:
        z = np.load(A+n+'.npz'); open(WEB+'/m/'+n+'.bin', 'wb').write(b''.join(z[k].tobytes() for k in ('pos', 'nrm', 'uv', 'idx', 'ext'))); json.dump(dict(v=len(z['pos']), t=len(z['idx'])), open(WEB+'/m/'+n+'.json', 'w'))
def main(W, H, jobs, ss=2):
    shutil.copy(os.path.dirname(os.path.abspath(__file__))+'/gl_look.html', WEB+'/index.html')
    for a, b in (('base_c.png', '/tmp/plants/base_c.png'), ('base_n.png', '/tmp/plants/base_n.png'), ('plants.png', A+'plants.png'), ('plants_n.png', A+'plants_n.png')):
        if os.path.exists(b): shutil.copy(b, WEB+'/'+a)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(s, *a): pass
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=WEB)); threading.Thread(target=sv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']); pg = b.new_page(); pg.on('console', lambda m: print('  ', m.text[:600]) if m.type in ('error', 'warning') else 0); pg.on('pageerror', lambda e: print('  ERR', e)); pg.set_default_timeout(400000)
        pg.goto('http://127.0.0.1:%d/index.html' % sv.server_port); pg.wait_for_function('window.ready')
        for j in jobs:
            s, o = j.split(':'); sc = json.load(open(s)); far = os.path.exists(A+'plants.png') and sc.get('tex', '').endswith('plants.png'); sc['map'] = 'plants.png' if far else 'base_c.png'; sc['nmap'] = 'plants_n.png' if far else 'base_n.png'
            bins({'%s_lod%d' % (i['n'], i.get('lod', 0)) for i in sc['items']}); t = time.time(); r = pg.evaluate('([s,w,h,k])=>run(s,w,h,k)', [sc, W, H, ss]); open(o, 'wb').write(base64.b64decode(r['url'].split(',')[1])); print(o, 'tris', r['tris'], '%.1fs' % (time.time()-t))
        b.close()
if __name__ == '__main__': main(int(sys.argv[1]), int(sys.argv[2]), sys.argv[3:])
