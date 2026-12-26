"""look at pieces the way the game will: WebGL2, low warm sun with a shadow map, blue sky fill. view.py out.png W H camx,camy,camz tx,ty,tz fov item[:x,z,roty,lod] ..."""
import os as _o; LW=_o.path.dirname(_o.path.abspath(__file__))
while not _o.path.exists(LW+'/build.py'): LW=_o.path.dirname(LW)
import sys,os,json,base64,numpy as np
from playwright.sync_api import sync_playwright
A=LW+'/assets/trees/';V='/tmp/trees/view/';os.makedirs(V,exist_ok=True)
HTML='''<!doctype html><body style="margin:0"><script type="importmap">{"imports":{"three":"/three/three.module.js"}}</script><script type="module">
import * as T from 'three';const C=await (await fetch('/view/scene.json?'+Math.random())).json();
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setPixelRatio(C.ss);R.setSize(C.w,C.h);document.body.append(R.domElement);R.outputColorSpace=T.LinearSRGBColorSpace;
const S=new T.Scene(),cam=new T.PerspectiveCamera(C.fov,C.w/C.h,.05,400);cam.position.set(...C.cam);cam.lookAt(...C.at);
const L=new T.Vector3(...C.sun).normalize(),TL=new T.TextureLoader();
const tex=async(u,s,rep)=>{const t=await TL.loadAsync('/a/'+u+'?'+Math.random());t.colorSpace=s?T.SRGBColorSpace:T.NoColorSpace;t.flipY=false;t.anisotropy=8;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;return t};
const names=['sycamore','pecan','elm','cedar','dead'];const lf=await tex('leaves.png',1),ln=await tex('leaves_n.png',0);const bk=[],bn=[];for(const n of names){bk.push(await tex('bark_'+n+'.png',1,1));bn.push(await tex('bark_'+n+'_n.png',0,1))}
const SM=C.sm||3072,rt=new T.WebGLRenderTarget(SM,SM,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});rt.depthTexture=new T.DepthTexture(SM,SM,T.UnsignedIntType);
const sc=C.sc,sun=new T.OrthographicCamera(-sc,sc,sc,-sc,1,160);sun.position.copy(new T.Vector3(...C.mid)).addScaledVector(L,80);sun.lookAt(...C.mid);sun.updateMatrixWorld();sun.updateProjectionMatrix();
const LM=new T.Matrix4().multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
const VS=`in vec4 ext;out vec2 u;out vec3 n,w;out vec4 e;void main(){u=uv;e=ext/255.;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const COM=`precision highp float;in vec2 u;in vec3 n,w;in vec4 e;out vec4 o;uniform vec3 L,cp;uniform mat4 LM;uniform highp sampler2D sm;
float sh(vec3 p,float b){vec4 q=LM*vec4(p,1.);vec3 s=q.xyz*.5+.5;float a=0.;float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)*6.28;for(int i=0;i<10;i++){float t=float(i)*2.4+r,k=sqrt((float(i)+.5)/10.)*2.6/${SM}.;a+=step(s.z-b,texture(sm,s.xy+vec2(cos(t),sin(t))*k).r);}return a/10.;}
mat3 fr(vec3 N,vec3 p,vec2 t){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(t),d=dFdy(t);vec3 P=cross(b,N),Q=cross(N,a);vec3 X=P*c.x+Q*d.x,Y=P*c.y+Q*d.y;float m=inversesqrt(max(dot(X,X),dot(Y,Y)));return mat3(X*m,-Y*m,N);}
vec3 tone(vec3 c){c*=.86;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 SUN=vec3(3.1,2.3,1.35),SKY=vec3(.42,.60,.95),GR=vec3(.34,.26,.16);
vec3 amb(vec3 N,float s){float t=N.y*.5+.5;return mix(GR,SKY,t)*s*s*.95+vec3(.05,.05,.045);}`;
const u0={L:{value:L},cp:{value:cam.position},LM:{value:LM},sm:{value:rt.depthTexture}};
const leafM=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{...u0,a:{value:lf},b:{value:ln}},vertexShader:VS,fragmentShader:COM+`uniform sampler2D a,b;
void main(){vec4 c=texture(a,u);float lod=max(0.,.5*log2(max(dot(dFdx(u*vec2(4096,2048)),dFdx(u*vec2(4096,2048))),dot(dFdy(u*vec2(4096,2048)),dFdy(u*vec2(4096,2048))))));float al=c.a*(1.+lod*.10);vec3 fN=normalize(cross(dFdx(w),dFdy(w)));float gz=abs(dot(fN,normalize(cp-w)));al*=smoothstep(.06,.34,gz);float hs=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);if(al<mix(.5,.12+.76*hs,clamp(lod-.2,0.,1.)))discard;vec3 q=texture(b,u).xyz;vec3 N=normalize(n);vec3 Vv=normalize(cp-w);
float h=(e.w-.5);c.rgb*=vec3(1.+h*.35,1.,1.-h*.3)*(1.+h*.12);
mat3 M=fr(N,w,u);vec3 t=vec3(q.xy*2.-1.,0.);t.z=sqrt(max(0.,1.-dot(t.xy,t.xy)));N=normalize(M*vec3(t.xy*.75,t.z));float s=sh(w,.0012);float d=max(0.,dot(N,L)*.75+.25);
float back=max(0.,-dot(normalize(cp-w),L)*.5+.5);vec3 thru=c.rgb*(c.rgb*.9+.42)*q.z*(.35+.9*back)*vec3(1.,1.06,.75);
vec3 col=c.rgb*(SUN*s*d*.85+amb(N,e.z))+thru*SUN*s*.55+c.rgb*q.z*SKY*.12*e.z;o=vec4(tone(col),1.);}`});
const woodM=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{...u0,a:{value:bk},b:{value:bn}},vertexShader:VS,fragmentShader:COM+`uniform sampler2D a[5],b[5];
void main(){int k=int(e.w*255.+.5);vec3 c,q;vec2 X=dFdx(u),Y=dFdy(u);
${[0,1,2,3,4].map(i=>`if(k==${i}){c=textureGrad(a[${i}],u,X,Y).rgb;q=textureGrad(b[${i}],u,X,Y).xyz;}`).join('')}
vec3 N=normalize(n);mat3 M=fr(N,w,u);vec3 t=vec3(q.xy*2.-1.,0.);t.z=sqrt(max(0.,1.-dot(t.xy,t.xy)));N=normalize(M*t);float s=sh(w+normalize(n)*.03,.0006);vec3 col=c*(SUN*s*max(0.,dot(N,L))+amb(N,e.z)*(.55+.45*q.z));o=vec4(tone(col),1.);}`});
const groundM=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u0,vertexShader:VS,fragmentShader:COM+`void main(){vec3 c=vec3(.30,.27,.20)*(.9+.1*sin(w.x*3.)*sin(w.z*2.3));float s=sh(w,.0006);o=vec4(tone(c*(SUN*s*L.y+vec3(.3,.36,.45))),1.);}`});
const skyM=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.BackSide,depthWrite:false,uniforms:u0,vertexShader:VS,fragmentShader:COM+`void main(){vec3 d=normalize(w-cp);float t=clamp(d.y,0.,1.);vec3 c=mix(vec3(.80,.78,.70),vec3(.16,.36,.80),pow(t,.55));c+=vec3(1.,.7,.35)*pow(max(0.,dot(d,L)),12.)*.7;o=vec4(tone(c*1.05),1.);}`});
for(const m of C.items){const g=new T.BufferGeometry(),f=async(s,K)=>new K(await (await fetch('/view/'+m.f+'.'+s+'?'+Math.random())).arrayBuffer());
 g.setAttribute('position',new T.BufferAttribute(await f('p',Float32Array),3));g.setAttribute('normal',new T.BufferAttribute(await f('n',Float32Array),3));g.setAttribute('uv',new T.BufferAttribute(await f('u',Float32Array),2));g.setAttribute('ext',new T.BufferAttribute(await f('e',Uint8Array),4,false));g.setIndex(new T.BufferAttribute(await f('i',Uint32Array),1));
 const o=new T.Mesh(g,m.leaf?leafM:woodM);o.position.set(m.x,m.y||0,m.z);o.rotation.y=m.r;o.frustumCulled=false;S.add(o)}
const gp=new T.PlaneGeometry(400,400);gp.rotateX(-Math.PI/2);gp.setAttribute('ext',new T.BufferAttribute(new Uint8Array(16).fill(255),4));const gm=new T.Mesh(gp,groundM);if(!C.noground)S.add(gm);if(C.bank){const b=gm.clone();b.geometry=gp.clone();b.geometry.rotateX(Math.PI/2);S.add(b)}const sg=new T.SphereGeometry(200,16,12);sg.setAttribute('ext',new T.BufferAttribute(new Uint8Array(sg.attributes.position.count*4),4));const sk=new T.Mesh(sg,skyM);sk.position.copy(cam.position);
const dl=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{a:{value:lf}},vertexShader:'out vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',fragmentShader:'precision highp float;in vec2 u;out vec4 o;uniform sampler2D a;void main(){if(texture(a,u).a<.4)discard;o=vec4(1.);}'}),dw=new T.MeshBasicMaterial();
const keep=new Map();S.traverse(o=>{if(o.isMesh){keep.set(o,o.material);o.material=o.material===leafM?dl:dw}});u0.sm.value=null;R.setRenderTarget(rt);R.render(S,sun);R.setRenderTarget(null);for(const [o,m] of keep)o.material=m;S.add(sk);u0.sm.value=rt.depthTexture;R.render(S,cam);R.getContext().finish();document.title='done';
</script>'''
def shot(out,w,h,cam,at,fov,items,sun=(-.55,.42,.62),sc=14,mid=None,noground=False,sm=3072,ss=2,bank=False):
    its=[]
    for it in items:
        nm,x,z,r,lod=(list(it)+[0,0,0,0][len(it)-1:])[:5]
        for kind in('wood','leaf','mesh'):
            p=A+(f'{nm}_{kind}_lod{lod}.npz' if kind!='mesh' else f'{nm}_lod{lod}.npz')
            if not os.path.exists(p): continue
            d=np.load(p);f=f'{nm}_{kind}_{lod}'
            for k,s in(('pos','p'),('nrm','n'),('uv','u'),('ext','e'),('idx','i')): d[k].tofile(V+f+'.'+s)
            leaf=kind=='leaf';its.append(dict(f=f,leaf=leaf,x=x,z=z,r=r))
    json.dump(dict(ss=ss,bank=bank,w=w,h=h,cam=cam,at=at,fov=fov,items=its,sun=sun,sc=sc,mid=mid or [at[0],8,at[2]],noground=noground,sm=sm),open(V+'scene.json','w'));open(V+'v.html','w').write(HTML)
    MT={'html':'text/html','js':'text/javascript','json':'application/json','png':'image/png'}
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport=dict(width=w,height=h))
        def rt(route):
            u=route.request.url.split('?')[0].split('local.test',1)[1];f={'/view/':V,'/a/':A,'/three/':LW+'/node/node_modules/three/build/'}
            for k,v in f.items():
                if u.startswith(k) and os.path.exists(v+u[len(k):]): return route.fulfill(body=open(v+u[len(k):],'rb').read(),content_type=MT.get(u.split('.')[-1],'application/octet-stream'))
            route.fulfill(status=404,body='')
        pg.on('console',lambda m:print('js:',m.text[:900]) if m.type in('error','warning') and '404' not in m.text and 'GPU stall' not in m.text else None);pg.on('pageerror',lambda e:print('err',e));pg.route('**/*',rt);pg.goto('http://local.test/view/v.html');pg.wait_for_function("document.title=='done'",timeout=240000);d=pg.evaluate("document.querySelector('canvas').toDataURL('image/png')");open(out,'wb').write(base64.b64decode(d.split(',')[1]));b.close()
    if ss>1: from PIL import Image;Image.open(out).convert('RGB').resize((w,h),Image.BOX).save(out)
if __name__=='__main__':
    a=sys.argv;f=lambda s:[float(x) for x in s.split(',')];its=[]
    for s in a[7:]:
        n,_,q=s.partition(':');q=f(q) if q else [];q+= [0]*(4-len(q));its.append((n,q[0],q[1],q[2],int(q[3])))
    shot(a[1],int(a[2]),int(a[3]),f(a[4]),f(a[5]),float(a[6]),its)
