// Packs the land: lighter copies for far away, cut into lengths of creek, squeezed small.
import fs from 'fs'; import {MeshoptSimplifier as MS, MeshoptEncoder as ME} from '../node/node_modules/meshoptimizer/index.js';
await MS.ready; await ME.ready;
const f32=n=>{const b=fs.readFileSync(n);return new Float32Array(b.buffer,b.byteOffset,b.length/4)},u32=n=>{const b=fs.readFileSync(n);return new Uint32Array(b.buffer,b.byteOffset,b.length/4)},u8=n=>new Uint8Array(fs.readFileSync(n));
const what=process.argv[2];
const oct=(x,y,z)=>{const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let a=x/l,b=y/l;if(z<0){const t=a;a=(1-Math.abs(b))*(t>=0?1:-1);b=(1-Math.abs(t))*(b>=0?1:-1)}return[Math.round(a*127),Math.round(b*127)]};
if(what==='land'){
  const cat=(a,b,T)=>{const o=new T(a.length+b.length);o.set(a);o.set(b,a.length);return o};const P=cat(f32('/tmp/w/mesh.pos'),f32('/tmp/w/far.pos'),Float32Array),N=cat(f32('/tmp/w/mesh.nrm'),f32('/tmp/w/far.nrm'),Float32Array),m0=fs.statSync('/tmp/w/mesh.pos').size/12,I=cat(u32('/tmp/w/mesh.idx'),u32('/tmp/w/far.idx').map(i=>i+m0),Uint32Array),A=cat(u8('/tmp/w/mesh.aux'),u8('/tmp/w/far.aux'),Uint8Array); // aux: 8 bytes a point: 6 materials.. see mats.py
  const S=cat(f32('/tmp/w/mesh.s'),f32('/tmp/w/far.s'),Float32Array); const nv=P.length/3; console.log('in',nv,I.length/3);
  const at=new Float32Array(nv*8); for(let i=0;i<nv;i++){at[i*8]=N[i*3];at[i*8+1]=N[i*3+1];at[i*8+2]=N[i*3+2];for(let k=0;k<5;k++)at[i*8+3+k]=A[i*8+k]/255}
  const W=[.22,.22,.22,.18,.18,.18,.18,.18];
  // cut first into lengths of creek, then thin each with its cut edges held
  const LEN=15, tri=I.length/3, cid=new Int16Array(tri); let nc=0; for(let t=0;t<tri;t++){const s=(S[I[t*3]]+S[I[t*3+1]]+S[I[t*3+2]])/3;cid[t]=Math.floor(s/LEN);if(cid[t]>=nc)nc=cid[t]+1}
  const out=[];let off=0;const bufs=[];let tot=[0,0,0];
  // whole-mesh pass so the cut edges are light too
  let target=+(process.argv[3]||1100000), [J,e]=MS.simplifyWithAttributes(I,P,3,at,8,W,null,target*3,.02/ MS.getScale(P,3),[]); console.log('pass 1',J.length/3,'err',e*MS.getScale(P,3));
  const tris2=J.length/3; const lists=Array.from({length:nc},()=>[]); for(let t=0;t<tris2;t++){const s=(S[J[t*3]]+S[J[t*3+1]]+S[J[t*3+2]])/3;lists[Math.min(nc-1,Math.floor(s/LEN))].push(J[t*3],J[t*3+1],J[t*3+2])}
  for(let c=0;c<nc;c++){ if(!lists[c].length)continue; const map=new Map(),v=[];const loc=new Uint32Array(lists[c].length);lists[c].forEach((q,i)=>{let m=map.get(q);if(m===undefined){m=v.length;map.set(q,m);v.push(q)}loc[i]=m});
    const n=v.length,p=new Float32Array(n*3),a=new Float32Array(n*8);let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];v.forEach((q,i)=>{for(let k=0;k<3;k++){p[i*3+k]=P[q*3+k];mn[k]=Math.min(mn[k],p[i*3+k]);mx[k]=Math.max(mx[k],p[i*3+k])}for(let k=0;k<8;k++)a[i*8+k]=at[q*8+k]});
    const sc=MS.getScale(p,3); const lod=[loc]; for(const [r,er] of [[.24,.07],[.055,.22]]){const [x]=MS.simplifyWithAttributes(loc,p,3,a,8,W.map(w=>w*.6),null,Math.floor(loc.length*r/3)*3,er/sc,['LockBorder']);lod.push(x)}
    // order for the graphics chip and squeeze
    const q0=(mx[0]-mn[0])/65535,q1=(mx[1]-mn[1])/65535,q2=(mx[2]-mn[2])/65535;
    const vb=new Uint8Array(n*16),dv=new DataView(vb.buffer);const all=new Uint32Array(lod.reduce((s,l)=>s+l.length,0));let o=0;lod.forEach(l=>{all.set(l,o);o+=l.length});
    const [remap,un]=ME.reorderMesh(all.slice(),true,true); // vertex order only; index order redone per level
    const inv=new Uint32Array(un);for(let i=0;i<n;i++)if(remap[i]!==0xffffffff)inv[remap[i]]=i;
    for(let i=0;i<un;i++){const s=inv[i],q=v[s];dv.setUint16(i*16,(p[s*3]-mn[0])/q0,true);dv.setUint16(i*16+2,(p[s*3+1]-mn[1])/q1,true);dv.setUint16(i*16+4,(p[s*3+2]-mn[2])/q2,true);const [ox,oy]=oct(N[q*3],N[q*3+1],N[q*3+2]);dv.setInt8(i*16+6,ox);dv.setInt8(i*16+7,oy);for(let k=0;k<8;k++)vb[i*16+8+k]=A[q*8+k]}
    const evb=ME.encodeVertexBuffer(vb.subarray(0,un*16),un,16); const li=[];lod.forEach((l,k)=>{const r=new Uint32Array(l.length);for(let i=0;i<l.length;i++)r[i]=remap[l[i]];ME.reorderMesh(r.slice(),true,false);const enc=ME.encodeIndexBuffer(new Uint8Array(r.buffer),r.length,4);li.push([r.length,enc]);tot[k]+=l.length/3});
    const rec={s:c*LEN,n:un,mn,mx,v:[off,evb.length],l:[]};bufs.push(evb);off+=evb.length;for(const [cnt,enc] of li){rec.l.push([cnt,off,enc.length]);bufs.push(enc);off+=enc.length}out.push(rec)}
  fs.writeFileSync('../assets/world/land.bin',Buffer.concat(bufs));fs.writeFileSync('../assets/world/land.json',JSON.stringify(out));console.log('chunks',out.length,'tris per level',tot,'bytes',off);
}
if(what==='rocks'){const out=[];const bufs=[];let off=0;for(let k=0;k<13;k++){const P=f32(`/tmp/w/rock${k}.pos`),I=u32(`/tmp/w/rock${k}.idx`),A=u8(`/tmp/w/rock${k}.ao`);const n0=P.length/3;const N=new Float32Array(n0*3);
    for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],u=P[c]-P[a],v=P[c+1]-P[a+1],w=P[c+2]-P[a+2],nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;for(const q of[a,b,c]){N[q]+=nx;N[q+1]+=ny;N[q+2]+=nz}}
    for(let i=0;i<n0;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1;N[i*3]/=l;N[i*3+1]/=l;N[i*3+2]/=l}
    const sc=MS.getScale(P,3),lv=[];const tg=k===12?[34000,9000,1600]:k<8?[5200,1100,190]:[1500,320,70];for(const t of tg){const [x]=MS.simplifyWithAttributes(I,P,3,N,3,[.3,.3,.3],null,t*3,1,[]);lv.push(x)}
    const all=new Uint32Array(lv.reduce((s,l)=>s+l.length,0));let o=0;lv.forEach(l=>{all.set(l,o);o+=l.length});const [remap,un]=ME.reorderMesh(all.slice(),true,true);const inv=new Uint32Array(un);for(let i=0;i<n0;i++)if(remap[i]!==0xffffffff)inv[remap[i]]=i;
    const vb=new Uint8Array(un*12),dv=new DataView(vb.buffer);for(let i=0;i<un;i++){const s=inv[i];for(let j=0;j<3;j++)dv.setInt16(i*12+j*2,Math.round(P[s*3+j]/1.2*32767),true);const [ox,oy]=oct(N[s*3],N[s*3+1],N[s*3+2]);dv.setInt8(i*12+6,ox);dv.setInt8(i*12+7,oy);vb[i*12+8]=A[s]}
    const ev=ME.encodeVertexBuffer(vb,un,12);const rec={n:un,v:[off,ev.length],l:[]};bufs.push(ev);off+=ev.length;for(const l of lv){const r=new Uint32Array(l.length);for(let i=0;i<l.length;i++)r[i]=remap[l[i]];const e=ME.encodeIndexBuffer(new Uint8Array(r.buffer),r.length,4);rec.l.push([r.length,off,e.length]);bufs.push(e);off+=e.length}out.push(rec);console.log(k,un,lv.map(l=>l.length/3))}
  fs.writeFileSync('../assets/world/rocks.bin',Buffer.concat(bufs));fs.writeFileSync('../assets/world/rocks.json',JSON.stringify(out));console.log('bytes',off)}
