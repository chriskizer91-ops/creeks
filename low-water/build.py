# Glues everything into one page: python3 build.py -> dist/Low-Water.html (first time: cd node && npm ci)
import json,base64,gzip,subprocess,os,glob,sys
R=os.path.dirname(os.path.abspath(__file__))+'/'; os.chdir(R); os.makedirs('dist',exist_ok=True); JS=R+'dist/code.js'
subprocess.run(['node/node_modules/.bin/esbuild','src/main.js','--bundle','--minify' if '--dev' not in sys.argv else '--sourcemap=inline','--format=iife','--target=chrome110','--outfile='+JS,'--log-level=warning'],check=True,env={**os.environ,'NODE_PATH':R+'node/node_modules'})
files=[]
def add(p,name=None,z=None):
    b=open(p,'rb').read(); n=name or os.path.basename(p); gz=z if z is not None else not n.endswith(('.webp','.mp3'))
    if gz: c=gzip.compress(b,9,mtime=0); gz=len(c)<len(b)*.97; b=c if gz else b
    files.append((n,b,int(gz)))
for n in ['gravel','chalk','shale','silt','soil','litter']: add(f'assets/ground/{n}.webp'); add(f'assets/ground/{n}_n.webp')
for n in ['land.json','land.bin','water.json','water.bin','maps.json','maps.bin','path.json','rocks.json','rocks.bin','stones.json','sky.webp','water.webp']: add('assets/world/'+n)
for p in sorted(glob.glob('assets/pack/*')): add(p)
idx={};blob=b''
for n,b,z in files: idx[n]=[len(blob),len(b),z]; blob+=b
CH=3*1024*1024; parts=''.join('<script type="text/plain" data-pack>'+base64.b64encode(blob[i:i+CH]).decode()+'</script>\n' for i in range(0,len(blob),CH))
F=R+'node/node_modules/@fontsource/'; ff=lambda n,p:"@font-face{font-family:%s;src:url(data:font/woff2;base64,%s) format('woff2');font-weight:500}"%(n,base64.b64encode(open(F+p,'rb').read()).decode())
h=open('src/page.html').read().replace('/*FONTS*/',ff('Ale','alegreya/files/alegreya-latin-500-normal.woff2')+ff('AleSC','alegreya-sc/files/alegreya-sc-latin-500-normal.woff2')).replace('/*NATURE*/',open('src/nature.js').read().replace('</script','<\\/script')); h=h.replace('/*INDEX*/',json.dumps(dict(size=len(blob),files=idx),separators=(',',':'))).replace('<!--PACK-->',parts).replace('/*CODE*/',open(JS).read().replace('</script','<\\/script'))
out=R+'dist/'+(os.environ.get('OUT') or 'Low-Water.html'); open(out,'w').write(h); print('page %.1f MB'%(len(h)/1e6)); 
if '-v' in sys.argv:
    for n,b,z in sorted(files,key=lambda f:-len(f[1]))[:22]: print('%8d %s'%(len(b),n))
