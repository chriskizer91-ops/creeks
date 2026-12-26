"""view.py id[:lod] ... : look at the finished pieces the way the game will draw them (three.js, warm low sun, blue sky fill)"""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import sys,os,json,http.server,threading,functools,numpy as np,io
from PIL import Image
OUT=os.environ.get('FINDS_OUT',LW+'/assets/finds');TMP='/tmp/finds'
HTML='''<body style="margin:0;background:#777"><script type="importmap">{"imports":{"three":"/js/node_modules/three/build/three.module.js"}}</script><script type="module">
import * as T from 'three';
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});document.body.append(R.domElement);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.0;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;
const S=new T.Scene();const g=document.createElement('canvas');g.width=64;g.height=256;const c=g.getContext('2d');const G=c.createLinearGradient(0,0,0,256);[[0,'#5f93dc'],[.38,'#a9c4e6'],[.49,'#ffe2b8'],[.5,'#d9b98a'],[.53,'#6d5a40'],[1,'#3a3022']].forEach(a=>G.addColorStop(...a));c.fillStyle=G;c.fillRect(0,0,64,256);const sg=c.createRadialGradient(20,104,0,20,104,14);sg.addColorStop(0,'rgba(255,240,205,1)');sg.addColorStop(1,'rgba(255,240,205,0)');c.fillStyle=sg;c.fillRect(0,60,64,80);
const et=new T.CanvasTexture(g);et.mapping=T.EquirectangularReflectionMapping;et.colorSpace=T.SRGBColorSpace;const pm=new T.PMREMGenerator(R);S.environment=pm.fromEquirectangular(et).texture;S.environmentIntensity=.75;S.background=new T.Color('#5d574e');
const sun=new T.DirectionalLight('#ffd29a',3.6);S.add(sun);S.add(sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.0;
const loadT=(u,srgb)=>new Promise(r=>new T.ImageBitmapLoader().setOptions({premultiplyAlpha:'none',colorSpaceConversion:'none'}).load(u,b=>{const t=new T.Texture(b);t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;r(t)}));
window.load=async(o)=>{if(window.M)S.remove(window.M);const grp=new T.Group();const a=await loadT(o.alb,true),n=await loadT(o.nor,false);
 for(const m of o.meshes){const b=await (await fetch(m.bin)).arrayBuffer();let q=0;const P=new Float32Array(b,q,m.n*3);q+=m.n*12;const N=new Float32Array(b,q,m.n*3);q+=m.n*12;const U=new Float32Array(b,q,m.n*2);q+=m.n*8;const I=new Uint32Array(b,q,m.f*3);
 const ge=new T.BufferGeometry();ge.setAttribute('position',new T.BufferAttribute(P,3));ge.setAttribute('normal',new T.BufferAttribute(N,3));ge.setAttribute('uv',new T.BufferAttribute(U,2));ge.setIndex(new T.BufferAttribute(I,1));
 const mt=new T.MeshPhysicalMaterial({map:o.clay?null:a,normalMap:o.flat?null:n,roughness:1,metalness:0,side:T.FrontSide,alphaTest:o.cutout?.5:0,wireframe:!!o.wire});mt.normalScale.set(1,-1);mt.normalScale.set(1,1);
 mt.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#ifdef USE_NORMALMAP_TANGENTSPACE
  vec4 nq=texture2D(normalMap,vNormalMapUv);vec3 mapN=vec3(nq.xy*2.-1.,0.);mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*vec3(mapN.x,-mapN.y,mapN.z));
#endif`).replace('#include <roughnessmap_fragment>',`float roughnessFactor=roughness;
#ifdef USE_NORMALMAP_TANGENTSPACE
 roughnessFactor=texture2D(normalMap,vNormalMapUv).a;
#endif`).replace('#include <aomap_fragment>',`
#ifdef USE_NORMALMAP_TANGENTSPACE
 float aoq=texture2D(normalMap,vNormalMapUv).b;reflectedLight.indirectDiffuse*=aoq;reflectedLight.indirectSpecular*=mix(aoq,1.,.25);
#endif`)};
 const ms=new T.Mesh(ge,mt);ms.castShadow=ms.receiveShadow=true;grp.add(ms);}
 S.add(grp);window.M=grp;window.BB=new T.Box3().setFromObject(grp);};
window.shot=(W,H,yaw,pitch,zoom,cx,cy,sunv,persp)=>{R.setSize(W,H);const B=window.BB,c0=B.getCenter(new T.Vector3()),s=B.getSize(new T.Vector3());c0.x+=cx*s.x;c0.y+=cy*s.y;const r=s.length()/2;const th=Math.tan(.2);const fit=Math.max(s.x/2/(W/H),s.y/2)/th*1.12/zoom;
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180;const d=new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));const C=new T.PerspectiveCamera(.4*180/Math.PI,W/H,fit*.05,fit*4+r*4);C.position.copy(c0).addScaledVector(d,fit+(zoom>1.01?r*.0:0));C.lookAt(c0);
 const sv=new T.Vector3(...sunv).normalize();sun.position.copy(B.getCenter(new T.Vector3())).addScaledVector(sv,r*3);B.getCenter(sun.target.position);const k=sun.shadow.camera;k.left=k.bottom=-r;k.right=k.top=r;k.near=r;k.far=r*5;k.updateProjectionMatrix();R.render(S,C);return true};
window.ok=1;</script>'''
_srv=None
def server():
    global _srv
    if _srv: return _srv
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(s,*a): pass
        def translate_path(s,p):
            p=p.split('?')[0]
            return OUT+p[2:] if p.startswith('/A/') else TMP+p
    open(TMP+'/v.html','w').write(HTML);h=http.server.ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=h.serve_forever,daemon=True).start();_srv=h;return h
def shots(jobs,name,cols=2,W=700,H=700,sun=(-.65,.55,.6)):
    """jobs: list of (spec dict, [views]) ; view=(yaw,pitch[,zoom,cx,cy])"""
    from playwright.sync_api import sync_playwright
    port=server().server_address[1];ims=[]
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':W,'height':H});g.on('console',lambda m:print('  js',m.text) if m.type in('error','warning') and 'GPU stall' not in m.text else None);g.set_default_timeout(240000)
        g.goto(f'http://127.0.0.1:{port}/v.html');g.wait_for_function('window.ok===1')
        for spec,views in jobs:
            ms=[]
            for f in spec['npz']:
                z=np.load(f'{OUT}/{f}');bn=f'/v_{os.path.basename(f)}.bin'
                with open(TMP+bn,'wb') as o:
                    for k in('pos','nrm','uv'): o.write(z[k].astype(np.float32).tobytes())
                    o.write(z['idx'].astype(np.uint32).tobytes())
                ms.append(dict(bin=bn,n=len(z['pos']),f=len(z['idx'])))
            g.evaluate('o=>load(o)',dict(meshes=ms,alb='/A/'+spec['alb'],nor='/A/'+spec['nor'],**{k:spec[k] for k in('clay','flat','wire','glass','cutout') if k in spec}))
            for v in views:
                v=list(v)+[1,0,0][len(v)-2:];g.evaluate('a=>shot(...a)',[W,H,*v,list(sun),1]);ims.append(np.array(Image.open(io.BytesIO(g.screenshot())).convert('RGB')))
        b.close()
    rows=[np.concatenate(ims[i:i+cols]+[np.zeros_like(ims[0])]*(cols-len(ims[i:i+cols])),1) for i in range(0,len(ims),cols)]
    Image.fromarray(np.concatenate(rows,0)).save(f'{TMP}/{name}.jpg',quality=88)
def spec(id,lod=0,**k): return dict(npz=[f'{id}_lod{lod}.npz'],alb=f'{id}.png',nor=f'{id}_n.png',**k)
if __name__=='__main__':
    for a in sys.argv[1:]:
        id=a;shots([(spec(id),[(0,0),(35,25),(180,-5)]),(spec(id,1),[(0,0)])],'v_'+id)
